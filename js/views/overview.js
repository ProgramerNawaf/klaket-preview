/* Production overview: an illustrated film-set hero, key numbers, then each phase as a coloured band of
   horizontal step cards with big pitch-style illustrations, live status and progress. */

/* steps without their own illustration show their icon, drawn large */
const OV_ICON = { brief: 'clipboard-list', concepts: 'lightbulb' };

const ovT = (en, ar) => MPH.T(en, ar);

/* A step's state used to be read back out of its own sentence: "Next up" picked the next action by running
   /waiting on the client|being written|AI is reading/ over the line it had just written, and "blocked" by
   running /^Needs |^Opens when/ over the same. That works exactly as long as the sentence is English. The
   moment it is Arabic every test fails, every step looks actionable, and the production's next action is
   whatever happens to sort first.

   So a status now carries what it IS as a fourth element, and the prose is free to be in any language:
     'wait'  waiting on the client or on an agent, so not yours to do
     'block' cannot be started until an earlier step is done
   Everything else is actionable. The two helpers below are the only readers. */
const ovWaits = (st) => st && st[3] === 'wait';
const ovBlocked = (st) => st && st[3] === 'block';

/* one step card: big illustration, name, status line, progress. "Soon" steps are softer and open the demo page. */
function ovCard({ id, label, line, kind = '', ratio = 0, live, href }) {
  const { esc, ui } = MPH;
  const art = OV_ICON[id] ? `<span class="ov-step-ico" aria-hidden="true">${ui.icon(OV_ICON[id])}</span>` : MPH.art.step(id);
  return `
    <a class="ov-step ${live ? '' : 'soon'} ${kind ? 'k-' + kind : ''}" href="${href}" role="listitem">
      <span class="ov-step-art">${art}</span>
      <span class="ov-step-body">
        <span class="ov-step-name">${esc(label)}${live ? '' : `<span class="soon-tag">${MPH.t('Soon')}</span>`}</span>
        <span class="ov-step-line">${esc(line)}</span>
      </span>
      ${live ? `<span class="ov-step-bar"><span style="width:${Math.round(Math.max(0, Math.min(1, ratio || 0)) * 100)}%"></span></span>` : ''}
      <span class="ov-step-go">${ui.icon(live ? 'arrow-right' : 'eye')}</span>
    </a>`;
}

