/* The talent's own side of the marketplace, at #me.
 *
 * Without this the marketplace has no supply: there was no way to become talent, and a booking request could
 * be sent but never answered, so the loop the whole feature exists for dead-ended at the moment it was meant
 * to pay off. This is where somebody creates their profile, says what they do, lists what they have worked on,
 * and answers the houses asking for them.
 *
 * It is also the one screen reached by someone who belongs to no production house, which is why app.js lets
 * #me past the "set up a workspace" gate: a gaffer signing up is not starting a company.
 */
(() => {
  const { esc } = MPH;
  /* This screen belongs to the person being booked, not to the house booking them, and that person is far
     more likely to read Arabic than any producer is. It was the only screen in the marketplace with no
     Arabic at all, apart from four field labels somebody had hard-coded in Arabic beside English ones, so
     half of it addressed a Saudi gaffer in a language the rest of it assumed they did not read. */
  const tx = (x) => MPH.t(x);                 // dictionary lookup; `t` is the talent on this screen
  const T = (en, ar) => MPH.T(en, ar);
  const arabic = () => MPH.state.lang === 'ar';
  /* A role carries both spellings; show the one being read, fall back to the other rather than to nothing. */
  const roleName = (r) => (r ? ((arabic() ? (r.ar || r.en) : (r.en || r.ar)) || '') : '');
  const primaryRoleName = (t) => roleName((t.roles || []).find((r) => r.primary));

  /* The first value in each row is stored; the rest is only ever shown. */
  const KIND = [['crew', 'Crew', 'طاقم'], ['cast', 'Cast', 'تمثيل']];
  const VIS = [
    ['public', 'Public', 'Anyone can find you, including a producer who has no Klaket account.',
      'عام', 'أي أحد يقدر يلقاك، حتى منتج ما عنده حساب في كلاكيت.'],
    ['houses', 'Production houses only', 'Only signed-in production houses can find you.',
      'شركات الإنتاج فقط', 'شركات الإنتاج المسجّلة فقط تقدر تلقاك.'],
    ['hidden', 'Hidden', 'Nobody can find you. Your profile stays, but it is not listed.',
      'مخفي', 'لا أحد يقدر يلقاك. ملفك يبقى، لكنه غير مدرج.'],
  ];
  /* The public join flow's handover (docs/site/sections/join-flow.js writes it;
     app.js reads the production half of it in onboarding). A freelancer never
     passes through onboarding — #me is exempt from that gate — so this view is
     the only place their answers can land. */
  const JOIN_KEY = 'klaket.join';
  function joinRate() {
    try {
      const j = JSON.parse(localStorage.getItem(JOIN_KEY) || 'null');
      const n = j && j.type === 'talent' ? Number(String(j.rate).replace(/[^\d]/g, '')) : 0;
      return Number.isFinite(n) && n > 0 ? n : null;
    } catch (e) { return null; }
  }
  function clearJoin() {
    try { localStorage.removeItem(JOIN_KEY); } catch (e) { /* storage off */ }
  }

  /* The days they marked on the public flow's calendar.
     ------------------------------------------------------------------
     It collects single dates; talent_unavailable stores inclusive ranges,
     because that is what a shoot is — "I am out the 4th to the 11th" is one
     fact, not eight. So consecutive days are collapsed into runs on the way
     in, which also keeps a month of blocked dates from becoming thirty rows. */
  function joinBusyRuns() {
    let days = [];
    try {
      const j = JSON.parse(localStorage.getItem(JOIN_KEY) || 'null');
      if (j && j.type === 'talent' && Array.isArray(j.busy)) days = j.busy.slice().sort();
    } catch (e) { return []; }
    const runs = [];
    const DAY = 86400000;
    days.forEach((d) => {
      const last = runs[runs.length - 1];
      if (last && new Date(d) - new Date(last.ends_on) === DAY) last.ends_on = d;
      else runs.push({ starts_on: d, ends_on: d });
    });
    return runs;
  }

  function joinShowRate() {
    try {
      const j = JSON.parse(localStorage.getItem(JOIN_KEY) || 'null');
      return !!(j && j.type === 'talent' && j.showRate);
    } catch (e) { return false; }
  }

  const PROJECT_TYPES = ['TVC', 'Film', 'Series', 'Documentary', 'Music video', 'Social', 'Live', 'Corporate'];
  const PROJECT_TYPES_AR = { TVC: 'إعلان', Film: 'فيلم', Series: 'مسلسل', Documentary: 'وثائقي',
    'Music video': 'فيديو كليب', Social: 'سوشال', Live: 'بث مباشر', Corporate: 'مؤسسي' };

  const slug = (s) => String(s || '').toLowerCase().normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 38);

  /* What is still missing, in the order it is worth doing. A marketplace profile with no reel and no credits
     does not get booked, so this says so plainly rather than leaving someone to guess. */
  /* Exported because Home shows the same checklist. Two copies would drift the
     moment somebody adds a seventh thing worth having on a profile. */
  MPH.talentStrength = (t) => strength(t);

  function strength(t) {
    const want = [
      [T('a photo', 'صورة'), !!t.photo_path],
      [T('what you do', 'مهنتك'), (t.roles || []).length > 0],
      [T('your city', 'مدينتك'), !!t.city_code],
      [T('a short bio', 'نبذة قصيرة'), !!(t.bio_en || t.bio_ar)],
      [T('three credits', 'ثلاثة أعمال'), (t.credits || []).length >= 3],
      [T('a showreel', 'ريل'), (t.media || []).some((m) => m.kind === 'reel')],
    ];
    const done = want.filter(([, ok]) => ok).length;
    /* `items` carries which section each line belongs to, so the section list can
       show a dot per section and clicking a missing one can scroll to the place
       that fixes it. `missing` and `pct` are unchanged — the rail, Home and the
       marketplace card all read those and must not shift under them. */
    const SECTION = { 0: 'basics', 1: 'craft', 2: 'basics', 3: 'about', 4: 'credits', 5: 'reel' };
    return {
      pct: Math.round((done / want.length) * 100),
      missing: want.filter(([, ok]) => !ok).map(([w]) => w),
      done,
      total: want.length,
      items: want.map(([label, ok], i) => ({ label, ok, section: SECTION[i] })),
    };
  }

  /* The three answers to "who can find me", in one place. The column already
     exists on talent_profiles; this only gives it words and an icon so the pill
     and the menu cannot drift apart. */
  const VIS_ICON = { public: 'globe', houses: 'building-2', hidden: 'eye-off' };
  const VIS_LABEL = (v) => ({
    public: T('Public', 'عام'),
    houses: T('Production houses only', 'شركات الإنتاج فقط'),
    hidden: T('Hidden', 'مخفي'),
  }[v] || T('Public', 'عام'));
  const VIS_NOTE = (v) => ({
    public: T('Anyone can find your profile.', 'أي أحد يقدر يلقى ملفك.'),
    houses: T('Only signed-in production houses can find you.', 'شركات الإنتاج المسجّلة فقط تقدر تلقاك.'),
    hidden: T('Nobody can find you. Your bookings still work.', 'ما أحد يقدر يلقاك. حجوزاتك تستمر.'),
  }[v] || '');

  /* The card a producer actually sees, beside the form that makes it.
   *
   * The join form already showed one of these while you filled it in; the editor
   * showed nothing, so the only way to know what your profile looked like was to
   * open your own public page and come back. Same card shape as the join form's
   * preview, fed from the saved row — autosave means the row and the screen are
   * never far apart, so it does not need its own copy of the field values.
   *
   * Phone and email are deliberately absent, and the note says so: talent_search
   * and talent_public never select them, and the first question anyone asks about
   * a public profile is whether their number is on it. */
  function asideCard(ctx, t) {
    const ui = ctx.ui;
    const ar = MPH.state.lang === 'ar';
    const name = (ar ? (t.name_ar || t.name_en) : (t.name_en || t.name_ar)) || T('Your name', 'اسمك');
    const initials = String(name).trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
    const city = t.city_code
      ? (t.city_code === MPH.cities.otherCode() ? (t.other_city || '') : MPH.cities.label(t.city_code))
      : '';
    const link = `${location.origin}${location.pathname}#t.${t.handle}`;
    return `<aside class="tm-aside">
      <div class="tm-aside-inner">
        <p class="tm-pv-cap">${esc(T('How producers will see you', 'كيف يشوفك المنتجون'))}</p>
        <article class="mk-card tm-pv-card">
          <div class="mk-shot">${t.photo_path
            ? `<img src="${esc(ctx.api.talentPhotoUrl ? ctx.api.talentPhotoUrl(t.photo_path) : t.photo_path)}" alt="">`
            : `<span class="mk-initials">${esc(initials || '—')}</span>`}</div>
          <div class="mk-body">
            <div class="mk-who"><h3 class="mk-name"><span class="mk-name-t" dir="auto">${esc(name)}</span></h3></div>
            <p class="mk-role">${esc(primaryRoleName(t) || T('Your craft', 'مهنتك'))}</p>
            <p class="mk-meta">
              ${city ? `${ui.icon('map-pin')}${esc(city)}` : `<span class="mk-dim">${esc(T('Your city', 'مدينتك'))}</span>`}
              ${t.years_exp ? `<span class="mk-dim">· ${esc(MPH.yearsLabel(Number(t.years_exp)))}</span>` : ''}
            </p>
            <p class="mk-rate">${t.show_rate && t.day_rate
              ? `<b>${esc(money(t.day_rate))} SAR</b><span class="mk-dim">${esc(T(' / day', ' / يوم'))}</span>`
              : `<span class="mk-dim">${esc(T('Rate on request', 'السعر عند الطلب'))}</span>`}</p>
          </div>
        </article>
        <div class="tm-link">
          <input type="text" readonly value="${esc(link)}" data-tm-link aria-label="${esc(T('Your public link', 'رابطك العام'))}">
          <button type="button" class="btn btn-sm btn-outline" data-tm-copy>${ui.icon('copy')}${esc(T('Copy', 'نسخ'))}</button>
        </div>
        <p class="tm-aside-note">${ui.icon('lock')}${esc(T('Your phone and email are never on this card.',
          'رقمك وإيميلك ما يظهرون على هذي البطاقة أبدًا.'))}</p>
      </div>
    </aside>`;
  }

  /* The languages actually spoken on Saudi sets, in the order you meet them.
     Codes, not names, because talent_search filters on the code and a typed
     name would split one language into several — the same fault the city list
     was built to fix. "Other" is deliberately absent: an unmatched code here
     would be invisible to the filter, which is worse than not offering it. */
  const LANGS = [
    ['ar', 'Arabic', 'العربية'],
    ['en', 'English', 'الإنجليزية'],
    ['fr', 'French', 'الفرنسية'],
    ['ur', 'Urdu', 'الأردية'],
    ['hi', 'Hindi', 'الهندية'],
    ['tl', 'Tagalog', 'التغالوغية'],
  ];

  const stars = (n) => `<span class="tm-stars">${'★'.repeat(Math.round(Number(n) || 0))}${'☆'.repeat(5 - Math.round(Number(n) || 0))}</span>`;
  const money = (n) => Number(n).toLocaleString('en-US');   // one numeral set across the app, see MPH.sar

  /* ---------------------------------------------------------------- creating a profile */
  function joinPage(ctx, d) {
    const ui = ctx.ui;
    const roles = (d.facets.roles || []);
    const depts = [...new Set(roles.map((r) => r.dept))];
    return `<div class="page tm-page">
      ${ui.pageHead({ eyebrow: 'Klaket', title: T('Join as crew or cast', 'سجّل كطاقم أو ممثل'),
        sub: T('A profile production houses can find, with your credits and your reel. Free, and yours to hide at any time.',
               'ملف تلقاه شركات الإنتاج، فيه أعمالك والريل حقك. مجاني، وتقدر تخفيه متى ما تبي.') })}
      <div class="tm-join-wrap">
      <section class="panel tm-join">
        <div class="stack">
          <div class="row gap wrap">
            <label class="field grow"><span>${T('Your name in English', 'اسمك بالإنجليزية')}</span>
              <input type="text" data-j="name_en" placeholder="${esc(T('As it appears on a call sheet', 'كما يظهر في ورقة النداء'))}" dir="auto"></label>
            <label class="field grow"><span>${T('بالعربية (optional)', 'اسمك بالعربية')}</span>
              <input type="text" data-j="name_ar" placeholder="${esc(T('Optional', 'اختياري'))}" dir="rtl"></label>
          </div>
          <div class="field"><span>${T('Are you crew or cast?', 'أنت من الطاقم أو ممثل؟')}</span>
            <div class="tm-chips" data-j-kind>
              ${KIND.map(([v, l, lAr], i) => `<button type="button" class="tm-chip${i === 0 ? ' on' : ''}" data-v="${v}">${esc(T(l, lAr))}</button>`).join('')}
            </div>
          </div>
          <label class="field"><span>${T('Your link on Klaket', 'رابطك في كلاكيت')}</span>
            <div class="tm-handle"><span class="tm-handle-pre">klaket.ai/t/</span>
              <input type="text" data-j="handle" placeholder="${esc(T('made from your name', 'يُشتق من اسمك'))}" autocomplete="off"></div>
            <small class="tm-hint" data-j-handle-note>${T('Letters, numbers and dashes. This is the link you share.', 'حروف وأرقام وشرطات. هذا هو الرابط اللي تشاركه.')}</small></label>
          <div class="field"><span data-j-craft-label>${T('What do you do? Pick your main craft first.', 'وش تشتغل؟ اختر مهنتك الأساسية أول.')}</span>
            <select class="tm-sel" data-j-dept>
              <option value="">${T('Choose a department', 'اختر قسمًا')}</option>
              ${depts.map((x) => `<option value="${esc(x)}">${esc(tx(x))}</option>`).join('')}
            </select>
            <div class="tm-roles" data-j-roles><small class="tm-hint">${T('Choose a department to see its roles.', 'اختر قسمًا لتظهر مهنه.')}</small></div></div>
          <div class="row gap wrap">
            <label class="field grow"><span>${tx('City')}</span>
              <select class="input" data-j="city_code">${MPH.cities.options('', T('Choose your city', 'اختر مدينتك'))}</select>
              <input type="text" class="input tm-othercity" data-j="other_city" hidden
                     placeholder="${esc(T('Which city?', 'أي مدينة؟'))}" dir="auto"></label>
            <label class="field grow"><span>${tx('Years of experience')}</span>
              <!-- A band, not a number. Nobody knows whether they have done this
                   for eleven years or twelve, and a number box asks them to decide. -->
              <select class="input" data-j="years_exp">
                <option value="">${esc(T('Choose', 'اختر'))}</option>
                ${MPH.YEAR_BANDS.map((b) => `<option value="${b.from}">${esc(MPH.yearsLabel(b.from))}</option>`).join('')}
              </select></label>
          </div>
          <p class="tm-consent">${ui.icon('lock')}${T('Your phone and email are never shown publicly. A production house sees them only after you accept a booking.', 'جوالك وبريدك ما يظهران للعامة أبدًا. شركة الإنتاج تشوفهما فقط بعد ما تقبل الحجز.')}</p>
          <div class="row"><button class="btn btn-primary" data-j-save>${ui.icon('user-plus')}${T('Create my profile', 'أنشئ ملفي')}</button></div>
        </div>
      </section>
      <aside class="tm-preview" data-j-preview aria-live="polite"></aside>
      </div>
    </div>`;
  }

  /* ---------------------------------------------------------------- the dashboard */
  function dashPage(ctx, d) {
    const ui = ctx.ui;
    const t = d.me;
    const st = strength(t);
    const open = (t.bookings || []).filter((b) => b.status === 'sent');
    const past = (t.bookings || []).filter((b) => b.status !== 'sent');
    const tab = ctx.state.tmTab || 'profile';
    const roles = (d.facets.roles || []);

    /* One page, not four tabs. A profile is a thing you fill in, and tabs made
       that a hunt: nothing on screen said how much was left or where the next
       missing piece lived, and the four panes hid each other. They are now four
       sections on one scroll with a list beside them, which is also what made
       the lost-edit bug invisible — switching tab looked like navigation rather
       than like discarding a form.

       Requests and Dates stay off this page. One answers a clock and the other
       is a calendar; both live where a date belongs (the rail, and Home's
       strip). Their panes stay defined below because Requests renders the same
       one. */
    const SECTIONS = [
      ['basics', T('Basics', 'الأساسيات'), 'user'],
      ['craft', T('What you do', 'شغلك'), 'wrench'],
      ['about', T('About', 'نبذة'), 'file-text'],
      ['credits', T('Credits', 'الأعمال'), 'clapperboard'],
      ['reel', T('Reel', 'الريل'), 'play'],
      ['rate', T('Rate', 'السعر'), 'banknote'],
      ['contact', T('Contact', 'التواصل'), 'mail'],
      ['ratings', T('Ratings', 'التقييمات'), 'star'],
    ];
    /* A section's dot is lit when every checklist line that belongs to it is
       done. A section with no line of its own (rate, contact) is never "missing"
       — it is optional, and a hollow dot beside it would read as a fault. */
    const secState = (id) => {
      const mine = st.items.filter((i) => i.section === id);
      return mine.length ? (mine.every((i) => i.ok) ? 'done' : 'todo') : 'none';
    };

    const head = ui.pageHead({
      eyebrow: 'Klaket',
      title: (MPH.state.lang === 'ar' ? (t.name_ar || t.name_en) : (t.name_en || t.name_ar)) || T('Your profile', 'ملفك'),
      sub: `${esc(primaryRoleName(t) || T('No craft chosen yet', 'ما اخترت مهنة بعد'))}${t.city_code ? ' · ' + esc(t.city_code === MPH.cities.otherCode() ? (t.other_city || '') : MPH.cities.label(t.city_code)) : ''}`,
      /* The visibility pill and the producer's-eye link. Both answer questions a
         person asks while editing — "who can see this" and "what does it look
         like" — so they belong beside the name, not buried in a fieldset near
         the bottom where the old "Who can find me" block sat. */
      actions: `<div class="tm-head-acts">
        ${/* Beside the controls, not at the foot of a long form: the question it
             answers ("is my work safe") is asked while editing, not after
             scrolling to the bottom. aria-live so a screen reader hears the
             state change without having to go looking for it. */''}
        <span class="tm-status" data-tm-status role="status" aria-live="polite" hidden></span>
        <button type="button" class="tm-vis-pill" data-tm-vis-pill aria-haspopup="true" aria-expanded="false">
          ${ui.icon(VIS_ICON[t.visibility] || 'eye')}<span>${esc(VIS_LABEL(t.visibility))}</span>${ui.icon('chevron-down')}</button>
        <a class="btn btn-sm btn-outline" href="#t.${esc(t.handle)}">${ui.icon('external-link')}${T('View as a producer', 'شوفه كمنتج')}</a>
      </div>`,
    });

    const strengthBar = st.pct < 100 ? `<section class="panel tm-strength">
      <div class="tm-str-top"><b>${T(`Profile ${st.pct}% complete`, `الملف مكتمل ${st.pct}%`)}</b>
        <span class="tm-dim">${T(`Add ${esc(st.missing.slice(0, 2).join(' and '))} to get found more often.`,
          `أضف ${esc(st.missing.slice(0, 2).join(' و'))} عشان يلقونك أكثر.`)}</span></div>
      <div class="tm-bar"><i style="width:${st.pct}%"></i></div>
    </section>` : '';

    /* Every pane, stacked, each wrapped so the list beside them has something to
       scroll to. profileTab still renders Basics, What you do, About, Rate and
       Contact together; splitting that file is item 4's job, so the anchors sit
       on the sections it already emits and the wrapper carries the rest. */
    const sec = (id, inner) => `<section class="tm-sec" id="tm-sec-${id}" data-tm-sec="${id}">${inner}</section>`;
    const body = [
      sec('basics', profileTab(ctx, t, roles)),
      sec('credits', creditsTab(ctx, t, roles)),
      sec('reel', mediaTab(ctx, t)),
      sec('ratings', ratingsTab(ctx, t)),
    ].join('');

    /* The list. A dot per section, and under it the one thing worth doing next —
       the checklist as a route rather than a score, so "Get found" is something
       you can act on instead of a number that judges you. */
    const nav = `<nav class="tm-nav" aria-label="${esc(T('Profile sections', 'أقسام الملف'))}">
      <ul class="tm-nav-list">
        ${SECTIONS.map(([id, label, icon]) => {
          const state = secState(id);
          return `<li><button type="button" class="tm-nav-item" data-tm-go="${id}">
            ${ui.icon(icon)}<span class="tm-nav-label">${esc(label)}</span>
            ${state === 'none' ? '' : `<i class="tm-dot${state === 'done' ? ' on' : ''}" aria-hidden="true"></i>`}
          </button></li>`;
        }).join('')}
      </ul>
      ${st.pct < 100 ? `<div class="tm-found">
        <b>${esc(T('Get found', 'عشان يلقونك'))}</b>
        <span class="tm-dim">${esc(T(`${st.done} of ${st.total}`, `${st.done} من ${st.total}`))}</span>
        <ul class="tm-found-list">
          ${st.items.filter((i) => !i.ok).map((i) =>
            `<li><button type="button" class="tm-found-item" data-tm-go="${i.section}">${esc(i.label)}</button></li>`).join('')}
        </ul>
      </div>` : `<p class="tm-found tm-done">${esc(T('Your profile is complete.', 'ملفك مكتمل.'))}</p>`}
    </nav>`;

    return `<div class="page tm-page">${head}
      <div class="tm-layout">
        ${nav}
        <div class="tm-main">${body}</div>
        ${asideCard(ctx, t)}
      </div>
    </div>`;
  }

  const profileTab = (ctx, t, roles) => {
    const ui = ctx.ui;
    const photo = ctx.api.talentPhotoUrl(t.photo_path);
    const mine = new Set((t.roles || []).map((r) => r.id));
    const primary = (t.roles || []).find((r) => r.primary);
    const depts = [...new Set(roles.filter((r) => r.kind === t.kind).map((r) => r.dept))];
    const ca = t.cast_attrs || {};
    return `<section class="panel"><div class="stack tm-form">
      <div class="tm-photo-row">
        <div class="tm-photo">${photo
          ? `<img src="${esc(photo)}" alt="">`
          // the same monogram the rest of Klaket uses for a person: two letters, skipping Al / bin / abu
          : `<span class="tm-mono" style="--h:${MPH.hue(t.name_en || t.name_ar || '')}">${esc(ui.initials(t.name_en || t.name_ar))}</span>`}
        </div>
        <div class="stack tight">
          <b>${T('Your photo', 'صورتك')}</b>
          <p class="tm-hint">${T('A head and shoulders shot. Until you add one, your initials stand in. JPEG, PNG or WebP, up to 5MB.', 'صورة للرأس والكتفين. لين تضيفها، تظهر الأحرف الأولى من اسمك. JPEG أو PNG أو WebP، حتى ٥ ميجا.')}</p>
          <div class="row gap">
            <label class="btn btn-sm btn-outline">${ui.icon('upload')}${T(photo ? 'Replace' : 'Upload a photo', photo ? 'استبدلها' : 'ارفع صورة')}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" data-p-photo hidden></label>
            ${photo ? `<button class="btn btn-sm btn-ghost" data-p-photo-rm>${T('Remove', 'احذفها')}</button>` : ''}
          </div>
        </div>
      </div>

      <div class="row gap wrap">
        <label class="field grow"><span>${tx('English name')}</span><input type="text" data-p="name_en" value="${esc(t.name_en || '')}" dir="auto"></label>
        <label class="field grow"><span>${tx('Arabic name')}</span><input type="text" data-p="name_ar" value="${esc(t.name_ar || '')}" dir="rtl"></label>
      </div>
      <div class="row gap wrap">
        <label class="field grow"><span>${tx('City')}</span>
          <select class="input" data-p="city_code">${MPH.cities.options(t.city_code || '', T('Choose your city', 'اختر مدينتك'))}</select>
          <input type="text" class="input tm-othercity" data-p="other_city" value="${esc(t.other_city || '')}"
                 ${t.city_code === MPH.cities.otherCode() ? '' : 'hidden'}
                 placeholder="${esc(T('Which city?', 'أي مدينة؟'))}" dir="auto"></label>
        <label class="field grow"><span>${tx('Years of experience')}</span>
          <select class="input" data-p="years_exp">
            <option value="">${esc(T('Choose', 'اختر'))}</option>
            ${MPH.YEAR_BANDS.map((b) => `<option value="${b.from}"${MPH.yearsBand(t.years_exp) === b.from ? ' selected' : ''}>${esc(MPH.yearsLabel(b.from))}</option>`).join('')}
          </select></label>
        ${/* Chips over a comma-separated box. The array is the same; what changes
             is that nobody has to guess whether it wants "ar" or "Arabic", and a
             typo can no longer invent a language. The hidden input keeps the
             existing collect() contract — one source of truth for the patch. */''}
        <div class="field grow"><span>${T('Languages', 'اللغات')}</span>
          <div class="tm-lang-chips" data-p-langs>
            ${LANGS.map(([code, en, ar]) => `<button type="button" class="tm-chip${(t.languages || []).includes(code) ? ' on' : ''}"
              data-p-lang="${esc(code)}" aria-pressed="${(t.languages || []).includes(code)}">${esc(T(en, ar))}</button>`).join('')}
          </div>
          <input type="hidden" data-p="languages" value="${esc((t.languages || []).join(', '))}">
        </div>
      </div>
      <label class="tm-check"><input type="checkbox" data-p-chk="travels"${t.travels ? ' checked' : ''}> ${T('I travel for work', 'أسافر للعمل')}</label>

      <div class="field"><span>${T('What you do', 'وش تشتغل')}${primary ? ` · ${T('main craft', 'المهنة الأساسية')}: <b>${esc(roleName(primary))}</b>` : ''}</span>
        <div class="tm-roles-picked">
          ${(t.roles || []).map((r) => `<span class="tm-role-chip${r.primary ? ' on' : ''}" data-role-id="${esc(r.id)}">
            ${esc(roleName(r))}${r.primary ? '' : `<button class="tm-x" data-role-rm="${esc(r.id)}" title="${esc(T('Remove', 'احذف'))}">×</button>`}
            ${r.primary ? '' : `<button class="tm-star" data-role-main="${esc(r.id)}" title="${esc(T('Make this my main craft', 'اجعلها مهنتي الأساسية'))}">★</button>`}</span>`).join('')
            || `<small class="tm-hint">${T('No craft chosen yet.', 'ما اخترت مهنة بعد.')}</small>`}
        </div>
        ${/* One box over every role, instead of a department dropdown feeding a
             role dropdown. The old pair asked you to know which department your
             craft belongs to before it would show you your craft — and a gaffer
             looking for "Gaffer" does not think "Grip & Electric" first. The
             department is still shown, as the answer rather than the question. */''}
        <div class="tm-craft-search">
          <input type="search" data-p-craft-q autocomplete="off" role="combobox"
                 aria-expanded="false" aria-controls="tm-craft-list"
                 placeholder="${esc(T('Search your craft — gaffer, 1st AC, producer…', 'ابحث عن مهنتك — فني إضاءة، مساعد كاميرا، منتج…'))}">
          <ul class="tm-craft-list" id="tm-craft-list" data-p-craft-list role="listbox" hidden></ul>
        </div></div>

      ${/* One box, switched between the two languages, rather than two boxes
           side by side. Both are optional and most people write one; showing two
           half-width boxes made it look like both were required and gave each
           half the room to write in. Both still exist and both still save — the
           switch only decides which one you are looking at. */''}
      <div class="field tm-bio">
        <span class="tm-bio-top">${T('About you', 'نبذة عنك')}
          <span class="seg tm-bio-seg">
            <button type="button" class="on" data-p-bio="en">English</button>
            <button type="button" data-p-bio="ar">العربية</button>
          </span>
          <small class="tm-dim" data-p-bio-count></small>
        </span>
        <textarea rows="4" maxlength="400" data-p="bio_en" dir="auto">${esc(t.bio_en || '')}</textarea>
        <textarea rows="4" maxlength="400" data-p="bio_ar" dir="rtl" hidden>${esc(t.bio_ar || '')}</textarea>
      </div>

      ${t.kind === 'cast' ? `<fieldset class="tm-cast"><legend>${T('Casting details', 'تفاصيل الكاستنج')}</legend>
        <p class="tm-hint">${T('These are what a casting director searches by, so they are worth filling in.', 'هذي اللي يبحث بها مدير الكاستنج، فتستاهل التعبئة.')}</p>
        <div class="row gap wrap">
          <label class="field"><span>${T('Plays age from', 'يؤدي عمر من')}</span><input type="number" min="0" max="120" data-c="age_min" value="${ca.age_min ?? ''}"></label>
          <label class="field"><span>${T('to', 'إلى')}</span><input type="number" min="0" max="120" data-c="age_max" value="${ca.age_max ?? ''}"></label>
          <label class="field"><span>${T('Height (cm)', 'الطول (سم)')}</span><input type="number" min="50" max="250" data-c="height_cm" value="${ca.height_cm ?? ''}"></label>
        </div>
        <div class="row gap wrap">
          <label class="field grow"><span>${T('Dialects (comma separated)', 'اللهجات (افصلها بفاصلة)')}</span><input type="text" data-c="dialects" value="${esc((ca.dialects || []).join(', '))}" placeholder="${esc(T('Najdi, Hijazi, MSA', 'نجدي، حجازي، فصحى'))}" dir="auto"></label>
          <label class="field grow"><span>${T('Skills (comma separated)', 'المهارات (افصلها بفاصلة)')}</span><input type="text" data-c="skills" value="${esc((ca.skills || []).join(', '))}" placeholder="${esc(T('driving, swimming, horse riding', 'قيادة، سباحة، ركوب خيل'))}" dir="auto"></label>
          <label class="field grow"><span>${T('Look tags', 'وسوم المظهر')}</span><input type="text" data-c="looks" value="${esc((ca.looks || []).join(', '))}" placeholder="${esc(T('Saudi, Gulf', 'سعودي، خليجي'))}" dir="auto"></label>
        </div></fieldset>` : ''}

      <fieldset class="tm-rate"><legend>${T('Your rate', 'سعرك')}</legend>
        <div class="row gap wrap">
          <label class="field"><span>${tx('Day rate (SAR)')}</span><input type="number" min="0" step="100" data-p="day_rate" value="${t.day_rate ?? ''}"></label>
          <label class="tm-check"><input type="checkbox" data-p-chk="show_rate"${t.show_rate ? ' checked' : ''}> ${T('Show it on my profile', 'اعرضه في ملفي')}</label>
        </div>
        ${/* The switch decides what a stranger reads, so show them that line
             rather than describing it. "Show it on my profile" is a setting;
             "Houses see: 4,500 SAR/day" is the consequence. */''}
        <p class="tm-rate-pv" data-p-rate-pv></p>
        <p class="tm-hint">${T('Hidden by default. A production house can still make you an offer without it.', 'مخفي افتراضيًا. تقدر شركة الإنتاج تعرض عليك بدونه.')}</p></fieldset>

      <fieldset class="tm-contact"><legend>${T('Contact', 'التواصل')}</legend>
        <p class="tm-hint">${ui.icon('lock')}${T('Never public. A production house sees these only after you accept its booking.', 'ما تظهر للعامة أبدًا. شركة الإنتاج تشوفها فقط بعد ما تقبل حجزها.')}</p>
        <div class="row gap wrap">
          <label class="field grow"><span>${tx('Phone')}</span><input type="tel" data-p="phone" value="${esc(t.phone || '')}" placeholder="+9665…"></label>
          ${/* Prefilled from the account when empty, the same way the join form
               does it. Asking somebody to retype the address they just signed in
               with is a question whose answer we already have. */''}
          <label class="field grow"><span>${T('Email', 'البريد الإلكتروني')}</span><input type="email" data-p="email" value="${esc(t.email || (ctx.session && ctx.session.user && ctx.session.user.email) || '')}"></label>
        </div></fieldset>

      ${/* No Save button. Everything here writes itself, and a button that does
            nothing most of the time teaches people to distrust the ones that do.
            What replaces it is the only thing the button was really providing —
            an answer to "is my work safe" — which now lives at the top of the
            page where it can be seen without scrolling to the bottom. */''}
    </div></section>`;
  };

  const creditsTab = (ctx, t, roles) => {
    const ui = ctx.ui;
    const mine = (t.roles || []);
    const list = (t.credits || []);
    return `<section class="panel">
      <div class="tm-sec-head"><h2 class="tm-h2">${T('What you have worked on', 'وش اشتغلت عليه')}</h2>
        <button class="btn btn-sm btn-primary" data-cr-add>${ui.icon('plus')}${T('Add a credit', 'أضف عملًا')}</button></div>
      <p class="tm-hint">${T('Work on Klaket is added for you and marked verified once the production wraps. Anything from before, add here.', 'الأعمال اللي عبر كلاكيت تُضاف لك وتتوثّق بعد ما ينتهي الإنتاج. وأي عمل قبل ذلك، أضفه هنا.')}</p>
      ${list.length ? `<ul class="tm-credits">${list.map((c) => `<li class="tm-credit" data-cr="${esc(c.id)}">
        <div class="grow"><b>${esc((arabic() ? (c.title_ar || c.title_en) : (c.title_en || c.title_ar)) || T('Untitled', 'بدون عنوان'))}</b>
          <span class="tm-dim">${c.year || ''}${c.type ? ' · ' + esc(T(c.type, PROJECT_TYPES_AR[c.type] || c.type)) : ''}</span>
          <div class="tm-dim small">${esc(c.role || '')}${c.company ? ' · ' + esc(c.company) : ''}${c.director ? ` · ${T('dir.', 'إخراج')} ${esc(c.director)}` : ''}</div></div>
        ${c.source === 'platform'
          ? `<span class="tm-verified">${ui.icon('circle-check')}${T('Verified on Klaket', 'موثّق في كلاكيت')}</span>`
          : `<span class="tm-self">${T('Self-reported', 'مضاف ذاتيًا')}</span><button class="btn btn-xs btn-ghost" data-cr-rm="${esc(c.id)}">${T('Remove', 'احذف')}</button>`}
      </li>`).join('')}</ul>`
        /* No button here: the section header already carries "Add a credit", a
           few centimetres up and in the stronger style. Two identical actions in
           one section is the duplication this rebuild keeps removing, and it was
           also most of why an empty section ran to 200px. */
        : ui.empty('clapperboard', T('No credits yet', 'لا أعمال بعد'), T('Add three and production houses start finding you.', 'أضف ثلاثة وتبدأ شركات الإنتاج تلقاك.'))}
    </section>`;
  };

  const mediaTab = (ctx, t) => {
    const ui = ctx.ui;
    const list = (t.media || []);
    return `<section class="panel">
      <div class="tm-sec-head"><h2 class="tm-h2">${T('Your reel', 'الريل حقك')}</h2>
        <button class="btn btn-sm btn-primary" data-md-add>${ui.icon('plus')}${T('Add a link', 'أضف رابطًا')}</button></div>
      <p class="tm-hint">${T('A YouTube or Vimeo link. The first one is what a production house sees on your card.', 'رابط يوتيوب أو فيميو. الأول هو اللي تشوفه شركة الإنتاج في بطاقتك.')}</p>
      ${list.length ? `<ul class="tm-media">${list.map((m) => {
        /* A poster frame, from the video id alone — no API call and no key. The
           list was a column of URLs, which is the one way to show somebody their
           own showreel without showing them their showreel. Vimeo gives no
           id-only thumbnail, so it keeps a plain frame rather than a broken img. */
        const thumb = MPH.reelThumb ? MPH.reelThumb(m.url) : '';
        return `<li data-md="${esc(m.id)}">
          <span class="tm-md-thumb">${thumb
            ? `<img src="${esc(thumb)}" alt="" loading="lazy">`
            : ui.icon('play')}</span>
          <span class="tm-dim">${esc(m.provider)}</span>
          <a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer" class="grow truncate">${esc(m.url)}</a>
          ${m.pinned ? `<span class="tm-pin">${T('CARD COVER', 'غلاف البطاقة')}</span>` : `<button class="btn btn-xs btn-ghost" data-md-pin="${esc(m.id)}">${T('Show first', 'اعرضه أولًا')}</button>`}
          <button class="btn btn-xs btn-ghost" data-md-rm="${esc(m.id)}">${T('Remove', 'احذف')}</button></li>`;
      }).join('')}</ul>`
        : ui.empty('play', T('No reel yet', 'لا ريل بعد'), T('A reel is the single thing most likely to get you booked.', 'الريل هو أكثر شيء يخليهم يحجزونك.'))}
    </section>`;
  };

  /* One place that actually accepts, so the plain path and the confirmed path cannot drift apart. */
  /* The profile editor's unsaved text, and the one way to get it written.
   *
   * Every field on this page was read from the DOM only when the Save button was
   * pressed, while fifteen other handlers — switching tab, removing a craft, a
   * credit, a reel, changing visibility — called ctx.reload(). A reload re-renders
   * from the server copy, so any of them silently threw away whatever had been
   * typed. Nothing warned, and nothing was recoverable.
   *
   * render() assigns the real implementation; this default makes the helper safe
   * to call from the dialogs below, which are module-level and can run when the
   * editor is not mounted. */
  let flushEdits = async () => {};

  /* Write pending edits, then reload. A failed write must not block the reload —
     save() has already surfaced the error, and trapping the user on the screen
     would be a second bug on top of the first. */
  const reloadAfterFlush = async (ctx) => {
    try { await flushEdits(); } catch (e) { /* already reported by save() */ }
    ctx.reload();
  };

  const doAccept = async (ctx, id, confirm, free) => {
    const r = ctx.api.must(await ctx.sb.rpc('accept_booking',
      { p_request: id, p_confirm: !!confirm, p_free: free || null }));
    ctx.toast(r && r.accepted_over_clash
      ? T('Accepted — and those days are still double-booked. Tell the other production.', 'تم القبول، وهذي الأيام ما زالت محجوزة مرتين. بلّغ الإنتاج الثاني.')
      : T('Accepted. You are on the production, and they can reach you now.', 'تم القبول. أنت على الإنتاج، ويقدرون يتواصلون معك الآن.'), 'ok');
    ctx.reload();
  };

  /* The button has to say what it will do: clearing every clash is a different act from overriding one. */
  const paintGoLabel = (card) => {
    if (!card) return;
    const panel = card.querySelector('[data-bk-clash]');
    if (!panel) return;
    const boxes = [...panel.querySelectorAll('[data-bk-free]')];
    const label = panel.querySelector('[data-bk-go-label]');
    if (!label) return;
    const held = panel.querySelectorAll('.tm-clash-held').length;
    const ticked = boxes.filter((b) => b.checked).length;
    label.textContent = (!held && ticked === boxes.length && boxes.length)
      ? (ticked === 1 ? T('Clear that day and accept', 'فرّغ ذاك اليوم واقبل') : T('Clear those days and accept', 'فرّغ هذي الأيام واقبل'))
      : T('Accept anyway', 'اقبل على أي حال');
  };

  /* Review row 94. Accepting used to ignore the dates you had already blocked, so a person could take two
     jobs on the same days and nothing said a word. The decision was confirm-and-override, not refuse: you may
     still accept over your own time, but never without seeing what it costs you.

     The two kinds are not the same thing and are not offered the same way. A 'busy' or 'hold' block is yours,
     so it can be cleared here. A 'booked' block is another producer's confirmed hire — the database refuses to
     let it be deleted, deliberately — so it is shown, named where we know the name, and left alone. */
  const clashPanel = (ctx, b, rows) => {
    const ui = ctx.ui;
    const span = (r) => r.starts_on === r.ends_on
      ? MPH.date(r.starts_on, 'long')
      : `${MPH.date(r.starts_on, 'long')} – ${MPH.date(r.ends_on, 'long')}`;
    const mine = rows.filter((r) => r.kind === 'busy' || r.kind === 'hold');
    const held = rows.filter((r) => r.kind === 'booked');
    return `<div class="tm-clash" data-bk-clash="${esc(b.id)}">
      <p class="tm-clash-head">${ui.icon('triangle-alert')}<b>${T('These dates are not free', 'هذي التواريخ مو فاضية')}</b></p>
      <ul class="tm-clash-list">
        ${held.map((r) => `<li class="tm-clash-held">
            <b>${esc(span(r))}</b> — ${T(`booked on ${esc(r.production || 'another job')}.`, `محجوزة على ${esc(r.production || 'عمل ثاني')}.`)}
            <span class="tm-dim">${T('Only that production can release you.', 'ذاك الإنتاج وحده يقدر يفكّك.')}</span></li>`).join('')}
        ${mine.map((r) => `<li><label class="tm-clash-pick">
            <input type="checkbox" data-bk-free="${esc(r.id)}" checked>
            <span><b>${esc(span(r))}</b> — ${esc(r.note || T(r.kind === 'hold' ? 'on hold' : 'marked busy', r.kind === 'hold' ? 'حجز مبدئي' : 'مشغول'))}.
            <span class="tm-dim">${T('Clear it and take this job.', 'فرّغها وخذ هذا العمل.')}</span></span></label></li>`).join('')}
      </ul>
      ${held.length ? `<p class="tm-clash-warn">${T('Accepting anyway means being on two productions at once on those days. The other booking stays exactly as it is.', 'القبول على أي حال يعني إنك على إنتاجين في نفس الأيام. الحجز الثاني يبقى كما هو تمامًا.')}</p>` : ''}
      <div class="row gap">
        <button class="btn btn-primary btn-sm" data-bk-go="${esc(b.id)}">${ui.icon('check')}<span data-bk-go-label>${T('Accept anyway', 'اقبل على أي حال')}</span></button>
        <button class="btn btn-ghost btn-sm" data-bk-cancel="${esc(b.id)}">${T('Keep my dates', 'خلّ تواريخي')}</button>
      </div>
    </div>`;
  };

  const bookingCard = (ctx, b, open) => {
    const ui = ctx.ui;
    const when = b.starts_on ? `${MPH.date(b.starts_on, 'long')}${b.ends_on && b.ends_on !== b.starts_on ? ' – ' + MPH.date(b.ends_on, 'long') : ''}` : T('Dates to be confirmed', 'التواريخ تُحدد لاحقًا');
    const unit = b.rate_unit === 'flat' ? T('flat fee', 'مبلغ مقطوع') : b.rate_unit === 'hour' ? T('per hour', 'بالساعة') : T('per day', 'باليوم');
    return `<article class="tm-book${open ? ' is-open' : ''}" data-bk="${esc(b.id)}">
      <div class="tm-book-top">
        <div class="grow"><b>${esc(b.org || T('A production house', 'شركة إنتاج'))}</b>
          <span class="tm-dim">${esc(b.production || '')}</span></div>
        <span class="tm-status tm-${esc(b.status)}">${esc(({
          sent: T('Waiting for you', 'بانتظارك'), accepted: T('Accepted', 'مقبول'), declined: T('Declined', 'مرفوض'),
          withdrawn: T('Withdrawn', 'مسحوب'), expired: T('Expired', 'منتهٍ'),
        })[b.status] || b.status)}</span>
      </div>
      <dl class="tm-book-facts">
        <dt>${tx('Role')}</dt><dd>${esc(b.role || '—')}</dd>
        <dt>${T('When', 'متى')}</dt><dd>${esc(when)}</dd>
        <dt>${T('Where', 'وين')}</dt><dd>${esc(b.location || '—')}</dd>
        <dt>${T('Offer', 'العرض')}</dt><dd>${b.rate ? `${money(b.rate)} ${T('SAR', 'ريال')} <span class="tm-dim">${esc(unit)}</span>` : T('Not stated', 'غير محدد')}</dd>
      </dl>
      ${b.message ? `<p class="tm-book-msg" dir="auto">${esc(b.message)}</p>` : ''}
      ${open ? `<div class="row gap tm-book-act">
        <button class="btn btn-primary btn-sm" data-bk-yes="${esc(b.id)}">${ui.icon('check')}${tx('Accept')}</button>
        <button class="btn btn-outline btn-sm" data-bk-no="${esc(b.id)}">${tx('Decline')}</button>
        <span class="tm-hint">${T('Accepting puts you on the production and shares your phone and email with them.', 'القبول يحطك على الإنتاج ويشارك جوالك وبريدك معهم.')}</span>
      </div>` : ''}
    </article>`;
  };

  /* The dates a producer should not ask about.
   *
   * Written as blocks the talent adds rather than as a calendar of free days, because that is how a
   * freelancer actually knows the answer: you know the fortnight you are on another shoot, not the ninety
   * days you are open. Silence therefore means available — which is also the only safe default, since
   * treating an untouched profile as unavailable would hide every new talent from every search.
   *
   * Dates taken through Klaket appear here on their own and cannot be removed by hand: that is a job they
   * accepted, not a preference, and a talent who could quietly free up booked dates would leave a producer
   * holding a call sheet with a name on it that is no longer coming. */
  const datesTab = (ctx, d) => {
    const { ui, esc } = ctx;
    const rows = d.dates || [];
    const LABEL = { booked: T('Booked through Klaket', 'محجوز عبر كلاكيت'), hold: T('Pencilled', 'حجز مبدئي'), busy: T('Not available', 'غير متاح') };
    return `<section class="panel">
      <div class="tm-sec-head"><h2 class="tm-h2">${T('When you are not free', 'متى ما أنت فاضي')}</h2>
        <span class="tm-dim">${T('Anything you do not block out counts as open.', 'أي يوم ما تحجزه يُعتبر مفتوحًا.')}</span></div>
      <form class="tm-dates-add row wrap gap" data-dates-add>
        <label class="field"><span>${T('From', 'من')}</span><input type="date" name="from" required></label>
        <label class="field"><span>${T('To', 'إلى')}</span><input type="date" name="to" required></label>
        <label class="field grow"><span>${T('Note (optional)', 'ملاحظة (اختياري)')}</span><input type="text" name="note" maxlength="80" placeholder="${esc(T('On another shoot', 'على تصوير ثاني'))}"></label>
        <button class="btn btn-primary btn-sm" type="submit">${ui.icon('plus')}${T('Block these dates', 'احجز هذي التواريخ')}</button>
      </form>
      ${rows.length ? `<ul class="tm-dates">${rows.map((u) => `<li class="tm-date is-${esc(u.kind)}">
          <span class="tm-date-dot"></span>
          <span class="grow"><b>${esc(MPH.date(u.starts_on, 'day'))}${u.ends_on && u.ends_on !== u.starts_on ? ` – ${esc(MPH.date(u.ends_on, 'day'))}` : ''}</b>
            <span class="tm-dim"> · ${esc(LABEL[u.kind] || u.kind)}${u.production ? ` · ${esc(u.production)}` : ''}${u.note && u.kind !== 'booked' ? ` · ${esc(u.note)}` : ''}</span></span>
          ${u.kind === 'booked'
            ? `<span class="tm-dim tiny">${esc(T('From a booking you accepted', 'من حجز قبلته'))}</span>`
            : `<button class="btn btn-xs btn-ghost" data-date-del="${esc(u.id)}" aria-label="${esc(T('Remove these dates', 'احذف هذي التواريخ'))}">${ui.icon('x')}</button>`}
        </li>`).join('')}</ul>`
        : `<p class="tm-dim">${T('Nothing blocked out, so producers see you as open for any dates.', 'ما حجزت شيء، فالمنتجون يشوفونك فاضيًا لأي تاريخ.')}</p>`}
    </section>`;
  };

  const bookingsTab = (ctx, open, past) => `<section class="panel">
      <h2 class="tm-h2">${T('Requests', 'الطلبات')}</h2>
      ${open.length ? `<div class="tm-books">${open.map((b) => bookingCard(ctx, b, true)).join('')}</div>`
        : ctx.ui.empty('inbox', T('Nothing waiting', 'لا شيء ينتظر'), T('When a production house asks for you, it shows up here.', 'لما تطلبك شركة إنتاج، يظهر الطلب هنا.'))}
      ${past.length ? `<h2 class="tm-h2 tm-h2-sep">${T('Earlier', 'سابقًا')}</h2>
        <div class="tm-books">${past.map((b) => bookingCard(ctx, b, false)).join('')}</div>` : ''}
    </section>`;

  const ratingsTab = (ctx, t) => {
    const ui = ctx.ui;
    const rated = (t.ratings || []).filter((r) => Number(r.count) >= 3);
    const reviews = (t.reviews || []);
    return `<section class="panel">
      <h2 class="tm-h2">${T('What production houses said', 'وش قالت شركات الإنتاج')}</h2>
      <p class="tm-hint">${T('Only a house that booked you through Klaket can rate you, and only after the job. You cannot remove a rating, and neither can we without a reason.', 'الشركة اللي حجزتك عبر كلاكيت وحدها تقدر تقيّمك، وبعد العمل فقط. ما تقدر تحذف تقييمًا، ولا نقدر نحن بدون سبب.')}</p>
      ${rated.length ? `<ul class="tm-rates">${rated.map((r) => `<li>
          <span class="grow">${esc(r.role || T('Overall', 'التقييم العام'))}</span>${stars(r.avg)}<b>${Number(r.avg).toFixed(1)}</b>
          <span class="tm-dim">(${r.count})</span></li>`).join('')}</ul>`
        : `<p class="tm-new-note">${T('Fewer than three ratings so far, so your profile shows “New” rather than a score.', 'أقل من ثلاثة تقييمات لين الآن، فملفك يظهر «جديد» بدل درجة.')}</p>`}
      ${reviews.filter((r) => r.body).length ? `<h3 class="tm-h3">${T('Written', 'مكتوبة')}</h3>
        <ul class="tm-reviews">${reviews.filter((r) => r.body).map((r) => `<li>
          ${stars(r.overall)}<span class="tm-dim">${esc(r.role || '')}</span>
          <p dir="auto">${esc(r.body)}</p></li>`).join('')}</ul>` : ''}
    </section>`;
  };

  /* ---------------------------------------------------------------- behaviour */
  MPH.view('me', {
    async load(ctx) {
    /* The city list before anything renders: a card holds a code, and the name
       it shows comes from here. Without it the page prints "riyadh" at people.
       One query, 21 rows, resolved once per page load. */
    await MPH.cities.load();
      const [me, facets, dates] = await Promise.all([
        ctx.sb.rpc('my_talent').then((r) => { if (r.error) throw new Error(r.error.message); return r.data; }),
        ctx.sb.rpc('talent_facets').then((r) => r.data || {}),
        ctx.sb.rpc('my_unavailable').then((r) => r.data || []),
      ]);
      return { me, facets, dates };
    },

    render: (ctx, d) => {
      /* The rail says "Join" until this is true. Only this view loads the
         profile, so it has to publish the answer rather than let the rail
         guess at it. */
      MPH.hasTalent = !!d.me;
      /* The rail badge counts the same list this page does, so the number on
         the tab and the number on the page cannot disagree. */
      MPH.talentOpenRequests = ((d.me && d.me.bookings) || []).filter((b) => b.status === 'sent').length;
      if (MPH.refreshRail) MPH.refreshRail();
      return d.me ? dashPage(ctx, d) : joinPage(ctx, d);
    },

    mount(root, ctx, d) {
      const val = (sel) => (root.querySelector(sel) || {}).value || '';
      const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);

      /* ---- creating the profile ---- */
      if (!d.me) {
        let kind = 'crew', picked = null;

        /* Departments are a crew idea — an actor does not work in Camera or in
           Grip & Electric. Asking cast to choose one before their role appears
           is a question with no right answer, so for cast the select is hidden
           and the roles are offered straight away. */
        const roleLabel = (r) => (arabic() ? (r.ar || r.en) : (r.en || r.ar));
        const roleChips = (rs) => (rs.length
          ? rs.map((r) => `<button type="button" class="tm-chip" data-j-role="${esc(r.id)}">${esc(roleLabel(r))}</button>`).join('')
          : `<small class="tm-hint">${T('Nothing here yet.', 'ما فيه شيء هنا بعد.')}</small>`);

        function showCraft() {
          const sel = root.querySelector('[data-j-dept]');
          const box = root.querySelector('[data-j-roles]');
          const lab = root.querySelector('[data-j-craft-label]');
          if (!sel || !box) return;
          picked = null;
          const cast = kind === 'cast';
          sel.hidden = cast;
          if (lab) {
            lab.textContent = cast
              ? T('What do you play?', 'وش تمثل؟')
              : T('What do you do? Pick your main craft first.', 'وش تشتغل؟ اختر مهنتك الأساسية أول.');
          }
          if (cast) {
            box.innerHTML = roleChips((d.facets.roles || []).filter((r) => r.kind === 'cast'));
          } else {
            sel.value = '';
            box.innerHTML = `<small class="tm-hint">${T('Choose a department to see its roles.', 'اختر قسمًا لتظهر مهنه.')}</small>`;
          }
        }
        showCraft();

        /* ---- is this link free? ------------------------------------------
           Asked while they type rather than when they submit. The form used to
           let somebody fill in six fields, press the button, and only then
           learn the name they wanted was taken. handle_free already existed; it
           was just being called at the very end. */
        let checkAt = null, lastAsked = '';
        async function checkHandle() {
          const el = root.querySelector('[data-j="handle"]');
          const note = root.querySelector('[data-j-handle-note]');
          if (!el || !note) return;
          const base = T('Letters, numbers and dashes. This is the link you share.', 'حروف وأرقام وشرطات. هذا هو الرابط اللي تشاركه.');
          const want = slug(el.value || val('[data-j="name_en"]'));
          if (!want) { note.className = 'tm-hint'; note.textContent = base; return; }
          if (want === lastAsked) return;
          lastAsked = want;
          note.className = 'tm-hint'; note.textContent = T('Checking…', 'نتحقق…');
          try {
            const { data: free } = await ctx.sb.rpc('handle_free', { p_handle: want });
            /* They may have typed on while this was in flight, and a confident
               answer about a name they have already changed is worse than none. */
            const now = slug((root.querySelector('[data-j="handle"]') || {}).value || val('[data-j="name_en"]'));
            if (now !== want) return;
            note.className = free ? 'tm-hint is-free' : 'tm-hint is-taken';
            note.textContent = free
              ? T(`klaket.ai/t/${want} is free`, `klaket.ai/t/${want} متاح`)
              : T(`klaket.ai/t/${want} is taken — try another`, `klaket.ai/t/${want} محجوز — جرّب غيره`);
          } catch (e) { note.className = 'tm-hint'; note.textContent = base; }
        }

        /* ---- the card they are making ------------------------------------
           The right half of this screen was empty while somebody filled in the
           left. It now shows the thing being made, in the shape a producer sees
           it in, so "what do I get for this" is answered by looking. */
        function preview() {
          const box = root.querySelector('[data-j-preview]');
          if (!box) return;
          const name = val('[data-j="name_en"]').trim() || val('[data-j="name_ar"]').trim();
          const role = picked ? (d.facets.roles || []).find((r) => r.id === picked) : null;
          const code = val('[data-j="city_code"]');
          const city = code === MPH.cities.otherCode() ? val('[data-j="other_city"]').trim() : MPH.cities.label(code);
          const yrs = val('[data-j="years_exp"]');
          const initials = (name || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
          box.innerHTML = `
            <p class="tm-pv-cap">${esc(T('How producers will see you', 'كيف يشوفك المنتجون'))}</p>
            <article class="mk-card tm-pv-card">
              <div class="mk-shot"><span class="mk-initials">${esc(initials || '—')}</span></div>
              <div class="mk-body">
                <div class="mk-who"><h3 class="mk-name"><span class="mk-name-t" dir="auto">${esc(name || T('Your name', 'اسمك'))}</span></h3></div>
                <p class="mk-role">${esc(role ? roleLabel(role) : T('Your craft', 'مهنتك'))}</p>
                <p class="mk-meta">
                  ${city ? `${MPH.ui.icon('map-pin')}${esc(city)}` : `<span class="mk-dim">${esc(T('Your city', 'مدينتك'))}</span>`}
                  ${yrs ? `<span class="mk-dim">· ${esc(MPH.yearsLabel(Number(yrs)))}</span>` : ''}
                </p>
                <p class="mk-rate-row"><span class="mk-dim">${esc(T('No reviews yet', 'لا تقييمات بعد'))}</span></p>
              </div>
            </article>
            <p class="tm-pv-note">${MPH.ui.icon('lock')}${esc(T('Your phone and email are never on this card.', 'جوالك وبريدك ما يظهران في هذي البطاقة.'))}</p>`;
          if (MPH.icons) MPH.icons(box);
        }
        preview();

        root.addEventListener('input', (e) => {
          if (!e.target.matches('[data-j]')) return;
          preview();
          if (e.target.matches('[data-j="handle"], [data-j="name_en"]')) {
            clearTimeout(checkAt);
            checkAt = setTimeout(checkHandle, 350);
          }
        });
        root.addEventListener('click', async (e) => {
          const k = e.target.closest('[data-j-kind] [data-v]');
          if (k) {
            kind = k.dataset.v;
            root.querySelectorAll('[data-j-kind] .tm-chip').forEach((b) => b.classList.toggle('on', b === k));
            showCraft(); preview();
            return;
          }
          const r = e.target.closest('[data-j-role]');
          if (r) {
            picked = r.dataset.jRole;
            root.querySelectorAll('[data-j-role]').forEach((b) => b.classList.toggle('on', b === r));
            preview();
            return;
          }

          if (!e.target.closest('[data-j-save]')) return;
          const btn = e.target.closest('[data-j-save]');
          const name = val('[data-j="name_en"]').trim();
          const handle = slug(val('[data-j="handle"]') || name);
          if (!name) return ctx.toast(T('Your name, first.', 'اسمك أول.'), 'info');
          if (handle.length < 3) return ctx.toast(T('Your link needs at least three characters.', 'رابطك يبي له ثلاثة أحرف على الأقل.'), 'info');
          if (!picked) return ctx.toast(T('Pick what you do, so houses can find you.', 'اختر مهنتك عشان الشركات تلقاك.'), 'info');
          btn.disabled = true;
          try {
            const free = await ctx.sb.rpc('handle_free', { p_handle: handle });
            if (free.data === false) { btn.disabled = false; return ctx.toast(T(`“${handle}” is taken. Try another.`, `«${handle}» محجوز. جرّب غيره.`), 'info'); }
            const ins = ctx.api.must(await ctx.sb.from('talent_profiles').insert({
              user_id: (await ctx.sb.auth.getUser()).data.user.id,
              handle, name_en: name, name_ar: val('[data-j="name_ar"]').trim() || null,
              kind,
              city_code: val('[data-j="city_code"]') || null,
              /* Always sent: the trigger clears it unless the code is Other, so
                 the form does not have to know that rule a second time. */
              other_city: val('[data-j="other_city"]').trim() || null,
              years_exp: val('[data-j="years_exp"]') ? Number(val('[data-j="years_exp"]')) : null,
              /* The rate they typed on the way in. This form has no field for
                 it — it belongs to the profile editor — so without this the one
                 number a production house searches by was quietly dropped. */
              day_rate: joinRate(),
              show_rate: joinShowRate(),
              email: (await ctx.sb.auth.getUser()).data.user.email,
              visibility: 'houses',   // not public until there is something worth showing
            }).select('id').single());
            ctx.api.must(await ctx.sb.from('talent_profile_roles').insert({ talent_id: ins.id, role_id: picked, is_primary: true }));
            /* H6: the days they marked went nowhere at all before this —
               they sat in localStorage and the person was asked for them a
               second time on the availability screen. */
            const runs = joinBusyRuns();
            if (runs.length) {
              await ctx.sb.from('talent_unavailable')
                .insert(runs.map((r) => Object.assign({ talent_id: ins.id, kind: 'busy' }, r)));
            }
            clearJoin();   // everything it held is now on the profile
            ctx.toast(T('Your profile is live. Add a reel and three credits to get found.', 'ملفك صار مباشرًا. أضف ريل وثلاثة أعمال عشان يلقونك.'), 'ok');
            ctx.reload();
          } catch (ex) { btn.disabled = false; ctx.toastError(ex); }
        });
        /* The box for a city we do not list appears only once Other is the
           answer, and empties when it stops being one — so the form cannot
           submit a typed city beside a chosen one. The trigger enforces the
           same rule in the database; this keeps the screen from ever showing a
           state the database would refuse to keep. */
        root.addEventListener('change', (e) => {
          const csel = e.target.closest('[data-j="city_code"], [data-p="city_code"]');
          if (csel) {
            const which = csel.dataset.j ? 'j' : 'p';
            const box = root.querySelector(`[data-${which}="other_city"]`);
            if (box) {
              const isOther = csel.value === MPH.cities.otherCode();
              box.hidden = !isOther;
              if (!isOther) box.value = ''; else box.focus();
            }
            return;
          }
          const dsel = e.target.closest('[data-j-dept]');
          if (!dsel) return;
          const box = root.querySelector('[data-j-roles]');
          const rs = (d.facets.roles || []).filter((r) => r.dept === dsel.value && r.kind === kind);
          picked = null;
          box.innerHTML = rs.length
            ? rs.map((r) => `<button type="button" class="tm-chip" data-j-role="${esc(r.id)}">${esc(r.en)}</button>`).join('')
            : `<small class="tm-hint">${T('No roles in that department for what you picked.', 'ما فيه مهن في هذا القسم لما اخترته.')}</small>`;
        });

        /* What /signup/ already asked.
           --------------------------------------------------------------
           A freelancer who came through the public join flow has already
           named their craft, their city and their day rate. The flow writes
           them to localStorage and sends them here, and until now this form
           asked for all three a second time — which is the worst possible
           first impression after a two-minute form.

           Best-effort on the craft: the landing's list is a curated shortlist
           written to be recognised in two seconds, this one is the whole
           talent_roles taxonomy, and they will drift. A craft that has no
           match here is simply left for the person to pick, which is exactly
           what happened before. */
        (function prefillFromJoin() {
          let j = null;
          try { j = JSON.parse(localStorage.getItem('klaket.join') || 'null'); } catch (e) { /* broken is none */ }
          if (!j || j.type !== 'talent') return;

          /* The public flow collected a typed city before this form had a list.
             Match it to a code rather than throwing the answer away; anything
             unmatched falls to Other with what they wrote kept. */
          const cityEl = root.querySelector('[data-j="city_code"]');
          const typed = j.account && j.account.city && String(j.account.city).trim();
          if (cityEl && !cityEl.value && typed) {
            const norm = (x) => String(x).toLowerCase().replace(/[-\s]/g, '');
            const hit = MPH.cities.all().find((c) => !c.is_other && (norm(c.name_en) === norm(typed) || norm(c.name_ar) === norm(typed)));
            cityEl.value = hit ? hit.code : MPH.cities.otherCode();
            const otherEl = root.querySelector('[data-j="other_city"]');
            if (otherEl && !hit) { otherEl.hidden = false; otherEl.value = typed; }
          }

          const want = (j.roles || [])[0];
          if (!want || !want.role) return;
          const norm = (x) => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim();
          const hit = (d.facets.roles || []).find((r) => r.kind === kind && norm(r.en) === norm(want.role));
          if (!hit) return;

          const dsel = root.querySelector('[data-j-dept]');
          if (!dsel) return;
          dsel.value = hit.dept;
          /* Through the same change handler below rather than around it, so the
             role chips are built exactly once and by one piece of code. */
          dsel.dispatchEvent(new Event('change', { bubbles: true }));
          const chip = root.querySelector(`[data-j-role="${hit.id}"]`);
          if (chip) chip.click();
        })();
        return;
      }

      /* ---- the dashboard ---- */
      const t = d.me;

      const reloadDates = async () => {
        const { data } = await ctx.sb.rpc('my_unavailable');
        d.dates = data || [];
        root.innerHTML = dashPage(ctx, d); MPH.icons();
      };

      root.addEventListener('submit', async (e) => {
        const f = e.target.closest('[data-dates-add]');
        if (!f) return;
        e.preventDefault();
        const fd = new FormData(f);
        const from = String(fd.get('from') || ''), to = String(fd.get('to') || '');
        if (!from || !to) return;
        // the form lets you pick them in either order; the database will not take an inverted range
        const [a2, b2] = from <= to ? [from, to] : [to, from];
        const btn = f.querySelector('[type="submit"]');
        if (btn) btn.disabled = true;
        try {
          ctx.api.must(await ctx.sb.from('talent_unavailable').insert({
            talent_id: t.id, starts_on: a2, ends_on: b2, kind: 'busy',
            note: String(fd.get('note') || '').trim() || null,
          }));
          await reloadDates();
          ctx.toast(T('Those dates are blocked out', 'تم حجز هذي التواريخ'), 'calendar');
        } catch (ex) { if (btn) btn.disabled = false; ctx.toastError(ex); }
      });

      const save = async (patch, note = T('Saved', 'تم الحفظ')) => {
        ctx.api.must(await ctx.sb.from('talent_profiles').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', t.id));
        const n = root.querySelector('[data-p-note]');
        if (n) { n.textContent = note; setTimeout(() => { if (n.isConnected) n.textContent = ''; }, 2500); }
      };

      /* Everything the editor can change, read off the screen. One definition,
         used by the Save button and by the autosave below, so the two can never
         disagree about what a save includes. */
      const collect = () => {
        const patch = {
          name_en: val('[data-p="name_en"]').trim(), name_ar: val('[data-p="name_ar"]').trim() || null,
          city_code: val('[data-p="city_code"]') || null,
          other_city: val('[data-p="other_city"]').trim() || null,
          years_exp: val('[data-p="years_exp"]') ? Number(val('[data-p="years_exp"]')) : null,
          languages: list(val('[data-p="languages"]')),
          bio_en: val('[data-p="bio_en"]').trim() || null, bio_ar: val('[data-p="bio_ar"]').trim() || null,
          phone: val('[data-p="phone"]').trim() || null, email: val('[data-p="email"]').trim() || null,
          day_rate: val('[data-p="day_rate"]') ? Number(val('[data-p="day_rate"]')) : null,
          travels: !!root.querySelector('[data-p-chk="travels"]')?.checked,
          show_rate: !!root.querySelector('[data-p-chk="show_rate"]')?.checked,
          visibility: root.querySelector('[name="tm-vis"]:checked')?.value || t.visibility,
        };
        if (t.kind === 'cast') {
          const num = (sel) => (val(sel) ? Number(val(sel)) : undefined);
          const ca = { age_min: num('[data-c="age_min"]'), age_max: num('[data-c="age_max"]'), height_cm: num('[data-c="height_cm"]'),
            dialects: list(val('[data-c="dialects"]')), skills: list(val('[data-c="skills"]')), looks: list(val('[data-c="looks"]')) };
          Object.keys(ca).forEach((k) => { if (ca[k] === undefined || (Array.isArray(ca[k]) && !ca[k].length)) delete ca[k]; });
          patch.cast_attrs = ca;
        }
        return patch;
      };

      /* What the Save button used to promise, said out loud. Three states only —
         writing, written, failed — because a person watching a form wants to know
         whether to walk away, not how the write is going. The failed state keeps
         the text on screen and offers the retry, since the whole point is that
         nothing is lost. */
      const setStatus = (state, msg) => {
        const el = root.querySelector('[data-tm-status]');
        if (!el) return;
        el.dataset.state = state;
        el.textContent = msg;
        el.hidden = !msg;
      };

      /* Autosave. Typing writes 600ms after it stops; a switch or a picker writes
         at once, because a change event is already a decision. Only one write is
         ever in flight, and flush() is what every reload goes through first. */
      let pendingEdit = null, editTimer = null, writing = null;
      const writeNow = async () => {
        if (editTimer) { clearTimeout(editTimer); editTimer = null; }
        if (!pendingEdit) return;
        const patch = pendingEdit;
        pendingEdit = null;
        setStatus('saving', T('Saving…', 'يحفظ…'));
        writing = (async () => {
          await save(patch, '');
          Object.assign(t, patch);   // keep the in-memory copy level with the row
        })();
        try {
          await writing;
          setStatus('saved', T('Saved', 'تم الحفظ'));
          /* Clear it after a moment. A permanent "Saved" stops being information
             and becomes furniture; the absence of a warning is the resting state. */
          setTimeout(() => {
            const el = root.querySelector('[data-tm-status]');
            if (el && el.dataset.state === 'saved') setStatus('', '');
          }, 2200);
        } catch (ex) {
          /* Put the text back so the next write carries it: a failed save must
             not quietly drop what the user typed. */
          pendingEdit = patch;
          setStatus('error', T("Couldn't save — retrying when you type again.", 'ما انحفظ — بيحاول مرة ثانية لما تكتب.'));
          throw ex;
        } finally { writing = null; }
      };
      const queueEdit = (immediate) => {
        pendingEdit = collect();
        if (editTimer) clearTimeout(editTimer);
        if (immediate) { void writeNow().catch((ex) => ctx.toastError(ex)); return; }
        editTimer = setTimeout(() => { void writeNow().catch((ex) => ctx.toastError(ex)); }, 600);
      };
      /* What reloadAfterFlush calls: finish the in-flight write AND anything still
         sitting in the debounce, so a reload one keystroke later cannot race it. */
      flushEdits = async () => { if (writing) await writing; await writeNow(); };

      /* ---- item 4 behaviour: craft search, language chips, bio switch, rate line */

      const rolesAll = (d.facets.roles || []).filter((r) => r.kind === t.kind);
      const craftLabel = (r) => (MPH.state.lang === 'ar' ? (r.ar || r.en) : (r.en || r.ar));

      const paintRate = () => {
        const el = root.querySelector('[data-p-rate-pv]');
        if (!el) return;
        const amount = val('[data-p="day_rate"]');
        const shown = !!root.querySelector('[data-p-chk="show_rate"]')?.checked;
        el.textContent = (shown && amount)
          ? T(`Houses see: ${money(Number(amount))} SAR/day`, `الشركات تشوف: ${money(Number(amount))} ريال/يوم`)
          : T('Houses see: Rate on request', 'الشركات تشوف: السعر عند الطلب');
      };

      const paintBioCount = () => {
        const which = root.querySelector('[data-p-bio].on')?.dataset.pBio || 'en';
        const box = root.querySelector(`[data-p="bio_${which}"]`);
        const out = root.querySelector('[data-p-bio-count]');
        if (box && out) out.textContent = `${box.value.length} / 400`;
      };

      const paintCraft = (q) => {
        const list = root.querySelector('[data-p-craft-list]');
        const box = root.querySelector('[data-p-craft-q]');
        if (!list || !box) return;
        const term = String(q || '').trim().toLowerCase();
        const mineIds = new Set((t.roles || []).map((r) => r.id));
        const hits = !term ? [] : rolesAll
          .filter((r) => !mineIds.has(r.id))
          .filter((r) => `${r.en || ''} ${r.ar || ''} ${r.dept || ''}`.toLowerCase().includes(term))
          .slice(0, 8);
        list.innerHTML = hits.length
          ? hits.map((r) => `<li role="option"><button type="button" class="tm-craft-hit" data-p-craft-add="${esc(r.id)}">
              <b>${esc(craftLabel(r))}</b><small class="tm-dim"> · ${esc(tx(r.dept || ''))}</small></button></li>`).join('')
          : (term ? `<li class="tm-craft-none">${esc(T('Nothing matches that.', 'ما فيه شيء يطابق.'))}</li>` : '');
        const open = !!list.innerHTML;
        list.hidden = !open;
        box.setAttribute('aria-expanded', String(open));
      };
      paintRate(); paintBioCount();

      root.addEventListener('input', (e) => {
        if (e.target.closest('[data-p-craft-q]')) { paintCraft(e.target.value); return; }
        if (e.target.closest('[data-p="bio_en"], [data-p="bio_ar"]')) paintBioCount();
        if (e.target.closest('[data-p="day_rate"]')) paintRate();
        if (e.target.closest('[data-p], [data-c]')) queueEdit(false);
      });
      root.addEventListener('change', (e) => {
        if (e.target.closest('[data-p-chk="show_rate"], [data-p="day_rate"]')) paintRate();
        if (e.target.closest('[data-p], [data-c], [data-p-chk]')) queueEdit(true);
      });

      root.addEventListener('click', async (e) => {
        const dd = e.target.closest('[data-date-del]');
        if (dd) {
          dd.disabled = true;
          try {
            ctx.api.must(await ctx.sb.from('talent_unavailable').delete().eq('id', dd.dataset.dateDel));
            await reloadDates();
          } catch (ex) { dd.disabled = false; ctx.toastError(ex); }
          return;
        }
        /* Scroll, not navigate. The sections are all on the page now, so moving
           between them must not re-render — which is what used to throw away
           unsaved typing, and is the whole reason the tabs went. */
        /* Add a craft from the search. The role rows are their own table, so
           this writes and re-renders rather than joining the autosave patch —
           but it still flushes first, so typing in the form above survives it. */
        const add = e.target.closest('[data-p-craft-add]');
        if (add) {
          try {
            const first = !(t.roles || []).length;
            ctx.api.must(await ctx.sb.from('talent_profile_roles')
              .insert({ talent_id: t.id, role_id: add.dataset.pCraftAdd, is_primary: first }));
            await reloadAfterFlush(ctx);
          } catch (ex) { ctx.toastError(ex); }
          return;
        }

        /* Language chips. The hidden input stays the single source collect()
           reads, so a chip and a save can never disagree about the array. */
        const lang = e.target.closest('[data-p-lang]');
        if (lang) {
          const code = lang.dataset.pLang;
          const field = root.querySelector('[data-p="languages"]');
          const have = list(field.value);
          const next = have.includes(code) ? have.filter((x) => x !== code) : [...have, code];
          field.value = next.join(', ');
          lang.classList.toggle('on', next.includes(code));
          lang.setAttribute('aria-pressed', String(next.includes(code)));
          queueEdit(true);
          return;
        }

        const bioBtn = e.target.closest('[data-p-bio]');
        if (bioBtn) {
          const which = bioBtn.dataset.pBio;
          root.querySelectorAll('[data-p-bio]').forEach((b) => b.classList.toggle('on', b === bioBtn));
          root.querySelectorAll('[data-p="bio_en"], [data-p="bio_ar"]').forEach((box) => {
            box.hidden = box.dataset.p !== `bio_${which}`;
          });
          paintBioCount();
          const show = root.querySelector(`[data-p="bio_${which}"]`);
          if (show) show.focus({ preventScroll: true });
          return;
        }

        const jump = e.target.closest('[data-tm-go]');
        if (jump) {
          const target = root.querySelector(`#tm-sec-${CSS.escape(jump.dataset.tmGo)}`)
            || root.querySelector(`[data-tm-sec="${jump.dataset.tmGo}"]`)
            /* basics, about, rate and contact still live inside profileTab's one
               section until item 4 splits it; send them to its top rather than
               nowhere. */
            || root.querySelector('#tm-sec-basics');
          if (target) {
            target.scrollIntoView({ behavior: MPH.reducedMotion && MPH.reducedMotion() ? 'auto' : 'smooth', block: 'start' });
            /* Focus the first field so a keyboard user lands where a mouse user
               is looking; a scroll alone leaves the caret behind. */
            const first = target.querySelector('input, select, textarea, button');
            if (first) first.focus({ preventScroll: true });
          }
          return;
        }

        if (e.target.closest('[data-tm-copy]')) {
          const f = root.querySelector('[data-tm-link]');
          if (!f) return;
          try {
            await navigator.clipboard.writeText(f.value);
            ctx.toast(T('Link copied.', 'تم نسخ الرابط.'), 'ok');
          } catch (ex) {
            /* Clipboard is refused on an insecure origin and in some embedded
               views. Select the text so it can still be copied by hand rather
               than failing with nothing to show for it. */
            f.select();
            ctx.toast(T('Press Ctrl/Cmd + C to copy.', 'اضغط Ctrl/Cmd + C للنسخ.'), 'info');
          }
          return;
        }

        const pill = e.target.closest('[data-tm-vis-pill]');
        if (pill) {
          /* Same pop the production row menu uses, so this behaves like every
             other menu in the app: Escape closes it, arrows move, a second click
             on the pill closes what is open. */
          const html = ['public', 'houses', 'hidden'].map((v) => `
            <button type="button" role="menuitemradio" class="pop-item" data-act="${v}" aria-checked="${t.visibility === v}">
              ${ui.icon(VIS_ICON[v])}
              <span><b>${esc(VIS_LABEL(v))}</b><small class="tm-dim">${esc(VIS_NOTE(v))}</small></span>
            </button>`).join('');
          MPH.menu(pill, html, {
            label: T('Who can find me', 'مين يقدر يلقاني'),
            onPick: async (v) => {
              if (!v || t.visibility === v) return;
              try {
                await save({ visibility: v }, T('Saved', 'تم الحفظ'));
                t.visibility = v;
                await reloadAfterFlush(ctx);
              } catch (ex) { ctx.toastError(ex); }
            },
          });
          return;
        }

        // --- roles
        const rm = e.target.closest('[data-role-rm]');
        if (rm) { try { ctx.api.must(await ctx.sb.from('talent_profile_roles').delete().eq('talent_id', t.id).eq('role_id', rm.dataset.roleRm)); reloadAfterFlush(ctx); } catch (ex) { ctx.toastError(ex); } return; }
        const main = e.target.closest('[data-role-main]');
        if (main) {
          try {
            // one primary only, and the index enforces it, so the old one is cleared first
            ctx.api.must(await ctx.sb.from('talent_profile_roles').update({ is_primary: false }).eq('talent_id', t.id).eq('is_primary', true));
            ctx.api.must(await ctx.sb.from('talent_profile_roles').update({ is_primary: true }).eq('talent_id', t.id).eq('role_id', main.dataset.roleMain));
            reloadAfterFlush(ctx);
          } catch (ex) { ctx.toastError(ex); }
          return;
        }

        // --- profile save
        // --- photo
        if (e.target.closest('[data-p-photo-rm]')) {
          try {
            const old = t.photo_path;
            await save({ photo_path: null }, T('Photo removed', 'تم حذف الصورة'));
            t.photo_path = null;
            await ctx.api.removeTalentPhoto(old);   // the row first, so a failed delete cannot orphan the profile
            reloadAfterFlush(ctx);
          } catch (ex) { ctx.toastError(ex); }
          return;
        }

        // --- credits
        if (e.target.closest('[data-cr-add]')) return void creditDialog(ctx, t, d);
        const crm = e.target.closest('[data-cr-rm]');
        if (crm) { try { ctx.api.must(await ctx.sb.from('talent_credits').delete().eq('id', crm.dataset.crRm)); reloadAfterFlush(ctx); } catch (ex) { ctx.toastError(ex); } return; }

        // --- media
        if (e.target.closest('[data-md-add]')) return void mediaDialog(ctx, t);
        const mrm = e.target.closest('[data-md-rm]');
        if (mrm) { try { ctx.api.must(await ctx.sb.from('talent_media').delete().eq('id', mrm.dataset.mdRm)); reloadAfterFlush(ctx); } catch (ex) { ctx.toastError(ex); } return; }
        const mp = e.target.closest('[data-md-pin]');
        if (mp) {
          try {
            ctx.api.must(await ctx.sb.from('talent_media').update({ pinned: false }).eq('talent_id', t.id));
            ctx.api.must(await ctx.sb.from('talent_media').update({ pinned: true }).eq('id', mp.dataset.mdPin));
            reloadAfterFlush(ctx);
          } catch (ex) { ctx.toastError(ex); }
          return;
        }

        // --- bookings: the moment the loop closes
        const yes = e.target.closest('[data-bk-yes]');
        if (yes) {
          yes.disabled = true;
          try {
            // Look before accepting (row 94). An empty result is the normal case and goes straight through,
            // so the extra round trip only costs the people it is protecting.
            const clash = ctx.api.must(await ctx.sb.rpc('booking_clash', { p_request: yes.dataset.bkYes })) || [];
            if (clash.length) {
              const card = yes.closest('[data-bk]');
              const act = card && card.querySelector('.tm-book-act');
              if (act) { act.insertAdjacentHTML('afterend', clashPanel(ctx, { id: yes.dataset.bkYes }, clash)); act.hidden = true; }
              MPH.icons();
              paintGoLabel(card);
              return;
            }
            await doAccept(ctx, yes.dataset.bkYes, false, null);
          } catch (ex) { yes.disabled = false; ctx.toastError(ex); }
          return;
        }

        // row 94: the confirmed path. Whatever is still ticked gets cleared in the same call as the accept,
        // so a failure cannot leave days opened for a job that never happened.
        const go = e.target.closest('[data-bk-go]');
        if (go) {
          go.disabled = true;
          const card = go.closest('[data-bk]');
          const free = [...card.querySelectorAll('[data-bk-free]:checked')].map((c) => c.dataset.bkFree);
          try { await doAccept(ctx, go.dataset.bkGo, true, free.length ? free : null); }
          catch (ex) { go.disabled = false; ctx.toastError(ex); }
          return;
        }
        const cancel = e.target.closest('[data-bk-cancel]');
        if (cancel) {
          const card = cancel.closest('[data-bk]');
          const panel = card && card.querySelector('[data-bk-clash]');
          const act = card && card.querySelector('.tm-book-act');
          if (panel) panel.remove();
          if (act) { act.hidden = false; const y = act.querySelector('[data-bk-yes]'); if (y) y.disabled = false; }
          return;
        }
        const no = e.target.closest('[data-bk-no]');
        if (no) {
          no.disabled = true;
          try {
            ctx.api.must(await ctx.sb.rpc('decline_booking', { p_request: no.dataset.bkNo, p_why: null }));
            ctx.toast(T('Declined. They have been told.', 'تم الرفض. تم إبلاغهم.'), 'ok');
            reloadAfterFlush(ctx);
          } catch (ex) { no.disabled = false; ctx.toastError(ex); }
        }
      });

      root.addEventListener('change', async (e) => {
        if (e.target.matches('[data-bk-free]')) { paintGoLabel(e.target.closest('[data-bk]')); return; }
        const f = e.target.closest('[data-p-photo]');
        if (!f || !f.files || !f.files[0]) return;
        const file = f.files[0];
        f.value = '';
        const box = root.querySelector('.tm-photo');
        if (box) box.innerHTML = `<span class="spin"></span>`;
        try {
          const old = t.photo_path;
          const path = await ctx.api.uploadTalentPhoto(t.id, file);
          await save({ photo_path: path }, T('Photo saved', 'تم حفظ الصورة'));
          t.photo_path = path;
          if (old && old !== path) await ctx.api.removeTalentPhoto(old);   // don't leave the old one behind
          reloadAfterFlush(ctx);
        } catch (ex) { ctx.toastError(ex); reloadAfterFlush(ctx); }
      });

      // the role picker's second select follows the first
      root.addEventListener('change', async (e) => {
        const ds = e.target.closest('[data-p-dept]');
        if (ds) {
          const sel = root.querySelector('[data-p-role]');
          const rs = (d.facets.roles || []).filter((r) => r.dept === ds.value && r.kind === t.kind);
          sel.disabled = !rs.length;
          sel.innerHTML = `<option value="">${rs.length ? T('Add a role…', 'أضف مهنة…') : T('No roles here', 'لا مهن هنا')}</option>` +
            rs.map((r) => `<option value="${esc(r.id)}">${esc(r.en)}</option>`).join('');
          return;
        }
        const rs2 = e.target.closest('[data-p-role]');
        if (rs2 && rs2.value) {
          try {
            ctx.api.must(await ctx.sb.from('talent_profile_roles')
              .insert({ talent_id: t.id, role_id: rs2.value, is_primary: !(t.roles || []).length }));
            reloadAfterFlush(ctx);
          } catch (ex) { ctx.toastError(ex); }
        }
      });
    },
  });

  /* ---------------------------------------------------------------- dialogs */
  function creditDialog(ctx, t, d) {
    const ui = ctx.ui;
    const roles = (t.roles || []);
    const el = ctx.modal(ctx.frame({
      title: T('Add a credit', 'أضف عملًا'),
      sub: T('Something you worked on before Klaket. A colleague or an admin can confirm it later.', 'عمل اشتغلت عليه قبل كلاكيت. يقدر زميل أو مشرف يوثّقه لاحقًا.'),
      body: `<div class="stack">
        <div class="row gap wrap">
          <label class="field grow"><span>${tx('Title')}</span><input type="text" data-c2="title_en" dir="auto" placeholder="${esc(T('The Long Road', 'الطريق الطويل'))}"></label>
          <label class="field"><span>${T('Year', 'السنة')}</span><input type="number" min="1950" max="2100" data-c2="year" placeholder="2025"></label>
        </div>
        <div class="row gap wrap">
          <!-- The option VALUE is the English project type, which is what talent_credits stores. -->
          <label class="field grow"><span>${tx('Type')}</span><select data-c2="project_type">${PROJECT_TYPES.map((x) => `<option value="${esc(x)}">${esc(T(x, PROJECT_TYPES_AR[x] || x))}</option>`).join('')}</select></label>
          <label class="field grow"><span>${T('Your role', 'دورك')}</span><select data-c2="role_id">${roles.map((r) => `<option value="${esc(r.id)}">${esc(roleName(r))}</option>`).join('')}</select></label>
        </div>
        ${t.kind === 'cast' ? `<label class="field"><span>${T('Character', 'الشخصية')}</span><input type="text" data-c2="character_name" dir="auto"></label>` : ''}
        <div class="row gap wrap">
          <label class="field grow"><span>${T('Company', 'الشركة')}</span><input type="text" data-c2="company" dir="auto"></label>
          <label class="field grow"><span>${T('Director', 'المخرج')}</span><input type="text" data-c2="director" dir="auto"></label>
        </div>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>${tx('Cancel')}</button><button class="btn btn-primary" data-c2-save>${ui.icon('plus')}${T('Add it', 'أضفه')}</button>`,
    }));
    el.addEventListener('click', async (e) => {
      if (!e.target.closest('[data-c2-save]')) return;
      const b = e.target.closest('[data-c2-save]');
      const g = (k) => (el.querySelector(`[data-c2="${k}"]`) || {}).value || '';
      if (!g('title_en').trim()) return ctx.toast(T('It needs a title.', 'يبي له عنوان.'), 'info');
      b.disabled = true;
      try {
        ctx.api.must(await ctx.sb.from('talent_credits').insert({
          talent_id: t.id, title_en: g('title_en').trim(),
          year: g('year') ? Number(g('year')) : null, project_type: g('project_type') || null,
          role_id: g('role_id') || null, character_name: g('character_name').trim() || null,
          company: g('company').trim() || null, director: g('director').trim() || null,
          source: 'self', visibility: 'public',
        }));
        ctx.closeOverlay(); reloadAfterFlush(ctx);
      } catch (ex) { b.disabled = false; ctx.toastError(ex); }
    });
    void d;
  }

  function mediaDialog(ctx, t) {
    const ui = ctx.ui;
    const el = ctx.modal(ctx.frame({
      title: T('Add your reel', 'أضف الريل حقك'),
      sub: T('A YouTube or Vimeo link. Nothing is uploaded, so nothing is slow.', 'رابط يوتيوب أو فيميو. ما فيه رفع، فما فيه بطء.'),
      body: `<div class="stack">
        <label class="field"><span>${T('Link', 'الرابط')}</span><input type="url" data-m2-url placeholder="https://www.youtube.com/watch?v=…"></label>
        <label class="tm-check"><input type="checkbox" data-m2-rights> ${T('I have permission to show this work.', 'عندي إذن بعرض هذا العمل.')}</label>
        <p class="tm-hint">${ui.icon('info')}${T('Whoever paid for a piece of work usually owns it. If you are unsure, ask the production house before showing it.', 'اللي دفع للعمل غالبًا يملكه. إذا ما أنت متأكد، اسأل شركة الإنتاج قبل ما تعرضه.')}</p>
      </div>`,
      foot: `<button class="btn btn-ghost" data-close>${tx('Cancel')}</button><button class="btn btn-primary" data-m2-save>${ui.icon('plus')}${T('Add it', 'أضفه')}</button>`,
    }));
    el.addEventListener('click', async (e) => {
      if (!e.target.closest('[data-m2-save]')) return;
      const b = e.target.closest('[data-m2-save]');
      const url = (el.querySelector('[data-m2-url]') || {}).value || '';
      const ok = (el.querySelector('[data-m2-rights]') || {}).checked;
      const prov = /youtube\.com|youtu\.be/.test(url) ? 'youtube' : /vimeo\.com/.test(url) ? 'vimeo' : null;
      if (!prov) return ctx.toast(T('A YouTube or Vimeo link, please.', 'رابط يوتيوب أو فيميو، لو سمحت.'), 'info');
      if (!ok) return ctx.toast(T('Tick the permission box first.', 'علّم على خانة الإذن أول.'), 'info');
      b.disabled = true;
      try {
        ctx.api.must(await ctx.sb.from('talent_media').insert({
          talent_id: t.id, kind: 'reel', provider: prov, url: url.trim(),
          rights_confirmed: true, pinned: !(t.media || []).length, visibility: 'public',
        }));
        ctx.closeOverlay(); reloadAfterFlush(ctx);
      } catch (ex) { b.disabled = false; ctx.toastError(ex); }
    });
  }

  /* ---------------------------------------------------------------- #requests
     Its own place in the rail rather than a tab inside the profile, because a
     request has a clock on it and a profile does not. It renders the pane the
     profile used to hold and reuses that view's mount, so accept, decline and
     the clash check stay one implementation rather than two. */
  MPH.view('requests', {
    load: (ctx) => MPH.views.me.load(ctx),
    render(ctx, d) {
      MPH.hasTalent = !!d.me;
      const ui = ctx.ui;
      if (!d.me) {
        return `<div class="page tm-page">${ui.empty('inbox',
          T('No requests yet', 'لا طلبات بعد'),
          T('Make a profile and production houses can book you.', 'أنشئ ملفًا وتقدر الشركات تحجزك.'),
          `<a class="btn btn-primary" href="#me">${esc(T('Create my profile', 'أنشئ ملفي'))}</a>`)}</div>`;
      }
      const all = d.me.bookings || [];
      const open = all.filter((b) => b.status === 'sent');
      const past = all.filter((b) => b.status !== 'sent');
      MPH.talentOpenRequests = open.length;
      if (MPH.refreshRail) MPH.refreshRail();
      return `<div class="page tm-page">
        ${ui.pageHead({
          eyebrow: 'Klaket',
          title: T('Requests', 'الطلبات'),
          sub: open.length
            ? T(`${open.length} waiting on you`, `${open.length} بانتظارك`)
            : T('Nothing waiting on you', 'لا شيء ينتظرك'),
        })}
        ${bookingsTab(ctx, open, past)}
      </div>`;
    },
    mount: (root, ctx, d) => MPH.views.me.mount(root, ctx, d),
  });
})();
