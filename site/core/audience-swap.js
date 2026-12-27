/* Switching audience without leaving the page.

   The toggle used to be two links to two pages. Each tap rebuilt the pinned
   ScrollTrigger, re-imported the Three.js journey and threw the reader back to
   #start — so a gaffer four screens into the argument lost their place to find
   out the page had been written for somebody else. In a browser it read as a
   refresh.

   Both URLs are still real pages. This only intercepts the click when it can
   do the job better, and leaves modifier-clicks, middle-clicks and no-JS
   visitors on the anchors they were given.

   ------------------------------------------------------------------------
   WHAT A SWAP ACTUALLY HAS TO CHANGE, which is more than words

   Most of the page is text and can be rewritten by matching the rendered text
   nodes back to the tree that produced them — no selector map to drift out of
   date, and a miss is visible because the count is reported.

   But two sections draw PICTURES from data:
     value_mess   LOGO[c.app]   — the brand marks on the channel cards
     features     PICS[f.key]   — the illustration on each card
   and both differ by audience: production's channels run WhatsApp/Gmail/Excel
   where crew's run WhatsApp/Missed call/PDF, and the feature keys are not even
   the same concepts (brief, breakdown vs cr-profile, cr-dates). Rewriting only
   text there would leave Gmail's logo under a label reading MISSED CALL, which
   is worse than not swapping at all.

   So those two register a relabel hook that knows their own shape. Everything
   else — journey, FAQ, hero, footer, the island — is text and swaps itself.
   ------------------------------------------------------------------------ */