MPH.view('overview', {
  async load(ctx) {
    const pid = ctx.production.id;
    const q = (t, sel = 'id') => ctx.sb.from(t).select(sel).eq('production_id', pid);
    if (ctx.isClient) {
      const [scripts, bids] = await Promise.all([
        q('scripts', 'id, version, locked, created_at'),
        ctx.sb.from('client_bids').select('id, version, status, total, sent_at').eq('production_id', pid).neq('status', 'draft').order('version', { ascending: false }),
      ]);
      return { scripts: scripts.data || [], bids: bids.data || [] };
    }
    // one round trip: every count the cards need, in parallel
    const [briefs, pending, reviews, sets, ideas, treat, frames, events, locs, scripts, scenes, elements, shots, days, people, sheets, lines, bids, cast] = await Promise.all([
      q('briefs', 'version, status'),
      ctx.sb.from('brief_field_suggestions').select('id', { count: 'exact', head: true }).eq('production_id', pid).eq('status', 'pending'),
      q('brief_reviews', 'brief_version'),
      q('concept_sets', 'id, version, status, selected_concept_id'),
      q('concepts', 'id, set_id, status, title:data->>title_en'),
      q('treatments', 'version, status'),
      q('storyboard_frames', 'id'),
      ctx.sb.from('events').select('id, starts_at').eq('production_id', pid).gte('starts_at', new Date().toISOString()),
      q('locations', 'id, permit_status'),
      q('scripts', 'id, version, locked, breakdown_status'),
      ctx.sb.from('active_scenes').select('id, shoot_day_id').eq('production_id', pid),
      q('elements', 'id, status'),
      q('shots', 'id, done'),
      q('shoot_days', 'id, day_no, date'),
      q('people', 'id, status'),
      q('call_sheets', 'id, status, version, shoot_day_id'),
      ctx.canSeeInternal ? q('budget_lines', 'qty, unit_cost, markup_pct') : Promise.resolve({ data: null }),
      q('client_bids', 'id, version, status, total'),
      q('cast_members', 'id, kind, chosen_plate_id'),
    ]);
    const extra = { cast: cast.data || [], briefs: briefs.data || [], pending: pending.count || 0, reviews: reviews.data || [], sets: sets.data || [], ideas: ideas.data || [], treatments: treat.data || [], frames: frames.data || [], events: events.data || [], locations: locs.data || [] };
    return {
      scripts: scripts.data || [], scenes: scenes.data || [], elements: elements.data || [], shots: shots.data || [],
      days: days.data || [], people: people.data || [], sheets: sheets.data || [], lines: lines.data,
      bids: (bids.data || []).sort((a, b) => b.version - a.version),
      ...extra,
    };
  },

  render(ctx, d) {
    const { ui, esc, production: p } = ctx;
    const art = MPH.art;
    const latestBid = d.bids[0];
    const bidPill = (b) => !b ? ui.pill(ovT('No bid yet', 'لا عرض بعد'))
      : b.status === 'approved' ? ui.pill(ovT(`v${b.version} approved`, `النسخة ${b.version} معتمدة`), 'ok')
      : b.status === 'sent' ? ui.pill(ovT(`v${b.version} with client`, `النسخة ${b.version} عند العميل`), 'warn')
      : b.status === 'changes_requested' ? ui.pill(ovT(`v${b.version} changes requested`, `النسخة ${b.version}: طُلبت تعديلات`), 'danger')
      : ui.pill(ovT(`v${b.version} draft`, `النسخة ${b.version} مسودة`));
    const dates = p.shoot_start ? `${MPH.date(p.shoot_start)}${p.shoot_end && p.shoot_end !== p.shoot_start ? ' – ' + MPH.date(p.shoot_end) : ''}` : ovT('Dates TBC', 'التواريخ تُحدد لاحقًا');
    const until = p.shoot_start ? MPH.daysUntil(p.shoot_start) : null;

    const hero = `
      <section class="ov-hero">
        <div class="ov-hero-art">${p.cover ? MPH.sketch(p.cover, { wide: true }) : art.set()}</div>
        <div class="ov-hero-shade"></div>
        <div class="ov-hero-body">
          <span class="eyebrow ov-eyebrow">${esc(p.client_name || MPH.t('No client yet'))}${p.agency ? ' · ' + esc(p.agency) : ''}</span>
          <!-- Both titles, each in its own script, with the one being read first. Neither is a translation of
               the other, so dropping one would lose a name somebody chose. -->
          <h1 class="ov-title" dir="auto">${MPH.state.lang === 'ar' && p.title_ar
            ? `${esc(p.title_ar)} <span class="ar" lang="en" dir="ltr">${esc(p.title)}</span>`
            : `${esc(p.title)}${p.title_ar ? ` <span class="ar" lang="ar" dir="rtl">${esc(p.title_ar)}</span>` : ''}`}</h1>
          ${p.summary ? `<p class="ov-summary" dir="auto">${esc(p.summary)}</p>` : ''}
          <div class="ov-meta">
            <span class="ov-chip">${ui.icon('clapperboard')}${esc(p.format || ovT('Format TBC', 'الصيغة تُحدد لاحقًا'))}</span>
            <span class="ov-chip">${ui.icon('calendar')}${ovT('Shoot', 'التصوير')} ${dates}${until > 0 ? ` · ${ovT(`in ${until} day${until === 1 ? '' : 's'}`, `بعد ${MPH.plural(until, 'day', 'days', 'يوم', 'أيام')}`)}` : ''}</span>
            <span class="ov-chip">${ui.icon('package-check')}${ovT('Delivery', 'التسليم')} ${p.delivery ? MPH.date(p.delivery) : ovT('TBC', 'يُحدد لاحقًا')}</span>
            ${p.code ? `<span class="ov-chip mono">${esc(p.code)}</span>` : ''}
          </div>
        </div>
        ${ctx.canSeeInternal && !ctx.isClient ? `<div class="ov-edit row">
          <button class="btn btn-sm" data-cover>${ui.icon('sparkles')}${ovT(p.cover ? 'New header image' : 'Create header image', p.cover ? 'صورة ترويسة جديدة' : 'أنشئ صورة ترويسة')}</button>
          <button class="btn btn-sm" data-edit>${ui.icon('pencil')}${ovT('Edit details', 'عدّل التفاصيل')}</button></div>` : ''}
      </section>`;

    /* ---------------- client view: hero + two big cards */
    if (ctx.isClient) {
      const script = [...d.scripts].sort((a, b) => b.version - a.version)[0];
      return `
        <div class="page ov">
          ${hero}
          <div class="ov-band" style="--pc:var(--phase-band)">
            <div class="ov-band-head"><span class="ov-band-num">${ovT('For you', 'لك')}</span><span class="ov-band-title">${ovT('Your production', 'إنتاجك')}</span></div>
            <div class="ov-steps">
              ${ovCard({ id: 'script', label: ctx.t('Script'), line: script ? ovT(`Version ${script.version}${script.locked ? ' · locked' : ''}`, `النسخة ${script.version}${script.locked ? ' · مقفلة' : ''}`) : ovT('Not shared yet', 'لم تُشارك بعد'), live: true, href: `#p.${p.id}.script` })}
              ${ovCard({ id: 'budget', label: ovT('Bid', 'العرض'), line: latestBid ? (latestBid.status === 'sent' ? ovT('Waiting for your decision', 'بانتظار قرارك') : ovT(`${MPH.sar(latestBid.total)} incl. VAT`, `${MPH.sar(latestBid.total)} شامل الضريبة`)) : ovT('No bid sent yet', 'لم يُرسل عرض بعد'), kind: latestBid?.status === 'sent' ? 'warn' : '', live: true, href: `#p.${p.id}.budget` })}
            </div>
          </div>
        </div>`;
    }

    /* ---------------- team view */
    const script = [...d.scripts].sort((a, b) => b.version - a.version)[0];
    const pending = d.elements.filter((e) => e.status === 'suggested').length;
    const accepted = d.elements.length - pending;
    const scheduled = d.scenes.filter((s) => s.shoot_day_id).length;
    const internal = d.lines ? d.lines.reduce((s, l) => s + l.qty * l.unit_cost, 0) : null;
    const clientTotal = d.lines ? d.lines.reduce((s, l) => s + l.qty * l.unit_cost * (1 + l.markup_pct / 100), 0) : null;
    const published = d.sheets.filter((s) => s.status === 'published');
    const daysWithSheet = new Set(published.map((s) => s.shoot_day_id)).size;
    const confirmed = d.people.filter((x) => x.status === 'confirmed').length;

    const nDays = (n) => MPH.plural(n, 'day', 'days', 'يوم', 'أيام');
    const status = {
      script: script
        ? [ovT(`Version ${script.version}${script.locked ? ' · locked' : ''}`, `النسخة ${script.version}${script.locked ? ' · مقفلة' : ''}`), 'ok', 1]
        : [ovT('Add the script to begin', 'أضف النص عشان تبدأ'), 'warn', 0],
      breakdown: !script ? [ovT('Needs a script first', 'يحتاج نصًا أولًا'), '', 0, 'block']
        : script.breakdown_status === 'running' ? [ovT('AI is reading the script…', 'الذكاء الاصطناعي يقرأ النص…'), 'info', .5, 'wait']
        : d.elements.length ? [pending
            ? ovT(`${pending} suggestion${pending === 1 ? '' : 's'} to review`, `${MPH.plural(pending, 'suggestion', 'suggestions', 'اقتراح', 'اقتراحات')} للمراجعة`)
            : ovT(`${d.elements.length} elements confirmed`, `${d.elements.length} عنصرًا مؤكدًا`), pending ? 'warn' : 'ok', accepted / d.elements.length]
        : [ovT('Ready to run', 'جاهز للتشغيل'), 'info', 0],
      shotlist: d.shots.length
        ? [ovT(`${d.shots.length} shots · ${d.shots.filter((s) => s.done).length} done`, `${d.shots.length} لقطة · ${d.shots.filter((s) => s.done).length} منجزة`), '', d.shots.filter((s) => s.done).length / d.shots.length]
        : d.scenes.length ? [ovT('Suggest shots with AI', 'اقترح اللقطات بالذكاء الاصطناعي'), '', 0] : [ovT('Needs scenes', 'يحتاج مشاهد'), '', 0, 'block'],
      stripboard: d.scenes.length
        ? [ovT(`${scheduled} of ${d.scenes.length} scenes on ${d.days.length} day${d.days.length === 1 ? '' : 's'}`, `${scheduled} من ${d.scenes.length} مشهدًا على ${nDays(d.days.length)}`), scheduled === d.scenes.length ? 'ok' : '', scheduled / d.scenes.length]
        : [ovT('Needs scenes', 'يحتاج مشاهد'), '', 0, 'block'],
      budget: d.lines == null
        ? (latestBid ? [ovT(`Bid ${MPH.sarK(latestBid.total)}`, `العرض ${MPH.sarK(latestBid.total)}`), '', 1] : [ovT('Owners and producers only', 'للمالك والمنتجين فقط'), '', 0, 'block'])
        : d.lines.length ? [ovT(`${MPH.sarK(clientTotal)} client · ${MPH.pct((clientTotal - internal) / clientTotal, 0)} margin`, `${MPH.sarK(clientTotal)} للعميل · هامش ${MPH.pct((clientTotal - internal) / clientTotal, 0)}`), '', latestBid ? 1 : .5]
        : [ovT('Draft with AI or add lines', 'اكتب مسودة بالذكاء الاصطناعي أو أضف بنودًا'), '', 0],
      crew: d.people.length
        ? [ovT(`${d.people.length} people · ${confirmed} confirmed`, `${d.people.length} شخصًا · ${confirmed} مؤكدًا`), confirmed === d.people.length ? 'ok' : '', confirmed / d.people.length]
        : [ovT('Add your crew', 'أضف طاقمك'), '', 0],
      callsheets: published.length
        ? [ovT(`${daysWithSheet} of ${d.days.length || daysWithSheet} days sent`, `أُرسلت ${daysWithSheet} من ${d.days.length || daysWithSheet} يومًا`), 'ok', d.days.length ? daysWithSheet / d.days.length : 1]
        : d.days.length ? [ovT('Create the first call sheet', 'أنشئ أول ورقة نداء'), '', 0] : [ovT('Needs shoot days', 'يحتاج أيام تصوير'), '', 0, 'block'],
    };
    const bLatest = [...(d.briefs || [])].sort((a, b) => b.version - a.version)[0];
    const reviewed = bLatest && (d.reviews || []).some((r) => r.brief_version === bLatest.version);
    const vN = (n) => ovT(`v${n}`, `النسخة ${n}`);
    status.brief = !bLatest ? [ovT('Start it, or book the kickoff', 'ابدأه، أو احجز اجتماع الانطلاق'), '', 0]
      : bLatest.status === 'approved' ? [ovT(`v${bLatest.version} approved by the client`, `${vN(bLatest.version)} معتمدة من العميل`), 'ok', 1]
      : bLatest.status === 'sent' ? [ovT(`v${bLatest.version} waiting on the client`, `${vN(bLatest.version)} بانتظار العميل`), 'warn', .8, 'wait']
      : bLatest.status === 'changes_requested' ? [ovT(`v${bLatest.version}: changes requested`, `${vN(bLatest.version)}: طُلبت تعديلات`), 'warn', .5]
      : d.pending ? [ovT(`v${bLatest.version} draft · ${d.pending} suggestion${d.pending === 1 ? '' : 's'} to review`, `${vN(bLatest.version)} مسودة · ${MPH.plural(d.pending, 'suggestion', 'suggestions', 'اقتراح', 'اقتراحات')} للمراجعة`), 'warn', .3]
      : reviewed ? [ovT(`v${bLatest.version} reviewed · ready to send`, `${vN(bLatest.version)} روجعت · جاهزة للإرسال`), '', .6]
      : [ovT(`v${bLatest.version} draft`, `${vN(bLatest.version)} مسودة`), '', .2];
    const cSet = [...(d.sets || [])].filter((x) => x.status !== 'archived').sort((a, b) => b.version - a.version)[0];
    const cIdeas = cSet ? (d.ideas || []).filter((c) => c.set_id === cSet.id && c.status === 'active') : [];
    const chosen = cSet && (d.ideas || []).find((c) => c.id === cSet.selected_concept_id);
    status.concepts = !cSet
      ? ((d.reviews || []).length
          ? [ovT('The ideas are being written', 'الأفكار قيد الكتابة'), '', 0, 'wait']
          : [ovT('Opens when the brief is reviewed', 'يفتح بعد مراجعة الموجز'), '', 0, 'block'])
      : cSet.status === 'selected' ? [ovT(`Client chose “${chosen && chosen.title ? chosen.title : 'an idea'}”`, `العميل اختار «${chosen && chosen.title ? chosen.title : 'فكرة'}»`), 'ok', 1]
      : cSet.status === 'sent' ? [ovT(`${cIdeas.length} ideas · waiting on the client`, `${cIdeas.length} أفكار · بانتظار العميل`), 'warn', .8, 'wait']
      : [ovT(`${cIdeas.length} ideas · draft, internal`, `${cIdeas.length} أفكار · مسودة داخلية`), '', .5];
    const tLatest = [...(d.treatments || [])].sort((a, b) => b.version - a.version)[0];
    status.treatment = !tLatest ? [ovT('Write it, or draft it with AI', 'اكتبها، أو اكتب مسودة بالذكاء الاصطناعي'), '', 0]
      : tLatest.status === 'approved' ? [ovT(`v${tLatest.version} approved by the client`, `${vN(tLatest.version)} معتمدة من العميل`), 'ok', 1]
      : tLatest.status === 'sent' ? [ovT(`v${tLatest.version} waiting on the client`, `${vN(tLatest.version)} بانتظار العميل`), 'warn', .7, 'wait']
      : tLatest.status === 'changes_requested' ? [ovT(`v${tLatest.version}: changes requested`, `${vN(tLatest.version)}: طُلبت تعديلات`), 'warn', .5]
      : [ovT(`v${tLatest.version} draft`, `${vN(tLatest.version)} مسودة`), '', .4];
    status.storyboard = d.frames?.length
      ? [ovT(`${d.frames.length} frame${d.frames.length === 1 ? '' : 's'}${p.share_storyboard ? ' · shared' : ''}`, `${MPH.plural(d.frames.length, 'frame', 'frames', 'لقطة', 'لقطات')}${p.share_storyboard ? ' · مشاركة' : ''}`), p.share_storyboard ? 'ok' : '', d.shots.length ? Math.min(1, d.frames.length / d.shots.length) : 1]
      : [ovT(d.shots.length ? 'Board it from the shot list' : 'Add frames', d.shots.length ? 'ارسمها من قائمة اللقطات' : 'أضف لقطات'), '', 0];
    status.calendar = d.events?.length
      ? [ovT(`${d.events.length} upcoming event${d.events.length === 1 ? '' : 's'}`, `${MPH.plural(d.events.length, 'event', 'events', 'موعد', 'مواعيد')} قادمة`), '', 1]
      : [ovT('Plan recces, casting and reviews', 'خطّط للمعاينات والكاستنج والمراجعات'), '', 0];
    const locs = d.locations || [];
    const approved = locs.filter((l) => ['approved', 'not_needed'].includes(l.permit_status)).length;
    status.locations = locs.length
      ? [ovT(`${locs.length} location${locs.length === 1 ? '' : 's'} · ${approved} cleared`, `${MPH.plural(locs.length, 'location', 'locations', 'موقع', 'مواقع')} · ${approved} مصرّح`), approved === locs.length ? 'ok' : 'warn', approved / locs.length]
      : [ovT('Add your locations and permits', 'أضف مواقعك وتصاريحك'), '', 0];
    const faces = (d.cast || []).filter((c) => c.kind !== 'location');
    const set = faces.filter((c) => c.chosen_plate_id).length;
    status.cast = !(d.cast || []).length
      ? (d.shots.length || d.scenes.length
          ? [ovT('Build the cast sheet', 'ابنِ ورقة الممثلين'), '', 0]
          : [ovT('Needs scenes or shots', 'يحتاج مشاهد أو لقطات'), '', 0, 'block'])
      : set === faces.length ? [ovT(`${faces.length} character${faces.length === 1 ? '' : 's'} · every face chosen`, `${MPH.plural(faces.length, 'character', 'characters', 'شخصية', 'شخصيات')} · كل الوجوه مختارة`), 'ok', 1]
      : [ovT(`${set} of ${faces.length} face${faces.length === 1 ? '' : 's'} chosen`, `اختير ${set} من ${MPH.plural(faces.length, 'face', 'faces', 'وجه', 'وجوه')}`), 'warn', faces.length ? set / faces.length : 0];
    const todayDay = d.days.find((x) => x.date === MPH.today());
    status.shootday = todayDay ? [ovT(`Shooting today · Day ${todayDay.day_no}`, `تصوير اليوم · اليوم ${todayDay.day_no}`), 'info', .5]
      : d.days.length ? [ovT('Opens on the shoot day', 'يفتح يوم التصوير'), '', 0]
      : [ovT('Needs shoot days', 'يحتاج أيام تصوير'), '', 0, 'block'];

    const phaseState = (ph) => {
      const order = MPH.PHASES.map((x) => x.id), cur = order.indexOf(MPH.phaseOf(p));
      const i = order.indexOf(ph.id);
      return ctx.t(i < cur ? 'Complete' : i === cur ? 'In progress' : 'Up next');
    };
    const PHASE_NAMES = { pre: ['Phase one', 'Pre-production'], prod: ['Phase two', 'Production'], post: ['Phase three', 'Post and delivery'] };

    /* the three phases side by side (as in the pitch), each with its activities grouped and numbered in sequence */
    const bands = `<div class="ov-flow">${MPH.PHASES.map((ph, pi) => {
      const [num, title] = PHASE_NAMES[ph.id];
      const live = ph.tabs.filter((t) => t[3]).length;
      const tab = (id) => ph.tabs.find((x) => x[0] === id);
      const groups = (ph.groups || [['', ph.tabs.map((x) => x[0])]]).map(([label, ids], gi) => `
        ${gi ? `<span class="ov-garrow" aria-hidden="true">${ui.icon('chevron-right')}</span>` : ''}
        <div class="ov-group" style="--n:${ids.length}">
          ${label ? `<span class="ov-group-label"><b>${gi + 1}</b>${esc(ctx.t(label))}</span>` : ''}
          <div class="ov-group-cards" role="list">
            ${ids.map((id) => {
              const [, stepLabel, , isLive] = tab(id);
              const [line, kind, ratio] = status[id] || [ctx.t('Coming soon'), '', 0];
              return ovCard({ id, label: ctx.t(stepLabel), line, kind, ratio, live: !!isLive, href: `#p.${p.id}.${id}` });
            }).join('')}
          </div>
        </div>`).join('');
      return `${pi ? `<span class="ov-arrow" aria-hidden="true">${ui.icon('arrow-down')}</span>` : ''}
        <section class="ov-band ov-phase" style="--pc:${ph.color};animation-delay:${pi * 90}ms">
          <header class="ov-band-head">
            <span class="stack" style="gap:2px"><span class="ov-band-num">${ctx.t(num)}</span><span class="ov-band-title">${ctx.t(title)}</span></span>
            <span class="ov-band-state">${phaseState(ph)}<br>${live ? ovT(`${live} live`, `${live} مفعّلة`) : ctx.t('Coming soon')}</span>
          </header>
          <div class="ov-groups">${groups}</div>
        </section>`;
    }).join('')}</div>`;

    /* next up: the first step that needs the producer, in the order the work happens. Steps waiting on the client or
       on an agent are listed apart; steps that need an earlier one are skipped. */
    const ORDER = ['brief', 'concepts', 'script', 'breakdown', 'treatment', 'cast', 'shotlist', 'storyboard', 'stripboard', 'budget', 'crew', 'locations', 'callsheets'];
    const routeOf = (id) => (id === 'breakdown' ? 'script' : id);
    const labelOf = (id) => (id === 'breakdown' ? 'AI Breakdown' : (MPH.PHASES.flatMap((ph) => ph.tabs).find((x) => x[0] === id) || [])[1] || id);
    const todo = ORDER.filter((id) => status[id] && !ovWaits(status[id]) && !ovBlocked(status[id]) && status[id][1] !== 'ok' && status[id][2] < 1);
    const waiting = ORDER.filter((id) => ovWaits(status[id]));
    const nextId = todo[0];
    /* The tab strip reads this. One dot a tab, and exactly ONE of them is red: the single next action, the same
       one this card names. The guide allows signal red once a screen, so a red dot on every unfinished module
       would break the rule and, worse, stop pointing anywhere. Everything else is teal, hollow or absent. */
    const dotOf = (id) => {
      const st = status[id];
      if (!st) return '';
      if (id === nextId) return 'now';
      if (ovWaits(st)) return 'waiting';
      if (ovBlocked(st)) return 'blocked';
      if (st[1] === 'ok' || st[2] >= 1) return 'done';
      return st[2] > 0 ? 'part' : '';
    };
    /* Keyed by ROUTE, not by module: the AI Breakdown is a step with its own status but no tab of its own - it
       lives inside Script - so keying by module left the production's actual next action with nowhere to show.
       Where two steps share a tab, the more urgent of the two wins it. */
    const RANK = { now: 5, waiting: 4, part: 3, done: 2, blocked: 1, '': 0 };
    const dots = {}, lines = {};
    for (const id of Object.keys(status)) {
      const route = routeOf(id), k = dotOf(id);
      if (!(route in dots) || RANK[k] > RANK[dots[route]]) { dots[route] = k; lines[route] = status[id][0]; }
    }
    MPH.modStatus = { pid: p.id, dots, lines };
    if (MPH.paintStepDots) requestAnimationFrame(MPH.paintStepDots);
    const stepChip = (id, cls = '') => `<a class="chip ov-then ${cls}" href="#p.${p.id}.${routeOf(id)}">${esc(ctx.t(labelOf(id)))}</a>`;
    const next = nextId ? `
      <section class="ov-next" aria-labelledby="ov-next-t">
        <div class="ov-next-main">
          ${ui.bubble('waiting', 'signal')}
          <h2 class="ov-next-title" id="ov-next-t">${esc(ctx.t(labelOf(nextId)))}</h2>
          <p class="ov-next-line">${esc(status[nextId][0])}</p>
        </div>
        <a class="btn btn-primary ov-next-go" href="#p.${p.id}.${routeOf(nextId)}">${esc(ovT(`Open ${ctx.t(labelOf(nextId))}`, `افتح ${ctx.t(labelOf(nextId))}`))}${ui.icon(MPH.state.lang === 'ar' ? 'arrow-left' : 'arrow-right')}</a>
        <div class="ov-next-after">
          ${todo.length > 1 ? `<span class="small muted">${ovT('Then', 'ثم')}</span>${todo.slice(1, 4).map((id) => stepChip(id)).join('')}` : ''}
          ${waiting.length ? `<span class="small muted ov-next-wait">${ui.icon('hourglass')}${ovT('Waiting', 'بالانتظار')}</span>${waiting.map((id) => stepChip(id, 'wait')).join('')}` : ''}
        </div>
      </section>` : '';

    const tiles = [
      ['clapperboard', d.scenes.length, ovT('Scenes', 'المشاهد'), ovT(`${d.elements.length} elements`, `${d.elements.length} عنصرًا`)],
      ['list-video', d.shots.length, ctx.t('Shots'), ovT(`${d.shots.filter((s) => s.done).length} done`, `${d.shots.filter((s) => s.done).length} منجزة`)],
      ['users', d.people.length, ovT('People on the job', 'أشخاص على العمل'), ovT(`${confirmed} confirmed`, `${confirmed} مؤكدًا`)],
      ['receipt', latestBid ? MPH.sarK(latestBid.total) : '—', ovT('Client bid', 'عرض العميل'), ''],
    ];

    return `
      <div class="page ov">
        ${hero}
        ${next}
        <div class="ov-tiles">
          ${tiles.map(([icon, v, l, sub], i) => `
            <div class="ov-tile" style="animation-delay:${i * 60}ms"><span class="ov-tile-ico">${ui.icon(icon)}</span>
              <div class="stack tight" style="gap:0"><span class="ov-tile-v num">${v}</span><span class="small muted">${esc(l)}</span></div>
              ${i === 3 ? `<span class="ov-tile-sub">${bidPill(latestBid)}</span>` : `<span class="tiny faint ov-tile-sub">${esc(sub)}</span>`}
            </div>`).join('')}
        </div>
        ${bands}
      </div>`;
  },

  mount(root, ctx) {
    const edit = root.querySelector('[data-edit]');
    if (edit) edit.addEventListener('click', () => MPH.openProductionForm(ctx, ctx.production));
    const cov = root.querySelector('[data-cover]');
    if (cov) cov.addEventListener('click', async () => {
      cov.disabled = true; cov.innerHTML = `${ctx.ui.spinner()}${ovT('Drawing…', 'جارٍ الرسم…')}`;
      root.querySelector('.ov-hero').classList.add('is-drawing');
      try {
        const spec = await MPH.illus.cover(ctx, ctx.production.id);
        if (spec) { ctx.production.cover = spec; ctx.toast(ovT('New header image ready', 'صورة الترويسة الجديدة جاهزة'), 'sparkles'); }
        ctx.refreshAll();
      } catch (ex) { ctx.toastError(ex); cov.disabled = false; cov.innerHTML = `${ctx.ui.icon('sparkles')}${ctx.t('Try again')}`; MPH.icons(); root.querySelector('.ov-hero').classList.remove('is-drawing'); }
    });
    // spotlight that follows the pointer on step cards
    root.querySelectorAll('.ov-step').forEach((el) => el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`);
    }));
  },
});
