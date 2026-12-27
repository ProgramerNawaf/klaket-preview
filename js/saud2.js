/* Saud, redesigned — a working prototype of the panel in "Saud Assistant Redesign"
   (claude.ai/artifact/AjCd6o7N94iJKKVArD9TAL), built inside Klaket so the flow can be walked end to end.

   What is real: every number, name, date and blocked-step reason on screen is read from this production's own
   rows through MPH.sb, as the signed-in user, so RLS applies exactly as it does everywhere else. The status
   card, the "waiting on you" line and the suggestions all change with the data.

   What is not real: Saud's prose. The panel does not call the assistant — this is the UI and the flow, not a
   live agent run. The real assistant is the iframe in assistant.js and is untouched; this opens only with
   ?saud=2 so the two never fight over the same screen.

   Why it lives here rather than in agent/: the design puts the panel inside Klaket's own chrome — its header,
   its context line, its navigation. The parts that make it worth building (an action that routes the host app
   in place while the chat stays open, a status card drawn from the production's real state) are host-side.
   Wiring it to the assistant's model is a separate step, and the feasibility notes say which parts of that
   are already built. */
(function () {
  const MPH = (window.MPH = window.MPH || {});
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (n) => (MPH.ui ? MPH.ui.icon(n) : '');
  const ar = () => MPH.state && MPH.state.lang === 'ar';
  const L = (en, a) => (ar() ? a : en);

  let panel = null, state = null, busyTimer = null, showing = null;

  /* routes.js rewrites the address to its clean form on the first navigation, which drops the query string —
     so remember the flag for the tab rather than re-reading it from a URL that no longer carries it. */
  const enabled = () => {
    try {
      if (/(?:\?|&)saud=2\b/.test(location.search)) sessionStorage.setItem('mph.saud2', '1');
      return sessionStorage.getItem('mph.saud2') === '1';
    } catch (e) { return /(?:\?|&)saud=2\b/.test(location.search); }
  };

  /* ---------------------------------------------------------------- data
     One read of everything the status card answers. Each piece is a question the producer actually asks:
     is the brief started, is anyone on the crew, has the client been quoted, what is waiting on what. */
  async function load(productionId) {
    const sb = MPH.sb;
    const one = (q) => q.then(({ data, error }) => (error ? null : data));
    const [prod, briefs, people, bids, sets, scripts] = await Promise.all([
      one(sb.from('productions').select('*').eq('id', productionId).maybeSingle()),
      one(sb.from('briefs').select('id, version, status, fields, updated_at').eq('production_id', productionId).order('version', { ascending: false }).limit(1)),
      one(sb.from('people').select('id', { count: 'exact' }).eq('production_id', productionId).limit(50)),
      one(sb.from('client_bids').select('id, status, total').eq('production_id', productionId).limit(1)),
      one(sb.from('concept_sets').select('id, status').eq('production_id', productionId).limit(1)),
      one(sb.from('scripts').select('id, status').eq('production_id', productionId).limit(1)),
    ]);
    const brief = briefs && briefs[0];
    const filled = brief && brief.fields ? Object.values(brief.fields).filter((v) => v != null && String(v).trim() !== '').length : 0;
    return {
      prod: prod || {},
      brief,
      briefStarted: !!brief,
      briefFilled: filled,
      crew: (people || []).length,
      bid: bids && bids[0],
      hasConcepts: !!(sets && sets.length),
      hasScript: !!(scripts && scripts.length),
    };
  }

  /* MPH.time formats a stored "HH:MM" string, not a Date — passing it a Date yields "Wed D". */
  const nowHHMM = () => new Date().toLocaleTimeString(ar() ? 'ar-SA' : 'en-GB', { hour: '2-digit', minute: '2-digit' });

  /* The production status is stored in English and core.js's AR map covers only the phase names, so the
     status chip reads "Briefing" in an otherwise Arabic card. These are the prototype's own strings. */
  const STATUS_AR = {
    Briefing: 'إعداد الموجز', Development: 'التطوير', Bidding: 'العروض', 'Pre-production': 'ما قبل الإنتاج',
    Shooting: 'التصوير', 'Post-production': 'ما بعد الإنتاج', Delivered: 'سُلّم',
  };
  const statusWord = (v) => (ar() && STATUS_AR[v]) || v || '—';

  /* days until the shoot, in the producer's words rather than a date they have to subtract from today */
  function untilShoot(d) {
    if (!d) return null;
    const days = Math.round((new Date(d + 'T00:00:00') - new Date(new Date().toDateString())) / 86400000);
    if (days === 0) return L('today', 'اليوم');
    if (days === 1) return L('tomorrow', 'غدًا');
    if (days > 0) return L(`in ${days} days`, `بعد ${days} يوم`);
    return L(`${Math.abs(days)} days ago`, `قبل ${Math.abs(days)} يوم`);
  }

  const shootLabel = (d) => (d ? `${MPH.date ? MPH.date(d, 'short') : d} — ${untilShoot(d)}` : L('Shoot dates TBC', 'مواعيد التصوير لم تتحدد'));

  /* ---------------------------------------------------------------- the status card
     The design's point: one card that answers "where is this" without prose, and names what blocks what. */
  function statusCard(d) {
    const blocks = [];
    if (!d.hasConcepts) blocks.push(L('Concepts', 'الأفكار'));
    if (!d.hasScript) blocks.push(L('Script', 'النص'));
    blocks.push(L('Treatment', 'المعالجة'));
    const row = (k, v, tone) => `<tr><th>${esc(k)}</th><td${tone ? ` class="s2-${tone}"` : ''}>${v}</td></tr>`;
    const briefCell = d.briefStarted
      ? `${esc(L('Started', 'بدأ'))} · ${esc(L(`${d.briefFilled} fields filled`, `${d.briefFilled} حقول معبأة`))}`
      : `<b>${esc(L('Not started', 'لم يبدأ'))}</b> · ${esc(L('blocks', 'تنتظره'))} ${esc(blocks.join('، '))}`;
    return `
      <section class="s2-card s2-status">
        <header><b>${esc(d.prod.title || '')} — ${esc(L('status', 'الحالة'))}</b><span class="s2-asof">${esc(L('as of', 'حتى'))} ${esc(nowHHMM())}</span></header>
        <table>
          ${row(L('Stage', 'المرحلة'), esc(statusWord(d.prod.status)))}
          ${row(L('Shoot', 'التصوير'), esc(shootLabel(d.prod.shoot_start)), d.prod.shoot_start ? 'warn' : '')}
          ${row(L('Brief', 'الموجز'), briefCell, d.briefStarted ? '' : 'danger')}
          ${row(L('Crew', 'الطاقم'), d.crew ? esc(L(`${d.crew} on the call sheet`, `${d.crew} في ورقة النداء`)) : esc(L('No one added', 'لم يُضف أحد')))}
          ${row(L('Client bid', 'عرض العميل'), d.bid ? esc(MPH.sar ? MPH.sar(d.bid.total) : d.bid.total) : esc(L('No bid yet', 'لا يوجد عرض بعد')))}
        </table>
      </section>`;
  }

  /* the one action the answer points at — it routes the host app in place, panel still open */
  function nextStep(d) {
    const target = d.briefStarted ? 'brief' : 'brief';
    return `
      <section class="s2-card s2-next">
        <b>${icon('file-text')}${esc(L('Next step: fill the brief', 'الخطوة التالية: املأ الموجز'))}</b>
        <p class="small muted">${esc(L('From an email or document, or a voice memo', 'من بريد أو مستند، أو بمذكرة صوتية'))}</p>
        <div class="s2-actions">
          <button class="btn btn-sm btn-primary" data-s2-go="${esc(target)}">${esc(L('Open Brief', 'افتح الموجز'))}</button>
          <button class="btn btn-sm btn-outline" data-s2-say="${esc(L('Paste the client email here', 'الصق بريد العميل هنا'))}">${esc(L('Paste the client email here', 'الصق بريد العميل هنا'))}</button>
        </div>
      </section>`;
  }

  /* ---------------------------------------------------------------- panel states */
  function opening(d) {
    const waiting = d.briefStarted
      ? { title: L('Brief — in progress', 'الموجز — قيد الإعداد'), sub: L('Finish it to unlock Concepts', 'أكمله لفتح الأفكار') }
      : { title: L('Brief — not started', 'الموجز — لم يبدأ'), sub: L('Concepts, Script and Treatment wait on it', 'تنتظره الأفكار والنص والمعالجة') };
    const name = (MPH.session && MPH.session.profile && (MPH.session.profile.full_name || '').split(' ')[0]) || '';
    const suggestions = [
      { i: 'mail', t: L("Fill the brief from the client's email", 'املأ الموجز من بريد العميل') },
      { i: 'mic', t: L("Tell me the brief — I'll write it up", 'احكِ لي الموجز وسأكتبه') },
      { i: 'calendar', t: L('Book the kickoff with the client', 'احجز اجتماع الانطلاق مع العميل') },
      { i: 'circle-help', t: L(`Is the ${MPH.date ? MPH.date(d.prod.shoot_start, 'short') : ''} shoot still realistic?`, 'هل موعد التصوير ما زال واقعيًا؟') },
    ];
    return `
      <div class="s2-open">
        <h2>${esc(L(`Good evening, ${name}`, `مساء الخير، ${name}`))}</h2>
        <p class="s2-lede">${esc(d.prod.title || '')} ${esc(L('is in', 'في'))} ${esc(ar() ? statusWord(d.prod.status) : String(d.prod.status || '').toLowerCase())}${d.prod.shoot_start ? ` ${esc(L('and shoots', 'ويصوَّر'))} <b>${esc(untilShoot(d.prod.shoot_start))}</b>` : ''}. ${esc(L('One thing is waiting on you.', 'شيء واحد ينتظرك.'))}</p>
        <button class="s2-waiting" data-s2-go="brief">
          <span class="s2-eyebrow">${esc(L('WAITING ON YOU', 'بانتظارك'))}</span>
          <b>${esc(waiting.title)}</b>
          <span class="small muted">${esc(waiting.sub)}</span>
          ${icon(ar() ? 'chevron-left' : 'chevron-right')}
        </button>
        <p class="s2-label">${esc(L(`For ${d.prod.title}, right now`, `لـ ${d.prod.title}، الآن`))}</p>
        <div class="s2-sugs">
          ${suggestions.map((s) => `<button class="s2-sug" data-s2-ask="status">${icon(s.i)}<span>${esc(s.t)}</span></button>`).join('')}
        </div>
      </div>`;
  }

  /* the working state: plain words, an estimate, and a Stop — the review's issues 7, 18 and 44 in one place */
  function working(_d) {
    const steps = [
      L('Read the brief, schedule, crew and budget', 'قرأ الموجز والجدول والطاقم والميزانية'),
      L('Checking what blocks what', 'يتحقق مما يعطّل ماذا'),
      L('Writing the answer', 'يكتب الإجابة'),
    ];
    return `
      <section class="s2-card s2-work">
        <header><b>${esc(L('Reading the production', 'يقرأ الإنتاج'))}</b><span class="s2-asof">${esc(L('about 4s', 'نحو ٤ ثوانٍ'))}</span></header>
        <div class="s2-bar"><span></span></div>
        <ul>${steps.map((s, i) => `<li class="${i === 0 ? 'done' : i === 1 ? 'now' : ''}">${i === 0 ? icon('check') : i === 1 ? icon('loader') : ''}<span>${esc(s)}</span></li>`).join('')}</ul>
        <div class="s2-actions"><button class="btn btn-sm btn-outline" data-s2-stop>${esc(L('Stop', 'إيقاف'))}</button><span class="small muted">${esc(L('You can close the panel — it keeps going.', 'يمكنك إغلاق اللوحة — سيكمل العمل.'))}</span></div>
      </section>`;
  }

  function answer(d) {
    const why = d.briefStarted
      ? L('The brief is started but not reviewed, so Concepts stays locked.', 'الموجز بدأ ولم يُراجع، لذا تبقى الأفكار مقفلة.')
      : L('The brief is the one thing holding everything else up.', 'الموجز هو ما يوقف كل شيء.');
    const shoot = d.prod.shoot_start ? ` ${L('The shoot is', 'والتصوير')} ${untilShoot(d.prod.shoot_start)}.` : '';
    return `
      <div class="s2-turn">
        <div class="s2-me">${esc(L("What's the status of this production and what should I do next?", 'ما وضع هذا الإنتاج، وما الخطوة التالية؟'))}</div>
        <button class="s2-step-done">${icon('check')}<span>${esc(L('Read the brief, schedule, crew and budget · 4s', 'قرأ الموجز والجدول والطاقم والميزانية · ٤ ثوانٍ'))}</span></button>
        ${statusCard(d)}
        <p class="s2-prose">${esc(why + shoot)} ${esc(L("Paste the client's email or upload their brief and I'll fill it in for you to check.", 'الصق بريد العميل أو ارفع ملف الموجز وسأملأه لتراجعه.'))}</p>
        ${nextStep(d)}
      </div>`;
  }

  /* ---------------------------------------------------------------- shell */
  function build() {
    panel = document.createElement('aside');
    panel.className = 's2-panel';
    panel.dir = ar() ? 'rtl' : 'ltr';
    panel.setAttribute('aria-label', L('Saud, Klaket assistant', 'سعود، مساعد كلاكيت'));
    document.body.appendChild(panel);
    panel.addEventListener('click', onClick);
  }

  function chrome(inner, d) {
    return `
      <header class="s2-head">
        <span class="s2-mark">${icon('sparkles')}</span>
        <b>${esc(L('Saud', 'سعود'))}</b>
        <span class="s2-ctx">${esc(d.prod.title || '')} · ${esc(d.prod.code || '')}</span>
        <span class="spacer"></span>
        <button class="btn btn-sm btn-ghost" data-s2-new title="${esc(L('New chat', 'محادثة جديدة'))}">${icon('plus')}</button>
        <button class="btn btn-sm btn-ghost" data-s2-close title="${esc(L('Close', 'إغلاق'))}">${icon('x')}</button>
      </header>
      <div class="s2-body">${inner}</div>
      <div class="s2-composer">
        <button class="btn btn-sm btn-ghost">${icon('paperclip')}</button>
        <input type="text" placeholder="${esc(L(`Ask about ${d.prod.title || 'this production'}…`, 'اسأل عن هذا الإنتاج…'))}" data-s2-input>
        <button class="btn btn-sm btn-primary" data-s2-ask="status">${icon(ar() ? 'arrow-left' : 'arrow-up')}</button>
      </div>`;
  }

  /* Keep the renderer, not the rendered HTML: the language can change under an open panel, and redrawing
     from the same function is what lets it switch side and script without losing the turn on screen. */
  function show(fn) {
    showing = fn;
    panel.dir = ar() ? 'rtl' : 'ltr';
    panel.innerHTML = chrome(fn(state), state);
    if (MPH.icons) MPH.icons();
  }

  function onClick(e) {
    const go = e.target.closest('[data-s2-go]');
    if (go) {
      /* the whole point of the redesign: the action routes Klaket in place and the chat stays open */
      MPH.go(`p.${state.prod.id}.${go.dataset.s2Go}`);
      return;
    }
    if (e.target.closest('[data-s2-close]')) return close();
    if (e.target.closest('[data-s2-new]')) return show(opening);
    if (e.target.closest('[data-s2-stop]')) { clearTimeout(busyTimer); return show(opening); }
    if (e.target.closest('[data-s2-ask]')) {
      show(working);
      busyTimer = setTimeout(() => show(answer), 1400);
    }
  }

  async function open(productionId) {
    if (!panel) build();
    document.body.classList.add('s2-open-body');
    panel.hidden = false;
    panel.dir = ar() ? 'rtl' : 'ltr';
    panel.innerHTML = `<div class="s2-body"><p class="small muted">${esc(L('Reading the production…', 'يقرأ الإنتاج…'))}</p></div>`;
    state = await load(productionId);
    show(opening);
  }

  function close() {
    if (!panel) return;
    panel.hidden = true;
    document.body.classList.remove('s2-open-body');
  }

  MPH.saud2 = { open, close, enabled, get state() { return state; } };

  /* The button lives next to the real one so the two can be compared on the same screen. */
  function mount() {
    if (!enabled()) return;
    const r = MPH.route ? MPH.route() : null;
    const bar = document.querySelector('header.topbar');
    if (!bar || bar.querySelector('[data-act="saud2"]')) return;
    if (!r || r.section !== 'p') return;
    const b = document.createElement('button');
    b.className = 'btn btn-sm btn-primary';
    b.dataset.act = 'saud2';
    b.innerHTML = `${icon('sparkles')}<span>${esc(L('Saud (new)', 'سعود (الجديد)'))}</span>`;
    b.addEventListener('click', () => open(MPH.route().productionId));
    /* sit next to the existing assistant button so the two can be compared on one screen */
    const existing = bar.querySelector('[data-act="assistant"]');
    if (existing) existing.insertAdjacentElement('afterend', b); else bar.appendChild(b);
    if (MPH.icons) MPH.icons();
  }

  /* The app re-renders on a language switch, which is also the moment an open panel is in the wrong script
     and docked to the wrong edge — so redraw it from whatever it was showing. */
  document.addEventListener('mph:view', () => {
    mount();
    if (panel && !panel.hidden && state && showing) show(showing);
  });
  window.addEventListener('hashchange', () => setTimeout(mount, 60));
  setTimeout(mount, 400);
})();