(function () {
  const T = window.KLTREES;
  const D = window.KLDATA;
  if (!T || !D || !document.querySelector('.aud')) return;

  const still = () => !!(window.KL && window.KL.reduced)
    || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---- hooks ---------------------------------------------------------
     A section that renders anything other than text registers here. The
     callback runs after KLDATA has been swapped and before the scroll is
     re-anchored, and is expected to update its own DOM in place — never to
     replace nodes GSAP has timelines bound to. */
  const hooks = [];
  window.KLSWAP = {
    register(name, fn) { hooks.push({ name, fn }); },
    /* Exposed for tests and for the console. */
    to(audience) { return swap(audience); },
    get current() { return T.current; },
  };

  /* ---- the two trees -------------------------------------------------- */
  const clone = (o) => (window.structuredClone ? structuredClone(o) : JSON.parse(JSON.stringify(o)));
  function treeFor(audience) {
    const base = clone(T.production);
    return audience === 'crew' && T.overlay ? T.merge(base, T.overlay) : base;
  }

  /* ---- the text index --------------------------------------------------
     Built once, lazily, against whichever tree is currently on screen: for
     every string in the tree, the text nodes showing it. Exact match on the
     trimmed value, because that is what the renderers wrote.

     Keyed by VALUE rather than by path, so one string appearing in two places
     updates both, and a path whose value happens to be shared with another
     path is simply updated twice to the same thing. */
  let index = null;

  function stringsOf(o, path, out) {
    if (typeof o === 'string') { out.push([path, o]); return out; }
    if (Array.isArray(o)) o.forEach((v, i) => stringsOf(v, path + '[' + i + ']', out));
    else if (o && typeof o === 'object') for (const k in o) stringsOf(o[k], path ? path + '.' + k : k, out);
    return out;
  }
  const at = (o, path) => path.replace(/\[(\d+)\]/g, '.$1').split('.')
    .reduce((a, k) => (a == null ? a : a[k]), o);

  function buildIndex(fromTree) {
    const want = new Map();                       // trimmed value -> [paths]
    stringsOf(fromTree, '', []).forEach(([p, v]) => {
      const t = String(v).trim();
      /* Identifiers and URLs are not display copy; they are handled by the
         hooks and by the href pass below. */
      if (!t || /\.(key|icon|app|id|name)$/.test(p) || /^\//.test(t) || /^https?:/.test(t)) return;
      if (!want.has(t)) want.set(t, []);
      want.get(t).push(p);
    });

    const found = [];                             // { node, paths }
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walk.nextNode())) {
      const t = n.textContent.trim();
      if (!t || !want.has(t)) continue;
      /* Skip anything inside the toggle itself: its labels come from
         KLDATA.audience and are the same on both sides. */
      if (n.parentElement && n.parentElement.closest('.aud__set')) continue;
      found.push({ node: n, paths: want.get(t) });
    }
    return found;
  }

  /* ---- hrefs ----------------------------------------------------------
     The calls to action point at /signup?as=production or ?as=crew. Those are
     attributes, not text, and they are the one thing that must be right or the
     sign-up opens on the wrong side of its own fork. */
  function swapHrefs(tree, audience) {
    const pairs = [
      ['hero.primary', '.hero-mosaic a, [data-hero-cta]'],
      ['hero.join', '[data-join-cta]'],
      ['footer.primary', '.foot a[data-cta]'],
    ];
    let done = 0;
    pairs.forEach(([path, sel]) => {
      const v = at(tree, path);
      if (!v || !v.href) return;
      document.querySelectorAll(sel).forEach((a) => {
        if (a.closest('.aud__set')) return;
        a.setAttribute('href', v.href);
        done++;
      });
    });
    /* Everything else that still carries the other side's ?as= value. */
    const as = audience === 'crew' ? 'crew' : 'production';
    document.querySelectorAll('a[href*="/signup"]').forEach((a) => {
      if (a.closest('.aud__set')) return;
      const u = a.getAttribute('href') || '';
      if (!/[?&]as=/.test(u)) return;
      a.setAttribute('href', u.replace(/([?&]as=)[a-z]+/, '$1' + as));
      done++;
    });
    return done;
  }

  /* ---- the head --------------------------------------------------------
     KLDATA carries no page meta — the title, description and canonical live
     only in each page's static <head>, which is the one thing a same-document
     swap cannot inherit from the other file. So they are written down here,
     taken verbatim from docs/landing-page/{index,for-crew/index}.html. If
     either page's head changes, this has to change with it; the alternative
     was inventing meta into data.js, which would then be the second place the
     truth lives. */
  const HEAD = {
    production: {
      title: 'Klaket, the media production platform',
      description: 'Klaket is the media production platform for every project and everyone on the crew. Concepts, script, breakdown, schedule, crew and client approvals, in one continuous take.',
      canonical: 'https://klaket.ai/',
    },
    crew: {
      title: 'Klaket for crew and talent',
      description: 'One profile for your craft, your reel, your credits and the dates you are free. Production houses find you by what you do, where you are and when you can work.',
      canonical: 'https://klaket.ai/for-crew/',
    },
  };

  function swapHead(audience) {
    const h = HEAD[audience] || HEAD.production;
    const set = (sel, attr, v) => { const el = document.querySelector(sel); if (el && v) el.setAttribute(attr, v); };
    document.title = h.title;
    set('meta[name="description"]', 'content', h.description);
    set('link[rel="canonical"]', 'href', h.canonical);
    set('meta[property="og:title"]', 'content', h.title);
    set('meta[property="og:description"]', 'content', h.description);
    set('meta[property="og:url"]', 'content', h.canonical);
    if (audience === 'crew') document.documentElement.setAttribute('data-audience', 'crew');
    else document.documentElement.removeAttribute('data-audience');
  }

  /* ---- holding the reader's place --------------------------------------
     The crew copy is not the same length as the production copy, so blocks
     resize and whatever was under the reader's eye moves. Record a section and
     its offset from the top of the viewport, then put it back — and keep
     putting it back while the content settles, because images, the carousel
     and ScrollTrigger's own refresh all land after the text does. */
  function anchor() {
    const secs = [...document.querySelectorAll('[data-section]')];
    const here = secs.find((s) => {
      const r = s.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight * 0.5;
    }) || secs[0];
    if (!here) return () => {};
    const want = here.getBoundingClientRect().top;

    return function hold() {
      const put = () => {
        const now = here.getBoundingClientRect().top;
        const d = now - want;
        if (Math.abs(d) < 1) return;
        const y = scrollY + d;
        if (window.KL && KL.lenis) KL.lenis.scrollTo(y, { immediate: true });
        else scrollTo(0, y);
      };
      put();
      if (window.KL && KL.ScrollTrigger) { try { KL.ScrollTrigger.refresh(); } catch (e) {} }
      put();
      /* Seven hundred milliseconds of watching, which is long enough for the
         carousel to re-measure and short enough that a reader who starts
         scrolling is not fought for long. Their scroll ends it. */
      let stop = false;
      const done = () => { stop = true; };
      ['wheel', 'touchstart', 'keydown'].forEach((e) => addEventListener(e, done, { once: true, passive: true }));
      const ro = new ResizeObserver(() => { if (!stop) put(); });
      document.querySelectorAll('[data-section]').forEach((s) => ro.observe(s));
      setTimeout(() => { ro.disconnect(); if (!stop) put(); }, 700);
    };
  }

  /* ---- motion ----------------------------------------------------------
     There is none here any more, and that is the fix. The first version faded
     every section to opacity 0, swapped, then rose the new copy — but a
     section carries its own background, so value_mess fading to transparent
     showed the page's black through it: half a second of nothing between two
     teal frames.

     The crossfade belongs to the view transition, which overlaps the old and
     new snapshots so there is never a frame with neither. Style A now lives
     entirely in audience.css, on ::view-transition-old/new, with the per-block
     stagger carried by each section's own transition name.

     The fallback for a browser without view transitions is one class. */
  const FALLBACK_MS = 420;

  /* ---- the swap -------------------------------------------------------- */
  let busy = false;

  async function swap(audience, opts) {
    const to = audience === 'crew' ? 'crew' : 'production';
    if (busy || to === T.current) return false;
    busy = true;

    const tree = treeFor(to);
    const hold = anchor();

    const run = () => {
      /* The index is built against the tree currently on screen, so it has to
         exist before KLDATA changes under it. */
      if (!index) index = buildIndex(D);

      let hit = 0;
      index.forEach(({ node, paths }) => {
        for (const p of paths) {
          const v = at(tree, p);
          if (typeof v === 'string' && v.trim()) {
            if (node.textContent.trim() !== v.trim()) node.textContent = v;
            hit++;
            break;
          }
        }
      });

      /* KLDATA is swapped in place: every module holds a reference to it, and
         the journey may not even have imported yet — when it does, it reads
         this and builds the right side without being told. */
      Object.keys(D).forEach((k) => { if (k !== 'crew') delete D[k]; });
      Object.keys(tree).forEach((k) => { if (k !== 'crew') D[k] = tree[k]; });

      T.current = to;                       // before the passes that read it
      hooks.forEach((h) => { try { h.fn(D, to); } catch (e) { console.warn('[klaket] swap hook failed:', h.name, e); } });
      swapHrefs(D, to);
      swapHead(to);
      /* The index was built against the old strings; it is stale now. */
      index = buildIndex(D);
      paint(to);
      return hit;
    };

    if (document.startViewTransition && !still()) {
      /* Typed, so the CSS can hold the island, the toggle and the hero still
         while only the sections below them cross-fade. */
      const vt = document.startViewTransition({ update: run, types: ['aud'] });
      /* The DOM is swapped as soon as this resolves; the animation keeps
         running on snapshots, which is exactly why the re-pin can happen now
         instead of after. Doing it after was what stretched the gap. */
      try { await vt.updateCallbackDone; } catch (e) {}
      hold();
      try { await vt.finished; } catch (e) {}
    } else {
      document.documentElement.classList.add('aud-swapping');
      run();
      hold();
      await new Promise((r) => setTimeout(r, FALLBACK_MS));
      document.documentElement.classList.remove('aud-swapping');
    }

    busy = false;

    if (window.KLA && KLA.capture) {
      const sec = (document.querySelector('[data-section]') || {}).dataset;
      KLA.capture('audience_switch', { to, from: to === 'crew' ? 'production' : 'crew', section: sec && sec.section });
    }
    return true;
  }

  /* ---- the pill -------------------------------------------------------- */
  function paint(to) {
    document.querySelectorAll('.aud__set').forEach((set) => {
      set.querySelectorAll('.aud__opt').forEach((a) => {
        const mine = (a.dataset.aud === 'crew' ? 'crew' : 'production') === to;
        if (mine) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
    });
  }

  /* ---- wiring ---------------------------------------------------------- */
  addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('.aud__opt');
    if (!a) return;
    const to = a.dataset.aud === 'crew' ? 'crew' : 'production';
    if (to === T.current) { e.preventDefault(); return; }

    const url = new URL(a.getAttribute('href') || '/', location.href);
    url.hash = '';                                 // never jump to #start on a switch
    e.preventDefault();
    history.pushState({ aud: to }, '', url.pathname + url.search);
    swap(to, { url: url.href });
  });

  addEventListener('popstate', (e) => {
    const to = (e.state && e.state.aud)
      || (/\/for-crew\//.test(location.pathname) ? 'crew' : 'production');
    if (to !== T.current) swap(to, { url: location.href });
  });

  paint(T.current);
})();
