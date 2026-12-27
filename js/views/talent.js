/* A talent's profile page, reached at #t.<handle> — the shareable klaket.com/t/<handle> of the requirements.
 *
 * Every byte on this page comes from talent_public(handle), one security-definer function that does not select
 * phone or email at all. There is therefore no contact detail on this screen to leak, by design: §4.1 puts
 * contact behind an accepted booking, and the way to make that true is to never send it here in the first place.
 *
 * Ratings are listed per role rather than as one number. Someone can be a sought-after gaffer and a middling
 * key grip, and a single average hides both facts from the person deciding whether to hire them for one of them.
 */
(() => {
  const { esc } = MPH;
  const RATING_MIN = 3;
  const CRITERIA_MIN = 5;  // §review 78: four dimensions that agree at n=2 read as generated, not real

  const stars = (n) => `<span class="tp-stars" aria-hidden="true">${'★'.repeat(Math.round(Number(n) || 0))}${'☆'.repeat(5 - Math.round(Number(n) || 0))}</span>`;

  const embed = (url) => {
    const yt = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/.exec(url || '');
    if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
    const vm = /vimeo\.com\/(\d+)/.exec(url || '');
    if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
    return '';
  };

  /* §90: the dates they are not free, so a producer can see them without sending a request and waiting. Only
     the window and whether it is a hold or a booking — which job it is is nobody else's business. Shared by
     the calendar and the overflow list below it, so the two never disagree on what a kind is called. */
  const BLOCK = { booked: [{ en: 'Booked', ar: 'محجوز' }, 'is-booked'],
                  hold: [{ en: 'On hold', ar: 'مبدئي' }, 'is-hold'],
                  busy: [{ en: 'Unavailable', ar: 'غير متاح' }, 'is-busy'] };
  const blockLabel = (kind, ar) => ((BLOCK[kind] || BLOCK.busy)[0])[ar ? 'ar' : 'en'];
  const blockCls = (kind) => (BLOCK[kind] || BLOCK.busy)[1];

  const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June',
                      'July', 'August', 'September', 'October', 'November', 'December'];
  const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
                      'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  // Sunday first, which is the Saudi week — and in Arabic, single letters are the usual shorthand for it
  const WEEKDAY_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const WEEKDAY_AR = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];

  /* A small month calendar — booked, on hold, or free, one glance instead of doing the date arithmetic
   * against a list of ranges yourself. Opens on the month of the first listed block, or the current month
   * when nothing is blocked, because a shoot being planned today is almost always being planned for soon.
   *
   * Deliberately NOT given a left/right nav: one month is "small" per the sheet's own word, and a picker
   * with controls is a different, bigger component. A block that falls outside this one month still isn't
   * lost — it drops into the plain list underneath, same as it would have been before this existed.
   *
   * The grid carries no `dir` of its own. It inherits the page's — row order stays Sunday-first in the
   * markup, and RTL mirrors that visually (Sunday ends up on the right) the same way the rest of the page
   * already flips, rather than this component fighting it with a hardcoded direction.
   */
  function monthGrid(blocks, ar) {
    const today = MPH.today();
    const first = (blocks[0] || {}).from;
    const base = new Date(`${(first && first.length === 10 ? first : today)}T00:00:00`);
    const y = base.getFullYear(), mo = base.getMonth();
    const pad = (n) => String(n).padStart(2, '0');
    const iso = (day) => `${y}-${pad(mo + 1)}-${pad(day)}`;
    const daysInMonth = new Date(y, mo + 1, 0).getDate();
    const firstWeekday = new Date(y, mo, 1).getDay();   // 0 = Sunday
    const statusOf = (day) => {
      const d = iso(day);
      const hit = blocks.find((b) => d >= b.from && d <= (b.to || b.from));
      return hit ? hit.kind : null;
    };

    const pads = Array.from({ length: firstWeekday }, () => '<span class="tp-cal-pad" aria-hidden="true"></span>');
    const days = Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1, d = iso(day), kind = statusOf(day), isToday = d === today;
      const label = kind ? blockLabel(kind, ar) : (ar ? 'متاح' : 'Free');
      return `<span class="tp-cal-day${kind ? ` ${esc(blockCls(kind))}` : ' is-free'}${isToday ? ' is-today' : ''}"
        data-day="${esc(d)}" title="${esc(MPH.date(d, 'day'))} · ${esc(label)}">${day}</span>`;
    });

    const monthLabel = `${(ar ? MONTHS_AR : MONTHS_EN)[mo]} ${y}`;
    const weekdays = (ar ? WEEKDAY_AR : WEEKDAY_EN).map((w) => `<span>${esc(w)}</span>`).join('');

    const html = `<div class="tp-cal">
      <p class="tp-cal-month">${esc(monthLabel)}</p>
      <div class="tp-cal-grid tp-cal-wd" aria-hidden="true">${weekdays}</div>
      <div class="tp-cal-grid">${pads.join('')}${days.join('')}</div>
      <div class="tp-cal-legend">
        <span><i class="tp-cal-dot is-booked"></i>${esc(blockLabel('booked', ar))}</span>
        <span><i class="tp-cal-dot is-hold"></i>${esc(blockLabel('hold', ar))}</span>
        <span><i class="tp-cal-dot is-busy"></i>${esc(blockLabel('busy', ar))}</span>
        <span><i class="tp-cal-dot is-free"></i>${esc(ar ? 'متاح' : 'Free')}</span>
      </div>
    </div>`;
    // so the caller can tell which blocks this one month already pictures, and which still need the list below
    return { html, start: iso(1), end: iso(daysInMonth) };
  }

  /* §review 80: talent_credits.verified carries three real values — 'platform' (matched automatically
   * against a job actually run through Klaket), 'admin' (a Klaket team member checked a self-reported
   * claim) and 'peer' (a colleague confirmed it) — plus null, meaning nobody has checked it at all. The
   * first three are not the same KIND of check, and that distinction stays true below, but to the person
   * deciding whether to trust a credit they answer the same question: did Klaket confirm this, or is it
   * only what the person themselves said? That is one bit, not three, so the badge shows one of two
   * labels and the *how* moves into its title — real information, just no longer promoted to a label of
   * its own three ways over.
   */
  const VERIFIED_WHY = {
    platform: { en: 'Verified automatically — this matches a real job completed on Klaket.',
                ar: 'موثّق تلقائيًا — مطابق لعمل حقيقي أُنجز عبر كلاكيت.' },
    admin:    { en: 'Verified by a Klaket team member after checking it.',
                ar: 'تحقّق منه أحد فريق كلاكيت بعد مراجعته.' },
    peer:     { en: 'Confirmed by another professional who worked on it too.',
                ar: 'أكّده شخص آخر عمل في نفس المشروع.' },
  };
  const CREDIT_LEGEND = {
    en: 'Verified means Klaket confirmed this credit happened — automatically from a real job on the '
      + 'platform, or after a team member checked it. Self-reported means only the person has said so.',
    ar: 'موثّق يعني أن كلاكيت تحقّقت من هذا العمل — تلقائيًا من عمل حقيقي على المنصة، أو بعد مراجعة أحد '
      + 'فريق كلاكيت. ذاتي يعني أن الشخص هو من ذكره دون تحقق.',
  };

  function renderPage(ctx, d) {
    const ui = ctx.ui;
    const t = d.talent;
    if (!t) {
      return `<div class="page tp-page">${ui.empty('user-x', 'No profile here',
        'This profile may have been removed, or it is not public.',
        '<a class="btn btn-sm btn-outline" href="#marketplace">Back to the marketplace</a>')}</div>`;
    }
    const ar = MPH.state.lang === 'ar';
    const name = ar && t.name_ar ? t.name_ar : t.name_en;
    const bio = ar && t.bio_ar ? t.bio_ar : t.bio_en;
    const roles = t.roles || [];
    const primary = roles.find((r) => r.primary) || roles[0];
    const reel = (t.media || []).find((m) => m.kind === 'reel' && m.pinned) || (t.media || []).find((m) => m.kind === 'reel');
    const rated = (t.ratings || []).filter((r) => Number(r.count) >= RATING_MIN);

    // credits newest first, grouped by year, as §4.2 asks
    const byYear = new Map();
    (t.credits || []).forEach((c) => {
      const y = c.year || 0;
      if (!byYear.has(y)) byYear.set(y, []);
      byYear.get(y).push(c);
    });

    const head = `<header class="tp-head">
      <div class="tp-photo">${t.photo_path
        ? `<img src="${esc(ctx.api.talentPhotoUrl(t.photo_path))}" alt="${esc(name)}">`
        // the house monogram: two letters, and it skips Al / bin / abu so "Faisal Al-Harbi" reads FH
        : `<span class="tp-initial" style="--h:${MPH.hue(name || '')}">${esc(ui.initials(name))}</span>`}</div>
      <div class="tp-id">
        <h1 class="tp-name">${esc(name)}${t.verified ? `<span class="tp-tick" title="Verified by Klaket">${ui.icon('badge-check')}</span>` : ''}</h1>
        ${primary ? `<p class="tp-primary">${esc(ar ? primary.ar : primary.en)}</p>` : ''}
        <p class="tp-meta">
          ${t.city ? `${ui.icon('map-pin')}${esc(MPH.cities.label(t.city))}` : ''}
          ${t.travels ? `<span class="tp-dim">· ${esc(ar ? 'يسافر للعمل' : 'travels for work')}</span>` : ''}
          ${t.years_exp ? `<span class="tp-dim">· ${esc(MPH.yearsLabel(t.years_exp))}</span>` : ''}
        </p>
        ${roles.length > 1 ? `<div class="tp-roles">${roles.map((r) =>
          `<span class="tp-role-chip${r.primary ? ' on' : ''}">${esc(ar ? r.ar : r.en)}</span>`).join('')}</div>` : ''}
      </div>
      <div class="tp-act">
        ${t.day_rate
          ? `<p class="tp-money">${Number(t.day_rate).toLocaleString('en-US')} SAR<span class="tp-dim">/day</span></p>`
          /* §review 86: the same gap as the marketplace card — talent_public's day_rate is null whether
             nobody set one or it is set and kept private, so an empty line here read the same way: broken,
             not withheld. */
          : `<p class="tp-money tp-rate-ask">${esc(ar ? 'السعر عند الطلب' : 'Rate on request')}</p>`}
        ${/* Order matters here and I had it backwards first: the sample label is
             information, the button is an action. Checking the workspace first
             meant a freelancer browsing a sample profile saw neither, losing a
             label that 20261128170000 requires wherever a sample appears.
             So: say what it is, then decide whether to offer the button —
             request_booking raises unless the caller is an owner or producer,
             so without a house it could only fail. */
          t.origin === 'sample'
          /* request_booking refuses a sample outright, so offering the button
             was offering something that could only fail. Say what this is
             instead — 20261128170000 required the label and nothing showed it. */
          ? `<span class="tp-sample">${ui.icon('info')}${esc(ar ? 'ملف نموذجي — لا يمكن حجزه' : 'Sample profile — not bookable')}</span>`
          : !MPH.api.hasWorkspace(MPH.session)
            ? ''
            : `<button class="btn btn-primary" data-tp-book>${ui.icon('calendar-plus')}${esc(ar ? 'طلب حجز' : 'Request booking')}</button>`}
        ${/* §77: Share needs no schema and no backend — it hands back the address bar's own URL, which
              routes.js has already rewritten to the clean /t/<handle> form by the time this paints. Follow
              and Message are deliberately absent: there is no follow or message/conversation table anywhere
              in the migrations, so neither is a contained UI fix the way this one is. */''}
        <button class="btn btn-outline btn-sm" data-tp-share>${ui.icon('share-2')}${esc(ar ? 'مشاركة الملف الشخصي' : 'Share profile')}</button>
        ${t.can_contact
          ? `<button class="btn btn-outline btn-sm" data-tp-contact>${ui.icon('phone')}${esc(ar ? 'إظهار بيانات التواصل' : 'Show contact details')}</button>
             <div class="tp-contact" data-tp-contact-box hidden></div>`
          : `<p class="tp-contact-note">${ui.icon('lock')}${esc(ar ? 'تظهر بيانات التواصل بعد قبول الطلب.' : 'Contact details show once the booking is accepted.')}</p>`}
      </div>
    </header>`;

    /* §89: the bio was a bare, unheaded paragraph dropped between the header and the two-column layout —
       the same weight as a caption, not a section. Languages rode along in the one-line meta string as
       comma-separated text, indistinguishable from "travels for work". Giving both a proper panel, and the
       languages their own chips (the same shape §77's role chips already use), is the whole of what the
       sheet called achievable here: bio_en/bio_ar and languages already exist, nothing new had to be added.
       Skills and gear are NOT here on purpose — `skills` only exists for kind='cast', not crew, and there
       is no gear column anywhere in the schema; inventing either would be exactly the schema change this
       issue was told to stop and report instead of building. */
    const languages = t.languages || [];
    const aboutPane = (bio || languages.length) ? `<section class="panel tp-about">
      <h2 class="tp-h2">${esc(ar ? 'نبذة' : 'About')}</h2>
      ${bio ? `<p class="tp-bio" dir="auto">${esc(bio)}</p>` : ''}
      ${languages.length ? `<div class="tp-langs">${languages.map((l) =>
        `<span class="tp-lang-chip">${esc(MPH.langName(l))}</span>`).join('')}</div>` : ''}
    </section>` : '';

    const reelPane = reel ? `<section class="panel tp-reel">
      <div class="tp-frame">${embed(reel.url)
        ? `<iframe src="${esc(embed(reel.url))}" title="Showreel" loading="lazy" allowfullscreen
             referrerpolicy="strict-origin-when-cross-origin"
             allow="accelerometer; encrypted-media; picture-in-picture; fullscreen"></iframe>`
        : `<a href="${esc(reel.url)}" target="_blank" rel="noopener noreferrer">Watch the reel</a>`}</div>
    </section>` : '';

    const ratingPane = rated.length ? `<section class="panel tp-rates">
      <h2 class="tp-h2">${esc(ar ? 'التقييم' : 'Rating')}</h2>
      <p class="tp-note">${esc(ar ? 'التقييم لكل مهنة على حدة — فالعمل يختلف.' : 'Rated per role, because the job is a different job.')}</p>
      <ul class="tp-rate-list">${rated.map((r) => `<li>
        <span class="tp-rate-role">${esc(r.role || (ar ? 'إجمالي' : 'Overall'))}</span>
        ${stars(r.avg)}<b>${Number(r.avg).toFixed(1)}</b><span class="tp-dim">(${r.count})</span>
      </li>`).join('')}</ul>
    </section>` : `<section class="panel tp-rates">
      <h2 class="tp-h2">${esc(ar ? 'التقييم' : 'Rating')}</h2>
      <p class="tp-new-note">${esc(ar ? 'جديد على كلاكيت — لا توجد تقييمات كافية بعد.' : 'New on Klaket — not enough ratings yet to show a score.')}</p>
    </section>`;

    /* The five criteria, averaged. §4.4 collects them on every rating and the profile has shown one number
       since it was built — but "4.6 overall" is not something a producer can act on, whereas "communication
       4.9, reliability 4.2" tells them exactly what they are choosing between. Bars rather than more stars,
       because the point here is the comparison between the rows, not the absolute score of any one. */
    const C = t.criteria;
    // Below CRITERIA_MIN the four numbers are real averages, but of so few ratings that they read as
    // generated rather than earned — every seeded rating happens to write the same score into all five
    // columns, so two ratings produce four identical-looking bars. Hiding the breakdown until there is
    // enough of it to disagree with itself is the honest version of "real", not a cosmetic one. The
    // panel below is deliberately NOT `.tp-crit` — it is a placeholder, not the breakdown.
    const criteriaPane = C && C.n >= CRITERIA_MIN ? `<section class="panel tp-crit">
      <h2 class="tp-h2">${esc(ar ? 'تفصيل التقييم' : 'The breakdown')}</h2>
      <ul class="tp-crit-list">${[
        ['skill', ar ? 'المهارة' : 'Skill'],
        ['reliability', ar ? 'الالتزام والمواعيد' : 'Reliability'],
        ['communication', ar ? 'التواصل' : 'Communication'],
        ['teamwork', ar ? 'العمل ضمن فريق' : 'Teamwork'],
      ].filter(([k]) => C[k] != null).map(([k, label]) => `<li>
          <span class="tp-crit-l">${esc(label)}</span>
          <span class="tp-crit-bar"><i style="width:${(Number(C[k]) / 5 * 100).toFixed(0)}%"></i></span>
          <b class="num">${Number(C[k]).toFixed(1)}</b>
        </li>`).join('')}</ul>
      ${C.hire_again_pct != null ? `<p class="tp-crit-again">${ui.icon('rotate-ccw')}
        ${esc(ar ? `${C.hire_again_pct}% قالوا إنهم سيعملون معه مجددًا` : `${C.hire_again_pct}% would hire again`)}
        <span class="tp-dim">${esc(ar ? `من ${C.n} تقييم` : `from ${C.n} ${C.n === 1 ? 'rating' : 'ratings'}`)}</span></p>` : ''}
    </section>` : (C && C.n ? `<section class="panel tp-crit-soon">
      <h2 class="tp-h2">${esc(ar ? 'تفصيل التقييم' : 'The breakdown')}</h2>
      <p class="tp-new-note">${esc(ar
        ? `يظهر تفصيل التقييم بعد ${CRITERIA_MIN} تقييمات على الأقل — حاليًا ${C.n}.`
        : `The breakdown shows once there are at least ${CRITERIA_MIN} ratings to average — ${C.n} so far.`)}</p>
    </section>` : '');

    /* The dates they are not free, so a producer can see them without sending a request and waiting. Only
       the window and whether it is a hold or a booking — which job it is is nobody else's business.
       §90: "No dates blocked out. Ask about your dates." and, with data, a bare <ul> of ranges both made the
       panel read as an empty state whether or not it was one — neither ever drew a calendar. monthGrid does;
       whatever it could not fit on that one month (a block before or after it) still isn't lost, it drops
       into the plain list underneath exactly as every block used to render. */
    const blocks = (t.unavailable || []).slice(0, 8);
    const cal = monthGrid(blocks, ar);
    const overflow = blocks.filter((u) => u.to < cal.start || u.from > cal.end);
    const availPane = `<section class="panel tp-avail">
      <h2 class="tp-h2">${esc(ar ? 'التوفّر' : 'Availability')}</h2>
      ${cal.html}
      ${overflow.length ? `<ul class="tp-avail-list">${overflow.map((u) => `<li class="${esc(blockCls(u.kind))}">
          <span class="tp-avail-dot"></span>
          <span class="grow">${esc(MPH.date(u.from, 'day'))}${u.to && u.to !== u.from ? ` – ${esc(MPH.date(u.to, 'day'))}` : ''}</span>
          <span class="tp-dim">${esc(blockLabel(u.kind, ar))}</span></li>`).join('')}</ul>` : ''}
      <p class="tp-avail-note">${esc(ar ? 'الأيام غير المذكورة مفتوحة حسب علم كلاكيت.' : 'Dates not listed are open, as far as Klaket knows.')}</p>
    </section>`;

    /* The words, not just the number. Who wrote them is deliberately absent: §4.4 names the production only
       where that production allows it, and until that switch exists the honest line is the kind of job. */
    const reviewPane = (t.reviews || []).length ? `<section class="panel tp-reviews-pane">
      <h2 class="tp-h2">${esc(ar ? 'ما قالته شركات الإنتاج' : 'What production houses said')}</h2>
      <ul class="tp-reviews">${(t.reviews || []).slice(0, 8).map((r) => `<li>
        <div class="tp-rev-top">${stars(r.overall)}
          <span class="tp-dim">${esc(r.role || '')}${r.what ? ` · ${esc(r.what)}` : ''}${r.year ? ` · ${r.year}` : ''}</span>
          ${r.hire_again ? `<span class="tp-again">${ui.icon('rotate-ccw')}${esc(ar ? 'سيعملون معه مجددًا' : 'Would hire again')}</span>` : ''}</div>
        <p dir="auto">${esc(r.body)}</p>
        ${r.reply ? `<div class="tp-reply"><span class="tp-reply-who">${ui.icon('corner-down-right')}${esc(ar ? 'ردّه' : 'Their reply')}</span>
          <p dir="auto">${esc(r.reply)}</p></div>`
        /* The right of reply, §4.4: once, by the person reviewed, and it cannot be taken back. A review
           system the subject cannot answer is one people stop trusting — and one they could rewrite
           whenever a producer complained would be worth nothing to the reader. */
        : (t.is_me ? `<button class="btn btn-xs btn-outline tp-reply-btn" data-reply="${esc(r.id)}">
            ${ui.icon('corner-down-right')}${esc(ar ? 'ردّ مرة واحدة' : 'Reply once')}</button>` : '')}
      </li>`).join('')}</ul>
      ${t.is_me ? `<p class="tp-dim tiny">${esc(ar ? 'يمكنك الرد مرة واحدة على كل تقييم، ولا يمكن تغيير الرد بعد نشره.' : 'You can reply once to each review. A reply cannot be changed afterwards.')}</p>` : ''}
    </section>` : '';

    const creditPane = `<section class="panel tp-credits">
      <h2 class="tp-h2">${esc(ar ? 'الأعمال' : 'Credits')}
        <button type="button" class="tp-legend-ic" tabindex="0"
          title="${esc(ar ? CREDIT_LEGEND.ar : CREDIT_LEGEND.en)}"
          aria-label="${esc(ar ? 'ماذا يعني موثّق وذاتي' : 'What Verified and Self-reported mean')}">${ui.icon('info')}</button>
      </h2>
      ${/* Within a year the credits came out in whatever order the rows arrived,
           so 2026 read demo 2, 3, 4, 1, 10. talent_credits has a `sort` column
           for exactly this and nothing used it; created_at breaks the tie so
           the order is stable between loads rather than merely different. */
        [...byYear.values()].forEach((cs) => cs.sort((a, b) =>
          (Number(b.sort) || 0) - (Number(a.sort) || 0)
          || String(b.created_at || '').localeCompare(String(a.created_at || ''))
          || String(a.title_en || '').localeCompare(String(b.title_en || '')))), ''}
      ${byYear.size ? [...byYear.keys()].sort((a, b) => b - a).map((y) => `
        <div class="tp-year"><h3>${y || (ar ? 'غير مؤرخ' : 'Undated')}</h3>
          <ul>${byYear.get(y).map((c) => `<li class="tp-credit">
            <div class="grow">
              ${/* §88: linked to the production it actually happened on wherever talent_public sent a
                    production_id — which, since the migration, is only when THIS viewer could open that
                    production anyway (the same is_org_member/is_client test productions_read itself runs).
                    Everyone else — every signed-out visitor, every producer from an unrelated house — still
                    gets exactly the plain text they got before. A link that 404s or lands on a page RLS then
                    empties is worse than the plain text it would replace. Company stays text regardless:
                    there is no public company/organisation page anywhere in the app to link it to. */''}
              <b>${c.production_id
                ? `<a href="#p.${esc(c.production_id)}">${esc(ar && c.title_ar ? c.title_ar : c.title_en)}</a>`
                : esc(ar && c.title_ar ? c.title_ar : c.title_en)}</b>
              ${c.type ? `<span class="tp-dim"> · ${esc(c.type)}</span>` : ''}
              <div class="tp-credit-sub">
                ${esc(c.role || '')}${c.as_credited && c.as_credited !== c.role ? ` <span class="tp-dim">(as ${esc(c.as_credited)})</span>` : ''}
                ${c.character ? ` <span class="tp-dim">· ${esc(c.character)}</span>` : ''}
                ${c.company ? ` <span class="tp-dim">· ${esc(c.company)}</span>` : ''}
                ${c.director ? ` <span class="tp-dim">· dir. ${esc(c.director)}</span>` : ''}
              </div>
            </div>
            ${c.verified
              ? `<span class="tp-verified" title="${esc((VERIFIED_WHY[c.verified] || {})[ar ? 'ar' : 'en'] || (ar ? 'موثّق' : 'Verified'))}">${ui.icon('circle-check')}${esc(ar ? 'موثّق' : 'Verified')}</span>`
              : `<span class="tp-selfreported" title="${esc(ar ? 'لم تتحقق منه كلاكيت — وهو ما ذكره الشخص نفسه.' : 'Not checked by Klaket — only what the person themselves said.')}">${esc(ar ? 'ذاتي' : 'Self-reported')}</span>`}
          </li>`).join('')}</ul>
        </div>`).join('')
        : `<p class="tp-note">${esc(ar ? 'لا توجد أعمال مضافة بعد.' : 'No credits yet.')}</p>`}
    </section>`;

    const castPane = (t.kind === 'cast' && t.cast_attrs && Object.keys(t.cast_attrs).length)
      ? `<section class="panel tp-cast">
          <h2 class="tp-h2">${esc(ar ? 'بيانات التمثيل' : 'Casting')}</h2>
          <dl class="tp-dl">
            ${t.cast_attrs.age_min ? `<dt>${esc(ar ? 'العمر' : 'Plays age')}</dt><dd>${t.cast_attrs.age_min}–${t.cast_attrs.age_max}</dd>` : ''}
            ${t.cast_attrs.height_cm ? `<dt>${esc(ar ? 'الطول' : 'Height')}</dt><dd>${t.cast_attrs.height_cm} cm</dd>` : ''}
            ${(t.cast_attrs.dialects || []).length ? `<dt>${esc(ar ? 'اللهجات' : 'Dialects')}</dt><dd>${esc(t.cast_attrs.dialects.join(', '))}</dd>` : ''}
            ${(t.cast_attrs.skills || []).length ? `<dt>${esc(ar ? 'مهارات' : 'Skills')}</dt><dd>${esc(t.cast_attrs.skills.join(', '))}</dd>` : ''}
            ${(t.cast_attrs.looks || []).length ? `<dt>${esc(ar ? 'المظهر' : 'Look')}</dt><dd>${esc(t.cast_attrs.looks.join(', '))}</dd>` : ''}
          </dl>
        </section>` : '';

    /* §77: "worked together" — needs no new data either. Two credits sharing a production_id are two
       people who were actually on that job, which talent_credit_sync has been writing for every platform
       credit since it was built. worked_with is already filtered to profiles this viewer could see on
       their own (public, or houses-visible to a signed-in org member), so every entry here is a safe link
       to an ordinary profile page — unlike a production link, a profile link's own "No profile here" state
       is a soft landing, not a dead end, if visibility ever disagrees between the two requests. */
    const coworkPane = (t.worked_with || []).length ? `<section class="panel tp-cowork">
      <h2 class="tp-h2">${esc(ar ? 'عمل معهم' : 'Worked together')}</h2>
      <ul class="tp-cowork-list">${t.worked_with.map((w) => {
        const wn = ar && w.name_ar ? w.name_ar : w.name_en;
        return `<li><a href="#t.${esc(w.handle)}">
          <span class="tp-cowork-ph">${w.photo_path
            ? `<img src="${esc(ctx.api.talentPhotoUrl(w.photo_path))}" alt="${esc(wn)}">`
            : `<span class="tp-initial tp-initial-sm" style="--h:${MPH.hue(wn || '')}">${esc(ui.initials(wn))}</span>`}</span>
          <span class="tp-cowork-name">${esc(wn)}</span>
        </a></li>`;
      }).join('')}</ul>
    </section>` : '';

    return `<div class="page tp-page">
      <a class="tp-back" href="#marketplace">${ui.icon('arrow-left')}${esc(ar ? 'السوق' : 'Marketplace')}</a>
      ${head}
      <div class="tp-cols">
        <div class="tp-main">${aboutPane}${reelPane}${reviewPane}${creditPane}</div>
        ${/* availability sits high in the side column: it is the question that decides whether the rest of
              the page is worth reading, and the column below the rating card was empty space */''}
        <div class="tp-side">${ratingPane}${criteriaPane}${availPane}${castPane}${coworkPane}</div>
      </div>
    </div>`;
  }

  /* Asking someone to work on a production.
   *
   * The rate's UNIT follows how this talent is actually paid, not a dropdown — but issue 83: it cannot come
   * from the role's `line` alone. The sample data marks every department head (DP, Production Designer,
   * Editor, Producer) "above the line" → flat fee, yet every one of them also carries a day_rate shown
   * everywhere else on their own profile as a day rate; a real talent's `line` is no more trustworthy than
   * that. So a day rate on the profile wins regardless of `line` — "above the line" only falls back to flat
   * fee where there is no day rate to go by. The producer can still ask for a flat fee instead (the toggle
   * below); choosing it sends rate_unit='flat' rather than guessing it server-side from the role either. */
  function openBooking(ctx, d) {
    const ui = ctx.ui;
    const t = d.talent;
    const prods = d.productions || [];
    if (!prods.length) {
      ctx.toast('Only a production house can send a booking request, and it needs a production to book for.', 'info');
      return;
    }
    const roles = (t.roles || []);
    const dayByDefault = (i) => !!t.day_rate || !(roles[i] && roles[i].line === 'above');
    let flat = false; // the producer's own override: "use a flat fee instead"
    const isDay = (i) => dayByDefault(i) && !flat;
    const daysBetween = (from, to) => {
      if (!from || !to) return null;
      const n = Math.round((new Date(to) - new Date(from)) / 86400000) + 1;
      return n > 0 ? n : null;
    };

    const el = ctx.modal(ctx.frame({
      title: `Ask ${MPH.esc(t.name_en)} to work with you`,
      sub: 'They see the production, the dates and the offer. Your contact details stay private until they accept.',
      body: `<div class="stack" data-bk>
        <label class="field"><span>Production</span>
          <select data-bk-prod>${prods.map((p) => `<option value="${MPH.esc(p.id)}">${MPH.esc(p.title)}</option>`).join('')}</select></label>
        <label class="field"><span>Role</span>
          <select data-bk-role>${roles.map((r, i) => `<option value="${i}">${MPH.esc(r.en)}</option>`).join('')}</select></label>
        <div class="row gap">
          <label class="field grow"><span>From</span><input type="date" data-bk-from></label>
          <label class="field grow"><span>To</span><input type="date" data-bk-to></label>
        </div>
        <div data-bk-clash-slot></div>
        <label class="field"><span>Where</span><input type="text" data-bk-where placeholder="Riyadh" dir="auto"></label>
        <div class="stack tight" data-bk-rate-area></div>
        <label class="field"><span>Message</span>
          <textarea data-bk-msg rows="3" dir="auto" placeholder="What the job is, and anything they should know."></textarea></label>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>Cancel</button>
             <button class="btn btn-primary" data-bk-send>${ui.icon('send')}Send the request</button>`,
    }));

    const roleIdx = () => Number((el.querySelector('[data-bk-role]') || {}).value) || 0;
    const area = el.querySelector('[data-bk-rate-area]');

    // the rate field itself: a day rate with an auto total, or a flat fee, with a way to flip between them
    const paintRate = () => {
      const day = isDay(roleIdx());
      area.innerHTML = day
        ? `<label class="field"><span><span data-bk-unit>day rate</span> (SAR, optional)</span>
             <input type="number" data-bk-rate min="0" step="100" placeholder="${t.day_rate || ''}"></label>
           <p class="tiny muted" data-bk-total></p>
           <button type="button" class="btn btn-xs btn-ghost" data-bk-flip>${ui.icon('arrow-left-right')}Use a flat fee instead</button>`
        : `<label class="field"><span><span data-bk-unit>flat fee</span> (SAR, optional)</span>
             <input type="number" data-bk-rate min="0" step="100" placeholder="${t.day_rate || ''}"></label>
           ${dayByDefault(roleIdx()) ? `<button type="button" class="btn btn-xs btn-ghost" data-bk-flip>${ui.icon('arrow-left-right')}Use a day rate instead</button>` : ''}`;
      MPH.icons();
      paintTotal();
    };
    /* Review row 94. The person can still accept a clashing job — that is the agreed policy — but the
       producer should not be the last to know. These are the blocks talent_public() already hands us, so this
       costs no extra call and no new permission. Which job a 'booked' block belongs to is deliberately not
       published, so it is described, not named. */
    const paintClash = () => {
      const slot = el.querySelector('[data-bk-clash-slot]');
      if (!slot) return;
      const from = (el.querySelector('[data-bk-from]') || {}).value;
      const to = (el.querySelector('[data-bk-to]') || {}).value;
      slot.innerHTML = '';
      if (!from || !to || to < from) return;
      const hit = (t.unavailable || []).filter((u) => u.from <= to && u.to >= from);
      if (!hit.length) return;
      const booked = hit.filter((u) => u.kind === 'booked').length;
      const when = hit.map((u) => u.from === u.to ? MPH.date(u.from, 'short')
                                                  : `${MPH.date(u.from, 'short')}–${MPH.date(u.to, 'short')}`).join(', ');
      slot.innerHTML = `<p class="bk-clash">${ui.icon('triangle-alert')}<span>${MPH.esc(t.name_en || 'They')} is not free on <b>${MPH.esc(when)}</b>`
        + (booked ? ' — booked on another job.' : ' — time they have blocked out.')
        + ` You can still ask, and they will see the clash before they answer.</span></p>`;
      MPH.icons();
    };
    const paintTotal = () => {
      const totalEl = el.querySelector('[data-bk-total]');
      if (!totalEl) return;
      const rate = Number((el.querySelector('[data-bk-rate]') || {}).value) || 0;
      const n = daysBetween((el.querySelector('[data-bk-from]') || {}).value, (el.querySelector('[data-bk-to]') || {}).value);
      totalEl.textContent = !rate ? ''
        : n ? `${rate.toLocaleString('en-US')} × ${n} ${n === 1 ? 'day' : 'days'} = ${(rate * n).toLocaleString('en-US')} SAR total`
        : 'Set both dates to total it.';
    };
    paintRate();

    el.addEventListener('change', (e) => {
      if (e.target.closest('[data-bk-role]')) { paintRate(); return; }
      if (e.target.matches('[data-bk-rate], [data-bk-from], [data-bk-to]')) { paintTotal(); paintClash(); }
    });
    el.addEventListener('input', (e) => { if (e.target.matches('[data-bk-rate], [data-bk-from], [data-bk-to]')) { paintTotal(); paintClash(); } });
    el.addEventListener('click', (e) => { if (e.target.closest('[data-bk-flip]')) { flat = !flat; paintRate(); } });

    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-bk-send]');
      if (!b) return;
      const val = (sel) => (el.querySelector(sel) || {}).value || '';
      b.disabled = true;
      try {
        const idx = roleIdx();
        ctx.api.must(await ctx.sb.rpc('request_booking', {
          p_talent: t.id,
          p_production: val('[data-bk-prod]'),
          p_role: (roles[idx] || {}).id || null,
          p_starts: val('[data-bk-from]') || null,
          p_ends: val('[data-bk-to]') || null,
          p_location: val('[data-bk-where]') || null,
          p_rate: val('[data-bk-rate]') ? Number(val('[data-bk-rate]')) : null,
          p_message: val('[data-bk-msg]') || null,
          p_rate_unit: isDay(idx) ? 'day' : 'flat',
        }));
        ctx.closeOverlay();
        ctx.toast(`Asked ${t.name_en}. You'll hear back here.`, 'ok');
      } catch (ex) { b.disabled = false; ctx.toastError(ex); }
    });
  }

  MPH.view('t', {
    async load(ctx) {
    /* The city list before anything renders: a card holds a code, and the name
       it shows comes from here. Without it the page prints "riyadh" at people.
       One query, 21 rows, resolved once per page load. */
    await MPH.cities.load();
      const handle = (ctx.route.params || [])[0] || '';
      const { data, error } = await ctx.sb.rpc('talent_public', { p_handle: handle });
      if (error) throw new Error(error.message);
      // the productions this user could book them for; absent for a visitor who is not in an org
      const mine = await ctx.sb.from('productions').select('id,title,shoot_start,shoot_end').order('created_at', { ascending: false }).limit(40);
      return { talent: data || null, productions: mine.data || [] };
    },

    render(ctx, d) {
      /* The breadcrumb needs a name and the router only has a handle, so the
         view publishes it. Written before the shell is next drawn, and pushed
         into the crumb directly too, because on this load the chrome was built
         before the profile arrived. */
      const tl = d && d.talent;   // talent_public returns the profile flat, not wrapped
      MPH.talentCrumb = tl ? ((MPH.state.lang === 'ar' && tl.name_ar) || tl.name_en || '') : '';
      const slot = document.querySelector('[data-crumb-talent]');
      if (slot && MPH.talentCrumb) slot.textContent = MPH.talentCrumb;
      return renderPage(ctx, d);
    },

    mount(root, ctx, d) {
      root.addEventListener('submit', async (e) => {
        const f = e.target.closest('[data-reply-form]');
        if (!f) return;
        e.preventDefault();
        const ar = MPH.state.lang === 'ar';
        const body = String(new FormData(f).get('body') || '').trim();
        if (!body) return;
        const btn = f.querySelector('[type="submit"]');
        if (btn) btn.disabled = true;
        try {
          ctx.api.must(await ctx.sb.rpc('reply_to_review', { p_rating: f.dataset.replyForm, p_text: body }));
          const fresh = await MPH.views.t.load(ctx);
          d.talent = fresh.talent;
          root.innerHTML = MPH.views.t.render(ctx, d); MPH.icons();
          ctx.toast(ar ? 'نُشر ردّك' : 'Your reply is posted', 'corner-down-right');
        } catch (ex) { if (btn) btn.disabled = false; ctx.toastError(ex); }
      });

      root.addEventListener('click', async (e) => {
        if (e.target.closest('[data-tp-book]')) return void openBooking(ctx, d);

        /* §77: Share — no schema, no backend, just the browser's own native sheet where there is one, and
           a clipboard copy where there isn't. The address bar already carries the clean /t/<handle> URL by
           the time this is clickable (routes.js rewrites it before the page ever paints), so there is
           nothing to build to know what to share. */
        const sh = e.target.closest('[data-tp-share]');
        if (sh) {
          const ar = MPH.state.lang === 'ar';
          const url = location.href;
          if (navigator.share) {
            navigator.share({ title: d.talent.name_en, url }).catch(() => {}); // cancelling isn't an error
          } else if (navigator.clipboard && navigator.clipboard.writeText) {
            try {
              await navigator.clipboard.writeText(url);
              ctx.toast(ar ? 'تم نسخ رابط الملف الشخصي' : 'Profile link copied', 'link');
            } catch (ex) { ctx.toastError(ex); }
          }
          return;
        }

        const rb = e.target.closest('[data-reply]');
        if (rb) {
          const ar = MPH.state.lang === 'ar';
          const row = rb.closest('li');
          if (row.querySelector('.tp-reply-form')) return;
          rb.hidden = true;
          /* Written in place, under the review it answers, and warned about before it is sent — this is
             the one reply they get and it cannot be edited afterwards. */
          row.insertAdjacentHTML('beforeend', `<form class="tp-reply-form" data-reply-form="${rb.dataset.reply}">
            <textarea name="body" dir="auto" rows="3" maxlength="1200"
              placeholder="${ar ? 'ردّك على هذا التقييم. لا يمكن تغييره بعد النشر.' : 'Your reply to this review. It cannot be changed once posted.'}"></textarea>
            <div class="row gap">
              <button type="submit" class="btn btn-xs btn-primary">${ctx.ui.icon('send')}${ar ? 'انشر الرد' : 'Post reply'}</button>
              <button type="button" class="btn btn-xs btn-ghost" data-reply-cancel>${ar ? 'إلغاء' : 'Cancel'}</button>
            </div></form>`);
          MPH.icons();
          const ta = row.querySelector('textarea'); if (ta) ta.focus();
          return;
        }
        const rc = e.target.closest('[data-reply-cancel]');
        if (rc) {
          const row = rc.closest('li');
          row.querySelector('.tp-reply-form').remove();
          const btn = row.querySelector('[data-reply]'); if (btn) btn.hidden = false;
          return;
        }

        const cb = e.target.closest('[data-tp-contact]');
        if (cb) {
          const box = root.querySelector('[data-tp-contact-box]');
          cb.disabled = true;
          try {
            // the number never rides along with the profile: it is asked for, and the database decides
            const c = ctx.api.must(await ctx.sb.rpc('claim_contact', { p_talent: d.talent.id }));
            box.hidden = false;
            box.innerHTML = `${c.phone ? `<a href="tel:${MPH.esc(c.phone)}">${ctx.ui.icon('phone')}${MPH.esc(c.phone)}</a>` : ''}
              ${c.email ? `<a href="mailto:${MPH.esc(c.email)}">${ctx.ui.icon('mail')}${MPH.esc(c.email)}</a>` : ''}
              ${!c.phone && !c.email ? '<span class="tp-dim">They have not added contact details yet.</span>' : ''}`;
            cb.remove();
            if (MPH.icons) MPH.icons();
          } catch (ex) { cb.disabled = false; ctx.toastError(ex); }
        }
      });
    },
  });
})();
