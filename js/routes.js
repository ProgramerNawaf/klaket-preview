/* The one place that knows what a Klaket URL looks like.
 *
 * Klaket used to live entirely behind the hash: #p.30000000….crew, #t.faisal-al-harbi, #login. That works
 * without any server, which is why it was chosen, but it reads like a machine wrote it and it cannot be
 * pasted into an email without explaining. Addresses are the part of a product a person is most likely to
 * see out of context — in a message, on a slide, in a browser's history — so they are worth getting right.
 *
 * So there are two spellings of every route and this file converts between them:
 *
 *   #p.<id>.crew          ->  /app/p/<id>/crew
 *   #t.faisal-al-harbi    ->  /t/faisal-al-harbi
 *   #marketplace          ->  /marketplace
 *   #login                ->  /login
 *
 * The hash spelling keeps working for ever. Links already sent, bookmarks, the QR on a printed call sheet —
 * none of those can be recalled, so `parse` reads either and `toPath` only ever writes the clean one.
 *
 * Three routes deliberately sit at the ROOT rather than under /app: the marketplace, a talent's profile and
 * an invite. They are opened by people with no account and often no idea what Klaket is, and /app/ in front
 * of them is a word that means nothing to that reader.
 */
(() => {
  const MPH = (window.MPH = window.MPH || {});

  /* Where the app is served from. Normally "/app", but it is "/" when the app is the whole site (the
     stakeholder preview, a local server) — so this is read from the page rather than assumed. */
  const BASE = (() => {
    const b = document.querySelector('meta[name="mph-base"]');
    if (b && b.content) return b.content.replace(/\/+$/, '');
    // Everything before the first route segment is the deploy prefix: on klaket.ai the app is served from
    // /app, so /app/p/<id>/crew yields "" and /marketplace yields "" — the prefix is empty and both are
    // already absolute. A deploy under a sub-path (GitHub Pages) yields that sub-path instead.
    const m = /^(.*?)\/(?:app|login|signup|marketplace|t|invite)(?:\/|$)/.exec(location.pathname);
    if (m) return m[1].replace(/\/+$/, '');
    return location.pathname.replace(/\/[^/]*\.html$/, '').replace(/\/+$/, '');
  })();

  // routes that live at the root because the people who open them have no account
  const ROOT = { marketplace: 'marketplace', t: 't', invite: 'invite', login: 'login', signup: 'signup' };

  /* hash token -> clean path. The route object is the app's own shape and does not change. */
  function toPath(route) {
    // idempotent: handed a path it already wrote, it returns it unchanged. Callers pass whichever they have.
    if (typeof route === 'string' && route.startsWith('/')) return route;
    const r = typeof route === 'string' ? fromHash(route) : route;
    if (!r) return BASE + '/app';
    const { section, productionId, view, params = [] } = r;
    const tail = params.length ? '/' + params.map(encodeURIComponent).join('/') : '';

    if (section === 'p') return `${BASE}/app/p/${encodeURIComponent(productionId)}/${view || 'overview'}${tail}`;
    if (ROOT[section]) return `${BASE}/${ROOT[section]}${tail}`;
    if (section === 'home') return `${BASE}/app`;
    return `${BASE}/app/${section}${tail}`;
  }

  /* "#p.<id>.crew" or "p.<id>.crew" -> the route object */
  function fromHash(hash) {
    const raw = decodeURIComponent(String(hash || '').replace(/^#/, '')) || 'home';
    const parts = raw.split('.');
    if (parts[0] === 'p') {
      return { section: 'p', productionId: parts[1],
               view: parts[2] === 'breakdown' ? 'script' : parts[2] || 'overview', params: parts.slice(3) };
    }
    return { section: parts[0], view: parts[0], params: parts.slice(1) };
  }

  /* "/app/p/<id>/crew" -> the route object. Returns null when the path is not one of ours, which is how the
     caller knows to fall back to the hash. */
  function fromPath(pathname) {
    let p = String(pathname || '');
    if (BASE && p.startsWith(BASE)) p = p.slice(BASE.length);
    p = p.replace(/\/index\.html$/, '').replace(/^\/+|\/+$/g, '');
    if (!p) return null;                                   // the deploy root is the landing page, not ours
    const seg = p.split('/').map(decodeURIComponent);

    // The part that names an app section, with any leading "app" stripped. toPath only ever writes the
    // /app-prefixed spelling, but a bare section (e.g. /productions/new, not /app/productions/new) means
    // the same thing to anyone typing or pasting it, and should land on the same screen rather than falling
    // through to Home with the address bar left disagreeing with what's on screen.
    const appSeg = seg[0] === 'app' ? seg.slice(1) : (ROOT[seg[0]] ? null : seg);
    if (appSeg) {
      if (!appSeg[0]) return { section: 'home', view: 'home', params: [] };
      /* A deploy that was live for about an hour answered /app/ with a PERMANENT redirect to /app/shell.
         Browsers cache a 308 indefinitely, so anyone who opened Klaket in that window still arrives here
         and would be told the page does not exist. Treating it as home, and tidying the address below,
         gets them back without their having to know to clear anything. Redirecting instead would loop
         against their cached entry. */
      if (appSeg[0] === 'shell') return { section: 'home', view: 'home', params: [] };
      if (appSeg[0] === 'p') {
        const view = appSeg[2] === 'breakdown' ? 'script' : appSeg[2] || 'overview';
        return { section: 'p', productionId: appSeg[1], view, params: appSeg.slice(3) };
      }
      return { section: appSeg[0], view: appSeg[0], params: appSeg.slice(1) };
    }
    if (ROOT[seg[0]]) return { section: seg[0], view: seg[0], params: seg.slice(1) };
    return null;
  }

  /* Rewrites every hash link inside a freshly drawn screen to its clean spelling. Done in one place, after
     render, so a view can keep writing href="#p.${id}.crew" — which is far easier to read in a template —
     and no view has to know what a URL looks like. */
  function cleanLinks(root) {
    (root || document).querySelectorAll('a[href^="#"]').forEach((a) => {
      const h = a.getAttribute('href');
      if (!h || h === '#' || a.dataset.keepHash) return;
      try { a.setAttribute('href', toPath(h)); } catch (e) { void e; }
    });
  }

  MPH.routes = { BASE, toPath, fromHash, fromPath, cleanLinks };
})();
