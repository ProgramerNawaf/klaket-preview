/* The one-screen sign-up — template 5, "Crew pass".

   Four questions on one page instead of four pages: email, who you are, about
   you, and the consent that finishes it. Each is a card that is locked, active
   or done, and a crew pass beside them builds itself out of the answers.

   WHAT THIS SHARES WITH THE OLD STEPPED FLOW, deliberately and exactly:
   - the Supabase client and its options, including the pinned storage key
   - signInWithOtp / verifyOtp, and emailRedirectTo pointing back at this page
   - the profile upsert after every part, so closing the tab loses only the
     part being typed
   - create_org on finish, and onboarded_at, so the app's gate opens and
     nobody is asked "tell us about you" on the other side of a form that
     just asked exactly that
   - localStorage 'klaket.join', which talent-me.js reads to prefill the
     profile builder. Cleared for production houses only — a freelancer's
     craft, rate and days still have to survive the hop.

   COPY. Strings that already exist are read from KLDATA.join, so the terms
   link, the resend clock and the verify errors stay in one place — notably
   termsHtml, which carries the /terms/ and /privacy/ hrefs. Strings that are
   new to this screen are defined below as en/ar pairs rather than in data.js
   and ar.js, because exactly one module consumes them and a missing Arabic
   line should be visible where it is written, not three files away. */
