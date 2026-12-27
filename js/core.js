/* MPH platform core: namespace, view registry, UI state, formatting, i18n. */
(function () {
  const MPH = (window.MPH = window.MPH || {});

  /* ---------- view registry ----------
     A view is {
       load?(ctx)            -> Promise<data>   fetch what the screen needs (runs before render)
       render(ctx, data)     -> html string
       mount?(root, ctx, data)                  attach listeners (root is a fresh node every render)
     }
     ctx: { route, params, production, role, isClient, canEdit, canSeeInternal, go, reload, toast, modal, drawer,
            closeOverlay, frame, t, ui, esc, api, sb, state, session } */
  MPH.views = {};
  MPH.view = (id, def) => { MPH.views[id] = def; };

  /* ---------- UI state (per viewer, not data) ---------- */
  const saved = (() => { try { return JSON.parse(localStorage.getItem('mph.platform.ui') || '{}'); } catch (e) { return {}; } })();

  /* The language is one choice across the whole of Klaket, not one per surface. The marketing site
     (site/core/lang.js) writes it to 'klaket.lang' and puts it in the URL as ?lang=; the app used to keep
     its own copy inside mph.platform.ui and ignore both, so somebody who read klaket.ai in Arabic and then
     signed in was handed an English app. Read order is the same as the site's: the URL wins (a link someone
     was sent carries the language they were reading in), then the shared key, then whatever the app saved
     before this existed, then English. */
  const LANG_KEY = 'klaket.lang';
  const readLang = () => {
    try {
      const q = new URLSearchParams(location.search).get('lang');
      if (q === 'ar' || q === 'en') return q;
      const shared = localStorage.getItem(LANG_KEY);
      if (shared === 'ar' || shared === 'en') return shared;
    } catch (e) { /* storage or URL unavailable */ }
    return saved.lang === 'ar' ? 'ar' : 'en';
  };

  MPH.state = Object.assign({ previewClient: false, orgId: null }, saved, { lang: readLang() });
  MPH.saveState = () => {
    try {
      localStorage.setItem('mph.platform.ui', JSON.stringify({ lang: MPH.state.lang, orgId: MPH.state.orgId }));
      localStorage.setItem(LANG_KEY, MPH.state.lang);   // the site reads this one
    } catch (e) { /* storage unavailable */ }
  };
  /* The one place the language changes. Everything else calls this, so the shared key, the <html> attributes
     and the redraw can never fall out of step. Returns whether anything actually changed. */
  MPH.setLang = (next) => {
    if (next !== 'ar' && next !== 'en' || next === MPH.state.lang) return false;
    MPH.state.lang = next;
    MPH.saveState();
    return true;
  };

  /* ---------- formatting ---------- */
  MPH.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* A name the user chose, put inside a sentence we wrote. Arabic titles in an English line (and the reverse) are
     reordered by the bidirectional algorithm, which drags the neighbouring digits and separators with them:
     "رحلة الصحراء · 4 versions · 21 lookbook items" rendered as "4 · رحلة الصحراء versions · 21 lookbook items",
     the count torn off its noun. <bdi> isolates the run so the sentence around it keeps its own order. */
  MPH.bdi = (s) => `<bdi>${MPH.esc(s)}</bdi>`;

  /* A scene's strip kind, the stripboard's convention: INT/EXT crossed with day/night, and dawn/dusk/golden hour
     as its own colour because it is its own scheduling problem. Lifted out of views/stripboard.js so the shot
     list, the breakdown and the storyboard read a scene the same way the schedule does. */
  MPH.sceneIE = (s) => s.int_ext || (/^\s*EXT/i.test(s.heading || '') ? 'EXT' : /^\s*INT/i.test(s.heading || '') ? 'INT' : '');
  MPH.sceneKind = (s) => (/dawn|dusk|golden|sunrise|sunset|magic/i.test(s.day_night || '') ? 'dawn'
    : `${/EXT/i.test(MPH.sceneIE(s)) ? 'ext' : 'int'}-${/night/i.test(s.day_night || '') ? 'night' : 'day'}`);
  /* ---- years of experience, as a band ------------------------------------
     Stored as an integer, because that is the column and because existing
     profiles hold real numbers. Asked and shown as a band, because nobody
     knows whether they have been doing this eleven years or twelve, and a
     number box makes them decide. The stored value is the bottom of the band,
     so a profile written before this still falls in the right one.

     One list, used by the form that asks and by every card that shows, so the
     two cannot disagree about where 12 years belongs. */
  /* Set by the #me view once it knows whether a talent profile exists; the
     rail reads it to decide between "Join" and "My profile". Undefined before
     that first load, which reads as "not yet", which is the safe word. */
  MPH.hasTalent = false;

  /* Languages are stored as codes and were being printed as codes: a profile
     said "ar" and "en" at people, which is a column name, not an answer. The
     list is short because it is what a Saudi crew marketplace actually fields;
     anything unknown falls through to the code rather than disappearing. */
  const LANG_NAMES = {
    ar: ['Arabic', 'العربية'], en: ['English', 'الإنجليزية'], fr: ['French', 'الفرنسية'],
    ur: ['Urdu', 'الأردية'], hi: ['Hindi', 'الهندية'], tl: ['Filipino', 'الفلبينية'],
    es: ['Spanish', 'الإسبانية'], de: ['German', 'الألمانية'], tr: ['Turkish', 'التركية'],
  };
  MPH.langName = (code) => {
    const hit = LANG_NAMES[String(code || '').trim().toLowerCase()];
    if (!hit) return code;
    return MPH.state && MPH.state.lang === 'ar' ? hit[1] : hit[0];
  };

  MPH.YEAR_BANDS = [
    { from: 0,  to: 2 },
    { from: 3,  to: 5 },
    { from: 6,  to: 10 },
    { from: 11, to: 15 },
    { from: 16, to: null },
  ];
  MPH.yearsBand = (n) => {
    const v = Number(n);
    if (!Number.isFinite(v)) return null;
    const hit = MPH.YEAR_BANDS.find((b) => v >= b.from && (b.to == null || v <= b.to));
    return hit ? hit.from : null;
  };
  MPH.yearsLabel = (n) => {
    const from = MPH.yearsBand(n);
    if (from == null) return '';
    const b = MPH.YEAR_BANDS.find((x) => x.from === from);
    const ar = MPH.state && MPH.state.lang === 'ar';
    if (b.to == null) return ar ? `+${b.from} سنة` : `${b.from}+ yrs`;
    return ar ? `${b.from}–${b.to} سنة` : `${b.from}–${b.to} yrs`;
  };

  MPH.sar = (n, opts = {}) => {
    const v = Math.round(Number(n) || 0).toLocaleString('en-US');
    return opts.bare ? v : 'SAR ' + v;
  };
  MPH.sarK = (n) => {
    n = Number(n) || 0;
    return 'SAR ' + (Math.abs(n) >= 1000 ? (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1) + 'K' : Math.round(n));
  };
  MPH.pct = (n, d = 0) => ((Number(n) || 0) * 100).toFixed(d) + '%';
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  /* Every date in the app came out of here in English, so an Arabic sentence
     read "متاح من 22 Dec". Two files had already written their own Arabic month
     list to get around it — flow.js and talent.js — which is the signal that
     the gap belonged here rather than in each caller. Those two copies can
     point at this when somebody is next in them; a third was not the answer. */
  const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
                     'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const inAr = () => MPH.state && MPH.state.lang === 'ar';
  const mon = (i) => (inAr() ? MONTHS_AR[i] : MONTHS[i]);
  const dow = (i) => (inAr() ? DAYS_AR[i] : DAYS[i]);
  MPH.date = (iso, style = 'short') => {
    if (!iso) return '';
    const d = new Date(String(iso).length === 10 ? iso + 'T00:00:00' : iso);
    if (isNaN(d)) return '';
    if (style === 'day') return `${dow(d.getDay())} ${d.getDate()} ${mon(d.getMonth())}`;
    if (style === 'long') return `${dow(d.getDay())}, ${d.getDate()} ${mon(d.getMonth())} ${d.getFullYear()}`;
    if (style === 'time') return d.toTimeString().slice(0, 5);
    return `${d.getDate()} ${mon(d.getMonth())}`;
  };
  MPH.time = (t) => (t ? String(t).slice(0, 5) : '');
  /* local calendar date (Riyadh is UTC+3, so a UTC date is wrong for the first hours after midnight) */
  MPH.today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  MPH.daysUntil = (iso) => iso ? Math.round((new Date(iso + 'T00:00:00') - new Date(MPH.today() + 'T00:00:00')) / 86400000) : null;
  MPH.eighths = (n) => { n = Number(n) || 0; const w = Math.floor(n / 8), r = n % 8; return w ? (r ? `${w} ${r}/8` : `${w}`) : `${r}/8`; };
  MPH.hue = (s) => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  /* Whether a production has a client to show, email, send approvals to, or hand a client view at all. There is
     no clients table and no productions.client_id (see BUILD_GUIDE.md) — client_name is the only record of who
     the client is, so a production the new-production wizard let through without one ("You can add the client
     later") has an empty client_name. Every screen that offers a client action (the header, the Brief, Concepts,
     Script, the Breakdown, the Treatment) must agree on this one check instead of re-deriving it. */
  MPH.hasClient = (prod) => !!(prod && String(prod.client_name || '').trim());
  MPH.debounce = (fn, ms = 400) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /* ---------- i18n (shell and common labels) ---------- */
  const AR = {
    'Home': 'الرئيسية', 'Productions': 'الإنتاجات', 'Marketplace': 'السوق',
    'My profile': 'ملفي', 'Me': 'أنا', 'Requests': 'الطلبات', 'Join': 'سجّل', 'Create a workspace': 'أنشئ مساحة عمل', 'Messages': 'الرسائل', 'Tasks': 'المهام', 'Settings': 'الإعدادات', 'Team': 'الفريق',
    'Overview': 'نظرة عامة', 'Script': 'النص', 'AI Breakdown': 'التفريغ الذكي', 'Stripboard': 'لوحة الجدولة', 'Shot List': 'قائمة اللقطات',
    'Storyboard': 'القصة المصورة', 'Budget & Bid': 'الميزانية والعرض', 'Crew & Talent': 'الطاقم والمواهب', 'Calendar': 'التقويم',
    'Call Sheets': 'أوراق الاستدعاء', 'Locations': 'المواقع', 'Review & Approvals': 'المراجعة والاعتماد',
    'Pre-production': 'ما قبل الإنتاج', 'Production': 'الإنتاج', 'Post-production': 'ما بعد الإنتاج',
    'Dailies & Media': 'اللقطات اليومية والوسائط', 'Edit & Versions': 'المونتاج والنسخ', 'Finishing': 'التشطيب',
    'Deliverables': 'التسليمات', 'Wrap Report': 'تقرير الختام', 'Shoot Day': 'يوم التصوير',
    'Treatment': 'المعالجة', 'Brief': 'الموجز', 'Concepts': 'الأفكار', 'Choose a phase': 'اختر مرحلة', 'Time': 'الوقت', 'Visual': 'الصورة', 'Audio': 'الصوت', 'AV': 'صوت وصورة', 'Screenplay': 'السيناريو', 'Shots': 'اللقطات', 'Visual blueprint': 'المخطط البصري', 'Checks': 'الفحوص', 'Complete': 'مكتملة', 'In progress': 'جارية', 'Up next': 'التالية', 'Documents': 'المستندات',
    'Search': 'بحث', 'Preview client view': 'معاينة عرض العميل', 'Back to producer view': 'العودة لعرض المنتج',
    'Theme': 'المظهر', 'Light': 'فاتح', 'Dark': 'داكن', 'System (follows your device)': 'النظام (يتبع جهازك)',
    'AI production assistant': 'مساعد الإنتاج الذكي', 'Dismiss': 'إغلاق',
    'New production': 'إنتاج جديد', 'Sign out': 'تسجيل الخروج', 'Soon': 'قريبًا', 'Coming soon': 'قريبًا',
    'Story': 'القصة', 'Breakdown': 'التفريغ', 'Visualize': 'التصوّر', 'Schedule': 'الجدولة', 'Budget': 'الميزانية',
    'Team & places': 'الفريق والمواقع', 'Shoot': 'التصوير', 'Edit': 'المونتاج', 'Approve': 'الاعتماد', 'Finish & deliver': 'التشطيب والتسليم', 'Close': 'الختام',
    'Picture style': 'أسلوب الصور', 'Sketch': 'رسم', 'Realistic': 'واقعي', 'Animated': 'رسوم متحركة',
    'Pencil storyboard panels': 'لوحات ستوري بورد بالرصاص', 'Photoreal film stills': 'لقطات سينمائية واقعية', 'Animated feature frames': 'لقطات بأسلوب الأفلام المتحركة',
    'new pictures use this style': 'الصور الجديدة بهذا الأسلوب',
    'Phase one': 'المرحلة الأولى', 'Phase two': 'المرحلة الثانية', 'Phase three': 'المرحلة الثالثة', 'Post and delivery': 'ما بعد الإنتاج والتسليم',
  };
  MPH.AR = AR;                       // js/i18n-ar.js adds the per-screen dictionaries to this
  MPH.t = (s) => (MPH.state.lang === 'ar' && AR[s]) || s;
  /* For a string that is only ever said on one screen and is not worth a dictionary key: T('Confirmed',
     'مؤكد'). Views used to each define their own local copy of this (five of them, three spellings), so it
     lives here now and arrives on ctx as well. */
  MPH.T = (en, ar) => (MPH.state.lang === 'ar' && ar) || en;
  /* Arabic has its own plural rules and no "add an s": a count needs the two forms written out, not built.
     n(2, 'person', 'people', 'شخص', 'أشخاص') */
  MPH.plural = (n, one, many, oneAr, manyAr) => (MPH.state.lang === 'ar'
    ? `${n} ${n === 1 ? (oneAr || one) : (manyAr || oneAr || many)}`
    : `${n} ${n === 1 ? one : (many || one + 's')}`);
})();
