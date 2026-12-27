/* The audience merge.

   Klaket is two sided: a production house books, a freelancer gets booked. The
   hero makes the same promise to both, so it is shared, and everything under
   the toggle swaps. That swap is a page, not a state: sections 2 and below are
   a pinned ScrollTrigger, a pinned Three.js flythrough and a carousel, and
   tearing those down and rebuilding them mid-scroll, while the page height
   changes by thousands of pixels under the reader, is the one thing this page
   should never be asked to do. Two pages cost nothing by comparison, and each
   gets its own title, description and canonical, which matters because
   "production management software" and "film crew work" are not one search.

   So this file does the small half: <html data-audience="crew"> says which
   tree in data.js is in force, and it is merged over the top level before
   anything reads it. The toggle itself is two links and a stylesheet, with no
   script at all, so it works before this file has run and if it never does.

   Order on the page: data.js, ar.js, lang.js, THIS, boot.js.
   - after lang.js, because ar.js carries the same `crew` key and the Arabic
     has to win on the Arabic page before the tree is promoted;
   - before boot.js, because boot rebases every href it finds in KLDATA and
     the crew tree brings its own (the app, for "Create your profile"). */
(function () {
  const key = document.documentElement.dataset.audience;
  const D = window.KLDATA;
  if (!D) return;

  /* The snapshot is taken on BOTH pages, before the guard below, because the
     production page declares no data-audience at all — production IS the base
     tree. Taking it only when there was something to merge meant the side that
     needs no merge never kept a copy, and the in-place swap had nothing to
     swap back to. */
  const merge = function merge(base, over) {
    for (const k in over) {
      const v = over[k];
      const b = base[k];
      if (v && typeof v === 'object' && !Array.isArray(v)
          && b && typeof b === 'object' && !Array.isArray(b)) merge(b, v);
      else if (v != null) base[k] = v;
    }
    return base;
  };
  const snap = window.structuredClone ? structuredClone(D) : JSON.parse(JSON.stringify(D));
  delete snap.crew;
  window.KLTREES = {
    production: snap,
    overlay: D.crew || null,
    current: key === 'crew' ? 'crew' : 'production',
    merge,
  };

  if (!key || !D[key] || typeof D[key] !== 'object') return;

  /* Deep for objects, replace for arrays and everything else. An array in the
     override is a complete answer, never a patch: six crew journey steps
     replace six production ones rather than being zipped together, which is
     the only reading that makes sense for a list of copy. */
  (function merge(base, over) {
    for (const k in over) {
      const v = over[k];
      const b = base[k];
      if (v && typeof v === 'object' && !Array.isArray(v)
          && b && typeof b === 'object' && !Array.isArray(b)) merge(b, v);
      else if (v != null) base[k] = v;
    }
  })(D, D[key]);
})();

/* ---------------------------------------------------------------------------
   The toggle itself: its words, where it lives, and what it does to your place
   on the page.

   All of it is an enhancement, which is the same bargain the two anchors in
   the markup were written for. With no JavaScript they still read "Production
   house" and "Crew & talent", still point at the other page's #start, and
   still work. With it they are in the language the page is in, they are on
   screen for the whole page rather than for one scroll of it, and they put you
   back where you were reading instead of at the top.
   --------------------------------------------------------------------------- */