(function () {
  const root = document.querySelector('[data-section="join-pass"]');
  if (!root) return;

  const X = window.KLFIELDS;
  const D = window.KLDATA || {};
  const J = D.join || {};
  const KEY = 'klaket.join';

  const isAr = () => document.documentElement.lang === 'ar';
  const T = (en, ar) => (isAr() ? ar : en);
  const num = (n) => (isAr() ? X.toArabicDigits(String(n)) : String(n));
  const still = () => !!(window.KL && KL.reduced) ||
    (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* --------------------------------------------------------------- copy */
  const ROLES = [
    ['🎥', 'DoP', 'مدير تصوير'], ['📹', 'Camera op', 'مشغّل كاميرا'],
    ['💡', 'Gaffer', 'فنّي إضاءة'], ['🎙️', 'Sound', 'صوت'],
    ['🎬', 'Director', 'مخرج'], ['✂️', 'Editor', 'مونتير'],
    ['🎨', 'Art', 'فن'], ['💄', 'Hair & make-up', 'شعر ومكياج'],
    ['🎭', 'Actor', 'ممثل'], ['🗣️', 'Voice', 'تعليق صوتي'],
    ['🚁', 'Drone', 'درون'], ['📋', '1st AD', 'مساعد مخرج أول'],
  ];
  const TEAMS = [
    ['🙋', 'Just me', 'أنا فقط'], ['👥', '2–10', '٢–١٠'],
    ['🏢', '11–50', '١١–٥٠'], ['🏙️', '50+', '+٥٠'],
  ];

  const C = {
    title: T('Create your Klaket account', 'أنشئ حسابك في كلاكيت'),
    blurb: T('One screen. No password.', 'شاشة واحدة. بدون كلمة مرور.'),
    email: { h: T('Your email', 'بريدك'), s: T('Email or Google · no password needed', 'بريد أو جوجل · بدون كلمة مرور'),
      label: T('Email', 'البريد الإلكتروني'), google: T('Continue with Google', 'المتابعة بحساب جوجل'),
      or: T('or with email', 'أو بالبريد'), send: T('Send code ✉️', 'أرسل الرمز ✉️'),
      bad: T('🙈 That email looks off. Try name@example.com', '🙈 يبدو البريد غير صحيح. جرّب name@example.com'),
      viaGoogle: T('via Google', 'عبر جوجل') },
    type: { h: T('Who are you?', 'من أنت؟'), s: T('Pick one · switch any time', 'اختر واحدًا · يمكنك التغيير لاحقًا'),
      talent: T('Crew & cast', 'طاقم وممثلون'), talentS: T("I'm looking for work", 'أبحث عن عمل'),
      prod: T('Production', 'إنتاج'), prodS: T('I hire crew and cast', 'أوظّف طاقمًا وممثلين') },
    about: { h: T('About you', 'عنك'), s: T('What producers or crew see first', 'أول ما يراه المنتجون أو الطاقم'),
      name: T('Full name', 'الاسم الكامل'), mobile: T('Mobile', 'الجوال'),
      roles: T('What do you do on set?', 'ماذا تعمل في موقع التصوير؟'), rolesHint: T('pick all that fit', 'اختر كل ما ينطبق'),
      rate: T('Day rate', 'أجر اليوم'), rateHint: T('optional', 'اختياري'),
      company: T('Company name', 'اسم الشركة'), team: T('Team size', 'حجم الفريق'),
      go: T('Continue →', 'متابعة →'),
      noName: T('👋 Add your name', '👋 أضف اسمك'), noRole: T('🎥 Pick at least one role', '🎥 اختر دورًا واحدًا على الأقل'),
      noCo: T('🏢 Add your company name', '🏢 أضف اسم شركتك') },
    action: { h: T('Action!', 'أكشن!'), s: T('One tick and you are in', 'علامة واحدة وتدخل'),
      go: T('🎬 Create my account', '🎬 أنشئ حسابي'), working: T('Creating…', 'جارٍ الإنشاء…') },
    pass: { crew: 'CREW PASS', prod: 'PRODUCTION PASS',
      name: T('Your name', 'اسمك'), role: T('Pick your role', 'اختر دورك'),
      producer: T('Producer', 'منتج'),
      pending: T('⏳ Pending', '⏳ قيد الانتظار'),
      confirmed: T('✉️ Email confirmed · ⏳ finishing', '✉️ تم تأكيد البريد · ⏳ جارٍ الإنهاء'),
      all: T('✅ ALL ACCESS', '✅ دخول كامل') },
    win: { h: (n) => T(`You're in, ${n}! 🎉`, `دخلت يا ${n}! 🎉`), go: T('Go to my home →', 'إلى صفحتي →') },
    edit: T('Edit ✏️', 'تعديل ✏️'),
  };

  /* --------------------------------------------------------------- state */
  const blank = {
    email: '', verified: false, viaGoogle: false,
    type: '', name: '', phone: '', roles: [], rate: '', company: '', team: '',
    done: false,
  };
  let s = Object.assign({}, blank);
  try {
    const held = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (held && typeof held === 'object') s = Object.assign(s, held.pass || {});
  } catch (e) { /* storage off; the screen still works, it just forgets */ }

  const save = () => {
    try {
      const held = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
      held.pass = s;
      /* The shape talent-me.js reads. Kept in step here rather than only at
         the end, so a tab closed on the last card still prefills. */
      held.type = s.type;
      held.professions = s.roles.map((r) => r[1]);
      held.rate = s.rate;
      localStorage.setItem(KEY, JSON.stringify(held));
    } catch (e) { /* storage off */ }
  };

  const ask = (q) => (new URLSearchParams(location.search)).get(q) || '';
  if (!s.type && /^(production|crew|talent)$/.test(ask('as'))) {
    s.type = ask('as') === 'production' ? 'production' : 'talent';
  }

  /* ------------------------------------------------------------ supabase */
  function client() {
    const cfg = window.MPH_CONFIG;
    if (!window.supabase || !cfg) return null;
    if (/PLACEHOLDER/.test(String(cfg.supabaseUrl) + String(cfg.supabaseKey))) return null;
    return window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: {
        persistSession: true, autoRefreshToken: true, detectSessionInUrl: true,
        /* Pinned, as everywhere else — see MPH_CONFIG.authStorageKey. */
        storageKey: cfg.authStorageKey,
      },
    });
  }
  const signupUrl = () => {
    const u = new URL(location.pathname, location.href);
    const q = new URLSearchParams(location.search);
    ['as', 'lang', 'db'].forEach((k) => { if (q.get(k)) u.searchParams.set(k, q.get(k)); });
    return u.href;
  };
  const appUrl = () => {
    const base = String(J.appHref || '../app/').replace(/^\.\.\//, '').replace(/#.*$/, '');
    const u = new URL(base, (window.KL && KL.SITE) || location.href);
    if (s.type === 'talent') u.hash = 'me';
    return u.href;
  };

  /* --------------------------------------------------------------- parts */
  const PARTS = ['email', 'type', 'about', 'action'];
  const complete = {
    email: () => s.verified,
    type: () => !!s.type,
    about: () => s.name.trim().length > 1 &&
      (s.type === 'production' ? s.company.trim().length > 1 : s.roles.length > 0),
    action: () => s.done,
  };
  /* The open card is the first incomplete one, unless somebody pressed Edit. */
  let forced = null;
  const activePart = () => forced || PARTS.find((p) => !complete[p]()) || 'action';

  /* --------------------------------------------------------------- views */
  function emailBody() {
    /* Verified normally means this card is collapsed to its summary and this
       never runs. It DOES run for one case: pressing Edit on a verified
       email. Returning '' there opened the card onto nothing — no field, no
       Google button, no way back out — which reads as "it will not let me
       change my email", because that is exactly what it was.

       Editing a verified address means un-verifying it: a different address
       has not been confirmed, whatever the last one did. So the field returns
       carrying the old value to correct, and the code has to be sent again. */
    if (s.verified && forced !== 'email') return '';
    if (s.verified && forced === 'email') {
      s.verified = false;
      s.sent = false;
      resendAt = 0;
      save();
    }
    const sent = s.sent;
    const n = X.otpLength();
    const boxes = Array.from({ length: n }, (_, i) =>
      `<input class="jp__otpi" type="text" inputmode="numeric" maxlength="1" data-otp="${i}"
        aria-label="${esc(T('Digit', 'رقم'))} ${num(i + 1)}" ${i === 0 ? 'autocomplete="one-time-code"' : ''}>`).join('');
    return `
      <button type="button" class="jp__google" data-act="google">
        <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
          <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/>
          <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"/>
          <path fill="#FBBC05" d="M3.97 10.72a5.41 5.41 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z"/>
          <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/>
        </svg>
        <span>${esc(C.email.google)}</span>
      </button>
      <p class="jp__or">${esc(C.email.or)}</p>
      <div class="jp__f">
        <label class="jp__lbl" for="jp-em">${esc(C.email.label)}</label>
        <div class="jp__w" id="jp-wem"${s.email && /^\S+@\S+\.\S+$/.test(s.email) ? ' data-valid="1"' : ''}>
          <input class="jp__inp" type="email" id="jp-em" name="email" inputmode="email"
            autocomplete="email" value="${esc(s.email)}" aria-describedby="jp-emerr">
          <span class="jp__ok" aria-hidden="true">📧</span>
        </div>
        <p class="jp__err" id="jp-emerr" role="alert"></p>
      </div>
      ${sent ? '' : `<button type="button" class="jp__go" data-act="send">${esc(C.email.send)}</button>`}
      ${sent ? `
      <div class="jp__otpw">
        <p>${esc(T('📬 Sent a {n}-digit code from {from} to {email}', '📬 أرسلنا رمزًا من {n} أرقام من {from} إلى {email}')
            .replace('{n}', num(n))
            .replace('{from}', (window.MPH_CONFIG || {}).mailFrom || T('Klaket', 'كلاكيت'))
            .replace('{email}', s.email))}</p>
        <div class="jp__otp" id="jp-otp">${boxes}</div>
        <p class="jp__err" id="jp-coderr" role="alert"></p>
        <div class="jp__links">
          <button type="button" data-resend></button>
          <button type="button" data-act="wrong">${esc(T('Wrong email?', 'البريد غير صحيح؟'))}</button>
        </div>
      </div>` : ''}`;
  }

  function typeBody() {
    const card = (val, em, b, sub) => `
      <button type="button" class="jp__tc" data-type="${val}" aria-pressed="${s.type === val}">
        <span class="jp__tce" aria-hidden="true">${em}</span>
        <b>${esc(b)}</b><span>${esc(sub)}</span>
      </button>`;
    return `<div class="jp__types">
      ${card('talent', '🎭', C.type.talent, C.type.talentS)}
      ${card('production', '🎬', C.type.prod, C.type.prodS)}
    </div>`;
  }

  function aboutBody() {
    const prod = s.type === 'production';
    const roleChips = ROLES.map(([em, en, ar]) => {
      const on = s.roles.some((r) => r[1] === en);
      return `<button type="button" class="jp__chip" data-role="${esc(en)}" aria-pressed="${on}">`
        + `<span class="jp__chipe" aria-hidden="true">${em}</span>`
        + `<span>${esc(T(en, ar))}</span></button>`;
    }).join('');
    const teamChips = TEAMS.map(([em, en, ar]) => `
      <button type="button" class="jp__chip" data-team="${esc(en)}" aria-pressed="${s.team === en}">`
      + `<span class="jp__chipe" aria-hidden="true">${em}</span>`
      + `<span>${esc(T(en, ar))}</span></button>`).join('');
    return `
      <div class="jp__f">
        <label class="jp__lbl" for="jp-nm">${esc(C.about.name)}</label>
        <div class="jp__w" id="jp-wnm"${s.name.trim().length > 1 ? ' data-valid="1"' : ''}>
          <input class="jp__inp" type="text" id="jp-nm" autocomplete="name" value="${esc(s.name)}" aria-describedby="jp-nmerr">
          <span class="jp__ok" aria-hidden="true">👋</span>
        </div>
        <p class="jp__err" id="jp-nmerr" role="alert"></p>
      </div>
      <div class="jp__f">
        <label class="jp__lbl" for="jp-ph">${esc(C.about.mobile)}</label>
        <div class="jp__w jp__w--pre" id="jp-wph"${/^5\d{8}$/.test(X.toLatinDigits(s.phone).replace(/\D/g, '')) ? ' data-valid="1"' : ''}>
          <span class="jp__pre" aria-hidden="true">🇸🇦 +966</span>
          <input class="jp__inp" type="tel" id="jp-ph" inputmode="tel" autocomplete="tel-national"
            value="${esc(X.phoneDisplay ? X.phoneDisplay(s.phone) : s.phone)}" aria-describedby="jp-pherr">
          <span class="jp__ok" aria-hidden="true">📱</span>
        </div>
        <p class="jp__err" id="jp-pherr" role="alert"></p>
      </div>
      ${prod ? `
      <div class="jp__f">
        <label class="jp__lbl" for="jp-co">${esc(C.about.company)}</label>
        <div class="jp__w" id="jp-wco"${s.company.trim().length > 1 ? ' data-valid="1"' : ''}>
          <input class="jp__inp" type="text" id="jp-co" autocomplete="organization" value="${esc(s.company)}" aria-describedby="jp-coerr">
          <span class="jp__ok" aria-hidden="true">🏢</span>
        </div>
        <p class="jp__err" id="jp-coerr" role="alert"></p>
      </div>
      <div class="jp__f">
        <span class="jp__lbl">${esc(C.about.team)}</span>
        <div class="jp__chips">${teamChips}</div>
      </div>` : `
      <div class="jp__f">
        <span class="jp__lbl">${esc(C.about.roles)} <span class="jp__hint">· ${esc(C.about.rolesHint)}</span></span>
        <div class="jp__chips">${roleChips}</div>
        <p class="jp__err" id="jp-rlerr" role="alert"></p>
      </div>
      <div class="jp__f">
        <label class="jp__lbl" for="jp-rt">${esc(C.about.rate)} <span class="jp__hint">· ${esc(C.about.rateHint)}</span></label>
        <div class="jp__w jp__w--suf" id="jp-wrt">
          <input class="jp__inp" type="text" id="jp-rt" inputmode="numeric" value="${esc(s.rate)}">
          <span class="jp__suf" aria-hidden="true">${esc(T('SAR/day', 'ريال/يوم'))}</span>
          <span class="jp__ok" aria-hidden="true">💰</span>
        </div>
      </div>`}
      <button type="button" class="jp__go" data-act="about-go">${esc(C.about.go)}</button>`;
  }

  function actionBody() {
    return `
      <label class="jp__consent">
        <input type="checkbox" id="jp-terms">
        <span>${J.account && J.account.termsHtml ? J.account.termsHtml : esc(T('I agree to the Terms and Privacy policy', 'أوافق على الشروط وسياسة الخصوصية'))}</span>
      </label>
      <p class="jp__err" id="jp-tmerr" role="alert"></p>
      <button type="button" class="jp__go" data-act="finish">${esc(C.action.go)}</button>
      <p class="jp__msg" data-msg></p>`;
  }

  const SUM = {
    email: () => `✅ ${esc(s.email)}${s.viaGoogle ? ' · ' + esc(C.email.viaGoogle) : ''}`,
    type: () => s.type === 'production' ? `🎬 ${esc(C.type.prod)}` : `🎭 ${esc(C.type.talent)}`,
    about: () => {
      const bits = [esc(s.name)];
      if (s.type === 'production') { if (s.company) bits.push(esc(s.company)); }
      else if (s.roles.length) bits.push(esc(s.roles.map((r) => T(r[1], r[2])).join(' · ')));
      return '✅ ' + bits.join(' · ');
    },
    action: () => '✅ ' + esc(C.action.go),
  };

  const HEAD = {
    email: ['✉️', C.email.h, C.email.s],
    type: ['🎭', C.type.h, C.type.s],
    about: ['🙋', C.about.h, C.about.s],
    action: ['🎬', C.action.h, C.action.s],
  };
  const BODY = { email: emailBody, type: typeBody, about: aboutBody, action: actionBody };

  /* -------------------------------------------------------------- render */
  function render() {
    const act = activePart();
    root.setAttribute('data-type', s.type || '');
    root.innerHTML = `
      <header class="jp__head">
        <h1>${esc(C.title)}</h1>
        <p>${esc(C.blurb)}</p>
      </header>
      <div class="jp__blocks">
        ${PARTS.map((p) => {
          const state = p === act ? 'active' : complete[p]() ? 'done' : 'locked';
          const [em, h, sub] = HEAD[p];
          return `<section class="jp__blk" data-part="${p}" data-state="${state}">
            <div class="jp__ask">
              <span class="jp__em" aria-hidden="true">${em}</span>
              <span class="jp__tx"><b>${esc(h)}</b><span>${esc(sub)}</span></span>
            </div>
            ${state === 'active' ? `<div class="jp__body">${BODY[p]()}</div>` : ''}
            ${state === 'done' ? `<div class="jp__sum">${SUM[p]()}
              <button type="button" class="jp__edit" data-edit="${p}">${esc(C.edit)}</button></div>` : ''}
          </section>`;
        }).join('')}
      </div>
      <aside class="jp__side" aria-label="${esc(T('Your pass', 'بطاقتك'))}">
        <div class="jp__lanyard" aria-hidden="true"></div>
        <div class="jp__pass" id="jp-pass">
          <div class="jp__band"><span>KLAKET</span><span class="jp__btype">${C.pass.crew}</span></div>
          <div class="jp__face" id="jp-face" aria-hidden="true">🎬</div>
          <div class="jp__bd">
            <b class="jp__bname" id="jp-bname">${esc(C.pass.name)}</b>
            <span class="jp__brole" id="jp-brole">${esc(C.pass.role)}</span>
            <span class="jp__bmail" id="jp-bmail">you@email.com</span>
            <div class="jp__bstat" id="jp-bstat">${esc(C.pass.pending)}</div>
            <div class="jp__barcode" aria-hidden="true"></div>
          </div>
        </div>
      </aside>
      <div class="jp__win" role="status">
        <span class="jp__winem" aria-hidden="true">🪪</span>
        <h2>${esc(C.win.h((s.name.trim().split(/\s+/)[0]) || ''))}</h2>
        <a href="${esc(appUrl())}">${esc(C.win.go)}</a>
      </div>`;
    pass();
    if (s.sent) startResendClock();
    const first = root.querySelector('.jp__blk[data-state="active"] input, .jp__blk[data-state="active"] .jp__tc');
    if (first && s.touched) first.focus({ preventScroll: true });
  }

  /* The pass. Rewrites its own text rather than re-rendering, so the sway is
     not restarted on every keystroke; it jigs only when something changed. */
  let lastSig = '';
  function pass() {
    const set = (id, v) => { const e = root.querySelector(id); if (e) e.textContent = v; };
    const first = s.roles[0];
    set('#jp-bname', s.name.trim() || C.pass.name);
    set('#jp-brole', s.type === 'production'
      ? (s.company.trim() ? `${C.pass.producer} · ${s.company.trim()}` : C.pass.producer)
      : (s.roles.length ? s.roles.map((r) => T(r[1], r[2])).join(' · ') : C.pass.role));
    set('#jp-face', s.type === 'production' ? '🎬' : (first ? first[0] : '🎬'));
    set('#jp-bmail', s.email || 'you@email.com');
    set('.jp__btype', s.type === 'production' ? C.pass.prod : C.pass.crew);
    set('#jp-bstat', s.done ? C.pass.all : s.verified ? C.pass.confirmed : C.pass.pending);

    const sig = [s.name, s.type, s.roles.map((r) => r[1]).join(), s.email, s.company, s.done].join('|');
    if (lastSig && sig !== lastSig && !still()) {
      const el = root.querySelector('#jp-pass');
      if (el) { el.removeAttribute('data-jig'); void el.offsetWidth; el.setAttribute('data-jig', '1'); }
    }
    lastSig = sig;
  }

  const shake = (el) => { if (!el || still()) return; el.removeAttribute('data-shake'); void el.offsetWidth; el.setAttribute('data-shake', '1'); };
  const err = (id, text) => { const e = root.querySelector(id); if (e) e.textContent = text || ''; };

  function confetti() {
    if (still()) return;
    const set = ['🪪', '✅', '🎟️', '⭐'];
    for (let i = 0; i < 46; i++) {
      const el = document.createElement('span');
      el.className = 'jp__conf';
      el.textContent = set[i % set.length];
      el.style.left = Math.random() * 100 + 'vw';
      el.style.setProperty('--jp-r', (Math.random() * 720 - 360) + 'deg');
      el.style.animationDuration = (1.6 + Math.random() * 1.8) + 's';
      el.style.animationDelay = (Math.random() * 0.5) + 's';
      el.style.fontSize = (18 + Math.random() * 20) + 'px';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 4200);
    }
  }

  /* ------------------------------------------------------------- backend */
  const msg = (text, bad) => {
    const e = root.querySelector('[data-msg]');
    if (!e) return;
    e.textContent = text || '';
    if (bad === false) e.removeAttribute('data-bad'); else e.setAttribute('data-bad', '1');
  };

  async function sendCode(resend) {
    const sb = client();
    if (!sb) { err('#jp-emerr', T('Sign-up is not configured on this build.', 'التسجيل غير مهيّأ في هذه النسخة.')); return false; }
    const { error } = await sb.auth.signInWithOtp({
      email: s.email.trim().toLowerCase(),
      options: { shouldCreateUser: true, emailRedirectTo: signupUrl() },
    });
    if (error) { err('#jp-emerr', error.message); return false; }
    s.sent = true; save();
    if (!resend) render();
    startResendClock();
    return true;
  }

  let resendAt = 0, resendTimer = null;
  function startResendClock() {
    if (!resendAt) resendAt = Date.now() + 30000;
    clearInterval(resendTimer);
    const tick = () => {
      const btn = root.querySelector('[data-resend]');
      if (!btn) return clearInterval(resendTimer);
      const left = Math.ceil((resendAt - Date.now()) / 1000);
      if (left > 0) {
        btn.disabled = true;
        btn.textContent = String((J.verify && J.verify.resendIn) || T('Resend in {s}s', 'إعادة الإرسال خلال {s}ث')).replace('{s}', num(left));
      } else {
        btn.disabled = false;
        btn.textContent = (J.verify && J.verify.resend) || T('Send it again', 'أرسله مرة أخرى');
        clearInterval(resendTimer);
      }
    };
    tick();
    resendTimer = setInterval(tick, 1000);
  }

  async function verifyCode(code) {
    const sb = client();
    if (!sb) return;
    const { data, error } = await sb.auth.verifyOtp({
      email: s.email.trim().toLowerCase(), token: code, type: 'email',
    });
    if (error || !data || !data.session) {
      const box = root.querySelector('#jp-otp');
      if (box) { box.setAttribute('data-bad', '1'); shake(box); box.querySelectorAll('input').forEach((i) => { i.value = ''; }); box.querySelector('input').focus(); }
      err('#jp-coderr', (J.verify && J.verify.wrong) || T("That code doesn't match.", 'الرمز غير مطابق.'));
      return;
    }
    s.verified = true; s.sent = false; s.touched = true;
    save(); forced = null; render();
    saveStep();
  }

  async function saveStep() {
    const sb = client();
    if (!sb || !s.verified) return;
    const { data: u } = await sb.auth.getUser();
    if (!u || !u.user) return;
    const row = {
      id: u.user.id,
      email: u.user.email,
      full_name: s.name.trim() || null,
      phone: X.phoneE164 ? X.phoneE164(s.phone) : null,
      account_type: s.type === 'production' ? 'company' : 'individual',
      company_name: s.type === 'production' ? (s.company.trim() || null) : null,
    };
    try { await sb.from('profiles').upsert(row, { onConflict: 'id' }); }
    catch (e) { /* the next write sends the whole picture again */ }
  }

  async function withGoogle() {
    const sb = client();
    if (!sb) { err('#jp-emerr', T('Sign-up is not configured on this build.', 'التسجيل غير مهيّأ في هذه النسخة.')); return; }
    s.viaGoogle = true; save();
    await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: signupUrl(), queryParams: { access_type: 'offline', prompt: 'select_account' } },
    });
  }

  async function finish(btn) {
    if (!root.querySelector('#jp-terms').checked) {
      err('#jp-tmerr', (J.account && J.account.termsRequired) || T('Tick the box to continue.', 'علّم المربع للمتابعة.'));
      shake(root.querySelector('.jp__consent'));
      return;
    }
    err('#jp-tmerr', '');
    const sb = client();
    if (!sb) return msg(T('Sign-up is not configured on this build.', 'التسجيل غير مهيّأ في هذه النسخة.'));
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = C.action.working;
    try {
      const { data: u } = await sb.auth.getUser();
      if (!u || !u.user) throw new Error((J.verify && J.verify.expired) || T('That session has expired. Start again.', 'انتهت الجلسة. ابدأ من جديد.'));
      await saveStep();
      const now = new Date().toISOString();
      await sb.from('profiles').update({
        terms_accepted_at: now,
        terms_version: (J.account && J.account.termsVersion) || '2026-12',
        onboarded_at: now,
        professions: s.type === 'talent' ? s.roles.map((r) => r[1]) : [],
      }).eq('id', u.user.id);
      try {
        await sb.rpc('create_org', {
          p_name: s.type === 'production' ? (s.company.trim() || s.name.trim()) : (s.name.trim() || u.user.email.split('@')[0]),
          p_kind: s.type === 'production' ? 'company' : 'individual',
          p_services: [],
        });
      } catch (e) { /* the app's own onboarding still catches this */ }

      s.done = true; save(); pass();
      /* A house's answers are all written by now; a freelancer's craft, rate
         and days still have to reach the profile builder, so the key stays. */
      if (s.type === 'production') { try { localStorage.removeItem(KEY); } catch (e) {} }
      setTimeout(() => { root.setAttribute('data-finished', '1'); confetti(); }, still() ? 0 : 700);
      setTimeout(() => { location.href = appUrl(); }, still() ? 400 : 3200);
    } catch (ex) {
      msg(ex && ex.message ? ex.message : T('That did not work. Try again.', 'لم ينجح ذلك. حاول مرة أخرى.'));
      btn.disabled = false;
      btn.textContent = label;
    }
  }

  /* --------------------------------------------------------------- wiring
     One delegated listener for the whole screen, because render() replaces
     the markup and per-element handlers would have to be re-hung each time. */
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !root.contains(b)) return;
    const d = b.dataset;
    s.touched = true;

    if (d.edit) { forced = d.edit; render(); return; }
    if (d.act === 'google') { withGoogle(); return; }
    if (d.act === 'wrong') { s.sent = false; s.email = ''; resendAt = 0; save(); render(); return; }
    if (d.resend !== undefined) { resendAt = Date.now() + 30000; sendCode(true); return; }

    if (d.act === 'send') {
      const el = root.querySelector('#jp-em');
      const v = (el.value || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v)) {
        err('#jp-emerr', C.email.bad); shake(root.querySelector('#jp-wem')); return;
      }
      err('#jp-emerr', ''); s.email = v; resendAt = 0; save(); pass(); sendCode(false); return;
    }

    if (d.type) {
      s.type = d.type; s.roles = []; s.team = ''; save(); forced = null;
      b.setAttribute('aria-pressed', 'true');
      pass();
      /* A beat, so the chosen card is seen to be chosen before it collapses. */
      setTimeout(() => { forced = null; render(); }, still() ? 0 : 400);
      return;
    }

    if (d.role) {
      const hit = s.roles.findIndex((r) => r[1] === d.role);
      if (hit > -1) s.roles.splice(hit, 1);
      else { const r = ROLES.find((x) => x[1] === d.role); if (r) s.roles.push(r); }
      b.setAttribute('aria-pressed', String(hit === -1));
      err('#jp-rlerr', ''); save(); pass(); return;
    }
    if (d.team) {
      s.team = d.team; save();
      root.querySelectorAll('[data-team]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.team === d.team)));
      return;
    }

    if (d.act === 'about-go') {
      let bad = false;
      if (s.name.trim().length < 2) { err('#jp-nmerr', C.about.noName); shake(root.querySelector('#jp-wnm')); bad = true; }
      if (s.type === 'production') {
        if (s.company.trim().length < 2) { err('#jp-coerr', C.about.noCo); shake(root.querySelector('#jp-wco')); bad = true; }
      } else if (!s.roles.length) { err('#jp-rlerr', C.about.noRole); bad = true; }
      if (bad) return;
      forced = null; save(); saveStep(); render(); return;
    }

    if (d.act === 'finish') { finish(b); return; }
  });

  root.addEventListener('input', (e) => {
    const el = e.target;
    const wrap = (id) => root.querySelector(id);
    const ok = (id, good) => { const w = wrap(id); if (w) w.setAttribute('data-valid', good ? '1' : '0'); };

    if (el.id === 'jp-em') { s.email = el.value.trim(); ok('#jp-wem', /^\S+@\S+\.\S+$/.test(s.email)); err('#jp-emerr', ''); pass(); save(); return; }
    if (el.id === 'jp-nm') { s.name = el.value; ok('#jp-wnm', s.name.trim().length > 1); err('#jp-nmerr', ''); pass(); save(); return; }
    if (el.id === 'jp-co') { s.company = el.value; ok('#jp-wco', s.company.trim().length > 1); err('#jp-coerr', ''); pass(); save(); return; }
    if (el.id === 'jp-ph') {
      const digits = X.toLatinDigits(el.value).replace(/\D/g, '').replace(/^966/, '').replace(/^0/, '').slice(0, 9);
      el.value = digits.replace(/^(\d{2})(\d{0,3})(\d{0,4}).*$/, (m, a, b2, c) => [a, b2, c].filter(Boolean).join(' '));
      s.phone = digits; ok('#jp-wph', /^5\d{8}$/.test(digits)); err('#jp-pherr', ''); save(); return;
    }
    if (el.id === 'jp-rt') {
      const digits = X.toLatinDigits(el.value).replace(/\D/g, '').slice(0, 7);
      el.value = digits ? Number(digits).toLocaleString('en-US') : '';
      s.rate = digits; ok('#jp-wrt', !!digits); save(); return;
    }
    if (el.dataset.otp !== undefined) {
      const box = root.querySelector('#jp-otp');
      box.removeAttribute('data-bad'); err('#jp-coderr', '');
      const v = X.toLatinDigits(el.value).replace(/\D/g, '');
      if (!v) { el.value = ''; return; }
      const ins = box.querySelectorAll('input');
      /* A pasted code arrives in one box; spread it across the rest. */
      v.split('').forEach((ch, k) => { const t = ins[Number(el.dataset.otp) + k]; if (t) t.value = ch; });
      const next = ins[Math.min(Number(el.dataset.otp) + v.length, ins.length - 1)];
      if (next) next.focus();
      const all = [...ins].map((i) => i.value).join('');
      if (all.length === ins.length) verifyCode(all);
    }
  });

  root.addEventListener('keydown', (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.otp !== undefined && e.key === 'Backspace' && !el.value) {
      const prev = root.querySelectorAll('#jp-otp input')[Number(el.dataset.otp) - 1];
      if (prev) { prev.focus(); prev.value = ''; e.preventDefault(); }
      return;
    }
    if (e.key !== 'Enter') return;
    if (el.id === 'jp-em') { e.preventDefault(); const b = root.querySelector('[data-act="send"]'); if (b) b.click(); }
    if (el.id === 'jp-nm' || el.id === 'jp-co' || el.id === 'jp-ph' || el.id === 'jp-rt') {
      e.preventDefault(); const b = root.querySelector('[data-act="about-go"]'); if (b) b.click();
    }
  });

  /* ---------------------------------------------------------- arriving
     Back from Google, or back to a tab that already has a session: the email
     is confirmed before this screen has asked anything, so skip the asking.
     An already-onboarded profile does not belong here at all. */
  (async function arrive() {
    render();
    const sb = client();
    if (!sb) return;
    try {
      const { data } = await sb.auth.getUser();
      if (!data || !data.user) {
        /* No session. A stored `verified: true` cannot be true without one —
           the session expired, or it was signed out in another tab — and
           leaving it set strands the flow: the email card collapses to a
           summary for an address nothing has actually confirmed, and finish()
           fails later with "that session has expired", several steps too late
           to be useful. Hand the email card back instead. */
        if (s.verified) {
          s.verified = false;
          s.sent = false;
          save();
          render();
        }
        return;
      }
      s.email = data.user.email || s.email;
      s.verified = true; s.sent = false;
      if ((data.user.app_metadata || {}).provider === 'google') s.viaGoogle = true;
      const { data: row } = await sb.from('profiles').select('onboarded_at, full_name, account_type').eq('id', data.user.id).maybeSingle();
      if (row && row.onboarded_at) { location.href = appUrl(); return; }
      if (row && row.full_name && !s.name) s.name = row.full_name;
      save(); render();
    } catch (e) { /* offline or not configured; the screen still asks */ }
  })();
})();
