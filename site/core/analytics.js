/* Product analytics: PostHog, behind consent.

   Two rules shape everything here. Nothing is recorded until someone accepts,
   because this is a public page under the PDPL and the default has to be no.
   And no value anyone types is ever sent: the form reports which field was
   touched, filled or wrong, never what was in it. The lead itself lives in
   Supabase, which is the one place that holds a name, an email or a number.

   The key is read from docs/js/config.js, behind the same PLACEHOLDER guard
   demo.js uses for Supabase, so this file ships and stays inert until a real
   project exists. With no key there is no consent bar either: there is nothing
   to consent to.

   Pages opt in by carrying data-section on the sections they want counted and
   data-cta on the buttons they want attributed. A page with neither still gets
   pageviews, autocapture and replay. */
(function () {
  const cfg = window.MPH_CONFIG || {};
  const KEY = cfg.posthogKey || '';
  const HOST = cfg.posthogHost || 'https://eu.i.posthog.com';
  const LIVE = !!KEY && !/PLACEHOLDER/.test(KEY);
  const STORE = 'klaket.analytics';
  const T0 = Date.now();

  let ph = null;          /* the real client, once array.js has loaded */
  let consent = null;     /* 'granted' | 'denied' | null, meaning not asked */

  function stored() {
    try { return localStorage.getItem(STORE); } catch (e) { return null; }
  }
  function remember(v) {
    try { localStorage.setItem(STORE, v); } catch (e) { /* private mode: this visit only */ }
  }

  /* Every call site fires events unconditionally; the gate is here, in one
     place, so no caller has to know whether analytics exists at all. */
  function capture(name, props, opts) {
    if (!ph || consent !== 'granted') return;
    try { ph.capture(name, props || {}, opts); } catch (e) { /* never break a page for a metric */ }
  }
  function identify(id, props) {
    if (!ph || consent !== 'granted') return;
    try { ph.identify(id, props || {}); } catch (e) {}
  }

  window.KLA = { capture, identify, get consent() { return consent; } };

  if (!LIVE) return;

  /* ---- the client -------------------------------------------------------
     array.js defines window.posthog. Calling init only after it has loaded
     means no stub queue to reason about: before that moment capture() is a
     no-op, which is what it would be anyway, because nobody has consented. */
  function load() {
    const s = document.createElement('script');
    s.src = HOST + '/static/array.js';
    s.async = true;
    s.onload = start;
    s.onerror = () => { /* blocked by an extension: the page does not care */ };
    document.head.appendChild(s);
  }

  function start() {
    if (!window.posthog || !window.posthog.init) return;
    window.posthog.init(KEY, {
      api_host: HOST,
      person_profiles: 'identified_only',
      capture_pageview: true,
      capture_pageleave: true,   /* carries the max scroll percentage of the page it leaves */
      autocapture: true,
      /* A replay must never show what someone typed into a form about their
         own company, so inputs are masked at the recorder, not after. */
      session_recording: { maskAllInputs: true },
      persistence: 'localStorage+cookie',
      cross_subdomain_cookie: true,
      /* The default is off. opt_in_capturing() below is the only way in. */
      opt_out_capturing_by_default: true,
      loaded: (client) => {
        ph = client;
        /* The language rides on every event as a super property, so a funnel
           can be read Arabic against English without matching on the URL. It
           is set before the first paint by the inline script in the head, so
           it is already right here, and it is not personal data, so it is
           registered whether or not anyone has consented — nothing is sent
           either way until they do.

           There is no mid-session case to catch: changing language reloads
           the page (core/lang.js), so the next load registers the new value. */
        try { client.register({ lang: document.documentElement.lang || 'en' }); } catch (e) {}
        if (consent === 'granted') grant(true);
      },
    });
  }

  /* ---- consent ---------------------------------------------------------- */
  function grant(silent) {
    consent = 'granted';
    remember('granted');
    if (!ph) return;
    try {
      ph.opt_in_capturing();
      /* The automatic pageview did not fire while opted out, so the funnel
         would start at its second step without this one. */
      ph.capture('$pageview');
      if (!silent) ph.capture('analytics_consent', { choice: 'granted' });
    } catch (e) {}
  }

  function deny() {
    consent = 'denied';
    remember('denied');
    if (ph) { try { ph.opt_out_capturing(); } catch (e) {} }
  }

  function bar() {
    const el = document.createElement('div');
    el.className = 'consent';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Analytics consent');
    el.innerHTML = `
      <p class="consent__text">We measure how this page is read, so we can make it clearer.
        No personal data, and nothing you type into a form.</p>
      <div class="consent__acts">
        <button type="button" class="btn btn--ghost consent__no">Decline</button>
        <button type="button" class="btn consent__yes">Accept</button>
      </div>`;
    const close = () => { el.classList.add('is-out'); setTimeout(() => el.remove(), 260); };
    el.querySelector('.consent__yes').addEventListener('click', () => { grant(); close(); });
    el.querySelector('.consent__no').addEventListener('click', () => { deny(); close(); });
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-in'));
  }

  /* ---- what the pages report -------------------------------------------- */
  function watch() {
    const seen = new Set();
    const sections = [...document.querySelectorAll('[data-section]')];
    if (sections.length) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const name = e.target.dataset.section;
          if (seen.has(name)) return;
          seen.add(name);
          capture('section_viewed', {
            section: name,
            index: sections.indexOf(e.target),
            ms_since_load: Date.now() - T0,
          });
        });
      }, { threshold: 0.5 });
      sections.forEach((s) => io.observe(s));
    }

    /* Delegated, because nav, hero and footer all build themselves later. */
    document.addEventListener('click', (e) => {
      const cta = e.target.closest && e.target.closest('[data-cta]');
      if (!cta) return;
      capture('demo_cta_clicked', { location: cta.dataset.cta });
    }, true);
  }

  function boot() {
    consent = stored();
    /* Someone who declined gets no third party script at all, not a loaded one
       that is told to stay quiet. */
    if (consent === 'denied') return;
    load();
    watch();
    if (consent === null) bar();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
