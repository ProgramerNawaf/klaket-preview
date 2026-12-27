/* The language switch.

   Arabic is not a second rendering of the page: it is the same page with the
   other half of the copy in it. So the swap happens once, here, between data.js
   and the first module that reads KLDATA — every section goes on reading
   D.hero.slogan without knowing or caring which language it is in. One merge,
   no module changes, nothing to keep in sync.

   Changing language reloads. The sections build their DOM once and hang
   GSAP timelines and ScrollTriggers off it; re-rendering them in place would
   mean every module growing a teardown path it has no other use for. A reload
   is one line, is always correct, and is what the brand switch already does.

   The direction and the lang attribute are set before the first paint by the
   inline script in the head, not here, or the page lays out left to right and
   then jumps. */
(function () {
  const KEY = 'klaket.lang';

  function read() {
    try {
      const q = new URLSearchParams(location.search).get('lang');
      return (q || localStorage.getItem(KEY)) === 'ar' ? 'ar' : 'en';
    } catch (e) { return 'en'; }
  }

  const lang = read();
  window.KL = window.KL || {};
  window.KL.lang = lang;

  /* Arabic over English, key by key. An array of objects is merged by position
     rather than replaced, so the Arabic file can carry only the strings that
     change and leave the data's own structure — hrefs, ids, icon names, the
     app names the pile draws its marks from — exactly where it was. A missing
     key is not an error: that string stays English until somebody writes it. */
  function merge(en, ar) {
    if (Array.isArray(en) && Array.isArray(ar)) {
      ar.forEach((v, i) => {
        if (i >= en.length) return;
        if (v && typeof v === 'object' && en[i] && typeof en[i] === 'object') merge(en[i], v);
        else if (v != null) en[i] = v;
      });
      return en;
    }
    for (const k in ar) {
      const v = ar[k];
      if (v && typeof v === 'object' && en[k] && typeof en[k] === 'object') merge(en[k], v);
      else if (v != null) en[k] = v;
    }
    return en;
  }

  /* The keys written as siblings before this file existed. They are swapped,
     not overwritten: every hero puts the slogan in one language above a second
     line in the other, and that second line reads `sloganAr`. Overwrite it and
     the Arabic page says the same sentence twice; swap it and the pair simply
     changes places, which is what the layout was always drawing. */
  function siblings(node) {
    if (!node || typeof node !== 'object') return;
    for (const k in node) {
      const v = node[k];
      if (k.length > 2 && k.endsWith('Ar') && typeof v === 'string') {
        const base = k.slice(0, -2);
        if (typeof node[base] === 'string') { node[k] = node[base]; node[base] = v; }
      } else if (v && typeof v === 'object') siblings(v);
    }
  }

  /* Every hero prints the other language under its headline, and on the
     English page that line is `sloganAr`, which lives in data.js. The same
     sentence also lives in ar.js as hero.slogan — two copies of one string,
     and they drifted the moment the Arabic was rewritten: the Arabic page said
     الموجز while the English page still said البريف under its own headline.
     ar.js is the Arabic of record, so the English page fills its *Ar slots
     from there rather than anyone keeping the two in step by hand. */
  function fillAr(en, ar) {
    if (!en || !ar || typeof ar !== 'object') return;
    for (const k in en) {
      if (k.length > 2 && k.endsWith('Ar') && typeof en[k] === 'string') {
        const base = k.slice(0, -2);
        if (typeof ar[base] === 'string') en[k] = ar[base];
      } else if (en[k] && typeof en[k] === 'object') fillAr(en[k], ar[k]);
    }
  }

  if (window.KLDATA) {
    if (lang === 'ar') {
      siblings(window.KLDATA);
      if (window.KLAR) merge(window.KLDATA, window.KLAR);
    } else if (window.KLAR) {
      fillAr(window.KLDATA, window.KLAR);
    }
  }

  /* Set it and reload, with the choice written into the URL. The param used to
     be dropped here so a shared link never pinned its reader to one language;
     the owner asked for the opposite (2026-11-17), because the language someone
     is reading in is the thing they are most likely to want to send on. So
     klaket.ai/?lang=ar IS the Arabic page, and /ar and /en reach it too
     (docs/landing-page/_deploy/_redirects).

     The store still carries the choice from page to page, so moving to the demo
     form or the journal keeps the language without every internal link having
     to carry the param. */
  window.KL.setLang = function (next) {
    if (next !== 'ar' && next !== 'en') return;
    try { localStorage.setItem(KEY, next); } catch (e) { /* private mode */ }
    const url = new URL(location.href);
    url.searchParams.set('lang', next);
    location.replace(url.toString());
  };
})();
