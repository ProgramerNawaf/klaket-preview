/* MPH platform shell: auth gate, hash router, rail, production phases, overlays, toasts.
   Routes (dot tokens):  #login  #signup  #invite.<token>  #setup  #home  #productions  #team  #account
                         #p.<productionId>.<module>[.<param>] */
(function () {
  const { esc, t, ui, api } = MPH;
  const T = (en, ar) => MPH.T(en, ar);   // a one-off sentence; `t` is the shared dictionary
  const cfg = window.MPH_CONFIG;
  const app = document.getElementById('app');
  const overlay = document.getElementById('overlay');
  const toasts = document.getElementById('toasts');

  /* ------------------------------------------------------------ production flow
     `live` modules work in Phase 1; the rest show a "coming soon" page linking to the demo. */
  const PHASES = [
    /* each phase is an ordered sequence of steps, grouped into activities (tabs keep the same order) */
    { id: 'pre', label: 'Pre-production', icon: 'pencil-ruler', color: 'var(--phase-band)',
      tabs: [['brief', 'Brief', 'clipboard-list', 1], ['concepts', 'Concepts', 'lightbulb', 1], ['script', 'Script', 'file-text', 1], ['treatment', 'Treatment', 'gallery-vertical-end', 1],
             ['cast', 'Cast & Continuity', 'users', 1], ['shotlist', 'Shot List', 'list-video', 1], ['storyboard', 'Storyboard', 'layout-grid', 1],
             ['stripboard', 'Stripboard', 'rows-3', 1], ['calendar', 'Calendar', 'calendar-days', 1],
             ['budget', 'Budget & Bid', 'calculator', 1]],
      groups: [['Brief', ['brief', 'concepts']], ['Story', ['script', 'treatment']], ['Visualize', ['cast', 'shotlist', 'storyboard']],
               ['Schedule', ['stripboard', 'calendar']], ['Budget', ['budget']]] },
    { id: 'prod', label: 'Production', icon: 'clapperboard', color: 'var(--phase-band)',
      tabs: [['crew', 'Crew & Talent', 'users', 1], ['locations', 'Locations', 'map-pin', 1], ['callsheets', 'Call Sheets', 'clipboard-list', 1], ['shootday', 'Shoot Day', 'radio', 1]],
      groups: [['Team & places', ['crew', 'locations']], ['Shoot', ['callsheets', 'shootday']]] },
    { id: 'post', label: 'Post-production', icon: 'film', color: 'var(--phase-band)',
      tabs: [['dailies', 'Dailies & Media', 'hard-drive'], ['edit', 'Edit & Versions', 'scissors'], ['review', 'Review & Approvals', 'circle-check-big'],
             ['finishing', 'Finishing', 'wand-sparkles'], ['deliverables', 'Deliverables', 'package-check', 1], ['wrap', 'Wrap Report', 'file-bar-chart']],
      groups: [['Edit', ['dailies', 'edit']], ['Approve', ['review']], ['Finish & deliver', ['finishing', 'deliverables']], ['Close', ['wrap']]] },
  ];
  // reachable without an account: a talent's public profile, and the marketplace that links to it
  const PUBLIC_SECTIONS = ['t', 'marketplace'];
  const CLIENT_MODULES = ['overview', 'brief', 'concepts', 'treatment', 'script', 'storyboard', 'calendar', 'budget', 'docs'];
  const phaseOf = (prod) => ({ 'Briefing': 'pre', 'Development': 'pre', 'Bidding': 'pre', 'Pre-production': 'pre', 'Shooting': 'prod', 'Post-production': 'post', 'Delivered': 'post' }[prod.status] || 'pre');
  const phaseForModule = (mod) => PHASES.find((ph) => ph.tabs.some(([id]) => id === mod));
  // 'rate-crew' is a screen of Crew & Talent rather than a tab of its own, so it is live without being in the strip
  const isLive = (mod) => mod === 'overview' || mod === 'docs' || mod === 'rate-crew' || PHASES.some((ph) => ph.tabs.some(([id, , , live]) => id === mod && live));
  /* ---- what this production needs next ---------------------------------
     Home has shown this since it was built; Productions showed nothing, so
     the same row answered "what do I do about this?" on one page and not the
     other. One definition, used by both, because two would drift and the
     drift would be invisible — both pages would look right in isolation.

     Takes the per-production counts rather than fetching them, so the caller
     decides how many productions to load them for. Returns [label, route,
     icon]; the label is translated by the caller, which already holds t(). */
  /* Returns the label already in the reader's language. It used to return
     English and both callers printed it as-is, so on an Arabic Productions
     list every word was Arabic except the one button you press. */
  /* What this production actually needs next, and WHO it is waiting on.
     ---------------------------------------------------------------------
     The old version started at "Add the script" and knew nothing of the
     brief, the concepts, the treatment, the cast or the board. On a
     production whose brief was still a draft it said "Add the script" —
     and the Script screen then refused, because script is locked until the
     client picks an idea. Home was telling people to do something the app
     would not let them do. That is the one thing a home screen cannot do.

     So this walks the real pipeline, gate by gate, in the order the product
     enforces it, and returns the owner of the step as well as its label:

       you      it is yours to do, right now
       client   it has been sent and you are waiting
       agent    Saud is working on it
       problem  an agent failed, or the breakdown did

     Returned as an array so the two call sites in Productions keep working
     unchanged, with the new fields hung off it by name. */
  const AGENT_WORKING = { brief: ['Saud is reading the brief', 'سعود يقرأ الموجز'], creative: ['Saud is writing ideas', 'سعود يكتب الأفكار'],
    script: ['Saud is writing the script', 'سعود يكتب النص'], treatment: ['Saud is building the treatment', 'سعود يبني المعالجة'],
    cast: ['Saud is reading the cast', 'سعود يقرأ الشخصيات'] };
  const AGENT_FAILED = { brief: ['The Brief Agent failed', 'فشل وكيل الموجز'], creative: ['The Creative Agent failed', 'فشل الوكيل الإبداعي'],
    script: ['The Script Agent failed', 'فشل وكيل النص'], treatment: ['The Treatment Agent failed', 'فشل وكيل المعالجة'],
    cast: ['The Cast Agent failed', 'فشل وكيل الشخصيات'] };
  const AGENT_TAB = { brief: 'brief', creative: 'concepts', script: 'script', treatment: 'treatment', cast: 'cast' };

  /* A provider's error is not a sentence. agent_jobs.last_error carries the
     whole upstream body — a few hundred characters of JSON with a request id
     in it — and putting that on a card gives someone a wall of punctuation
     where a reason should be. The useful half is almost always the provider's
     own `message`; everything else is for a log. Same lesson as shortError()
     in agent/actions/list-agent-jobs.ts, which is where this first bit. */
  MPH.shortError = (raw, max = 120) => {
    const text = String(raw || '').trim();
    if (!text) return '';
    let msg = text;
    const brace = text.indexOf('{');
    if (brace >= 0) {
      try {
        const body = JSON.parse(text.slice(brace, text.lastIndexOf('}') + 1));
        const found = body?.error?.message || body?.message;
        if (found) msg = String(found);
      } catch (e) { /* not JSON after all; fall through to the raw text */ }
    }
    const code = text.match(/\b(40\d|429|5\d\d)\b/);
    msg = msg.replace(/\s+/g, ' ').replace(/\s*\(request [\w-]+\)\s*$/i, '').trim();
    if (msg.length > max) msg = msg.slice(0, max - 1).replace(/[\s,;:]+\S*$/, '') + '…';
    return code && !msg.includes(code[1]) ? `${msg} (${code[1]})` : msg;
  };

  MPH.nextStep = (p, st = {}, opts = {}) => {
    const L = (en, ar) => (MPH.state && MPH.state.lang === 'ar' ? ar : en);
    const at = (tab) => `p.${p.id}.${tab}`;
    const step = (label, href, icon, owner = 'you', detail = '') => {
      const out = [label, href, icon];
      out.label = label; out.href = href; out.icon = icon; out.owner = owner; out.detail = detail;
      return out;
    };
    if (opts.clientOnly) return step(L('Open', 'افتح'), at('overview'), 'arrow-right', 'you');
    /* A delivered production has no next step, and the pre-production gates
       below would cheerfully tell a finished film to start its brief — which
       is what the first cut of this did, on every wrapped production in the
       list. Wrapped work is history: it gets a way in and nothing else. */
    if (p.status === 'Delivered') return step(L('Open', 'افتح'), at('overview'), 'arrow-right', 'done');

    /* An agent in flight, or one that fell over, outranks every other step:
       there is no point telling someone to write the script while Saud is
       writing it, and a 401 that nobody surfaces is a production that quietly
       stops moving. */
    if (st.working) {
      const [en, ar] = AGENT_WORKING[st.working] || ['Saud is working', 'سعود يعمل'];
      return step(L(en, ar), at(AGENT_TAB[st.working] || 'overview'), 'loader', 'agent');
    }
    if (st.failed) {
      const [en, ar] = AGENT_FAILED[st.failed] || ['An agent failed', 'فشل أحد الوكلاء'];
      return step(L(en, ar), at(AGENT_TAB[st.failed] || 'overview'), 'triangle-alert', 'problem', MPH.shortError(st.failedError));
    }

    /* Brief → concepts → script, each with the gate the screen itself enforces. */
    if (!st.brief) return step(L('Start the brief', 'ابدأ الموجز'), at('brief'), 'clipboard-list');
    if (st.brief === 'changes_requested') return step(L('The client asked for changes', 'طلب العميل تعديلات'), at('brief'), 'undo-2', 'problem');
    if (!st.briefReviewed) return step(L('Review the brief', 'راجع الموجز'), at('brief'), 'scan-text');
    if (!st.conceptSet) return step(L('Generate the ideas', 'أنشئ الأفكار'), at('concepts'), 'lightbulb');
    if (st.conceptSet === 'draft') return step(L('Send the ideas to the client', 'أرسل الأفكار للعميل'), at('concepts'), 'send');
    if (st.conceptSet === 'sent' && !st.conceptChosen) return step(L('With the client', 'عند العميل'), at('concepts'), 'clock', 'client');
    if (!st.scripts) return step(L('Write the script', 'اكتب النص'), at('script'), 'file-text');
    if (!st.scriptLocked) return step(L('Send the script to the client', 'أرسل النص للعميل'), at('script'), 'send');
    if (st.breakdown === 'running') return step(L('The breakdown is running', 'التحليل قيد التشغيل'), at('script'), 'loader', 'agent');
    if (st.breakdown === 'failed') return step(L('The breakdown failed', 'فشل التحليل'), at('script'), 'triangle-alert', 'problem');
    if (!st.broken) return step(L('Run the AI breakdown', 'شغّل التحليل'), at('script'), 'sparkles');
    if (st.pending) return step(L(`Review ${st.pending} AI suggestions`, `راجع ${st.pending} اقتراحًا`), at('script'), 'scan-text');
    if (!st.shots) return step(L('Build the shot list', 'ابنِ قائمة اللقطات'), at('shotlist'), 'list-video');
    if (!st.frames) return step(L('Board the storyboard', 'ابنِ الستوري بورد'), at('storyboard'), 'layout-grid');
    if (!st.budget) return step(L('Build the budget and bid', 'ابنِ الميزانية والعرض'), at('budget'), 'calculator');
    if (!st.sheets) return step(L('Schedule and send call sheets', 'جدول وأرسل أوراق النداء'), at('stripboard'), 'rows-3');
    return step(L('Open', 'افتح'), at('overview'), 'arrow-right');
  };

  /* The same gates as MPH.nextStep, as a row of eight dots: how far along is
     this, at a glance, without reading a word. Derived from the one `st`
     shape so it can never disagree with the next step beside it. */
  MPH.pipelineOf = (st = {}) => {
    const done = [
      ['Brief', !!st.brief && st.briefReviewed],
      ['Ideas', st.conceptChosen || st.conceptSet === 'selected'],
      ['Script', !!st.scripts && st.scriptLocked],
      ['Breakdown', !!st.broken && !st.pending],
      ['Shot list', st.shots > 0],
      ['Storyboard', st.frames > 0],
      ['Budget', st.budget > 0],
      ['Call sheets', st.sheets > 0],
    ];
    const at = done.findIndex(([, ok]) => !ok);
    return done.map(([label, ok], i) => ({ label, state: ok ? 'done' : i === at ? 'now' : 'todo' }));
  };

  /* Everything MPH.nextStep reads, for a list of productions at once. Lifted
     out of Home so Productions asks the same question the same way; two
     copies would drift and both pages would look right on their own. */
  MPH.progressFor = async (sb, ids) => {
    if (!ids || !ids.length) return {};
    const none = Promise.resolve({ data: [], error: null });
    const q = (t, cols, tune) => { let b = sb.from(t).select(cols).in('production_id', ids); return (tune ? tune(b) : b).then((r) => r, () => ({ data: [], error: null })); };
    const [briefs, reviews, sets, scripts, pending, shots, frames, budget, sheets, jobs] = await Promise.all([
      q('briefs', 'production_id, status, version, sent_at'),
      q('brief_reviews', 'production_id, brief_version'),
      q('concept_sets', 'production_id, status, version, selected_concept_id'),
      q('scripts', 'production_id, breakdown_status, locked, version'),
      q('elements', 'production_id', (b) => b.eq('status', 'suggested')),
      q('shots', 'production_id'),
      q('storyboard_frames', 'production_id'),
      q('budget_lines', 'production_id'),
      q('call_sheets', 'production_id, status'),
      /* Newest first, then reduced to the latest run per agent below: a job
         that failed and was retried green must not keep reporting red. */
      q('agent_jobs', 'production_id, agent, status, last_error, updated_at', (b) => b.order('updated_at', { ascending: false }).limit(300)),
    ]);
    const by = (res, pid) => (res.data || []).filter((r) => r.production_id === pid);
    const newest = (rows) => rows.slice().sort((a, b) => (b.version || 0) - (a.version || 0))[0];
    const out = {};
    ids.forEach((id) => {
      const brief = newest(by(briefs, id));
      const reviewed = by(reviews, id).some((r) => brief && r.brief_version >= brief.version);
      const set = newest(by(sets, id));
      const scr = by(scripts, id);
      /* latest run per agent — the rows arrive newest first */
      const latest = {};
      by(jobs, id).forEach((j) => { if (!latest[j.agent]) latest[j.agent] = j; });
      const runs = Object.values(latest);
      const working = runs.find((j) => ['queued', 'waiting', 'running'].includes(j.status));
      const failed = runs.find((j) => j.status === 'failed');
      out[id] = {
        brief: brief ? brief.status : null,
        briefReviewed: reviewed,
        conceptSet: set ? set.status : null,
        conceptChosen: !!(set && set.selected_concept_id),
        scripts: scr.length,
        scriptLocked: scr.some((x) => x.locked),
        breakdown: (newest(scr) || {}).breakdown_status || 'none',
        broken: scr.some((x) => x.breakdown_status === 'done'),
        pending: by(pending, id).length,
        shots: by(shots, id).length,
        frames: by(frames, id).length,
        budget: by(budget, id).length,
        sheets: by(sheets, id).filter((x) => x.status === 'published').length,
        working: working ? working.agent : null,
        failed: failed ? failed.agent : null,
        failedError: failed ? failed.last_error || '' : '',
      };
    });
    return out;
  };

  MPH.PHASES = PHASES;
  MPH.phaseOf = phaseOf;

  /* ------------------------------------------------------------ overlays & toasts */
  function openOverlay(html, mode, opts = {}) {
    overlay.className = mode === 'drawer' ? 'drawer-mode' : 'modal-mode';
    overlay.innerHTML = `<div class="${mode === 'drawer' ? 'drawer' : `modal ${opts.wide ? 'wide' : ''}`}" role="dialog" aria-modal="true">${html}</div>`;
    overlay.hidden = false;
    icons();
    const first = overlay.querySelector('input:not([type=hidden]), select, textarea');
    if (first) first.focus({ preventScroll: true });
    return overlay.firstElementChild;
  }
  const closeOverlay = () => { overlay.hidden = true; overlay.innerHTML = ''; };
  overlay.addEventListener('click', (e) => { if (e.target === overlay || e.target.closest('[data-close]')) closeOverlay(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !overlay.hidden) closeOverlay(); });
  // the phase picker in the production nav closes on a click outside it, on Escape, and once a step is chosen
  const closePicker = (except) => document.querySelectorAll('details.phase-pick[open]').forEach((d) => { if (d !== except) d.open = false; });
  document.addEventListener('click', (e) => {
    const pick = e.target.closest('details.phase-pick');
    if (pick && e.target.closest('.phase-menu a')) pick.open = false;
    closePicker(pick);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePicker(null); });
  MPH.frame = ({ title, sub = '', body = '', foot = '' }) => `
    <header class="overlay-head"><div class="grow stack tight" style="gap:2px"><h2 class="h2">${title}</h2>${sub ? `<span class="small muted">${sub}</span>` : ''}</div>
      <button class="btn btn-ghost btn-sm btn-icon" data-close aria-label="Close">${ui.icon('x')}</button></header>
    <div class="overlay-body">${body}</div>${foot ? `<footer class="overlay-foot">${foot}</footer>` : ''}`;
  MPH.modal = (html, opts) => openOverlay(html, 'modal', opts);
  MPH.drawer = (html) => openOverlay(html, 'drawer');
  MPH.closeOverlay = closeOverlay;
  /* `action` turns a toast into the only chance to undo something. It lives
     longer than a plain one — 3.2s is enough to read "Archived" and not enough
     to decide you did not mean it — and taking it dismisses the toast, so the
     offer cannot be taken twice. */
  MPH.toast = (msg, icon = 'check', kind = '', action = null) => {
    const el = document.createElement('div');
    el.className = `toast ${kind}${action ? ' has-act' : ''}`;
    el.innerHTML = `${ui.icon(kind === 'error' ? 'triangle-alert' : icon)}<span>${esc(msg)}</span>`;
    if (action) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'toast-act'; b.textContent = action.label;
      b.addEventListener('click', () => { el.remove(); action.onClick(); });
      el.appendChild(b);
    }
    toasts.appendChild(el); icons();
    setTimeout(() => el.remove(), kind === 'error' ? 6000 : action ? 8000 : 3200);
  };
  MPH.toastError = (err) => MPH.toast(err?.message || String(err), 'triangle-alert', 'error');

  /* ---- a menu that hangs off a button ---------------------------------------
     Every lesson in here was paid for once already by the account menu, which
     is why this is a function rather than a second copy of it:

     - Appended to <body>. A menu absolutely positioned inside a scroll
       container is clipped by it, which puts it in the DOM and out of sight —
       the most confusing way for this to fail.
     - Positioned against the viewport, and flipped when it would run off the
       bottom or the inline edge, so a row near the end of a long list still
       gets a usable menu.
     - The outside-click guard checks `instanceof Element`: a pointerdown can
       land on the document itself, where closest() does not exist, and an
       unguarded handler throws instead of closing.
     - Closes on any route change. A menu that survives navigation describes a
       page you have left.

     The account menu above still has its own copy of this. It works and it is
     tested, so it is not being rewritten in the same change that adds three
     new views; moving it here is a small, separate job.

     Returns close(), and calling MPH.menu again closes whatever was open. */
  let openMenu = null;
  MPH.closeMenu = () => { if (openMenu) openMenu(); };
  MPH.menu = (anchorEl, html, opts = {}) => {
    MPH.closeMenu();
    const host = document.createElement('div');
    host.className = 'pop';
    host.setAttribute('role', 'menu');
    if (opts.label) host.setAttribute('aria-label', opts.label);
    host.innerHTML = html;
    document.body.appendChild(host);
    icons(host);

    const place = () => {
      const r = anchorEl.getBoundingClientRect();
      const m = host.getBoundingClientRect();
      const gap = 6;
      let top = r.bottom + gap;
      if (top + m.height > innerHeight - 8) top = Math.max(8, r.top - m.height - gap);
      /* Align the menu's inline-end with the button's, which is what a trailing
         ⋯ wants, then pull it back inside if that overflows. */
      let left = r.right - m.width;
      if (MPH.state.lang === 'ar') left = r.left;
      left = Math.min(Math.max(8, left), innerWidth - m.width - 8);
      host.style.top = `${Math.round(top)}px`;
      host.style.left = `${Math.round(left)}px`;
    };
    place();

    const items = () => [...host.querySelectorAll('[role^="menuitem"]:not([disabled])')];
    const first = items()[0];
    if (first) first.focus({ preventScroll: true });
    anchorEl.setAttribute('aria-expanded', 'true');

    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); anchorEl.focus({ preventScroll: true }); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const list = items();
      if (!list.length) return;
      e.preventDefault();
      const i = list.indexOf(document.activeElement);
      list[e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length]
        .focus({ preventScroll: true });
    };
    const onDown = (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (t && (host.contains(t) || anchorEl.contains(t))) return;
      close();
    };
    const close = () => {
      if (openMenu !== close) return;
      openMenu = null;
      removeEventListener('keydown', onKey, true);
      removeEventListener('pointerdown', onDown, true);
      removeEventListener('resize', place);
      removeEventListener('hashchange', close);
      document.removeEventListener('scroll', place, true);
      host.remove();
      anchorEl.setAttribute('aria-expanded', 'false');
    };
    openMenu = close;
    addEventListener('keydown', onKey, true);
    addEventListener('pointerdown', onDown, true);
    addEventListener('resize', place);
    addEventListener('hashchange', close);
    document.addEventListener('scroll', place, true);

    host.addEventListener('click', (e) => {
      const it = e.target instanceof Element ? e.target.closest('[role^="menuitem"]') : null;
      if (!it || it.hasAttribute('disabled')) return;
      close();
      if (opts.onPick) opts.onPick(it.dataset.act || '', it);
    });
    return close;
  };
  /* swap <i data-lucide> placeholders for SVGs. Only unconverted placeholders are touched (lucide.createIcons
     re-draws every icon on the page on each call), and each icon is built once and cloned after that. */
  const iconTpl = new Map();
  const pascal = (n) => n.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
  const icons = (scope = document) => {
    const L = window.lucide;
    if (!L) return;
    scope.querySelectorAll('i[data-lucide]').forEach((el) => {
      const name = el.getAttribute('data-lucide');
      let tpl = iconTpl.get(name);
      if (tpl === undefined) {
        const node = L.icons[pascal(name)];
        tpl = node ? L.createElement(node) : null;
        if (tpl) { tpl.setAttribute('stroke-width', '1.8'); tpl.setAttribute('data-lucide', name); tpl.classList.add('lucide', `lucide-${name}`); }
        iconTpl.set(name, tpl);
      }
      if (!tpl) return;
      const svg = tpl.cloneNode(true);
      for (const a of el.attributes) {
        if (a.name === 'class') a.value.split(/\s+/).filter(Boolean).forEach((c) => svg.classList.add(c));
        else if (a.name !== 'data-lucide') svg.setAttribute(a.name, a.value);
      }
      el.replaceWith(svg);
    });
  };
  MPH.icons = icons;
  /* Every screen is drawn by assigning innerHTML and then calling icons(); the links are tidied in the same
     breath so no caller has to remember. A view writes href="#p.${id}.crew" because that reads well in a
     template, and the person looking at the address bar gets /app/p/<id>/crew. */
  const iconsAndLinks = (scope) => { icons(scope); if (MPH.routes) MPH.routes.cleanLinks(scope); };

  /* ------------------------------------------------------------ routing */
  /* The address bar is a path now — /app/p/<id>/crew rather than #p.<id>.crew — but the hash spelling still
     works, because links already sent cannot be recalled. js/routes.js owns the conversion; this reads
     whichever one arrived. The AI Breakdown is the Script tab, so old .breakdown links open it. */
  const parse = () => {
    const R = MPH.routes;
    if (location.hash) return R.fromHash(location.hash);   // an old link, or a same-page jump
    return R.fromPath(location.pathname) || { section: 'home', view: 'home', params: [] };
  };

  /* Navigate without reloading. Takes the hash spelling, because that is what every view already writes,
     and puts the clean one in the address bar. */
  const go = (to) => {
    const R = MPH.routes;
    const path = R.toPath(to);
    if (location.pathname === path && !location.hash) return render();
    history.pushState(null, '', path);
    render();
  };
  MPH.go = go;

  /* A click on any in-app link routes in place. Without this every link would reload the whole app, which on
     a path-based URL means a full round trip to the server for a screen the browser already has. */
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    /* data-leave-app: this address belongs to somebody else, even though the
       router has a route of the same name. /signup forced it — the app still
       answers that section for invites, so fromPath() resolves it and the SPA
       would swallow a link whose whole purpose is to reach the public join
       flow. An opt-out on the one link is smaller and safer than taking
       signup out of ROOT, which would move the invite flow's URLs with it. */
    if (!a || a.target === '_blank' || a.hasAttribute('download') || a.dataset.keepHash
        || a.hasAttribute('data-leave-app')) return;
    const href = a.getAttribute('href') || '';
    if (/^(https?:|mailto:|tel:|blob:|data:)/i.test(href)) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    const r = href.startsWith('#') ? MPH.routes.fromHash(href) : MPH.routes.fromPath(url.pathname);
    if (!r) return;                                       // not one of ours: let the browser have it
    e.preventDefault();
    go(r);
  });
  addEventListener('popstate', () => render());

  /* Tidy the address left behind by the cached redirect described in routes.js. replaceState, so it does
     not add a history entry the reader never asked for. */
  if (/\/app\/shell\/?$/.test(location.pathname)) {
    history.replaceState(null, '', MPH.routes.toPath({ section: 'home', view: 'home', params: [] }));
  }

  /* production cache for the header (refreshed on every production route) */
  let prodCache = null;
  let prodFresh = false; // set by refreshAll: the next render re-reads the production instead of using the cache
  async function loadProduction(id) {
    const { data, error } = await MPH.sb.from('productions').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  }

  /* Each screen's data is kept for a while so moving between tabs is instant: a revisited screen draws from the
     copy at once, re-reads in the background, and redraws only if something changed and you haven't started
     using the screen yet. ctx.reload() (after your own edits) always reads fresh. */
  const viewCache = new Map(); // key -> { data, json, at }

  /* Where each route was last scrolled to. Only possible now the shell
     persists: before, #content was a new element on every navigation, so
     there was nothing to restore onto. Going back to a tab should land where
     you left it; arriving somewhere new should land at the top. */
  const scrollAt = new Map();
  let scrollKey = null;
  const VIEW_TTL = 10 * 60 * 1000;
  const snapshot = (d) => { try { return JSON.stringify(d); } catch (e) { return null; } };
  const cacheKey = (r, prod, clientish) => `${r.view}|${prod ? prod.id : ''}|${r.params.join('.')}|${clientish ? 'client' : 'team'}|${MPH.session ? MPH.session.org?.id : ''}`;
  const cacheable = (r, data) => !r.params.some((p) => p === 'new' || p === 'run') && !(data && data.redirect);
  const remember = (key, data) => {
    viewCache.delete(key);
    viewCache.set(key, { data, json: snapshot(data), at: Date.now() });
    while (viewCache.size > 30) viewCache.delete(viewCache.keys().next().value);
  };
  MPH.clearCache = () => { viewCache.clear(); prodCache = null; };
  MPH.route = () => parse();
  MPH.refresh = () => { MPH.clearCache(); return render(); }; // after the assistant changed data

  /* ------------------------------------------------------------ auth screens
     Split layout: a minimal form beside an interactive picture of Klaket's agents at work: the brief, the ideas, the
     client's approval, the script and the director's treatment, then the budget estimate as a graph. It plays on its
     own; clicking a stage pins it (wireAgents). */
  const AGENTS = [
    { id: 'brief', icon: 'inbox', en: ['Briefing agent', 'Reads the client’s email and the kickoff call, and fills the brief.'], ar: ['وكيل البريف', 'يقرأ إيميل العميل ومكالمة الكيك أوف، ويعبّي البريف.'] },
    { id: 'creative', icon: 'lightbulb', en: ['Creative agent', 'Turns the brief into creative ideas.'], ar: ['الوكيل الإبداعي', 'يحوّل البريف لأفكار إبداعية.'] },
    { id: 'approve', icon: 'badge-check', en: ['Client approves', 'One idea goes ahead.'], ar: ['العميل يعتمد', 'فكرة وحدة تمشي.'] },
    { id: 'script', icon: 'file-text', en: ['Script agent', 'Writes the script, scene by scene.'], ar: ['وكيل السكربت', 'يكتب السكربت مشهد مشهد.'] },
    { id: 'treatment', icon: 'clapperboard', en: ['Director’s treatment', 'The look, the feel, the frames.'], ar: ['معالجة المخرج', 'الشكل والإحساس واللقطات.'] },
    { id: 'budget', icon: 'chart-column', en: ['Budgeting agent', 'Reads the script and estimates the cost.'], ar: ['وكيل الميزانية', 'يقرأ السكربت ويقدّر التكلفة.'] },
  ];
  /* the estimate the budgeting agent draws (SAR thousands) and what in the script drives each line */
  const BUDGET = [
    { k: 'crew', v: 82, en: ['Crew', '2 shoot days · 18 crew'], ar: ['الطاقم', 'يومين تصوير · ١٨ فرد'] },
    { k: 'equip', v: 54, en: ['Equipment', 'Car rig · drone · lights'], ar: ['المعدات', 'ريق سيارة · درون · إضاءة'] },
    { k: 'cast', v: 46, en: ['Cast', 'Father, son, family of 5'], ar: ['الممثلين', 'أب وابن وعائلة من ٥'] },
    { k: 'post', v: 38, en: ['Post', '60s + 30s + 15s cuts'], ar: ['ما بعد الإنتاج', '٦٠ + ٣٠ + ١٥ ثانية'] },
    { k: 'loc', v: 28, en: ['Locations', 'King Fahd Rd · desert'], ar: ['المواقع', 'طريق الملك فهد · الصحراء'] },
    { k: 'cont', v: 20, en: ['Contingency', '8% of the total'], ar: ['احتياطي', '٨٪ من الإجمالي'] },
  ];
  function agentOutput(id, ar) {
    const L = (en, a) => (ar ? a : en);
    if (id === 'brief') return `
      <div class="ag-k"><span class="eyebrow">${L('Brief v1 · from the kickoff call', 'بريف v1 · من مكالمة الكيك أوف')}</span><span class="ag-src mono" dir="ltr">FAHAD, 03:12</span></div>
      <dl class="ag-fields">
        <dt>${L('Objective', 'الهدف')}</dt><dd>${L('Awareness → test-drive bookings', 'الوعي ← حجوزات تجربة القيادة')}</dd>
        <dt>${L('Audience', 'الجمهور')}</dt><dd><span lang="ar" dir="rtl">الأب والأم بين ٣٠ و٤٥، عندهم أطفال</span></dd>
        <dt>${L('Platforms', 'المنصات')}</dt><dd><span class="mono">16:9</span> YouTube · <span class="mono">9:16</span> Reels · ${L('Cinema', 'سينما')}</dd>
        <dt>${L('Budget', 'الميزانية')}</dt><dd>SAR 250–300K <span class="pill warn">${L('1 conflict', 'تعارض واحد')}</span></dd>
        <dt>${L('Go-live', 'الإطلاق')}</dt><dd><span class="mono" dir="ltr">01 DEC</span></dd>
      </dl>`;
    if (id === 'creative') return `
      <div class="ag-k"><span class="eyebrow">${L('3 ideas from the brief', '٣ أفكار من البريف')}</span></div>
      <div class="ag-ideas">
        <div class="ag-idea on"><span class="mono">01</span><b>${L('Father teaches son to drive', 'الأب يعلّم ولده السواقة')}</b><small>${L('Years later, the son does the same in the X7. Fahad’s own idea.', 'وبعد سنين، الولد يعيدها مع عياله في X7. فكرة فهد نفسه.')}</small></div>
        <div class="ag-idea"><span class="mono">02</span><b>${L('Riyadh after sunset', 'الرياض بعد الغروب')}</b><small>${L('One family, one night drive.', 'عائلة وحدة، مشوار ليلي.')}</small></div>
        <div class="ag-idea"><span class="mono">03</span><b>${L('Seven seats, seven stories', 'سبعة مقاعد، سبع حكايات')}</b><small>${L('Every seat has its own moment.', 'كل مقعد له لحظته.')}</small></div>
      </div>`;
    if (id === 'approve') return `
      <div class="ag-approve">${ui.bubble('approved', 'teal')}
        <p class="ag-big">${L('Idea 01 goes ahead.', 'الفكرة ٠١ تمشي.')}</p>
        <p class="ag-small"><span class="mono" dir="ltr">SARA · MARKETING DIRECTOR · v1</span></p></div>`;
    if (id === 'script') return `
      <div class="ag-k"><span class="eyebrow mono" dir="ltr">SCENE 01 · TAKE 01</span><span class="ag-src mono" dir="ltr">0:00–0:12</span></div>
      <p class="ag-slug mono" dir="ltr">EXT. KING FAHD ROAD — GOLDEN HOUR</p>
      <p class="ag-line">${L('A father in the passenger seat. His teenage son grips the wheel of the X7, eyes fixed ahead.', 'أب في مقعد الراكب. ولده المراهق ماسك دركسون الـX7، وعيونه على الطريق.')}</p>
      <p class="ag-line ag-dia" lang="ar" dir="rtl"><b>الأب:</b> «خلك هادي… وناظر قدّام.»</p>`;
    if (id === 'treatment') return `
      <div class="ag-k"><span class="eyebrow">${L('Director’s treatment · look & feel', 'معالجة المخرج · الشكل والإحساس')}</span></div>
      <div class="ag-frames">
        <figure class="ag-frame f1"><span></span><figcaption class="mono">WIDE · GOLDEN HOUR</figcaption></figure>
        <figure class="ag-frame f2"><span></span><figcaption class="mono">CLOSE · HANDS ON THE WHEEL</figcaption></figure>
        <figure class="ag-frame f3"><span></span><figcaption class="mono">TOP · SEVEN SEATS</figcaption></figure>
      </div>
      <div class="ag-tone"><span class="tag">${L('Warm', 'دافي')}</span><span class="tag">${L('Real', 'حقيقي')}</span><span class="tag">${L('Not glossy', 'مو لمّاع')}</span><span class="tag">${L('Handheld', 'كاميرا محمولة')}</span></div>`;
    const total = BUDGET.reduce((t, x) => t + x.v, 0), max = Math.max(...BUDGET.map((x) => x.v)), scale = 320;
    return `
      <div class="ag-k"><span class="eyebrow">${L('Estimate from script v1', 'تقدير من السكربت v1')}</span><span class="ag-total"><span class="mono" dir="ltr">SAR ${total}K</span></span></div>
      <div class="ag-meter" role="img" aria-label="${L(`Estimate SAR ${total}K, inside the brief's SAR 250–300K`, `التقدير ${total} ألف ريال، داخل ميزانية البريف ٢٥٠–٣٠٠ ألف`)}">
        <span class="ag-band" style="inset-inline-start:${250 / scale * 100}%;width:${50 / scale * 100}%"></span>
        <span class="ag-fill" style="--w:${total / scale * 100}%"></span>
        <span class="ag-meter-l mono">${L('BRIEF 250–300K', 'البريف ٢٥٠–٣٠٠ ألف')}</span>
      </div>
      <div class="ag-bars" role="group" aria-label="${L('Estimate by department', 'التقدير حسب القسم')}">
        ${BUDGET.map((x, i) => `<button type="button" class="ag-bar" data-bar="${i}" style="--h:${x.v / max * 100}%;--d:${i * 70}ms" aria-label="${esc((ar ? x.ar : x.en)[0])}: SAR ${x.v}K">
          <span class="ag-bar-v mono">${x.v}K</span><span class="ag-bar-col"></span><span class="ag-bar-l">${esc((ar ? x.ar : x.en)[0])}</span></button>`).join('')}
      </div>
      <p class="ag-why" aria-live="polite"><span class="mono">${esc((ar ? BUDGET[0].ar : BUDGET[0].en)[0]).toUpperCase()} · SAR ${BUDGET[0].v}K</span> — ${esc((ar ? BUDGET[0].ar : BUDGET[0].en)[1])}</p>`;
  }
  function authArt() {
    const ar = MPH.state.lang === 'ar';
    const L = (en, a) => (ar ? a : en);
    return `
      <aside class="aa ag" aria-label="${L('Klaket’s agents, from the brief to the budget', 'وكلاء كلاكيت، من البريف إلى الميزانية')}">
        <div class="ag-head">
          <span class="eyebrow mono">${L('KLAKET AGENTS · FROM BRIEF TO BUDGET', 'وكلاء كلاكيت · من البريف إلى الميزانية')}</span>
          <p class="ag-title">${L('The whole crew, in one conversation.', 'الطاقم كله، في محادثة وحدة.')}</p>
        </div>
        <ol class="ag-steps">
          ${AGENTS.map((g, i) => `<li><button type="button" class="ag-step${i === 0 ? ' on' : ''}${g.id === 'approve' ? ' gate' : ''}" data-agent="${i}" aria-pressed="${i === 0}">
            <span class="ag-node">${ui.icon(g.icon)}<span class="kl-dots" aria-hidden="true"><i></i><i></i><i></i></span></span>
            <span class="ag-name">${esc((ar ? g.ar : g.en)[0])}</span></button></li>`).join('')}
        </ol>
        <div class="ag-stage">
          <p class="ag-does" aria-live="polite">${esc((ar ? AGENTS[0].ar : AGENTS[0].en)[1])}</p>
          <div class="ag-card" data-out="brief">${agentOutput('brief', ar)}</div>
        </div>
        <div class="ag-foot"><span class="mono">${L('AI DRAFTS · YOU DECIDE', 'الذكاء يقترح · وأنت تقرّر')}</span></div>
      </aside>`;
  }
  /* the agents picture: plays stage by stage; a click (or Enter) pins a stage for a while; hovering a budget bar explains it */
  function wireAgents(root) {
    const el = root && root.querySelector('.ag');
    if (!el || el.dataset.wired) return;
    el.dataset.wired = '1';
    const ar = MPH.state.lang === 'ar';
    const steps = [...el.querySelectorAll('.ag-step')];
    const card = el.querySelector('.ag-card'), does = el.querySelector('.ag-does');
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cur = 0, timer = null, pinnedUntil = 0;
    const show = (i) => {
      cur = (i + AGENTS.length) % AGENTS.length;
      steps.forEach((b, k) => { b.classList.toggle('on', k === cur); b.classList.toggle('done', k < cur); b.setAttribute('aria-pressed', String(k === cur)); });
      const g = AGENTS[cur];
      does.textContent = (ar ? g.ar : g.en)[1];
      card.classList.remove('in'); void card.offsetWidth;
      card.dataset.out = g.id; card.innerHTML = agentOutput(g.id, ar); card.classList.add('in');
      icons(card);
      if (g.id === 'budget') wireBars();
    };
    const wireBars = () => {
      const why = card.querySelector('.ag-why');
      card.querySelectorAll('.ag-bar').forEach((b) => {
        const say = () => {
          card.querySelectorAll('.ag-bar').forEach((x) => x.classList.toggle('hot', x === b));
          const x = BUDGET[Number(b.dataset.bar)], t = ar ? x.ar : x.en;
          why.innerHTML = `<span class="mono">${esc(t[0]).toUpperCase()} · SAR ${x.v}K</span> — ${esc(t[1])}`;
        };
        b.addEventListener('mouseenter', say); b.addEventListener('focus', say); b.addEventListener('click', () => { pinnedUntil = Date.now() + 15000; say(); });
      });
    };
    const tick = () => {
      if (!document.body.contains(el)) { clearTimeout(timer); return; }
      if (Date.now() >= pinnedUntil) show(cur + 1);
      timer = setTimeout(tick, AGENTS[cur].id === 'budget' ? 7000 : 3600);
    };
    steps.forEach((b) => b.addEventListener('click', () => { pinnedUntil = Date.now() + 15000; show(Number(b.dataset.agent)); }));
    el.addEventListener('mouseenter', () => { pinnedUntil = Math.max(pinnedUntil, Date.now() + 4000); });
    if (!still) timer = setTimeout(tick, 3600);
  }
  /* shared frame for sign-in, sign-up, onboarding and invite screens: form on the start side, picture on the end side */
  const authShell = (inner, art = authArt()) => `
    <div class="auth2">
      <main class="auth-panel">
        ${ui.langToggle('auth-lang')}
        <div class="auth-inner">
          <a class="auth-logo" href="#login">${MPH.logo({ variant: 'vertical', size: 64 })}</a>
          ${inner}
        </div>
      </main>
      ${art}
    </div>`;

  /* borderless floating-label field. The label sits inside and floats up once there's a value. */
  const fx = ({ id, label, icon, type = 'text', value = '', autocomplete = '', dir = '', end = '', attrs = '' }) => `
    <label class="fx" for="${id}">
      <span class="fx-icon">${ui.icon(icon)}</span>
      <input id="${id}" class="fx-input" type="${type}" placeholder=" " value="${esc(value)}"${autocomplete ? ` autocomplete="${autocomplete}"` : ''}${dir ? ` dir="${dir}"` : ''} ${attrs}>
      <span class="fx-label">${esc(label)}</span>
      ${end}
      <span class="fx-line" aria-hidden="true"></span>
    </label>`;

  /* pointer spotlight on fields, cards and buttons: sets --mx/--my for the CSS glow */
  function wireGlow(root) {
    root.querySelectorAll('.fx, .acct-card, .auth-submit, .msel-trigger').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${e.clientX - r.left}px`);
        el.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    });
  }
  const shake = (el) => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
  /* open/close a collapsing row; "settled" (overflow visible) is added once the slide has finished */
  const setCollapse = (el, open) => {
    clearTimeout(el._settle);
    el.classList.remove('settled');
    if (open) { el.removeAttribute('inert'); el._settle = setTimeout(() => el.classList.add('settled'), 450); }
    else el.setAttribute('inert', '');
  };
  const settleOpen = (root) => root.querySelectorAll('.au-collapse:not([inert])').forEach((el) => el.classList.add('settled'));

  /* Google's mark, in their four colours. Drawn inline like the rest of the art, and never recoloured or
     redrawn: their branding rules require the real one on a sign-in button. */
  const GOOGLE_G = `<svg class="g-mark" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" focusable="false">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"/>
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"/>
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"/>
    </svg>`;

  /* Written as pairs rather than dictionary keys: these are three sentences, read together, and they only
     work if they are written together. The switch sits on this screen now, so somebody who arrives in Arabic
     stays in Arabic rather than being asked to sign in to a form they cannot read. */
  const authCopy = (mode) => ({
    login: { title: T('Welcome back', 'حياك الله'), sub: T('Sign in to your workspace.', 'سجّل دخولك لمساحة عملك.'), button: T('Sign in', 'تسجيل الدخول') },
    signup: {
      title: T('Create your account', 'أنشئ حسابك'),
      sub: T('For everyone in production: producers, crew, talent, agencies and brands. Free to start.',
             'لكل من في الإنتاج: المنتجون والطاقم والمواهب والوكالات والعلامات. البداية مجانية.'),
      button: T('Create account', 'أنشئ حسابًا'),
    },
  }[mode]);

  function authScreen(mode, info = {}) {
    const signup = mode === 'signup';
    const copy = authCopy(mode);
    return authShell(`
      <div class="stack tight">
        <h1 class="auth-title" id="au-title">${info.title || copy.title}</h1>
        <p class="muted" id="au-sub">${info.sub || copy.sub}</p>
      </div>
<!-- No tab pair any more. A two-tab switch promises two things this screen
     can do, and it can only do one: /signup asks for the email first,
     confirms it with a code and writes each answer to the profile as it
     goes, so "Create account" here was a tab that left. A pill that slides
     to a destination it cannot reach is a worse lie than a link.

     What stays is the way out, moved down beside Forgot password, where
     somebody who has just failed to sign in is already looking. -->

      <form id="auth-form" class="auth-form" data-mode="${mode}" novalidate>
        <div class="au-collapse" data-only="signup" ${signup ? '' : 'inert'}><div>${fx({ id: 'au-name', label: t('Full name'), icon: 'user-round', autocomplete: 'name' })}</div></div>
        ${fx({ id: 'au-email', label: T('Email', 'البريد الإلكتروني'), icon: 'mail', type: 'email', value: info.email || '', autocomplete: 'email', dir: 'ltr' })}
        ${fx({ id: 'au-pass', label: T('Password', 'كلمة المرور'), icon: 'lock-keyhole', type: 'password', autocomplete: signup ? 'new-password' : 'current-password', attrs: 'minlength="8"', dir: 'ltr',
               end: `<button type="button" class="fx-end" id="au-eye" aria-label="${esc(T('Show password', 'أظهر كلمة المرور'))}">${ui.icon('eye')}</button>` })}
        <div class="row between au-meta">
          <span class="tiny faint" data-only="signup" ${signup ? '' : 'hidden'}>${T('At least 8 characters', '٨ أحرف على الأقل')}</span>
          <!-- Both ways out, together, at the end of the row. Somebody who
               cannot get in is in one of two situations and does not yet know
               which, so the two answers belong side by side rather than at
               opposite ends of the form. Not shown to an invited person: they
               are creating the account on this screen, with the address the
               invite named. -->
          <span class="au-meta__out">
            ${signup ? '' : `<a class="auth-link" href="/signup/" data-leave-app>${T('No account?', 'ليس لديك حساب؟')}</a>`}
            <button class="auth-link" type="button" id="au-forgot" data-only="login" ${signup ? 'hidden' : ''}>${T('Forgot password?', 'نسيت كلمة المرور؟')}</button>
          </span>
        </div>
        <div id="au-error" hidden></div>
        <button class="btn btn-primary auth-submit" type="submit" id="au-submit"><span id="au-btn-text">${copy.button}</span>${ui.icon('arrow-right')}</button>
      </form>
      <div class="auth-or"><span>${T('or', 'أو')}</span></div>
      <button type="button" class="btn btn-outline auth-google" id="au-google">${GOOGLE_G}<span id="au-google-text">${T('Continue with Google', 'المتابعة بحساب جوجل')}</span></button>`,
      MPH.filmSet ? MPH.filmSet.html(authArt()) : authArt());
  }

  function mountAuth(mode, next) {
    const form = document.getElementById('auth-form');
    const err = document.getElementById('au-error');
    const show = (m, bad = true) => { err.hidden = false; err.innerHTML = ui.errorBox(m); icons(); if (bad) shake(form); };
    wireGlow(document.getElementById('app'));
    // the film set plays first; after its clap and splash, the agents picture takes over (and starts its own steps)
    if (MPH.filmSet) MPH.filmSet.mount(document.getElementById('app'), { onReveal: () => wireAgents(document.getElementById('app')) });
    else wireAgents(document.getElementById('app'));
    settleOpen(form);

    /* There is no mode switch on this screen any more. It used to slide a
       pill between Sign in and Create account and rewrite the form in place;
       the second half of that pair is now a link to /signup, so the handler,
       the pill and setMode went with it. The signup MARKUP stays, because an
       invited person still creates their account here, on the address the
       invite named — authScreen('signup', {title}) renders it directly. */

    /* Continue with Google. One button for both modes: Google decides whether this is a new account or a
       returning one, and a first sign-in lands on onboarding exactly as a new password account does. */
    const gBtn = document.getElementById('au-google');
    if (gBtn) {
      // a refused or cancelled chooser comes back on the URL, not as a thrown error
      const back = api.takeAuthError && api.takeAuthError();
      if (back) show(back);
      gBtn.addEventListener('click', async () => {
        if (!api.signInWithGoogle) return show('Google sign-in is not available in this build.');
        gBtn.disabled = true;
        document.getElementById('au-google-text').textContent = 'Taking you to Google…';
        err.hidden = true;
        const { error } = await api.signInWithGoogle();
        if (error) {
          gBtn.disabled = false;
          document.getElementById('au-google-text').textContent = 'Continue with Google';
          show(/provider is not enabled/i.test(error.message)
            ? 'Google sign-in is not switched on for this workspace yet.'
            : error.message);
        }
        // on success the browser leaves for Google; nothing after this runs
      });
    }

    const eye = document.getElementById('au-eye');
    if (eye) eye.addEventListener('click', () => {
      const f = document.getElementById('au-pass');
      const showing = f.type === 'text';
      f.type = showing ? 'password' : 'text';
      eye.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
      eye.innerHTML = ui.icon(showing ? 'eye' : 'eye-off'); icons();
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('au-email').value.trim();
      const pass = document.getElementById('au-pass').value;
      if (!email || pass.length < 8) return show('Enter your email and a password of at least 8 characters.');
      const btn = document.getElementById('au-submit');
      const reset = () => { btn.disabled = false; btn.classList.remove('busy'); btn.innerHTML = `<span id="au-btn-text">${authCopy(mode).button}</span>${ui.icon('arrow-right')}`; icons(); };
      if (mode === 'signup' && !document.getElementById('au-name').value.trim()) return show('Add your full name.');
      btn.disabled = true; btn.classList.add('busy'); btn.innerHTML = `${ui.spinner()} Please wait`;
      try {
        if (mode === 'signup') {
          const name = document.getElementById('au-name').value.trim();
          const { data, error } = await api.signUp(email, pass, name);
          if (error) throw error;
          if (!data.session) { show('Check your email to confirm your account, then sign in.', false); reset(); return; }
        } else {
          const { error } = await api.signIn(email, pass);
          if (error) throw new Error(error.message === 'Invalid login credentials' ? 'That email and password don’t match an account.' : error.message);
        }
        const endSplash = MPH.splash ? MPH.splash() : () => {}; // أكشن: the slate claps while the workspace opens (3 s)
        try { await api.loadSession(); } finally { endSplash(); }
        go(next ? decodeURIComponent(next) : 'home');
      } catch (ex) {
        show(ex.message); reset();
      }
    });
    const forgot = document.getElementById('au-forgot');
    if (forgot) forgot.addEventListener('click', async () => {
      const email = document.getElementById('au-email').value.trim();
      if (!email) return show('Type your email first, then choose Forgot password.');
      const { error } = await api.resetPassword(email);
      show(error ? error.message : 'If that email has an account, a reset link is on its way.', !!error);
    });
  }

  /* ------------------------------------------------------------ onboarding: about you */

  /* What the public site left on the doorstep.
     ------------------------------------------------------------------------
     /signup/ on the landing asks a crew member for their craft, their city and
     the days they are not free, then makes the account and sends them here.
     Those answers are written to localStorage under `klaket.join` — the app is
     a child of the same origin, so the two share it, and a day rate has no
     business sitting in a URL somebody pastes into a chat.

     Until now nothing read it, so the first thing the app did to someone who
     had just spent two minutes answering was ask them again. This carries over
     what this screen actually owns: whether they are a person or a company,
     the professions it can match, and the company's name.

     The rate and the busy days are NOT carried, because they belong to the
     marketplace profile rather than to this form. They are left in the key
     rather than thrown away, so the day that screen reads them they are still
     there; everything consumed here is dropped, so onboarding is not prefilled
     from a stale answer the next time around. */
  const JOIN_KEY = 'klaket.join';

  function joinHandover() {
    try {
      const raw = localStorage.getItem(JOIN_KEY);
      const j = raw ? JSON.parse(raw) : null;
      return j && typeof j === 'object' && !Array.isArray(j) ? j : null;
    } catch (e) { return null; }   // a broken value is the same as none
  }

  /* Keeps what this screen cannot use, drops what it just did. */
  function consumeJoinHandover() {
    const j = joinHandover();
    if (!j) return;
    const rest = {};
    if (j.rate) rest.rate = j.rate;
    if (Array.isArray(j.busy) && j.busy.length) rest.busy = j.busy;
    try {
      if (Object.keys(rest).length) localStorage.setItem(JOIN_KEY, JSON.stringify(rest));
      else localStorage.removeItem(JOIN_KEY);
    } catch (e) { /* storage off; the prefill already happened */ }
  }

  const joinType = (j) => (j && j.type === 'production' ? 'company' : j && j.type === 'talent' ? 'individual' : '');

  /* The landing's crafts are a curated shortlist, not this list: it is written
     to be recognised in two seconds, and it will drift. So this matches what
     it can, case and spacing aside, and quietly ignores the rest rather than
     inventing a profession the picker cannot show. */
  function joinProfessions(j, groups) {
    if (!j || !Array.isArray(j.roles)) return [];
    const flat = new Map();
    groups.forEach(([, items]) => items.forEach((i) => flat.set(i.toLowerCase().replace(/\s+/g, ' ').trim(), i)));
    const out = [];
    j.roles.forEach((r) => {
      const key = String((r && r.role) || '').toLowerCase().replace(/\s+/g, ' ').trim();
      const hit = flat.get(key);
      if (hit && !out.includes(hit)) out.push(hit);
    });
    return out;
  }

  const PROFESSIONS = [
    ['Production', ['Producer', 'Executive producer', 'Line producer', 'Production manager', 'Production coordinator', 'Production assistant']],
    ['Direction', ['Director', 'Assistant director', 'Script supervisor']],
    ['Camera & lighting', ['Director of photography', 'Camera operator', 'Camera assistant', 'Drone operator', 'Gaffer', 'Grip', 'Photographer', 'DIT']],
    ['Art & costume', ['Production designer', 'Art director', 'Set decorator', 'Props master', 'Wardrobe stylist', 'Hair & makeup']],
    ['Sound & music', ['Sound recordist', 'Sound designer', 'Composer']],
    ['Post-production', ['Editor', 'Colourist', 'VFX artist', 'Motion designer']],
    ['Talent', ['Actor', 'Voice artist', 'Presenter', 'Model', 'Extra / background']],
    ['Writing, casting & locations', ['Writer', 'Casting director', 'Location manager']],
    ['Other', ['Student', 'Other']],
  ];
  const SERVICES = [
    ['What your company does', ['Production house', 'Advertising agency', 'Brand / client', 'Equipment rental', 'Post-production house', 'Studio / stage', 'Casting agency', 'Location services', 'Catering & transport', 'Talent management', 'Film school', 'Other']],
  ];

  /* searchable multi-select dropdown */
  const msel = (id, label, icon) => `
    <div class="msel" id="${id}">
      <button type="button" class="msel-trigger" aria-haspopup="listbox" aria-expanded="false">
        <span class="fx-icon">${ui.icon(icon)}</span>
        <span class="msel-body"><span class="msel-label">${esc(label)}</span><span class="msel-chips"></span></span>
        <span class="msel-chev">${ui.icon('chevron-down')}</span>
        <span class="fx-line" aria-hidden="true"></span>
      </button>
      <div class="msel-pop" hidden>
        <div class="msel-search">${ui.icon('search')}<input type="text" placeholder="Search" aria-label="Search options"></div>
        <div class="msel-list" role="listbox" aria-multiselectable="true"></div>
      </div>
    </div>`;
  function wireMsel(root, id, groups, selected) {
    const box = root.querySelector('#' + id);
    const trigger = box.querySelector('.msel-trigger');
    const pop = box.querySelector('.msel-pop');
    const list = box.querySelector('.msel-list');
    const search = box.querySelector('.msel-search input');
    const paintChips = () => {
      const chips = box.querySelector('.msel-chips');
      box.classList.toggle('has-value', selected.size > 0);
      chips.innerHTML = [...selected].map((v) => `<span class="msel-chip">${esc(v)}<span class="msel-x" data-remove="${esc(v)}" role="button" aria-label="Remove ${esc(v)}">${ui.icon('x')}</span></span>`).join('');
      icons();
    };
    const paintList = () => {
      const q = search.value.trim().toLowerCase();
      list.innerHTML = groups.map(([group, items]) => {
        const hits = items.filter((v) => !q || v.toLowerCase().includes(q));
        return hits.length ? `<div class="msel-group">${esc(group)}</div>${hits.map((v) => `
          <button type="button" class="msel-opt ${selected.has(v) ? 'on' : ''}" role="option" aria-selected="${selected.has(v)}" data-value="${esc(v)}">
            <span class="msel-box">${ui.icon('check')}</span>${esc(v)}</button>`).join('')}` : '';
      }).join('') || '<div class="msel-empty">No match. Choose “Other”.</div>';
      icons();
    };
    const open = (v) => {
      pop.hidden = !v; box.classList.toggle('open', v); trigger.setAttribute('aria-expanded', String(v));
      if (v) { search.value = ''; paintList(); setTimeout(() => search.focus(), 30); }
    };
    trigger.addEventListener('click', (e) => {
      const x = e.target.closest('[data-remove]');
      if (x) { selected.delete(x.dataset.remove); paintChips(); if (!pop.hidden) paintList(); e.stopPropagation(); return; }
      open(pop.hidden);
    });
    list.addEventListener('click', (e) => {
      const o = e.target.closest('[data-value]'); if (!o) return;
      const v = o.dataset.value;
      if (selected.has(v)) selected.delete(v); else selected.add(v);
      o.classList.toggle('on'); o.setAttribute('aria-selected', String(selected.has(v)));
      paintChips();
    });
    search.addEventListener('input', paintList);
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { open(false); trigger.focus(); }
      if (e.key === 'Enter') { e.preventDefault(); const first = list.querySelector('[data-value]'); if (first) first.click(); }
    });
    document.addEventListener('click', function outside(e) {
      if (!document.body.contains(box)) return document.removeEventListener('click', outside);
      if (!box.contains(e.target)) open(false);
    });
    paintChips();
    return { reset: (g) => { groups = g; selected.clear(); paintChips(); open(false); } };
  }

  function onboardingScreen(opts = {}) {
    const p = MPH.session.profile;
    const first = (p.full_name || '').split(' ')[0];
    const join = opts.newWorkspace ? null : joinHandover();
    const type = opts.newWorkspace ? 'company' : (p.account_type || joinType(join));
    /* "Another" is only true of somebody who already has one. A freelancer
       setting up their first company reaches this same screen from the account
       menu, and being told to set up "another workspace for another company"
       reads as though they have one they cannot find. */
    const another = opts.newWorkspace && api.hasWorkspace(MPH.session);
    return authShell(`
      <div class="stack tight">
        <span class="eyebrow">${opts.newWorkspace ? T('New workspace', 'مساحة عمل جديدة') : T(`Welcome${first ? ', ' + esc(first) : ''}`, `حياك الله${first ? '، ' + esc(first) : ''}`)}</span>
        <h1 class="auth-title">${opts.newWorkspace
          ? (another ? T('Set up another workspace', 'جهّز مساحة عمل ثانية') : T('Set up your workspace', 'جهّز مساحة عملك'))
          : T('Tell us about you', 'عرّفنا عليك')}</h1>
        <p class="muted">${opts.newWorkspace
          ? (another
            ? T('A separate workspace for another company, with its own productions and team.', 'مساحة منفصلة لشركة ثانية، لها إنتاجاتها وفريقها.')
            : T('A workspace for your company, with its own productions and team. Your own profile stays as it is.', 'مساحة عمل لشركتك، لها إنتاجاتها وفريقها. ملفك الشخصي يبقى كما هو.'))
          : T('So we can shape your workspace. You can change this later.', 'عشان نجهّز مساحة عملك. تقدر تغيّرها لاحقًا.')}</p>
      </div>
      <form id="ob-form" class="auth-form" data-type="${type}" novalidate>
        <div class="acct-cards" role="radiogroup" aria-label="${esc(T('Account type', 'نوع الحساب'))}" ${opts.newWorkspace ? 'hidden' : ''}>
          <button type="button" class="acct-card" role="radio" data-type="individual" aria-checked="${type === 'individual'}">
            <span class="acct-ico">${ui.icon('user-round')}</span><span class="acct-name">${T('Individual', 'فرد')}</span><span class="acct-desc">${T('Freelancer, crew, talent or student', 'مستقل أو طاقم أو موهبة أو طالب')}</span>
            <span class="acct-tick">${ui.icon('check')}</span></button>
          <button type="button" class="acct-card" role="radio" data-type="company" aria-checked="${type === 'company'}">
            <span class="acct-ico">${ui.icon('building-2')}</span><span class="acct-name">${T('Company', 'شركة')}</span><span class="acct-desc">${T('Production house, agency, brand or supplier', 'شركة إنتاج أو وكالة أو علامة أو مورد')}</span>
            <span class="acct-tick">${ui.icon('check')}</span></button>
        </div>
        <div class="au-collapse" data-only="company" ${type === 'company' ? '' : 'inert'}><div>${fx({ id: 'ob-company', label: T('Company name', 'اسم الشركة'), icon: 'building-2', autocomplete: 'organization', value: opts.newWorkspace ? '' : (p.company_name || (join && join.company && join.company.nameEn) || '') })}</div></div>
        <div class="au-collapse" data-only="any" ${type ? '' : 'inert'}><div>${msel('ob-prof', type === 'company' ? T('What does your company do?', 'وش تسوي شركتك؟') : T('What do you do?', 'وش تشتغل؟'), 'briefcase-business')}</div></div>
        <div id="ob-error" hidden></div>
        <button class="btn btn-primary auth-submit" type="submit" id="ob-submit"><span>${T('Continue', 'متابعة')}</span>${ui.icon(MPH.state.lang === 'ar' ? 'arrow-left' : 'arrow-right')}</button>
      </form>
      ${opts.newWorkspace
        ? `<a class="auth-demo" href="#${api.landing(MPH.session)}">${ui.icon(MPH.state.lang === 'ar' ? 'arrow-right' : 'arrow-left')}${T('Never mind', 'خلاص')}</a>`
        : `<button class="auth-demo" data-act="signout">${ui.icon('log-out')}${t('Sign out')}</button>`}`);
  }
  /* Somebody who opened "Create a workspace" by mistake needs a way out that is
     not Sign out. On first sign-in there is nowhere to go back to, so that case
     keeps Sign out; a new workspace is always a detour from somewhere. */
  function mountOnboarding(opts = {}) {
    const root = document.getElementById('app');
    const form = document.getElementById('ob-form');
    const err = document.getElementById('ob-error');
    const p = MPH.session.profile;
    wireGlow(root);
    wireAgents(root);
    settleOpen(form);
    let type = form.dataset.type || '';
    const join = opts.newWorkspace ? null : joinHandover();
    const seeded = (p.professions && p.professions.length) ? p.professions
      : joinProfessions(join, type === 'company' ? SERVICES : PROFESSIONS);
    const chosen = new Set(opts.newWorkspace ? [] : seeded);
    const ms = wireMsel(root, 'ob-prof', type === 'company' ? SERVICES : PROFESSIONS, chosen);
    const setType = (t2) => {
      if (t2 === type) return;
      const changedKind = type && type !== t2;
      type = t2; form.dataset.type = t2;
      form.querySelectorAll('.acct-card').forEach((c) => c.setAttribute('aria-checked', String(c.dataset.type === t2)));
      form.querySelectorAll('.au-collapse').forEach((el) => {
        const on = el.dataset.only === 'any' || el.dataset.only === t2;
        if (on !== !el.hasAttribute('inert')) setCollapse(el, on);
      });
      form.querySelector('.msel-label').textContent = t2 === 'company' ? 'What does your company do?' : 'What do you do?';
      if (changedKind || !chosen.size) ms.reset(t2 === 'company' ? SERVICES : PROFESSIONS);
      err.hidden = true;
      if (t2 === 'company') setTimeout(() => document.getElementById('ob-company').focus({ preventScroll: true }), 220);
    };
    form.querySelectorAll('.acct-card').forEach((c) => c.addEventListener('click', () => setType(c.dataset.type)));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fail = (m) => { err.hidden = false; err.innerHTML = ui.errorBox(m); icons(); shake(form); };
      if (!type) return fail('Choose Individual or Company.');
      const company = document.getElementById('ob-company').value.trim();
      if (type === 'company' && !company) return fail('Add your company name.');
      if (!chosen.size) return fail(type === 'company' ? 'Choose at least one thing your company does.' : 'Choose at least one profession.');
      const btn = document.getElementById('ob-submit');
      btn.disabled = true; btn.innerHTML = `${ui.spinner()} Setting up`;
      try {
        const s = MPH.session;
        if (!opts.newWorkspace) {
          api.must(await MPH.sb.from('profiles').update({
            account_type: type, professions: [...chosen], company_name: type === 'company' ? company : null, onboarded_at: new Date().toISOString(),
          }).eq('id', s.user.id));
        }
        /* A workspace for a new company, or on request. Invited people already
           belong to someone else's, and an individual gets none at all.
           "Individual" used to call create_org too, which made a gaffer the owner
           of a one-person production house named after themselves. Nothing asked
           for it, they could not see it, and it was the reason every later check
           believed they ran a company. */
        if (opts.newWorkspace || (type === 'company' && !api.hasWorkspace(s))) {
          const name = type === 'company' ? company : (s.profile.full_name || s.user.email.split('@')[0]);
          const orgId = api.must(await MPH.sb.rpc('create_org', { p_name: name, p_kind: type, p_services: type === 'company' ? [...chosen] : [] }));
          MPH.state.orgId = orgId; MPH.saveState();
        }
        if (!opts.newWorkspace) consumeJoinHandover();
        await api.loadSession();
        MPH.toast(opts.newWorkspace ? 'Workspace created' : 'You’re all set');
        go(opts.newWorkspace ? 'home' : api.landing(MPH.session));
      } catch (ex) { btn.disabled = false; btn.innerHTML = `<span>Continue</span>${ui.icon('arrow-right')}`; fail(ex.message); }
    });
  }

  /* invite link */
  async function inviteScreen(token) {
    const info = (await MPH.sb.rpc('invite_info', { p_token: token })).data;
    if (!info) return authShell(ui.empty('link-2-off', 'This invite link isn’t valid', 'Ask the producer to send you a new one.', `<a class="btn btn-outline" href="#login">Go to sign in</a>`));
    const what = info.role === 'client' ? `review <strong>${esc(info.production)}</strong> as the client` : `join <strong>${esc(info.org)}</strong> as ${info.role === 'hod' ? 'a head of department' : 'a ' + esc(info.role)}`;
    if (info.used) return authShell(ui.empty('circle-check', 'This invite has already been used', 'Sign in to continue.', `<a class="btn btn-primary" href="#login">Sign in</a>`));
    if (!MPH.session) return authScreen('signup', { title: 'You’re invited', sub: `Create an account to ${what}. Use ${esc(info.email)}.`, email: info.email, next: encodeURIComponent('invite.' + token) });
    return authShell(`
      <div class="stack tight"><span class="eyebrow">Invite</span><h1 class="auth-title">You’re invited</h1><p class="muted">Accept to ${what}.</p></div>
      <div id="inv-error" hidden></div>
      <button class="btn btn-primary auth-submit" id="inv-accept">${ui.icon('check')}Accept invite</button>`);
  }
  function mountInvite(token) {
    const btn = document.getElementById('inv-accept');
    if (!btn) return mountAuth('signup', encodeURIComponent('invite.' + token));
    btn.addEventListener('click', async () => {
      try {
        const res = api.must(await MPH.sb.rpc('accept_invite', { p_token: token }));
        if (res.org_id) { MPH.state.orgId = res.org_id; MPH.saveState(); }
        await api.loadSession();
        MPH.toast('Invite accepted');
        go(res.production_id ? `p.${res.production_id}.overview` : 'home');
      } catch (ex) { const b = document.getElementById('inv-error'); b.hidden = false; b.innerHTML = ui.errorBox(ex.message); icons(); }
    });
  }

  /* ------------------------------------------------------------ shell */
  /* The rail is drawn before the view runs, so anything the rail shows that
     only a view can know — whether a profile exists, how many requests are
     waiting — is a frame late on the first paint. The views set those and call
     this, which redraws the rail in place rather than rebuilding the shell and
     losing the scroll position with it. */
  MPH.refreshRail = () => {
    if (!MPH.route) return;
    const old = document.querySelector('.shell > .rail');
    if (!old) return;
    const next = document.createRange().createContextualFragment(rail(MPH.route())).firstElementChild;
    if (!next) return;
    old.replaceWith(next);
    icons(next);
    if (MPH.routes) MPH.routes.cleanLinks(next);
    placeRailIndicator();
  };

  function rail(r) {
    const s = MPH.session;
    /* Three shapes of rail, because three different people use it.
       solo       — a freelancer: their profile and the market they are listed in.
       clientOnly — a client on somebody else's production: what was shared, no Team.
       otherwise  — the house. */
    const solo = !api.hasWorkspace(s);
    const clientOnly = !s.orgs.length && !solo;
    const active = r.section === 'p' ? 'productions' : r.section;
    /* Home and Productions belong to a house. Giving them to a freelancer was
       three of the four doors into the workspace form, the logo being the fourth. */
    /* "My profile" is a lie until there is one. Somebody who has not joined
       has nothing there but a form, and a tab promising a profile is how you
       get people who never press the button. MPH.hasTalent is set by #me once
       it knows; until then the honest word is the one that asks. */
    /* A freelancer's rail: their day, what is waiting on them, their profile,
       and the market they are listed in. Home is theirs now rather than a
       house's, so it leads. Requests carries a count because an unanswered
       booking expires, which is the one thing here with a clock on it. */
    const waiting = MPH.talentOpenRequests || 0;
    const items = solo
      ? [['home', 'Home', 'house'],
         ['requests', `${t('Requests')}${waiting ? ` (${waiting})` : ''}`, 'inbox', true],
         ['me', MPH.hasTalent ? 'My profile' : 'Join', 'id-card'],
         ['marketplace', 'Marketplace', 'store']]
      : [['home', 'Home', 'house'], ['productions', 'Productions', 'clapperboard']];
    if (!solo && !clientOnly) items.push(['team', 'Team', 'users-round']);
    const landing = api.landing(s);
    return `
      <nav class="rail" aria-label="Main">
        <span class="rail-ind" aria-hidden="true"></span>
        <a class="rail-logo" href="#${landing}" title="${esc(t(landing === 'me' ? 'My profile' : 'Home'))}">${MPH.logo({ variant: 'mark', size: 34 })}</a>
        ${items.map(([id, label, icon]) => `<a href="#${id}" data-tab="${id}" class="${active === id ? 'active' : ''}"${active === id ? ' aria-current="page"' : ''}>${ui.icon(icon)}<span>${t(label)}</span></a>`).join('')}
        ${solo || clientOnly ? '' : `<a href="#marketplace" data-tab="marketplace" class="market-link${r.view === 'marketplace' ? ' active' : ''}"${r.view === 'marketplace' ? ' aria-current="page"' : ''} title="${esc(t('Find crew and cast on Klaket'))}">${ui.icon('store')}<span>${t('Marketplace')}</span></a>`}
        <div class="rail-foot">
          <button type="button" data-tab="account" class="rail-me ${active === 'account' ? 'active' : ''}" data-act="avatar-menu"
            aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t('Account menu'))}">${ui.av(s.profile, 'sm')}<span>${t('Me')}</span></button>
        </div>
      </nav>`;
  }

  /* "Ask Saud" first-visit hint: shown once per signed-in user, not once per browser — a shared machine
     (or a producer who clears cookies) shouldn't keep seeing it, but it also shouldn't vanish for a
     colleague who hasn't yet. Keyed like theme.js keys the theme choice, rather than folded into
     mph.platform.ui (core.js), which is per-device UI state (lang, last org), not per-account. */
  const assistantHintKey = () => `klaket.sawAssistantHint${MPH.session && MPH.session.user ? '.' + MPH.session.user.id : ''}`;
  const assistantHintSeen = () => { try { return localStorage.getItem(assistantHintKey()) === '1'; } catch (e) { return true; } };
  const dismissAssistantHint = () => { try { localStorage.setItem(assistantHintKey(), '1'); } catch (e) { /* storage off */ } };

  function topbar(r, prod, access) {
    const s = MPH.session;
    const sep = `<span class="faint">/</span>`;
    /* A shell workspace is named after the person, so showing it here is how
     review row 38 looked from the outside: your own name where a company
     belongs. Fall back to the brand, which is what somebody with no workspace
     has always seen. */
  const house = s.org && !s.org.shell
    ? `<span>${esc(s.org.name)}</span>`
    : `<span>${esc(MPH.logo.NAME[MPH.state.lang] || cfg.brand)}</span>`;
    let crumbs = house;
    let right = '';
    if (r.section === 'p' && prod) {
      // in a production the bar carries its identity (the old second header row): back · thumb · title · status · client
      const title = MPH.state.lang === 'ar' && prod.title_ar ? prod.title_ar : prod.title;
      const meta = [MPH.hasClient(prod) ? prod.client_name : 'No client yet', prod.agency ? `via ${prod.agency}` : '', prod.format].filter(Boolean).map(esc).join(' · ');
      crumbs = `<a href="#productions" class="tb-back" title="${esc(t('Productions'))}" aria-label="${esc(t('Productions'))}">${ui.icon(MPH.state.lang === 'ar' ? 'chevron-right' : 'chevron-left')}<span>${t('Productions')}</span></a>
        <a href="#p.${prod.id}.overview" class="tb-prod">${ui.prodThumb(prod, 28)}<span class="tb-title truncate" dir="auto">${esc(title)}</span></a>
        <span class="tb-status">${ui.statusPill(prod.status)}</span>
        <span class="tb-meta truncate">${meta}${prod.code ? ` · <span class="mono">${esc(prod.code)}</span>` : ''}</span>`;
      right = `${prod.shoot_start ? `<span class="tb-shoot small muted nowrap">${ui.icon('calendar')}<span dir="ltr">${MPH.date(prod.shoot_start)}${prod.shoot_end && prod.shoot_end !== prod.shoot_start ? '–' + MPH.date(prod.shoot_end) : ''}</span></span>` : ''}
        <a class="ph-docs ${r.view === 'docs' ? 'active' : ''}" href="#p.${prod.id}.docs" title="${esc(t('Documents'))}">${ui.icon('folder-open')}<span>${t('Documents')}</span></a>`;
    } else {
      const label = { home: 'Home', productions: 'Productions', team: 'Team', account: 'Account', marketplace: 'Marketplace', me: 'My profile', requests: 'Requests' }[r.section] || '';
      crumbs += label ? `${sep}<span class="here">${t(label)}</span>` : '';
      /* A talent profile read "Klaket" and stopped, so the one screen you reach
         BY going somewhere else gave no clue where you had come from. It is
         reached from the marketplace, so the trail says so, and the name is
         filled in by the view once it has loaded — the router knows the handle
         but not whose it is. */
      if (r.section === 't') {
        crumbs += `${sep}<a href="#marketplace">${t('Marketplace')}</a>`
          + `${sep}<span class="here" data-crumb-talent>${esc(MPH.talentCrumb || r.params[0] || '')}</span>`;
      }
    }
    const switchable = s.orgs.filter((o) => !o.shell);
  const houseSwitch = switchable.length > 1 ? `<select class="select" id="org-switch" style="width:auto;height:30px">${switchable.map((o) => `<option value="${o.id}" ${o.id === s.org?.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>` : '';
    // there is no client view to preview when the production has no client to show it to
    const preview = prod && access.canSeeInternal && MPH.hasClient(prod)
      ? `<button class="btn btn-sm tb-preview ${MPH.state.previewClient ? 'btn-primary' : 'btn-outline'}" data-act="preview-client" title="See exactly what your client sees">${ui.icon(MPH.state.previewClient ? 'eye-off' : 'eye')}<span>${MPH.state.previewClient ? t('Back to producer view') : t('Preview client view')}</span></button>` : '';
    // "Ask Saud" never explained itself without a hover; the tooltip now names what it is, and a first-visit
    // bubble (once per user, see assistantHintSeen above) says the same thing without requiring one.
    const assistantOn = MPH.assistant && MPH.assistant.enabled() && !(access && access.isClient);
    const assistantName = MPH.state.lang === 'ar' ? 'اسأل سعود' : 'Ask Saud';
    const assistantTip = `${assistantName} — ${t('AI production assistant')}`;
    const assistant = assistantOn ? `<span class="tb-assistant">
        ${/* Saud's own face, not a sparkle. A sparkle says "an AI" and could be
             any product's; the face is the thing you are about to talk to, and
             it carries his state — it claps while he is working behind a closed
             panel, and smiles when an answer is waiting. docs/js/saud-face.js.
             The label is width-capped in CSS so the swap to "Saud is working"
             cannot resize the top bar under the producer's cursor. */''}
        <button class="btn btn-sm btn-outline tb-saud" data-act="assistant" data-open="0" data-dot="0"
          title="${esc(assistantTip)}" aria-label="${esc(assistantTip)}">${MPH.saudFace
            ? MPH.saudFace({ size: 20 })
            : ui.icon('sparkles')}<span class="tb-saud-label" data-assistant-cue-label>${assistantName}</span></button>
        ${assistantHintSeen() ? '' : `<div class="assistant-hint" role="status" data-el="assistant-hint">
          <span>${esc(t('AI production assistant'))}</span>
          <button type="button" class="hint-x" data-act="dismiss-assistant-hint" aria-label="${esc(t('Dismiss'))}">${ui.icon('x')}</button>
        </div>`}
      </span>` : '';
    return `
      <header class="topbar ${prod ? 'in-prod' : ''}">
        <a class="topbar-logo" href="#${api.landing(s)}">${MPH.logo({ variant: 'mark', size: 32 })}</a>
        <div class="crumbs">${crumbs}</div>
        <span class="spacer"></span>
        ${right}${houseSwitch}${preview}
        ${assistant}
        ${ui.langToggle()}
      </header>`;
  }

  function prodHeader(r, prod, access) {
    const client = access.isClient || MPH.state.previewClient;
    const allowed = (id) => !client || CLIENT_MODULES.includes(id);
    const current = phaseOf(prod);
    const order = PHASES.map((p) => p.id);
    const visible = PHASES.map((ph) => ({ ...ph, tabs: ph.tabs.filter(([id]) => allowed(id)) })).filter((ph) => ph.tabs.length);
    // the phase whose steps show: the one you're in, else (Overview, Documents) the production's own
    const shown = visible.find((ph) => ph.tabs.some(([id]) => id === r.view)) || visible.find((ph) => ph.id === current) || visible[0];
    const stateOf = (ph) => order.indexOf(ph.id) < order.indexOf(current) ? 'done' : ph.id === current ? 'current' : 'next';
    const stateLabel = { done: 'Complete', current: 'In progress', next: 'Up next' };
    const num = (ph, i) => `<span class="phase-num ${stateOf(ph)}">${stateOf(ph) === 'done' ? ui.icon('check') : i + 1}</span>`;
    /* Each step carries where it stands, so the strip is a status board and not just a list of places. The map
       comes from Overview, which already works all of this out for its "Next up" card; until it has loaded once
       there are no dots, which is the right way for this to be missing. The title is the same sentence Overview
       shows, so hovering a tab answers "what is left here" without going there. */
    const ms = MPH.modStatus && MPH.modStatus.pid === prod.id ? MPH.modStatus : null;
    const dot = (id) => {
      const k = ms && ms.dots[id];
      if (!k) return '';
      return `<i class="step-dot ${k}" aria-hidden="true"></i>`;
    };
    const stepTitle = (id, label) => {
      const line = ms && ms.lines[id];
      return esc(line ? `${t(label)} — ${line}` : t(label));
    };
    const tab = ([id, label, icon, live]) => `<a href="#p.${prod.id}.${id}" class="${r.view === id ? 'active' : ''} ${live ? '' : 'soon'}" ${r.view === id ? 'aria-current="page"' : ''} title="${stepTitle(id, label)}"${live ? ` data-step="${id}" data-label="${esc(t(label))}"` : ''}>${ui.icon(icon)}${t(label)}${live ? `${dot(id)}` : `<span class="soon-tag">${t('Soon')}</span>`}</a>`;
    const here = r.view === 'overview' ? t('Overview') : r.view === 'docs' ? t('Documents') : t((shown.tabs.find(([id]) => id === r.view) || [])[1] || '');
    // groups keep their sequence as thin separators (the label is the tooltip)
    const groupsOf = (ph) => (ph.groups || [['', ph.tabs.map(([id]) => id)]])
      .map(([label, ids]) => [label, ph.tabs.filter(([id]) => ids.includes(id))]).filter(([, tabs]) => tabs.length);
    const steps = shown ? `<div class="pnav-steps" data-prod="${prod.id}">${groupsOf(shown).map(([label, tabs]) => `<div class="pnav-group" title="${esc(t(label))}">${tabs.map(tab).join('')}</div>`).join('')}</div>` : '';
    const menu = visible.map((ph, i) => {
      const first = ph.tabs.find((x) => x[3]) || ph.tabs[0];
      return `<div class="pm-phase ${ph.id === shown?.id ? 'on' : ''}">
        <a class="pm-head" href="#p.${prod.id}.${first[0]}">${num(ph, i)}<span class="grow"><span class="pm-name">${t(ph.label)}</span><span class="pm-state">${t(stateLabel[stateOf(ph)])}</span></span></a>
        <div class="pm-steps">${groupsOf(ph).map(([label, tabs]) => `${label ? `<span class="pm-group">${esc(t(label))}</span>` : ''}${tabs.map(tab).join('')}`).join('')}</div></div>`;
    }).join('');
    const si = visible.indexOf(shown);
    return `
      <nav class="pnav" style="--pc:${shown ? shown.color : 'var(--primary)'}" aria-label="${esc(t('Production'))}">
        <a href="#p.${prod.id}.overview" class="pnav-ov ${r.view === 'overview' ? 'active' : ''}" ${r.view === 'overview' ? 'aria-current="page"' : ''} title="${esc(t('Overview'))}">${ui.icon('layout-dashboard')}<span>${t('Overview')}</span></a>
        <details class="phase-pick">
          <summary aria-label="${esc(t('Choose a phase'))}">${shown ? num(shown, si) : ''}<span class="pp-name">${shown ? t(shown.label) : ''}</span><span class="pp-here">${esc(here)}</span>${ui.icon('chevron-down')}</summary>
          <div class="phase-menu">${menu}
            <a class="pm-docs ${r.view === 'docs' ? 'active' : ''}" href="#p.${prod.id}.docs">${ui.icon('folder-open')}${t('Documents')}</a></div>
        </details>
        ${steps}
      </nav>
      ${client ? `<div class="client-banner">${ui.icon('eye')}${access.isClient ? 'Client view' : 'Previewing the client view'}. Internal cost, margin, rates and crew detail are never sent to client accounts.</div>` : ''}`;
  }

  function soonPage(r, prod) {
    const ph = phaseForModule(r.view);
    const tab = ph && ph.tabs.find(([id]) => id === r.view);
    const label = tab ? tab[1] : r.view;
    return `<div class="page">${ui.empty('hammer', `${label} arrives in a later phase`, 'Phase 1 covers script, AI breakdown, shot list, stripboard, budget and bid, crew and call sheets. You can see how this screen will work in the click-through demo.',
      `<a class="btn btn-outline" href="${esc(cfg.demoUrl)}#p.desert-launch.${esc(r.view)}" target="_blank" rel="noopener">${ui.icon('external-link')}Open ${esc(label)} in the demo</a>`)}</div>`;
  }

  /* ------------------------------------------------------------ render */
  let renderSeq = 0;
  async function render() {
    const seq = ++renderSeq;
    const r = parse();
    document.documentElement.lang = MPH.state.lang;
    document.documentElement.dir = MPH.state.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = MPH.logo.TITLE;
    document.body.dataset.zone = 'production';

    if (!api.configured) {
      app.innerHTML = authShell(ui.empty('plug', 'Not connected yet', 'Add the Supabase project URL and publishable key to js/config.js.'));
      return icons();
    }
    if (!MPH.session) await api.loadSession();
    if (MPH.theme) MPH.theme.forUser(MPH.session && MPH.session.user ? MPH.session.user.id : null);
    if (seq !== renderSeq) return;

    // signed-out routes
    if (r.section === 'invite') {
      app.innerHTML = await inviteScreen(r.params[0]); iconsAndLinks(); return mountInvite(r.params[0]);
    }
    /* Public pages. A talent's profile and the marketplace are meant to be opened by somebody who has no
       Klaket account — that is the entire point of sending a klaket.ai/t/<handle> link, and talent_public and
       talent_search are granted to anon so they answer without one. Bouncing a visitor to sign-in would make a
       shareable profile unshareable. Everything else still goes to sign-in. */
    if (!MPH.session && PUBLIC_SECTIONS.includes(r.section)) {
      app.innerHTML = `<div class="pub-shell">
        <header class="pub-top">
          <a href="#marketplace" class="pub-logo" aria-label="Klaket">${MPH.logo({ variant: 'horizontal', size: 24 })}</a>
          <span class="row">${ui.langToggle()}<a class="btn btn-sm btn-primary" href="#login">${t('Sign in')}</a></span>
        </header>
        <div id="view"></div>
      </div>`;
      iconsAndLinks();
      return renderView(r, null, { canEdit: false, isClient: false, canSeeInternal: false }, seq);
    }
    if (!MPH.session) {
      const mode = r.section === 'signup' ? 'signup' : 'login';
      const next = ['login', 'signup'].includes(r.section) ? r.params.join('.') : encodeURIComponent(location.hash.replace(/^#/, ''));
      app.innerHTML = authScreen(mode, { next }); iconsAndLinks(); return mountAuth(mode, next);
    }
    if (['login', 'signup'].includes(r.section)) return go(r.params.length ? decodeURIComponent(r.params.join('.')) : api.landing(MPH.session));
    // onboarding: first sign-in (about you), a user with nowhere to work yet, or "new workspace" from Account
    const s0 = MPH.session;
    /* A talent belongs to no production house, so the gate below would trap them in a form for starting a
       company — a gaffer signing up is not founding one. Their own screen and the public ones fall through
       to the ordinary shell instead, which is drawn further down; returning early here would render into a
       #view that does not exist yet.
       Exempting only #me was not enough: a talent who clicked Marketplace in the rail, or opened a
       colleague's profile, was handed the same workspace form. */
    const OPEN_TO_ALL = ['me', ...PUBLIC_SECTIONS];
    /* "Has nowhere to work" was being read as "wants to start a company". For a
       freelancer those are different sentences, so the test is now api.needsWorkspace,
       which says no for an individual however many orgs they do not have. */
    if (!OPEN_TO_ALL.includes(r.section) &&
        (r.section === 'setup' || !s0.profile.onboarded_at || api.needsWorkspace(s0))) {
      const opts = { newWorkspace: r.section === 'setup' && !!s0.profile.onboarded_at };
      app.innerHTML = onboardingScreen(opts); iconsAndLinks(); return mountOnboarding(opts);
    }
    /* Home, Productions and Team are a production house's pages: Home is its
       dashboard, and the other two list rows an individual cannot have. #home is
       also where a bare /app, the rail logo and sign-in all point, so a freelancer
       reached one of them without ever choosing to.
       Account is deliberately NOT here — it is where Profile & password lives,
       and the gate above used to swallow it. */
    /* 'home' has left this list. It used to belong to a production house, and a
       freelancer landing on it got an empty copy of somebody else's dashboard.
       It is their own page now, so it stays. Productions and Team are still a
       house's, and still redirect. */
    if (!api.hasWorkspace(s0) && ['productions', 'team'].includes(r.section)) return go('me');

    // production context
    let prod = null, access = api.accessFor(null);
    if (r.section === 'p') {
      const cached = !prodFresh && prodCache && prodCache.id === r.productionId ? prodCache : null;
      prodFresh = false;
      if (cached) {
        prod = cached;
        // re-read in the background; redraw only if the production itself changed (title, dates, cover…)
        const before = snapshot(cached);
        loadProduction(cached.id).then((fresh) => {
          if (seq !== renderSeq || prodCache !== cached) return;
          if (!fresh) { prodCache = null; render(); return; }
          if (snapshot(fresh) !== before) { prodCache = fresh; render(); }
        }).catch(() => {});
      } else {
        try { prod = await loadProduction(r.productionId); } catch (ex) { prod = null; }
        if (seq !== renderSeq) return;
      }
      if (!prod) { MPH.toast('That production doesn’t exist or you don’t have access.', 'triangle-alert', 'error'); return go('productions'); }
      prodCache = prod;
      access = api.accessFor(prod);
      if (!access.canSeeInternal || !MPH.hasClient(prod)) MPH.state.previewClient = false;
    }

    /* ---- the shell is built once, not once per route --------------------
       This used to set app.innerHTML on every navigation, which threw away
       the rail, the topbar and the scroll container and built them again. The
       cost was visible: the active tab jumped rather than moved, any view
       whose data was not cached flashed a spinner because its container was
       brand new, and the content scroll position was lost every time.

       rail(), topbar() and prodHeader() were already separate functions
       returning their own strings — they were simply being concatenated at
       the end. So the split this needs is the split that already existed.

       The chrome is rebuilt only when the thing it describes changes: which
       production is open, or none. Everything else is an update in place. */
    /* The language belongs in this key. Without it, switching to Arabic redrew
       the view and the topbar but reused the rail, so its tabs stayed in the
       previous language until the next reload — the one part of the screen
       that had not changed, sitting beside a page that had. */
    const shellKey = (MPH.session.org && MPH.session.org.id || 'none') + '|'
      + (prod ? prod.id : 'none') + '|' + (MPH.state.lang || 'en');
    const haveShell = app.querySelector('.shell') && app.dataset.shellKey === shellKey;

    if (!haveShell) {
      app.dataset.shellKey = shellKey;
      app.innerHTML = `
        <div class="shell">
          ${rail(r)}
          <main class="main">
            <div class="chrome">
              ${topbar(r, prod, access)}
              ${prod ? prodHeader(r, prod, access) : ''}
            </div>
            <div class="content" id="content"><div id="view"></div></div>
          </main>
        </div>`;
    } else {
      /* Same shell: refresh only what the route changed. The rail keeps its
         elements so the indicator can move rather than reappear, and #content
         keeps its scroll box so a remembered position can be restored. */
      /* The rail is updated, not replaced. Replacing it with outerHTML threw
         away the indicator on every navigation, so it was a brand-new element
         already sitting at its destination — nothing left to travel. The
         links themselves only change when the session does, so per route
         there is nothing to rewrite but which one is current. */
      updateRail(r);
      const chrome = app.querySelector('.chrome');
      if (chrome) chrome.innerHTML = topbar(r, prod, access) + (prod ? prodHeader(r, prod, access) : '');
    }

    iconsAndLinks();
    fitSteps();
    placeRailIndicator();
    /* The top bar is rebuilt from a template on every render, so Saud's button
       comes back in its resting state. Only assistant.js knows whether a run is
       in flight behind a closed panel, so it repaints the button here rather
       than the bar guessing. */
    if (MPH.assistant && MPH.assistant.paintCue) MPH.assistant.paintCue();

    /* Remember where the route we are leaving was, then draw. */
    const here = location.hash || '#home';
    const content = app.querySelector('#content');
    if (content && scrollKey && scrollKey !== here) scrollAt.set(scrollKey, content.scrollTop);

    await renderView(r, prod, access, seq);
    if (seq !== renderSeq) return;

    const box = app.querySelector('#content');
    if (box) {
      /* A route seen before returns to its place; one seen for the first time
         starts at the top, which is what arriving somewhere new should do. */
      box.scrollTop = scrollAt.has(here) ? scrollAt.get(here) : 0;
    }
    scrollKey = here;
  }
  /* ---- the account menu -------------------------------------------------
     Everything people came to /app/account FOR, without going there. Sign out
     was 1,180px down that page on an 812px screen; switching workspace was a
     <select> in the topbar; theme was somewhere else again. One popover, and
     the page stays for the things that genuinely need a page.

     A popover on a wide screen and a bottom sheet on a phone, which is the
     same markup — only the CSS differs, because a menu anchored to a bottom
     bar on a 390px screen is a sheet whether it calls itself one or not. */
  function accountMenuHTML() {
    const s = MPH.session;
    const p = s.profile || {};
    const role = (s.org && !s.org.shell && s.orgs.find((o) => o.id === s.org.id) || {}).role;
    const item = (act, icon, label, extra = '') =>
      `<button type="button" role="menuitem" class="am-item" data-act="${act}"${extra}>${ui.icon(icon)}<span>${esc(label)}</span></button>`;

    /* Shell workspaces are left out: offering to switch into one would put the
       phantom house back in front of the person it was hidden from. */
    const realOrgs = s.orgs.filter((o) => !o.shell);
    const houses = realOrgs.length ? `
      <div class="am-sec" role="group" aria-label="${esc(t('Workspaces'))}">
        <p class="am-head">${t('Workspace')}</p>
        ${realOrgs.map((o) => `<button type="button" role="menuitemradio" class="am-item"
            aria-checked="${o.id === (s.org && s.org.id)}" data-act="pick-org" data-org="${esc(o.id)}">
            <span class="am-tick">${o.id === (s.org && s.org.id) ? ui.icon('check') : ''}</span>
            <span class="truncate">${esc(o.name)}</span></button>`).join('')}
        ${item('new-org', 'plus', t('Create another workspace'))}
      </div>` : `
      <div class="am-sec">
        ${item('new-org', 'plus', t('Create a workspace'))}
      </div>`;
    /* Someone with no workspace still needs a way to start one — they may be a
       freelancer who later sets up a company. This block only ever rendered when
       there was already an org, so "Create another workspace" was the only offer
       and it was shown to exactly the people who did not need it. */

    const theme = `
      <div class="am-sec" role="group" aria-label="${esc(t('Theme'))}">
        <p class="am-head">${t('Theme')}</p>
        <div class="am-seg">
          ${['light', 'dark', 'system'].map((c) => `<button type="button" role="menuitemradio"
              class="am-seg-btn ${MPH.theme.choice === c ? 'on' : ''}" aria-checked="${MPH.theme.choice === c}"
              data-act="set-theme" data-theme="${c}">${t(c[0].toUpperCase() + c.slice(1))}</button>`).join('')}
        </div>
      </div>`;

    return `
      <div class="am" id="account-menu" role="menu" aria-label="${esc(t('Account'))}">
        <div class="am-who">
          ${ui.av(p, 'md')}
          <div class="truncate">
            <b class="truncate" dir="auto">${esc(p.full_name || p.email || t('You'))}</b>
            <span class="small muted truncate">${esc(role ? t(role[0].toUpperCase() + role.slice(1)) : (p.email || ''))}</span>
          </div>
        </div>
        <div class="am-sec">
          ${item('go-account', 'user-round', t('Profile & password'))}
          ${item('go-me', 'id-card', t('My talent profile'))}
        </div>
        ${houses}
        ${theme}
        <div class="am-sec">
          ${item('shortcuts', 'keyboard', t('Keyboard shortcuts'), ' data-kbd="?"')}
        </div>
        <div class="am-sep" role="separator"></div>
        <div class="am-sec">
          <button type="button" role="menuitem" class="am-item am-danger" data-act="signout">
            ${ui.icon('log-out')}<span>${t('Sign out')}</span></button>
        </div>
      </div>`;
  }

  /* Beside the rail on a wide screen, above the bar on a phone. Measured from
     the opener rather than assumed, because the rail is a column on one and a
     row on the other. */
  function positionAccountMenu(btn) {
    const m = document.getElementById('account-menu');
    if (!m || !btn) return;
    const b = btn.getBoundingClientRect();
    const phone = innerWidth <= 760;
    if (phone) { m.style.removeProperty('--am-x'); m.style.removeProperty('--am-y'); return; }
    const rail = document.querySelector('.rail');
    const rr = rail ? rail.getBoundingClientRect() : b;
    const rtl = getComputedStyle(document.documentElement).direction === 'rtl';
    m.style.setProperty('--am-x', (rtl ? innerWidth - rr.left + 10 : rr.right + 10) + 'px');
    /* Bottom-aligned to the opener, then clamped so it never runs off the top. */
    const bottom = Math.max(10, innerHeight - b.bottom);
    m.style.setProperty('--am-y', bottom + 'px');
  }

  let menuOpen = false;
  function closeAccountMenu() {
    const m = document.getElementById('account-menu');
    if (m) m.remove();
    document.querySelectorAll('[data-act="avatar-menu"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    document.documentElement.classList.remove('am-on');
    menuOpen = false;
  }
  function openAccountMenu(btn) {
    if (menuOpen) { closeAccountMenu(); return; }
    /* Appended to <body>, not to the rail. The rail is overflow:auto — it has
       to scroll when a short phone cannot show every tab — and an absolutely
       positioned child of a scroll container is clipped by it. The menu was
       in the DOM and invisible, which is the most confusing way for this to
       fail. Positioned against the viewport instead. */
    document.body.insertAdjacentHTML('beforeend', accountMenuHTML());
    positionAccountMenu(btn);
    btn.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('am-on');
    menuOpen = true;
    icons();
    /* Focus the first item, so the keyboard is usable from the moment it
       opens rather than after a tab press nobody thinks to make. */
    const first = document.querySelector('#account-menu .am-item, #account-menu [role^="menuitem"]');
    if (first) first.focus({ preventScroll: true });
  }
  /* Esc, outside click and any route change. A menu that survives navigation
     is a menu describing a page you have left. */
  document.addEventListener('keydown', (e) => {
    if (!menuOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      const opener = document.querySelector('[data-act="avatar-menu"]');
      closeAccountMenu();
      if (opener) opener.focus({ preventScroll: true });
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...document.querySelectorAll('#account-menu [role^="menuitem"], #account-menu .am-seg-btn')];
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next].focus({ preventScroll: true });
  });
  document.addEventListener('pointerdown', (e) => {
    if (!menuOpen) return;
    /* Not every event target is an Element — a pointerdown can land on the
       document or a text node, and closest() does not exist there. Without
       this the handler throws instead of closing, which leaves the menu open
       and swallows the error. */
    const t = e.target instanceof Element ? e.target : null;
    if (t && (t.closest('#account-menu') || t.closest('[data-act="avatar-menu"]'))) return;
    closeAccountMenu();
  }, true);
  addEventListener('hashchange', () => { if (menuOpen) closeAccountMenu(); });

  /* Which tab is current, written onto the rail that is already there. */
  function updateRail(r) {
    const rail = document.querySelector('.rail');
    if (!rail) return;
    const active = r.section === 'p' ? 'productions' : r.section;
    rail.querySelectorAll('[data-tab]').forEach((a) => {
      /* data-tab, not href: iconsAndLinks() rewrites every href to a clean
         path, so #productions becomes /app/productions and home becomes /app
         — which the logo also points at. The href is a destination, not an
         identity. */
      const mine = a.dataset.tab === 'marketplace'
        ? r.view === 'marketplace'
        : a.dataset.tab === active;
      a.classList.toggle('active', mine);
      if (mine) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  /* ---- the moving indicator ---------------------------------------------
     Measured, not guessed: the rail is a column on desktop and a row on a
     phone, and the tabs are not a fixed size in either. The first placement
     is instant, because a transition from 0,0 would fly it in from the corner
     on first paint. */
  let indPlaced = false;
  function placeRailIndicator() {
    const rail = document.querySelector('.rail');
    const ind = rail && rail.querySelector('.rail-ind');
    if (!ind) return;
    const on = rail.querySelector('.active[data-tab], a.active[data-tab]');
    if (!on) { ind.dataset.on = '0'; return; }
    const r = on.getBoundingClientRect();
    const box = rail.getBoundingClientRect();
    /* inset-inline-start, so the offset is from the correct edge in Arabic. */
    const rtl = getComputedStyle(rail).direction === 'rtl';
    ind.dataset.first = indPlaced ? '0' : '1';
    ind.style.setProperty('--ind-x', (rtl ? box.right - r.right : r.left - box.left) + 'px');
    ind.style.setProperty('--ind-y', (r.top - box.top) + 'px');
    ind.style.setProperty('--ind-w', r.width + 'px');
    ind.style.setProperty('--ind-h', r.height + 'px');
    ind.dataset.on = '1';
    if (!indPlaced) { requestAnimationFrame(() => { ind.dataset.first = '0'; }); indPlaced = true; }
  }
  /* The rail flips axis at 760px, so a resize moves the target. */
  addEventListener('resize', () => placeRailIndicator(), { passive: true });

  MPH.render = render;

  /* the step row scrolls when a phase has more steps than fit: show the current one, and fade the edge that has more.
     The scroll listener dies with the row, but the window one does not: fitSteps runs on every render, so binding
     resize here left one listener per navigation, each measuring a row that had already been thrown away. The
     window is listened to once, and points at whichever row is current. */
  /* Overview is where the per-step status is worked out, and on a fresh load it finishes after the strip has
     already been drawn. Rather than redraw the whole chrome for six pixels, it calls this and the dots arrive. */
  MPH.paintStepDots = () => {
    const row = document.querySelector('.pnav-steps');
    const ms = MPH.modStatus;
    if (!row || !ms || ms.pid !== row.dataset.prod) return;
    row.querySelectorAll('a[data-step]').forEach((a) => {
      const id = a.dataset.step, kind = ms.dots[id] || '';
      let d = a.querySelector('.step-dot');
      if (!kind) { if (d) d.remove(); } else {
        if (!d) { d = document.createElement('i'); d.setAttribute('aria-hidden', 'true'); a.appendChild(d); }
        d.className = `step-dot ${kind}`;
      }
      if (ms.lines[id]) a.title = `${a.dataset.label} — ${ms.lines[id]}`;
    });
  };

  let markSteps = null;
  window.addEventListener('resize', () => { if (markSteps) markSteps(); }, { passive: true });
  function fitSteps() {
    const row = document.querySelector('.pnav-steps');
    markSteps = null;
    if (!row) return;
    const on = row.querySelector('a.active');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const mark = () => {
      const x = Math.abs(row.scrollLeft), room = row.scrollWidth - row.clientWidth;
      row.classList.toggle('more-start', x > 4);
      row.classList.toggle('more-end', room - x > 4);
    };
    markSteps = mark;
    mark();
    row.addEventListener('scroll', mark, { passive: true });
  }

  let viewSeq = 0;
  let lastWhere = '';
  /* after drawing from the cache: re-read, store, and redraw if the data changed and the screen is still untouched */
  function revalidate(r, prod, access, seq, mySeq, root, view, ctx, key, hit) {
    let touched = false;
    const touch = () => { touched = true; };
    ['pointerdown', 'keydown', 'input', 'dragstart'].forEach((ev) => root.addEventListener(ev, touch, { capture: true, once: true }));
    Promise.resolve().then(() => view.load(ctx)).then((fresh) => {
      if (seq !== renderSeq || mySeq !== viewSeq || !root.isConnected) return; // something newer has drawn since
      if (!cacheable(r, fresh)) { viewCache.delete(key); return; }
      const json = snapshot(fresh);
      remember(key, fresh);
      if (json !== null && json === hit.json) return;
      const ae = document.activeElement;
      const typing = ae && root.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
      if (touched || typing || !document.getElementById('overlay').hidden) return;
      const content = document.getElementById('content');
      const top = content ? content.scrollTop : 0, wtop = window.scrollY;
      renderView(r, prod, access, seq, { data: fresh }).then(() => {
        if (content && content.isConnected) content.scrollTop = top;
        window.scrollTo(0, wtop);
      });
    }).catch(() => { /* keep showing the cached copy */ });
  }

  async function renderView(r, prod, access, seq = renderSeq, opts = {}) {
    const old = document.getElementById('view');
    if (!old) return;
    const root = document.createElement('div');
    root.id = 'view';
    old.replaceWith(root);
    const mySeq = ++viewSeq;

    const clientish = access.isClient || MPH.state.previewClient;
    if (prod && clientish && !CLIENT_MODULES.includes(r.view)) {
      root.innerHTML = `<div class="page">${ui.empty('lock', 'Not shared with clients', 'This module holds internal production detail.')}</div>`; return icons();
    }
    if (prod && !isLive(r.view)) { root.innerHTML = soonPage(r, prod); return icons(); }

    /* Home is two different pages. For a production house it is the dashboard
       of its productions; for a freelancer it is their own call sheet, their
       requests and their dates — the same word meaning the only thing it can
       usefully mean to each. Resolved here rather than branched inside
       home.js, so neither page carries the other's data loading. */
    const viewName = (r.view === 'home' && !api.hasWorkspace(MPH.session) && MPH.views['talent-home'])
      ? 'talent-home' : r.view;
    const view = MPH.views[viewName];
    if (!view) { root.innerHTML = `<div class="page">${ui.empty('compass', 'Page not found', '', '<a class="btn btn-outline" href="#home">Go home</a>')}</div>`; return icons(); }

    const ctx = {
      route: r, params: r.params, production: prod, ...access,
      isClient: clientish, // client screens render for real clients and for producer preview
      realClient: access.isClient,
      go, reload: () => renderView(r, prod, access, renderSeq, { fresh: true }),
      refreshAll: () => { prodFresh = true; return render(); },
      toast: MPH.toast, toastError: MPH.toastError, modal: MPH.modal, drawer: MPH.drawer, closeOverlay, frame: MPH.frame,
      t, T: MPH.T, plural: MPH.plural, ui, esc, api, sb: MPH.sb, state: MPH.state, session: MPH.session,
    };
    const key = cacheKey(r, prod, clientish);
    /* while an AI agent works: re-read quietly and redraw only when the data changed (no loading flash) */
    let shown = null;
    ctx.poll = async () => {
      const fresh = await view.load(ctx);
      if (seq !== renderSeq || mySeq !== viewSeq || !root.isConnected || snapshot(fresh) === shown) return;
      const content = document.getElementById('content'), top = content ? content.scrollTop : 0;
      await renderView(r, prod, access, seq, { data: fresh });
      if (content && content.isConnected) content.scrollTop = top;
    };
    // a new screen (not a redraw of the same one) gets the entrance motion
    const where = `${r.productionId || r.section}.${r.view}`;
    const entered = where !== lastWhere;
    lastWhere = where;
    const draw = async (data) => {
      shown = view.load ? snapshot(data) : null;
      root.innerHTML = view.render(ctx, data);
      icons(root);
      MPH.routes.cleanLinks(root);          // views write href="#..."; the address bar shows the clean path
      if (view.mount) await view.mount(root, ctx, data);
      icons(root);
      MPH.routes.cleanLinks(root);          // again: mount may have drawn more
      document.dispatchEvent(new CustomEvent('mph:view', { detail: { root, ctx, data, view: r.view, fresh: entered } }));
    };
    try {
      let data;
      if (opts.data !== undefined) { await draw(opts.data); return; } // a background re-read found newer data
      const hit = view.load && !opts.fresh && viewCache.get(key);
      if (hit && Date.now() - hit.at < VIEW_TTL) {
        await draw(hit.data);
        revalidate(r, prod, access, seq, mySeq, root, view, ctx, key, hit);
        return;
      }
      if (view.load) {
        root.innerHTML = ui.loading(); icons(root);
        data = await view.load(ctx);
        if (seq !== renderSeq || !root.isConnected) return;
        if (cacheable(r, data)) remember(key, data); else viewCache.delete(key);
      }
      await draw(data);
    } catch (err) {
      console.error(err);
      root.innerHTML = `<div class="page">${ui.errorBox(err.message || String(err))}<div><button class="btn btn-outline btn-sm" data-act="retry">Try again</button></div></div>`;
      icons();
      root.querySelector('[data-act=retry]').addEventListener('click', () => renderView(r, prod, access));
    }
  }

  /* ------------------------------------------------------------ global actions */
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const a = el.dataset.act;
    if (a === 'dismiss-assistant-hint') { dismissAssistantHint(); el.closest('.assistant-hint')?.remove(); return; }
    if (a === 'assistant') {
      dismissAssistantHint(); // opening it answers the question the hint was asking
      document.querySelectorAll('.assistant-hint').forEach((n) => n.remove());
      MPH.assistant.toggle();
      return;
    }
    if (a === 'set-lang') { if (MPH.setLang(el.dataset.lang)) render(); return; }
    if (a === 'preview-client') {
      MPH.state.previewClient = !MPH.state.previewClient;
      const r = parse();
      if (MPH.state.previewClient && r.section === 'p' && !CLIENT_MODULES.includes(r.view)) go(`p.${r.productionId}.overview`); else render();
      MPH.toast(MPH.state.previewClient ? 'Showing what your client sees' : 'Back to producer view', 'eye');
    } else if (a === 'avatar-menu') { openAccountMenu(el); }
    else if (a === 'go-account') { closeAccountMenu(); go('account'); }
    else if (a === 'go-me') { closeAccountMenu(); go('me'); }
    else if (a === 'new-org') { closeAccountMenu(); go('setup'); }
    else if (a === 'shortcuts') { closeAccountMenu(); MPH.toast(t('Keyboard shortcuts are coming next.'), 'keyboard'); }
    else if (a === 'set-theme') {
      MPH.theme.set(el.dataset.theme);
      /* Repaint in place rather than closing: changing theme is something
         people try two or three times to compare, and a menu that shuts after
         each attempt makes comparing them a chore. */
      const m = document.getElementById('account-menu');
      if (m) {
        m.outerHTML = accountMenuHTML();
        icons();
        const again = document.querySelector('#account-menu [data-theme="' + el.dataset.theme + '"]');
        if (again) again.focus({ preventScroll: true });
      }
    }
    else if (a === 'pick-org') {
      const id = el.dataset.org;
      closeAccountMenu();
      if (id && id !== (MPH.session.org && MPH.session.org.id)) {
        MPH.state.orgId = id; MPH.saveState(); MPH.clearCache();
        await api.loadSession(); go('home');
      }
    }
    else if (a === 'signout') { closeAccountMenu(); await api.signOut(); MPH.session = null; MPH.clearCache(); go('login'); }
  });
  document.addEventListener('change', async (e) => {
    if (e.target.id === 'org-switch') { MPH.state.orgId = e.target.value; MPH.saveState(); MPH.clearCache(); await api.loadSession(); go('home'); }
  });

  if (MPH.sb) {
    MPH.sb.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { MPH.session = null; MPH.clearCache(); render(); }
      if (event === 'PASSWORD_RECOVERY') go('account');
    });
  }
  window.addEventListener('hashchange', render);
  render();
})();