(function () {
  const start = document.querySelector('.aud');
  if (!start) return;                              // a page with no audience fork

  const COPY = (window.KLDATA || {}).audience;

  /* ---- the words ------------------------------------------------------
     These used to be the only copy on the site that was not in data.js, so
     they were the only copy ar.js could not reach: the Arabic page carried
     "Production house" and "Crew & talent" in English between لماذا كلاكيت and
     اطلب عرضًا. The markup keeps the English as the no-script fallback and this
     writes the real labels over it. */
  function label(set) {
    if (!COPY) return;
    const group = set.closest('.aud') || set;
    if (COPY.label) group.setAttribute('aria-label', COPY.label);
    set.querySelectorAll('.aud__opt').forEach((a) => {
      const which = a.dataset.aud;
      if (which && COPY[which]) a.textContent = COPY[which];
    });
  }

  /* ---- where the switch goes ------------------------------------------
     Always #start, which is where the two pages fork, and never the section
     being read.

     This was built the other way first — the hash followed you, so switching
     from the FAQ landed on the other page's FAQ — and it was not reliable
     enough to keep. Landing deep in this page means landing inside a pinned
     ScrollTrigger and a Three.js flythrough that is deliberately not loaded
     until a second after the page is, so the offset you aim at is still
     moving when you arrive. Correcting for that needs a loop that re-aims
     while the page settles, and a loop that moves the page under a reader who
     has started scrolling is worse than landing somewhere predictable.

     #start has none of that: it sits directly under the hero, above every
     pinned section, so its position is settled as soon as the hero's own
     spacer exists. Both pages put it in the same place, which is the whole
     reason the original design chose it — the control stays under the
     reader's eye and the switch reads as the page changing its mind rather
     than as a navigation.

     The language rides along for the reason lang.js gives: the owner's call on
     2026-11-17 was that klaket.ai/?lang=ar IS the Arabic page, so the URL a
     reader copies out of the address bar after switching has to still say so. */
  const lang = (function () {
    try { return new URLSearchParams(location.search).get('lang'); } catch (e) { return null; }
  })();

  /* Worked out once and written once. The first cut rewrote both hrefs on
     every section boundary the reader crossed, which is a DOM write per scroll
     on a page that is already painting a 3D scene, for an answer that never
     changed. */
  function aim(root) {
    (root || document).querySelectorAll('.aud__opt').forEach((a) => {
      /* The href as authored, kept, so this is idempotent however many times
         it runs over the same anchor. */
      let base = a.dataset.audHref;
      if (!base) { base = a.getAttribute('href'); a.dataset.audHref = base; }
      const u = new URL(base, location.href);
      if (lang) u.searchParams.set('lang', lang);
      a.setAttribute('href', u.pathname + u.search + '#start');
    });
  }

  /* ---- the same control, in the island --------------------------------
     The pair under the hero is the fork in the argument: full size, centred,
     at the moment the page stops being one promise to everybody. It is read
     once and scrolled past, and on a 15,000px page that left the choice
     unmakeable for 94% of the reading. A gaffer who lands on the production
     page is four screens into an argument about client margin with nothing on
     screen to say so, let alone to get them out of it.

     So the control docks. When the big one leaves the screen the island grows
     the same pair; scroll back and it hands it over again. Not a second
     control: the same one, moved into the only element that is on screen for
     the whole page. The language pair is already on that bar for exactly this
     reason, and this is the same kind of choice — who you are, not where you
     are in the document.

     The five section links come off the bar while it is docked (they are in
     the panel at every width, with their stills). Who you are is worth more of
     that room than five in-page jumps, and the two are never needed at once. */
  function dock(bar) {
    const wrap = document.createElement('div');
    wrap.className = 'island__aud';

    const set = document.createElement('div');
    set.className = 'aud__set aud__set--dock';
    set.setAttribute('role', 'group');
    set.innerHTML = start.querySelector('.aud__set').innerHTML;
    /* The clone brings the authored hrefs with it; aim() keys off that, so the
       copied data-audHref (if any) has to go or both pairs share one base. */
    set.querySelectorAll('.aud__opt').forEach((a) => delete a.dataset.audHref);

    wrap.appendChild(set);
    bar.insertBefore(wrap, bar.querySelector('.island__lang') || bar.querySelector('.island__cta'));
    label(set);
    aim(wrap);

    /* Shown only once the big pair is gone, so the two are never both on
       screen saying the same thing. A control that is closed is not one a
       keyboard or a screen reader should still find. */
    const island = bar.closest('.island');
    function show(on) {
      if (wrap.classList.contains('is-on') === on) return;
      wrap.classList.toggle('is-on', on);
      if (island) island.classList.toggle('has-aud', on);
      wrap.setAttribute('aria-hidden', String(!on));
      set.querySelectorAll('.aud__opt').forEach((a) => {
        if (on) a.removeAttribute('tabindex'); else a.setAttribute('tabindex', '-1');
      });
    }
    show(false);

    /* Only once the fork is BEHIND you, never while it is still ahead. Above it
       the island is as it always was and the hero gets the first word; the pair
       arrives at the moment the one you were given scrolls off, which is the
       moment it stops being available, and hands it back on the way up.

       Read off the scroll rather than from an IntersectionObserver, which was
       the first way this was written and is wrong for exactly this element: an
       observer only fires when the ratio crosses a threshold, and arriving on
       a deep link jumps the fork from below the screen to above it without it
       ever being on screen in between. Not intersecting, then not intersecting
       — no callback, and the pair never appeared on precisely the arrival it
       exists for. One rect read per frame of scrolling is cheaper than being
       wrong. */
    let queued = false;
    /* ---- the handover, and why the big pair fades ----------------------
       The island is glass: 88% surface with a 16px blur. That turns most of
       the page into an indistinct smear as it passes underneath, which is the
       whole point of it — but this control is a cream pill on near-black, the
       highest-contrast thing on the page, and 12% of it comes through clearly
       enough to read. On the way up it drew straight across Features,
       Questions and Journal for about a third of a second, so for that long
       the bar appeared to hold two sets of the same control.

       Stacking was never the problem: .island is z-90, .aud is z-1, so the
       pair genuinely is behind. Making the bar opaque would fix it by
       deleting the glass, which is a deliberate part of how this nav looks.

       So the pair fades across the last stretch before it reaches the bar.
       It is handing its job to the docked copy at that exact moment anyway,
       so what used to be a collision now reads as one control moving into
       the bar.

       The handover also moved. It used to wait for the pair to leave the
       SCREEN (bottom < 0), which left a window where the big one was lying
       across the island and the small one had not arrived. Now both happen
       at the bar's own edge. */
    const FADE = 120;                       // px of travel the fade takes
    let lastFade = -1;

    const barEdge = function () {
      const el = document.querySelector('.island');
      if (!el) return 90;
      const r = el.getBoundingClientRect();
      /* Only a top-docked island is in this control's way.

         The clearance is a pill-height rather than a hairline. The fade runs
         on a 90ms transition, and a fast scroll can cover the last few pixels
         before it has finished, which would put a half-faded pill across the
         links for a frame or two. Finishing early costs nothing — there is
         nothing above the bar to look at — and makes the fade robust to how
         hard somebody flicks. */
      return r.bottom > 0 && r.top < innerHeight / 2 ? r.bottom + 56 : 0;
    };

    const sync = function () {
      queued = false;
      const r = start.getBoundingClientRect();
      const edge = barEdge();

      /* Keyed to the pair's TOP, not its bottom. Overlap begins the moment
         the top edge crosses under the bar, which on a 44px pill is 44px
         before its bottom gets there — measuring from the bottom left it
         still at 0.74 opacity while it was already lying across the links.
         At r.top === edge the fade is fully out, so first contact and full
         transparency are the same instant.

         Quantised to 20 steps so this is not a style write on every frame of
         every scroll; the 90ms transition in CSS smooths the steps. */
      const t = edge <= 0 ? 1
        : Math.min(1, Math.max(0, (r.top - edge) / FADE));
      const q = Math.round(t * 20) / 20;
      if (q !== lastFade) {
        lastFade = q;
        start.style.setProperty('--aud-fade', String(q));
        /* Invisible is not the same as gone: at zero opacity this would still
           take the click meant for the bar sitting on top of it. */
        start.classList.toggle('is-faded', q === 0);
      }

      show(r.top < edge);
    };
    const onScroll = function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(sync);
    };
    /* boot.js owns the one scroll bus the whole page shares; a second listener
       is only for a page where it never ran. */
    if (window.KL && window.KL.onScroll) window.KL.onScroll(onScroll);
    else addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll, { passive: true });
    sync();
  }

  /* nav.js builds the island on DOMContentLoaded and is loaded after this
     file, so its listener runs second. A frame later the bar exists. */
  function whenIslandReady(fn, tries) {
    const bar = document.querySelector('.island__bar');
    if (bar) return fn(bar);
    if ((tries || 0) > 60) return;                 // no island on this page
    requestAnimationFrame(function () { whenIslandReady(fn, (tries || 0) + 1); });
  }

  /* ---- arriving ---------------------------------------------------------
     Getting back to the fork reliably is harder than it looks, and the reason
     is worth writing down because the obvious fixes all fail.

     The browser jumps to the hash itself, and on this page the number it uses
     is wrong: the hero is pinned by ScrollTrigger, pinning inserts a spacer,
     and the spacer moves everything below it. #start measured before the
     spacer exists is roughly 1,000px above #start after. Worse, that native
     jump is not a single event at parse time — it can land again later, after
     fonts and layout, which means it can happen AFTER any correction we make
     and quietly undo it. That is exactly what it did: the placement computed
     the right position, scrolled there, and the browser put it back.

     So this checks where it actually IS, not whether its target moved. The
     first cut compared the newly measured target against the previously
     measured target, found them identical, concluded nothing had changed and
     did nothing — while sitting a thousand pixels above the control it was
     supposed to be showing. Comparing against scrollY instead makes a late
     native jump self-correcting rather than invisible.

     Bounded hard: at most half a second of frames, and it stops as soon as it
     has been right three frames running. A rect read per frame for half a
     second is nothing, and nothing that short can fight a reader. Any scroll
     of their own cancels it outright anyway. */
  function landOnHash() {
    const id = location.hash.slice(1);
    if (!id) return;
    const target = document.getElementById(id);
    if (!target) return;

    let cancelled = false;
    const stop = function () { cancelled = true; };
    /* Their scroll wins. Not 'scroll', which this causes itself. */
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (t) {
      addEventListener(t, stop, { once: true, passive: true });
    });

    /* The gap the element already asks for in CSS (.aud sets scroll-margin-top
       so the island does not sit on top of it), rather than a number repeated
       here that would drift away from the stylesheet. */
    const want = function () {
      const m = parseFloat(getComputedStyle(target).scrollMarginTop);
      return Math.max(0, target.getBoundingClientRect().top + window.scrollY - (isNaN(m) ? 24 : m));
    };
    const place = function (y) {
      const KL = window.KL;
      if (KL && KL.lenis) KL.lenis.scrollTo(y, { immediate: true });
      else window.scrollTo(0, y);
    };

    /* ---- jump, or travel? ------------------------------------------------
       A pasted link to #start wants to BE at #start: animating a reader who
       asked for a place into a place is theatre, and slow theatre at that.

       Switching sides of the fork is the opposite. The control that was just
       clicked lives at the top of section 2, and the new document arrives
       with it already under the cursor, which reads as a page refresh rather
       than as an answer — the thing you pressed is simply there again. So
       that one case parks a little ABOVE the control and travels down to it:
       the page drags up into place, the motion says "we moved you", and the
       control arrives rather than reappears.

       Only for the fork, because only the fork has a before and an after that
       the reader was looking at. */
    const viaFork = (function () {
      try { return !!document.referrer && isFork(document.referrer); } catch (e) { return false; }
    })();
    const reduced = !!(window.KL && window.KL.reduced) ||
      (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const travel = viaFork && !reduced;

    /* Far enough that the eye reads it as movement, near enough that it is
       not a tour of the hero on the way past. */
    const LIFT = 420;

    const glide = function (y) {
      const KL = window.KL;
      if (KL && KL.lenis && KL.lenis.scrollTo) {
        KL.lenis.scrollTo(y, {
          duration: 0.95,
          /* Out-expo: leaves quickly, arrives slowly. The arrival is the part
             that has to look deliberate, because that is where the control is. */
          easing: function (t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); },
          /* Deliberately NOT locked. A lock would hold the reader still for
             most of a second while this finishes, and this file's whole
             position is that their scroll wins — a transition that refuses to
             be interrupted is the thing that reads as a page doing something
             to you rather than for you. */
        });
        return;
      }
      try { window.scrollTo({ top: y, behavior: 'smooth' }); }
      catch (e) { window.scrollTo(0, y); }
    };

    let frames = 0, steady = 0, travelled = false;

    /* And if they do take over mid-glide, drop it where it stands rather than
       carrying on underneath them. */
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (t) {
      addEventListener(t, function () {
        const KL = window.KL;
        if (travelled && KL && KL.lenis && KL.lenis.scrollTo) {
          KL.lenis.scrollTo(window.scrollY, { immediate: true });
        }
      }, { once: true, passive: true });
    });

    const settle = function () {
      if (cancelled) return;
      const y = want();
      /* While settling, hold the parked position, not the target. The native
         hash jump is still liable to land again underneath us, and this is
         the loop that out-waits it; letting it win here would mean gliding
         from the destination to the destination. */
      const hold = travel && !travelled ? Math.max(0, y - LIFT) : y;
      if (Math.abs(window.scrollY - hold) > 2) { place(hold); steady = 0; } else steady++;
      if (steady >= 3 || ++frames > 30) {
        /* Settled, and #start is finally where it is going to stay. Now move. */
        if (travel && !travelled && !cancelled) { travelled = true; glide(y); }
        return;
      }
      requestAnimationFrame(settle);
    };

    /* Start once the fonts have landed, because they change every measurement,
       and once ScrollTrigger has been refreshed, because that is the moment
       the hero's spacer exists and #start is where it will stay. */
    const ready = (document.fonts && document.fonts.ready) || Promise.resolve();
    ready.then(function () {
      requestAnimationFrame(function () {
        if (cancelled) return;
        const KL = window.KL;
        if (KL && KL.ScrollTrigger) KL.ScrollTrigger.refresh();
        settle();
      });
    });
  }

  /* ---- which of the two transitions this is ---------------------------
     The CSS above holds a snap for a house and a lift for a freelancer. A
     view transition picks between them by *type*, and the type has to be set
     on both documents: the outgoing page names it so the old frame is
     captured under it, the incoming page names it so the new frame animates
     under it. Neither knows what the other did, which is why this runs twice
     for one switch and why both read the destination rather than passing a
     message.

     Only the fork is typed. Every other link on the page — the blog, the
     demo, the app — keeps the plain cross-fade in the default rules, because
     a wipe borrowed from the clapperboard means nothing on the way to a
     journal post. */
  const TYPES = { production: 'to-production', crew: 'to-crew' };

  function audienceOf(url) {
    try {
      const u = new URL(url, location.href);
      /* The crew page is the one at /for-crew/; everything else on this site
         is the production side, including the root. Read off the path rather
         than off the clicked element, because this also has to answer for a
         Back button, where there was no click. */
      return /\/for-crew\/?$|\/for-crew\//.test(u.pathname) ? 'crew' : 'production';
    } catch (e) { return null; }
  }

  /* True only for a move between the two sides of the fork. Same-page hash
     links and anything off-site are somebody else's navigation. */
  function isFork(toUrl) {
    try {
      const u = new URL(toUrl, location.href);
      if (u.origin !== location.origin) return false;
      const here = document.documentElement.dataset.audience === 'crew' ? 'crew' : 'production';
      return audienceOf(u) !== here;
    } catch (e) { return false; }
  }

  function wireViewTransitions() {
    /* Leaving: name the type for the frame being captured. */
    addEventListener('pageswap', (e) => {
      if (!e.viewTransition) return;
      const to = e.activation && e.activation.entry && e.activation.entry.url;
      if (!to || !isFork(to)) return;
      const t = TYPES[audienceOf(to)];
      if (t) e.viewTransition.types.add(t);
    });

    /* Arriving: name it again for the frame being revealed. The referrer is
       the page we came off, so the same test answers in reverse. */
    addEventListener('pagereveal', (e) => {
      if (!e.viewTransition) return;
      if (!document.referrer || !isFork(document.referrer)) return;
      const here = document.documentElement.dataset.audience === 'crew' ? 'crew' : 'production';
      const t = TYPES[here];
      if (t) e.viewTransition.types.add(t);
    });
  }

  /* Immediately, not from init(). `pagereveal` fires on the incoming document
     before DOMContentLoaded — registering it from init() would be registering
     it after the one event it exists for had already gone past. */
  wireViewTransitions();

  function init() {
    label(start.querySelector('.aud__set'));
    aim(start);
    whenIslandReady(dock);
    landOnHash();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
