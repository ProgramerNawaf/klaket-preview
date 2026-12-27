/* The join flow: four steps on one page.

   This is the door the crew page's "Create your profile" opens. It does NOT
   make the account. A marketing page has no business handling a password, and
   the app already has a sign-up that works, so this collects the three things
   that are tedious to type into a cold form, writes them where the app can
   find them, and hands over.

   The handover is localStorage rather than a query string because /app/ is a
   child of this same origin, so the two share it, and because a day rate has
   no business sitting in a URL that gets pasted into a chat. The app does not
   read the key yet: that is the one piece still to wire, and until it does the
   flow still works, it just asks for the roles again on the other side.

   Motion is the site's own: KL.gsap, the same easing the rest of the page
   uses, and nothing moves at all under prefers-reduced-motion. Steps are a
   crossfade with a short rise, which is what the hero does when it hands over
   to the section under it, so the page keeps one accent rather than inventing
   a second. */
(function () {
  const root = document.querySelector('.join');
  const D = window.KLDATA;
  if (!root || !D || !D.join) return;

  const J = D.join;
  const KEY = 'klaket.join';
  /* The shared field set (docs/site/core/fields.js). Every control on every
     step comes from here, which is the whole of M5: the app had floating
     labels with icons and the landing had labels above, four clicks apart in
     the same sign-up. */
  const X = window.KLFIELDS;

  /* Whether the page is in Arabic, needed by the step copy below as well as
     by the code further down. */
  const arLang = () => document.documentElement.lang === 'ar';

  /* The sender, and what to search an inbox for — filled only while naming it
     is true. Naming it is better copy: somebody hunting an inbox has
     something to hunt for. But until custom SMTP is set on the project the
     mail comes from Supabase's default address, and a page that says "from
     hello@klaket.ai" sends people through their spam folder looking for a
     sender that was never there. MPH_CONFIG.mailFrom carries it the day it
     becomes true. */
  const mailFrom = () => String((window.MPH_CONFIG || {}).mailFrom || '').trim();
  function sayFrom(text) {
    const from = mailFrom();
    const n = X.otpLength();
    return String(text || '')
      .replace('{n}', arLang() ? X.toArabicDigits(n) : n)
      .replace('{from}', from
        ? (arLang() ? `من ${from}` : `from ${from}`)
        : (arLang() ? 'من كلاكيت' : 'from Klaket'))
      .replace('{search}', from || (arLang() ? '«كلاكيت»' : '"Klaket"'));
  }
  const GOOGLE_MARK = `<svg viewBox="0 0 18 18" aria-hidden="true" width="18" height="18">
              <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/>
              <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"/>
              <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z"/>
              <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/>
            </svg>`;
  const g = window.KL && KL.gsap;
  const still = () => !!(window.KL && KL.reduced);

  /* Everything the flow knows. Written out on every change so a reload in the
     middle of it does not start again from nothing. */
  const state = {
    type: 'talent',
    roles: [],          // [{ dept, role }], first is the headline
    rate: '',
    busy: [],           // ISO dates
    company: { nameEn: '', nameAr: '', role: 'owner', city: '', volume: '' },
    message: '',       // "anything we should know", the demo form's last line
    account: { name: '', nameAr: '', email: '', city: '', phone: '' },   // never the password
    /* Set the moment the code is accepted or Google comes back. From here on
       the account exists, the person is signed in, and every step writes
       itself to the profile instead of piling up in this object. */
    verified: false,
    viaGoogle: false,
    showRate: true,     // "show it on my profile", beside the rate
  };
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (kept && typeof kept === 'object') Object.assign(state, kept);
  } catch (e) { /* a broken value is the same as none */ }

  /* Which side of the fork the visitor came through.
     ----------------------------------------------------------------------
     Both landing pages open this one flow, and it used to open on 'talent'
     whoever asked — so a production house that clicked "Create your account"
     landed on a page offering to find them work. The door says which it was:
     ?as=production or ?as=crew.

     An explicit door beats a half-finished answer left in storage, because
     clicking it IS a fresh statement of intent, and somebody who starts over
     on the other side would otherwise be stuck in the first one. What it does
     not do is wipe their work: the roles, rate and company name all stay, so
     switching back brings them with it. */
  try {
    const as = new URLSearchParams(location.search).get('as');
    if (as === 'production') state.type = 'production';
    else if (as === 'crew' || as === 'talent') state.type = 'talent';
  } catch (e) { /* no query string is simply no preference */ }
  /* The password is deliberately absent from `state` and therefore from
     everything this writes. It lives in the input until it is handed to
     Supabase and nowhere else: a half-finished sign-up left in localStorage on
     a shared machine is not a thing worth being convenient about. */
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* ------------------------------------------------------------- the month
     The month the visitor is actually in, because "tap the days you are busy"
     means nothing against a month that has gone. Monday first: that is the
     working week here, and a calendar that starts on Sunday reads wrong to
     the people this page is for. */
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const lang = () => (document.documentElement.lang === 'ar' ? 'ar' : 'en');

  function monthGrid() {
    const y = monthStart.getFullYear(), m = monthStart.getMonth();
    const days = new Date(y, m + 1, 0).getDate();
    const lead = (new Date(y, m, 1).getDay() + 6) % 7;        // Monday first
    const name = monthStart.toLocaleDateString(lang() === 'ar' ? 'ar' : 'en-GB', { month: 'long', year: 'numeric' });
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push('<span class="jn-cal__pad" aria-hidden="true"></span>');
    for (let d = 1; d <= days; d++) {
      const date = iso(new Date(y, m, d));
      const past = new Date(y, m, d) < new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const on = state.busy.includes(date);
      cells.push(`<button type="button" class="jn-cal__day${on ? ' is-busy' : ''}" data-day="${date}"
        ${past ? 'disabled' : ''} aria-pressed="${on}"
        aria-label="${d} ${esc(name)}${on ? ', busy' : ', free'}">${d}</button>`);
    }
    /* Named from a real week rather than written out, so Arabic gets Arabic
       day names without a second list to keep in step. 2024-01-01 was a
       Monday, which is where this grid starts. */
    const dow = Array.from({ length: 7 }, (_, k) =>
      new Date(2024, 0, 1 + k).toLocaleDateString(lang() === 'ar' ? 'ar' : 'en-GB', { weekday: 'short' }));
    return `<p class="jn-cal__name">${esc(name)}</p>
      <div class="jn-cal__dow" aria-hidden="true">${dow.map((x) => `<span>${esc(x)}</span>`).join('')}</div>
      <div class="jn-cal__grid" role="group" aria-label="${esc(name)}">${cells.join('')}</div>`;
  }

  /* --------------------------------------------------------------- steps */
  const headline = () => (state.roles[0] ? state.roles[0].role : '');

  /* ------------------------------------------------------------ step 1
     The email, first.
     ----------------------------------------------------------------------
     It used to be last, after the type, the roles, the rate and the calendar
     — four screens of work held in a browser tab, belonging to nobody, gone
     if the tab went. Asking first means the account exists before any of that
     is worth typing, and each answer after it has somewhere to be saved.

     Google is above the divider because it is one tap and it skips the whole
     next step: Google has already confirmed the address, so asking again
     would be Klaket checking Google's work. */
  function stepEmail() {
    const A = J.email || {};
    return `
      <h1 class="jn-h" data-step-title tabindex="-1">${esc(A.title || 'Create your Klaket account')}</h1>
      <p class="jn-sub">${esc(A.body || '')}</p>
      ${state.doorLine ? `<p class="jn-door">${esc(state.doorLine)}</p>` : ''}
      <button type="button" class="jn-google" data-google>
        ${GOOGLE_MARK}<span>${esc(J.account.google)}</span>
      </button>
      <p class="jn-or"><span>${esc(J.account.or)}</span></p>
      ${X.email('email', A.label || 'Email', {
        value: state.account.email,
        hint: sayFrom(A.hint),
      })}
      <div data-acct-msg hidden></div>
      <p class="jn-terms">${esc(A.footer || '')} <a href="/login">${esc(A.login || 'Log in')}</a></p>`;
  }

  /* ------------------------------------------------------------ step 2
     Confirm the email. Not a page that says "check your inbox" and leaves
     somebody holding a code with nowhere to put it — which is what the old
     flow did, in a message box, with the button re-enabled behind it so the
     second click sent a second mail. */
  function stepVerify() {
    const A = J.verify || {};
    const to = state.account.email;
    return `
      <h1 class="jn-h" data-step-title tabindex="-1">${esc(A.title || 'Check your inbox')}</h1>
      <p class="jn-sub">${esc(sayFrom(A.body).replace('{email}', to))}</p>
      ${X.otp('code', A.label || 'Your code', { hint: A.hint })}
      <div class="jn-vrow">
        <button type="button" class="jn-link" data-resend disabled></button>
        <button type="button" class="jn-link" data-change>${esc(A.change || 'Use a different email')}</button>
      </div>
      <div data-acct-msg hidden></div>
      <p class="jn-terms">${esc(sayFrom(A.spam))}</p>`;
  }

  /* ------------------------------------------------------------ step 4
     About you. Everything a call sheet needs and nothing a form can look up:
     the name in both scripts, a mobile, a city off a list. The password is
     optional and says so — the account already exists, so this is a second
     way back in rather than the way in, and a code every time is a real
     choice. Google users never see it: there is nothing for it to do. */
  function stepAbout() {
    const A = J.about || {};
    return `
      <h1 class="jn-h" data-step-title tabindex="-1">${esc(A.title || 'About you')}</h1>
      <p class="jn-sub">${esc(A.body || '')}</p>
      <p class="jn-ok">${esc((A.confirmed || '{email} is confirmed').replace('{email}', state.account.email))}${state.viaGoogle ? ` ${esc(A.viaGoogle || 'through Google')}` : ''}</p>
      <div class="jn-grid2">
        ${X.text('name', A.name || 'Full name', { value: state.account.name, autocomplete: 'name', maxlength: 120 })}
        ${X.text('nameAr', A.nameAr || 'Name in Arabic', { value: state.account.nameAr, dir: 'rtl', lang: 'ar', optional: true, maxlength: 120 })}
      </div>
      <div class="jn-grid2">
        ${X.mobile('phone', A.phone || 'Mobile', { value: state.account.phone, hint: A.phoneHint })}
        ${X.city('city', A.city || 'Based in', { value: state.account.city })}
      </div>
      ${state.viaGoogle ? '' : X.password('pass', A.password || 'Create a password', { hint: A.passwordHint })}
      <div data-acct-msg hidden></div>`;
  }

  function stepType() {
    const T = J.type;
    return `
      <h1 class="jn-h">${esc(T.title)}</h1>
      <p class="jn-sub">${esc(T.body)}</p>
      <div class="jn-cards" role="radiogroup" aria-label="${esc(T.title)}">
        ${T.options.map((o) => `
          <button type="button" class="jn-card${state.type === o.id ? ' is-on' : ''}" data-type="${esc(o.id)}"
                  role="radio" aria-checked="${state.type === o.id}">
            <span class="jn-card__top">
              <span class="jn-card__label">${esc(o.label)}</span>
              <span class="jn-card__tick" aria-hidden="true"></span>
            </span>
            <span class="jn-card__line">${esc(o.line)}</span>
            <ul class="jn-card__bul">${o.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
            <span class="jn-card__next data">${esc(o.next)}</span>
          </button>`).join('')}
      </div>
      <p class="jn-note">${esc(T.note)}</p>`;
  }

  function stepRoles() {
    const R = J.roles;
    const picked = state.roles.map((r, i) => `
      <li class="jn-pick${i === 0 ? ' is-head' : ''}">
        <span class="jn-pick__n" dir="auto">${esc(r.role)}</span>
        ${i === 0
          ? `<span class="jn-pick__badge data">${esc(R.headline)}</span>`
          : `<button type="button" class="jn-pick__set" data-head="${esc(r.role)}">${esc(R.setHeadline)}</button>`}
        <button type="button" class="jn-pick__rm" data-rm="${esc(r.role)}" aria-label="Remove ${esc(r.role)}">&times;</button>
      </li>`).join('');
    return `
      <h1 class="jn-h">${esc(R.title)}</h1>
      <p class="jn-sub">${esc(R.body)}</p>
      <ul class="jn-picks" data-picks>${picked || `<li class="jn-picks__empty">${esc(R.empty)}</li>`}</ul>
      <div class="jn-groups">
        ${R.groups.map((grp) => `
          <div class="jn-group">
            <p class="jn-group__d data">${esc(grp.dept)}</p>
            <div class="jn-group__r">
              ${grp.roles.map((role) => {
                const on = state.roles.some((x) => x.role === role);
                return `<button type="button" class="jn-pill${on ? ' is-on' : ''}" data-role="${esc(role)}"
                          data-dept="${esc(grp.dept)}" aria-pressed="${on}">${esc(role)}</button>`;
              }).join('')}
            </div>
          </div>`).join('')}
      </div>`;
  }

  function stepRate() {
    const R = J.rate;
    return `
      <h1 class="jn-h" data-step-title tabindex="-1">${esc(R.title)}</h1>
      <p class="jn-sub">${esc(R.body)}</p>
      ${X.rate('rate', `${R.rateLabel} ${headline() || '…'}`, {
        value: state.rate, show: state.showRate !== false, hint: R.rateHint, optional: true,
      })}
      <p class="jn-label">${esc(R.calLabel || R.busyLegend)}</p>
      ${X.calendar('busy')}`;
  }

  function profileCard() {
    const Y = J.ready, P = Y.preview;
    const have = [state.roles.length > 0, !!state.rate, state.busy.length > 0, true, false];
    const pct = Math.round((have.filter(Boolean).length / have.length) * 100);
    const others = state.roles.slice(1);
    return `
      <div class="jn-prof">
        <p class="jn-prof__head" dir="auto">${esc(headline() || '—')}</p>
        ${others.length ? `<p class="jn-prof__more" dir="auto">${others.map((r) => esc(r.role)).join(' · ')}</p>` : ''}
        <p class="jn-prof__rate data">${state.rate ? `${esc(state.rate)} ${esc(J.rate.currency)}` : esc(J.noRate)}</p>
        <div class="jn-str">
          <div class="jn-str__bar"><i style="width:${pct}%"></i></div>
          <p class="jn-str__t data">${esc(Y.strength)} ${pct}%</p>
        </div>
      </div>
      <figure class="jn-req" aria-label="${esc(Y.previewLabel)}">
        <figcaption class="jn-req__cap data">${esc(Y.previewLabel)}</figcaption>
        <div class="jn-req__card">
          <p class="jn-req__chip data">${esc(P.chip)}</p>
          <p class="jn-req__who"><b>${esc(P.who)}</b> ${esc(P.wants)} <b dir="auto">${esc(headline() || J.sampleRole)}</b></p>
          <p class="jn-req__meta">${esc(P.production)} · ${esc(P.city)} · ${esc(P.days)}</p>
          <div class="jn-req__offer">
            <span>${esc(P.total)}</span>
            <b class="data">${state.rate ? `${(Number(String(state.rate).replace(/[^\d.]/g, '')) || 0) * 4} ${esc(J.rate.currency)}` : '—'}</b>
          </div>
          <p class="jn-req__priv">${esc(P.privacy)}</p>
        </div>
      </figure>`;
  }

  /* The house's step: the name a crew reads off the call sheet, in both
     scripts, and which seat at the table this person takes. */
  function stepCompany() {
    const C = J.company;
    return `
      <h1 class="jn-h">${esc(C.title)}</h1>
      <p class="jn-sub">${esc(C.body)}</p>
      <div class="jn-grid2">
        <div class="jn-field">
          <label for="jn-co-en">${esc(C.nameEn)}</label>
          <input id="jn-co-en" class="jn-input" dir="auto" maxlength="80" value="${esc(state.company.nameEn)}" placeholder="Najd Films">
        </div>
        <div class="jn-field">
          <label for="jn-co-ar">${esc(C.nameAr)}</label>
          <input id="jn-co-ar" class="jn-input" dir="rtl" lang="ar" maxlength="80" value="${esc(state.company.nameAr)}" placeholder="نجد فيلمز">
          <p class="jn-hint">${esc(C.nameArHint)}</p>
        </div>
      </div>
      <div class="jn-field">
        <label for="jn-co-city">${esc(C.cityLabel)}</label>
        <input id="jn-co-city" class="jn-input" dir="auto" maxlength="60" value="${esc(state.company.city)}" placeholder="Riyadh">
      </div>
      <p class="jn-label">${esc(C.volumeLabel)}</p>
      <div class="jn-pills" role="radiogroup" aria-label="${esc(C.volumeLabel)}">
        ${C.volumes.map((o) => `
          <button type="button" class="jn-pill${state.company.volume === o.id ? ' is-on' : ''}" data-volume="${esc(o.id)}"
                  role="radio" aria-checked="${state.company.volume === o.id}">${esc(o.label)}</button>`).join('')}
      </div>
      <p class="jn-hint">${esc(C.volumeHint)}</p>
      <p class="jn-label">${esc(C.roleLabel)}</p>
      <div class="jn-cards jn-cards--3" role="radiogroup" aria-label="${esc(C.roleLabel)}">
        ${C.roles.map((r) => `
          <button type="button" class="jn-card${state.company.role === r.id ? ' is-on' : ''}" data-corole="${esc(r.id)}"
                  role="radio" aria-checked="${state.company.role === r.id}">
            <span class="jn-card__top">
              <span class="jn-card__label">${esc(r.label)}</span>
              <span class="jn-card__tick" aria-hidden="true"></span>
            </span>
            <span class="jn-card__line">${esc(r.line)}</span>
          </button>`).join('')}
      </div>`;
  }

  /* The account. Google is first and biggest because it is one tap; the typed
     route is under it for anybody without one, or anybody who would rather
     not hand Google another thing to know about. */
  function stepAccount() {
    const A = J.account;
    const talent = state.type === 'talent';
    return `
      <h1 class="jn-h">${esc(A.title)}</h1>
      <p class="jn-sub">${esc(talent ? A.bodyTalent : A.bodyProduction)}</p>

      <div class="jn-acct">
        <form class="jn-form" data-signup novalidate>
          <button type="button" class="jn-google" data-google>
            ${GOOGLE_MARK}
            <span>${esc(A.google)}</span>
          </button>

          <p class="jn-or"><span>${esc(A.or)}</span></p>

          <div class="jn-field">
            <label for="jn-name">${esc(A.name)}</label>
            <input id="jn-name" class="jn-input" dir="auto" autocomplete="name" maxlength="120" value="${esc(state.account.name)}">
          </div>
          <div class="jn-field">
            <label for="jn-email">${esc(A.email)}</label>
            <input id="jn-email" class="jn-input" type="email" dir="ltr" autocomplete="email" maxlength="160" value="${esc(state.account.email)}">
          </div>
          <div class="jn-field">
            <label for="jn-pass">${esc(A.password)}</label>
            <input id="jn-pass" class="jn-input" type="password" dir="ltr" autocomplete="new-password" minlength="8">
            <p class="jn-hint">${esc(A.passwordHint)}</p>
          </div>
          ${talent ? `
          <div class="jn-grid2">
            <div class="jn-field">
              <label for="jn-city">${esc(A.cityLabel)}</label>
              <input id="jn-city" class="jn-input" dir="auto" maxlength="60" value="${esc(state.account.city)}" placeholder="Riyadh">
            </div>
            <div class="jn-field">
              <label for="jn-phone">${esc(A.phoneLabel)}</label>
              <input id="jn-phone" class="jn-input" type="tel" dir="ltr" maxlength="40" value="${esc(state.account.phone)}" placeholder="+966 5x xxx xxxx">
              <p class="jn-hint">${esc(A.phoneHint)}</p>
            </div>
          </div>` : `
          <div class="jn-field">
            <label for="jn-phone">${esc(A.phoneLabel)}</label>
            <input id="jn-phone" class="jn-input" type="tel" dir="ltr" maxlength="40" value="${esc(state.account.phone)}" placeholder="+966 5x xxx xxxx">
            <p class="jn-hint">${esc(A.phoneProductionHint)}</p>
          </div>
          <div class="jn-field">
            <label for="jn-msg">${esc(A.messageLabel)}</label>
            <textarea id="jn-msg" class="jn-input jn-textarea" dir="auto" rows="3" maxlength="2000">${esc(state.message)}</textarea>
            <p class="jn-hint">${esc(A.messageHint)}</p>
          </div>`}

          <div data-acct-msg hidden></div>
          <p class="jn-terms">${esc(A.terms)}</p>
        </form>

        <aside class="jn-aside">
          ${talent ? profileCard() : ''}
        </aside>
      </div>`;
  }

  /* ----------------------------------------------------------------- auth
     The same contract the app signs people in with: supabase-js from the
     vendored copy, signUp carrying full_name in user metadata, and Google as
     an OAuth redirect. Both land in /app/, not back here, because a session is
     only worth anything on the side that has screens for it. The two share an
     origin on klaket.ai, so the session travels with no handover at all.

     The choices made on the way here are already in localStorage under the
     same key, which the app reads on the other side. */
  function client() {
    const cfg = window.MPH_CONFIG;
    if (!window.supabase || !cfg) return null;
    if (/PLACEHOLDER/.test(String(cfg.supabaseUrl) + String(cfg.supabaseKey))) return null;
    return window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: {
        persistSession: true, autoRefreshToken: true, detectSessionInUrl: true,
        /* The same pinned key the app reads — see MPH_CONFIG.authStorageKey.
           This is the handover the comment above is about. */
        storageKey: cfg.authStorageKey,
      },
    });
  }

  /* Where the app opens, which is not the same door for the two of them.

     A freelancer goes straight into their profile. #me is deliberately exempt
     from the app's workspace gate — a gaffer signing up is not founding a
     company — so it picks up exactly where this flow left off.

     A house must not land there, and did: appHref ended '#me' for everybody.
     The address is the talent profile builder, and that same exemption carried
     a production house straight past the onboarding that makes their
     workspace — the screen where the company name, the account type and the
     professions they just typed are waiting to be read. They land on the app's
     root instead, and the gate does its job. */
  const ar = () => document.documentElement.lang === 'ar';
  /* This page's own address, kept with its ?as= and ?lang= so coming back
     from Google lands on the same side of the fork, in the same language. */
  const signupUrl = () => {
    const u = new URL(location.pathname, location.href);
    const q = new URLSearchParams(location.search);
    ['as', 'lang', 'db'].forEach((k) => { if (q.get(k)) u.searchParams.set(k, q.get(k)); });
    return u.href;
  };

  const appUrl = () => {
    const base = J.appHref.replace(/^\.\.\//, '').replace(/#.*$/, '');
    const u = new URL(base, (window.KL && KL.SITE) || location.href);
    if (state.type === 'talent') u.hash = 'me';
    return u.href;
  };

  function msg(text, bad) {
    const b = root.querySelector('[data-acct-msg]');
    if (!b) return;
    b.hidden = false;
    b.className = bad === false ? 'jn-msg jn-msg--ok' : 'jn-msg';
    b.textContent = text;
  }

  /* ------------------------------------------------- the account itself
     The order changed and so did the mechanism. The old flow called signUp
     with a password at the very end, which left the person holding an
     unconfirmed account and a message telling them to go and sign in — two
     sign-ins for one sign-up, and no way to confirm from the page they were
     standing on.

     signInWithOtp makes the account and confirms it in one move: the mail
     carries a six-digit code and a link, either finishes it, and what comes
     back is a session. From that point the person is signed in and every
     later step writes straight to their profile. */
  async function sendCode(resend) {
    const sb = client();
    if (!sb) return msg('Sign-up is not configured on this build yet.');
    const email = state.account.email.trim().toLowerCase();
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: true,
        /* Where the link in the mail lands. Back here, not in the app: the
           person is mid-flow and the remaining steps are on this page. */
        emailRedirectTo: signupUrl(),
      },
    });
    if (error) { msg(error.message); return false; }
    if (resend) msg(J.verify.sent || 'Sent. Check your inbox.', false);
    startResendClock();
    return true;
  }

  /* 30 seconds, counted down in front of them. A resend button that is
     always live invites the double-send that gets an address rate-limited,
     and one that is simply greyed out says nothing about when it will work. */
  let resendAt = 0, resendTimer = null;
  function startResendClock() {
    resendAt = Date.now() + 30000;
    clearInterval(resendTimer);
    const tick = () => {
      const btn = root.querySelector('[data-resend]');
      if (!btn) return clearInterval(resendTimer);
      const left = Math.ceil((resendAt - Date.now()) / 1000);
      if (left > 0) {
        btn.disabled = true;
        btn.textContent = (J.verify.resendIn || 'Resend in {s}s').replace('{s}', ar() ? X.toArabicDigits(left) : left);
      } else {
        btn.disabled = false;
        btn.textContent = J.verify.resend || 'Send it again';
        clearInterval(resendTimer);
      }
    };
    tick();
    resendTimer = setInterval(tick, 1000);
  }

  async function verifyCode(code) {
    const sb = client();
    if (!sb) return;
    X.clearErrors(root);
    const { data, error } = await sb.auth.verifyOtp({
      email: state.account.email.trim().toLowerCase(), token: code, type: 'email',
    });
    if (error || !data || !data.session) {
      X.setError(root, 'code', J.verify.wrong || "That code doesn't match. Check the latest email from hello@klaket.ai.");
      return;
    }
    state.verified = true;
    save();
    await saveStep();            // the email is on the profile from here
    i++; render(1);
  }

  /* ----------------------------------------------------- saving as we go
     Each step writes what it collected onto the profile behind it, so
     closing the tab loses the step being typed and nothing before it. It
     never blocks the person: a step that failed to save is retried by the
     next one, because every write sends the whole picture rather than a
     patch. */
  async function saveStep() {
    const sb = client();
    if (!sb || !state.verified) return;
    const { data: u } = await sb.auth.getUser();
    if (!u || !u.user) return;
    const row = {
      id: u.user.id,
      email: u.user.email,
      full_name: state.account.name.trim() || null,
      full_name_ar: state.account.nameAr.trim() || null,
      phone: X.phoneE164(state.account.phone),
      city: state.account.city.trim() || null,
      account_type: state.type === 'production' ? 'company' : 'individual',
      company_name: state.type === 'production' ? (state.company.nameEn.trim() || null) : null,
    };
    try { await sb.from('profiles').upsert(row, { onConflict: 'id' }); }
    catch (e) { /* the next step sends the same picture again */ }
  }

  async function withGoogle() {
    const sb = client();
    if (!sb) return msg('Sign-up is not configured on this build yet.');
    const msgEl = root.querySelector('#jn-msg');
    if (msgEl) state.message = msgEl.value.trim();
    const nameEl = root.querySelector('#jn-name');
    if (nameEl && nameEl.value.trim()) state.account.name = nameEl.value.trim();
    const phEl = root.querySelector('#jn-phone');
    if (phEl) state.account.phone = phEl.value.trim();
    save();
    /* Before the hop to Google, because this page does not come back: the
       redirect lands in the app. Without an email yet the row cannot be
       written, so a house that uses Google leaves a lead only if it typed one
       on the way past — which is why the account step asks for it either way. */
    const leadEmail = (root.querySelector('#jn-email') || {}).value || '';
    if (/^\S+@\S+\.\S+$/.test(leadEmail.trim())) leaveLead(sb, leadEmail.trim());
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      /* Back to this page, not to the app: Google confirms the address, but
         the type, the name and the rest of the flow are still here. */
      options: { redirectTo: signupUrl(), queryParams: { access_type: 'offline', prompt: 'select_account' } },
    });
    if (error) msg(error.message);
  }

  /* The lead the demo form used to leave.
     ------------------------------------------------------------------------
     "Request a demo" is gone: a house that has decided should not have to book
     a meeting to start, and two front doors meant two half-answers about the
     same company. But the form behind it was not only a booking — it was how
     the team learned who was arriving, and `demo_requests` is the list they
     work down. So a house that signs up leaves that same row, and nothing
     about their triage changes except that the lead now has an account too.

     Role is mapped rather than widened. The two questions are different ones:
     the form asked what someone does for a living, this asks which seat they
     take in the workspace, and `owner` and `hod` have no equivalent in a job
     title. 'other' is the honest answer, and the exact seat is on the account.

     It is deliberately not awaited by the caller and never blocks the
     sign-up: somebody who has typed a password is here to get in, and a lead
     that failed to write is the team's problem to notice, not theirs. */
  const LEAD_ROLE = { owner: 'other', producer: 'producer', hod: 'other' };

  function leaveLead(sb, email) {
    if (state.type !== 'production') return;
    const volume = state.company.volume;
    /* volume is NOT NULL on the table and optional on this form; without one
       there is no row to write, and the account itself is the better record. */
    if (!volume) return;
    const phone = (state.account.phone || '').replace(/[^\d+() -]/g, '').trim();
    sb.from('demo_requests').insert({
      name: state.account.name,
      email: email.toLowerCase(),
      company: state.company.nameEn,
      role: LEAD_ROLE[state.company.role] || 'other',
      phone: /^\+[0-9][0-9 ()-]{5,30}$/.test(phone) ? phone : null,
      volume,
      message: state.message.trim() || null,
      source: 'site/signup',
      user_agent: (navigator.userAgent || '').slice(0, 300),
    }).then(null, () => {});   // never surfaces: see above
  }

  /* ------------------------------------------------------------- finish
     The last step. The account has existed since the code was accepted, so
     this is not a sign-up any more: it writes the last of the profile, the
     consent, and the parts that belong to other tables — then hands over. */
  async function finish(btn) {
    X.clearErrors(root);
    if (!X.consentGiven(root, 'terms')) {
      X.setError(root, 'terms', J.account.termsRequired || 'Tick the box to continue.');
      X.focusFirstError(root);
      return;
    }
    const sb = client();
    if (!sb) return msg('Sign-up is not configured on this build yet.');
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = J.account.working;
    try {
      const { data: u } = await sb.auth.getUser();
      if (!u || !u.user) throw new Error(J.verify.expired || 'That session has expired. Start again.');
      await saveStep();
      const now = new Date().toISOString();
      await sb.from('profiles').update({
        terms_accepted_at: now,
        terms_version: (J.account.termsVersion || '2026-12'),
        /* H4: the app's "Tell us about you" is for invites and second
           workspaces from here on. A sign-up has already answered every
           question on it, and being asked again on the other side of the
           door is the single thing the review complained about twice. */
        onboarded_at: now,
        professions: state.type === 'talent' ? state.roles.map((r) => r.role).filter(Boolean) : [],
      }).eq('id', u.user.id);

      /* The workspace, made here rather than by onboarding. The app's gate
         opens on a profile that is onboarded AND has somewhere to work;
         leaving the second half to the other side is what made a finished
         sign-up land on a form asking for the company it had just named. */
      try {
        await sb.rpc('create_org', {
          p_name: state.type === 'production'
            ? (state.company.nameEn.trim() || state.account.name.trim())
            : (state.account.name.trim() || u.user.email.split('@')[0]),
          p_kind: state.type === 'production' ? 'company' : 'individual',
          p_services: [],
        });
      } catch (e) { /* the app's own onboarding is still there to catch this */ }

      if (state.type === 'production') {
        leaveLead(sb, u.user.email);
        /* A house's answers are all on the profile, the org and the lead by
           now, so the handover has nothing left to carry. A freelancer's are
           NOT: their craft, rate and busy days belong to a talent profile
           that does not exist yet, and the screen that creates it is the next
           one. It clears the key itself once it has written them. */
        try { localStorage.removeItem(KEY); } catch (e) { /* storage off */ }
      }
      location.href = appUrl();
    } catch (ex) {
      msg(ex && ex.message ? ex.message : 'That did not work. Try again.');
      btn.disabled = false;
      btn.textContent = label;
    }
  }

  /* --------------------------------------------------------------- shell */
  let i = 0;                                   // which step is on screen

  const order = () => {
    const head = [stepEmail];
    if (!state.viaGoogle) head.push(stepVerify);
    head.push(stepType, stepAbout);
    return state.type === 'production'
      ? head.concat([stepCompany])
      : head.concat([stepRoles, stepRate]);
  };
  const stepNames = () => {
    const N = J.stepNames || {};
    const head = [N.email || 'Email'];
    if (!state.viaGoogle) head.push(N.verify || 'Confirm email');
    head.push(N.type || 'Who you are', N.about || 'About you');
    return state.type === 'production'
      ? head.concat([N.company || 'Your company'])
      : head.concat([N.roles || 'Your roles', N.rate || 'Rate and days']);
  };
  const last = () => i === order().length - 1;
  const at = (fn) => order()[i] === fn;

  function canGo() {
    if (at(stepEmail)) return /^\S+@\S+\.\S+$/.test(state.account.email.trim());
    if (at(stepVerify)) return false;            // the code advances it, not the button
    /* The consent rides on whichever step happens to be last, so it is an
       extra condition on that step and not a branch of its own. As a branch it
       was never reached: stepCompany IS the last step for a house, so the
       check above it answered first and the button lit up with the box
       unticked. finish() refused anyway, which is the right place for the
       real guard, but a button that invites a click it will not honour is its
       own kind of wrong. */
    if (last() && !X.consentGiven(root, 'terms')) return false;
    if (at(stepAbout)) return !!state.account.name.trim();
    if (at(stepCompany)) return !!state.company.nameEn.trim();
    if (at(stepRoles)) return state.roles.length > 0;   // a headline is the whole point
    return true;
  }

  /* Every step's fields, bound after it paints. One place, so a field that
     moves between steps keeps its behaviour. */
  function wireStep() {
    const put = (sel, group, key) => {
      const el = root.querySelector(sel);
      if (!el) return;
      el.addEventListener('input', () => {
        (group ? state[group] : state)[key] = el.value;
        save();
        const n = root.querySelector('[data-next]');
        if (n) n.disabled = !canGo();
      });
    };

    if (at(stepEmail)) {
      X.wireEmail(root, 'email');
      put('[data-field="email"] input', 'account', 'email');
    }

    if (at(stepVerify)) {
      const otp = X.wireOtp(root, 'code', (code) => verifyCode(code));
      if (otp) otp.focus();
      startResendClock();
      const rs = root.querySelector('[data-resend]');
      if (rs) rs.addEventListener('click', () => sendCode(true));
      const ch = root.querySelector('[data-change]');
      /* Back to step one with the address cleared: "use a different email"
         that keeps the old one in the box is a trick question. */
      if (ch) ch.addEventListener('click', () => { state.account.email = ''; save(); i = 0; render(-1); });
    }

    if (at(stepAbout)) {
      X.wireMobile(root, 'phone');
      X.wireCity(root, 'city');
      if (!state.viaGoogle) X.wirePassword(root, 'pass');
      put('[data-field="name"] input', 'account', 'name');
      put('[data-field="nameAr"] input', 'account', 'nameAr');
      put('[data-field="phone"] input', 'account', 'phone');
      const city = root.querySelector('[data-field="city"] [role="combobox"]');
      if (city) city.addEventListener('change', () => { state.account.city = X.cityValue(root, 'city'); save(); });
    }

    if (at(stepRate)) {
      X.wireRate(root, 'rate');
      const cal = X.wireCalendar(root, 'busy', state);
      if (cal) root.addEventListener('cal:change', () => save());
      const r = root.querySelector('[data-field="rate"] input[type="text"]');
      if (r) r.addEventListener('input', () => { state.rate = String(X.rateValue(root, 'rate') || ''); save(); });
      const sh = root.querySelector('[data-field="rate"] [data-show-rate]');
      if (sh) sh.addEventListener('change', () => { state.showRate = sh.checked; save(); });
    }

    if (last()) {
      const c = root.querySelector('[data-field="terms"] input');
      if (c) c.addEventListener('change', () => {
        const n = root.querySelector('[data-next]');
        if (n) n.disabled = !canGo();
      });
    }
  }

  function render(dir) {
    const steps = order();
    const body = root.querySelector('[data-body]');
    const paint = () => {
      body.innerHTML = steps[i]() + (i === steps.length - 1
        /* The consent lives on the final step whichever it is — the company
           for a house, the rate and days for a freelancer — rather than
           needing a step of its own to hold one checkbox. */
        ? `<div class="jn-consent">${X.consent('terms', { labelHtml: J.account.termsHtml })}</div>`
        : '');
      root.querySelector('[data-rail]').innerHTML = railHtml();
      const back = root.querySelector('[data-back]');
      const next = root.querySelector('[data-next]');
      back.hidden = i === 0;
      next.disabled = !canGo();
      next.textContent = last() ? J.account.cta : J.next;
      if (window.MPH && MPH.icons) MPH.icons();
      wireStep();
      /* M1: the old flow opened each step wherever the last one was scrolled
         to, which on the calendar meant opening at the bottom of December. */
      if (dir !== 0) X.enterStep(root);
      if (g && !still()) g.fromTo(body.children, { y: 14 * (dir < 0 ? -1 : 1), opacity: 0 },
        { y: 0, opacity: 1, duration: 0.42, stagger: 0.045, ease: 'power3.out', overwrite: true });
    };
    if (g && !still() && dir !== 0) {
      g.to(body, { opacity: 0, duration: 0.16, ease: 'power2.in', onComplete: () => { paint(); g.set(body, { opacity: 1 }); } });
    } else paint();
  }

  /* M2: the small grey labels with no track, no done state and no way back
     are replaced by the connected tracker from the approved prototype. The
     confirm step is excluded from going back: its code has been spent, and
     returning would ask for one that no longer works. */
  function railHtml() {
    const names = stepNames();
    const noBack = state.viaGoogle ? [] : [1];      // the confirm step
    return X.steps(names, i + 1, { noBack });
  }

  root.innerHTML = `
    <div class="jn-wrap">
      <div class="jn-rail" data-rail></div>
      <div class="jn-body" data-body></div>
      <div class="jn-foot">
        <button type="button" class="btn btn--ghost" data-back>${esc(J.back)}</button>
        <button type="button" class="btn" data-next>Continue</button>
      </div>
    </div>`;
  /* The first paint is arrive()'s, at the bottom: which step opens depends on
     whether somebody is already signed in, and that is an async question. */

  /* ---------------------------------------------------------------- wire */
  root.addEventListener('click', (e) => {
    let b;

    if ((b = e.target.closest('[data-type]'))) {
      state.type = b.dataset.type; save(); return render(0);
    }

    if ((b = e.target.closest('[data-role]'))) {
      const role = b.dataset.role, dept = b.dataset.dept;
      const at = state.roles.findIndex((x) => x.role === role);
      if (at >= 0) state.roles.splice(at, 1); else state.roles.push({ dept, role });
      save(); return render(0);
    }
    if ((b = e.target.closest('[data-head]'))) {
      const at = state.roles.findIndex((x) => x.role === b.dataset.head);
      if (at > 0) state.roles.unshift(state.roles.splice(at, 1)[0]);
      save(); return render(0);
    }
    if ((b = e.target.closest('[data-rm]'))) {
      const at = state.roles.findIndex((x) => x.role === b.dataset.rm);
      if (at >= 0) state.roles.splice(at, 1);
      save(); return render(0);
    }

    if ((b = e.target.closest('[data-day]'))) {
      const d = b.dataset.day;
      const at = state.busy.indexOf(d);
      if (at >= 0) state.busy.splice(at, 1); else state.busy.push(d);
      save();
      b.classList.toggle('is-busy');
      b.setAttribute('aria-pressed', String(state.busy.includes(d)));
      const c = root.querySelector('[data-busy-count]');
      const n = state.busy.length;
      if (c) c.textContent = n ? `${n} ${n === 1 ? J.rate.busyNote : J.rate.busyNotePlural}` : '';
      return;
    }

    if (e.target.closest('[data-google]')) { withGoogle(); return; }

    if ((b = e.target.closest('[data-corole]'))) {
      state.company.role = b.dataset.corole; save(); return render(0);
    }

    if ((b = e.target.closest('[data-volume]'))) {
      /* Clicking the one already on clears it: it is optional, and a radio
         group with no way back is a trap on a form somebody is skimming. */
      state.company.volume = state.company.volume === b.dataset.volume ? '' : b.dataset.volume;
      save(); return render(0);
    }

    if (e.target.closest('[data-back]')) { if (i > 0) { i--; render(-1); } return; }

    const jump = e.target.closest('[data-step-to]');
    if (jump) {
      const to = Number(jump.dataset.stepTo);
      if (to < i) { i = to; render(-1); }
      return;
    }

    if (e.target.closest('[data-next]')) {
      if (!canGo()) return;
      const btn = e.target.closest('[data-next]');
      /* Leaving the email step sends the code rather than simply turning the
         page: the next screen is the one asking for it. */
      if (at(stepEmail)) {
        btn.disabled = true;
        sendCode(false).then((ok) => {
          btn.disabled = false;
          if (ok) { i++; render(1); }
        });
        return;
      }
      if (last()) { finish(btn); return; }
      /* Everything the step collected goes to the profile behind it. */
      saveStep();
      i++; render(1);
    }
  });

  const FIELDS = {
    '#jn-co-en': ['company', 'nameEn'], '#jn-co-ar': ['company', 'nameAr'], '#jn-co-city': ['company', 'city'],
    '#jn-name': ['account', 'name'], '#jn-email': ['account', 'email'],
    '#jn-city': ['account', 'city'], '#jn-phone': ['account', 'phone'],
    '#jn-msg': ['', 'message'],   // top level: it belongs to neither the house nor the person
  };

  root.addEventListener('input', (e) => {
    if (e.target.matches('#jn-rate')) {
      state.rate = e.target.value.replace(/[^\d]/g, '').slice(0, 7);
      if (e.target.value !== state.rate) e.target.value = state.rate;
      return save();
    }
    for (const sel in FIELDS) {
      if (e.target.matches(sel)) {
        const [group, key] = FIELDS[sel];
        /* An empty group means the key sits on state itself. */
        (group ? state[group] : state)[key] = e.target.value;
        save();
        /* The company name is what lets the house move on, so the button has
           to notice as it is typed rather than on the next render. */
        if (sel === '#jn-co-en') { const n = root.querySelector('[data-next]'); if (n) n.disabled = !canGo(); }
        return;
      }
    }
  });

  /* Enter moves the step on rather than reloading the page. */
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.matches('.jn-input, .fx__in')) return;
    e.preventDefault();
    const n = root.querySelector('[data-next]');
    if (n && !n.disabled) n.click();
  });

  /* ------------------------------------------------------------ arriving
     Three ways in, and the flow has to tell them apart.

     Cold: step one, ask for an email.

     Back from Google: supabase-js has already turned the fragment into a
     session by the time this runs (detectSessionInUrl), so there is a signed-
     in person standing on step one with their address confirmed by somebody
     else. They skip the code step entirely and pick up at the type.

     Back from the link in the code email: the same, except the address was
     confirmed by this flow. Either way, what decides it is whether there is
     a session — not which button was pressed, because the press happened in
     another tab or another app. */
  (async function arrive() {
    const sb = client();
    if (!sb) return render(0);
    let session = null;
    try { session = (await sb.auth.getSession()).data.session; } catch (e) { /* none */ }
    if (!session || !session.user) return render(0);

    /* Somebody who already finished is not signing up.
       ------------------------------------------------------------------
       Resuming is right for a half-finished sign-up — a closed tab, a
       followed link, a Google round trip. It is wrong for somebody who
       completed one months ago and clicked "Create your account" out of
       habit: they were walked back through their own sign-up, one step of
       which offers to pick an account type they already have. The profile
       says which of the two this is, and an onboarded profile belongs in the
       app. */
    try {
      const done = await sb.from('profiles')
        .select('onboarded_at').eq('id', session.user.id).maybeSingle();
      if (done && done.data && done.data.onboarded_at) {
        location.replace(appUrl());
        return;
      }
      // coercion-ok: if that read fails, resuming the flow is the safe answer.
    } catch (e) { /* fall through and resume */ }

    state.verified = true;
    state.account.email = session.user.email || state.account.email;
    /* Google gives a name before anybody is asked for one; it is a better
       first guess than an empty box, and the About step can overwrite it. */
    const meta = session.user.user_metadata || {};
    if (!state.account.name && (meta.full_name || meta.name)) state.account.name = meta.full_name || meta.name;
    state.viaGoogle = (session.user.app_metadata || {}).provider === 'google';
    save();

    /* Straight to the type, which is the first thing neither Google nor the
       code email can answer. */
    i = order().indexOf(stepType);
    render(0);
  })();
})();
