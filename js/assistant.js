/* MPH.assistant: Saud, Klaket's assistant, in a side panel. It's an agent-native app (agent/) shown in an iframe.
     open    signs the user in to the assistant with their Klaket session (POST <agentUrl>/api/mph/session, which
             checks the token with Supabase and sets the assistant's own cookie), then loads its chat.
     bridge  agent-native's browser-session bridge (js/vendor/agent-native-host.js): this page registers itself with
             the assistant's server, so the agent can read where the user is (production, tab) and ask this page to
             navigate or refresh. It runs here, not in the iframe, so it keeps working while the panel is closed.
   Hidden unless MPH_CONFIG.agentUrl is set; on localhost it also needs ?db=local, since the local assistant talks to
   the local Supabase stack. */
(function () {
  const cfg = window.MPH_CONFIG || {};
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const enabled = () => !!cfg.agentUrl && !!window.AgentNativeHost && (!local || !!cfg.localDb) && !!MPH.session;
  let panel = null, frame = null, bridge = null, signedInAs = null, builtLang = null;

  /* The panel's width (issue 8: "~380px default", resizable). Clamped so a drag can't make it useless
     (too narrow to read) or swallow the page (too wide), and remembered per browser like theme.js keeps
     the theme — the assistant isn't tied to one Klaket account, so this is keyed like assistantHintKey
     below, not per-user. */
  const WIDTH_KEY = 'klaket.assistantWidth', WIDTH_DEFAULT = 380, WIDTH_MIN = 320, WIDTH_MAX = 640;
  const clampWidth = (px) => Math.min(WIDTH_MAX, Math.max(WIDTH_MIN, px));
  const applyWidth = (px) => document.documentElement.style.setProperty('--assistant-w', `${clampWidth(px)}px`);
  const setWidth = (px) => {
    const w = clampWidth(px);
    applyWidth(w);
    try { localStorage.setItem(WIDTH_KEY, String(w)); } catch (e) { /* storage off */ }
  };
  const savedWidth = () => {
    try { const n = parseFloat(localStorage.getItem(WIDTH_KEY)); return Number.isFinite(n) ? n : WIDTH_DEFAULT; } catch (e) { return WIDTH_DEFAULT; }
  };

  const tabId = (() => { try { return sessionStorage.getItem('mph.assistant.tab') || (sessionStorage.setItem('mph.assistant.tab', crypto.randomUUID()), sessionStorage.getItem('mph.assistant.tab')); } catch (e) { return crypto.randomUUID(); } })();

  /* One mint at a time, and only one per signed-in user.
     --------------------------------------------------------------------------
     Opening the panel used to cost about 3.3 seconds on production, and the
     largest single piece of that was this call: open() awaits it BEFORE the
     iframe exists, so for ~1.6s there is nothing on screen to load while the
     session is minted. The ordering is load-bearing and stays — the sidecar
     reads the cookie when it serves /chat, and an iframe that boots before the
     cookie exists renders signed out and has to reload, which is worse.

     So the mint moves earlier instead. warmSession() runs it when the pointer
     reaches the button, which is a few hundred milliseconds before the click
     on a real hand, and open() then finds the work already done. The promise is
     shared rather than the call repeated: a hover followed quickly by a click
     must not post twice. */
  let signInFlight = null;

  function warmSession() {
    const me = MPH.session && MPH.session.user && MPH.session.user.id;
    if (!enabled() || !me || signedInAs === me || signInFlight) return;
    /* Failure is silent here on purpose. This is speculative work for a click
       that may never come; the click itself reports its own errors. */
    signIn().catch(() => {});
  }

  /* Hover only buys what the hand gives — about 300 to 800ms of pointer travel
     against a mint that takes closer to 1.8s. For someone who has opened Saud
     before, the click is near-certain, so the mint runs while the page is idle
     and the whole wait disappears. For everyone else nothing is sent: a request
     per page load on behalf of people who never open the panel is exactly the
     kind of traffic that put this site over its usage limit once already. */
  const USED_KEY = 'klaket.saud.opened';
  function rememberOpened() { try { localStorage.setItem(USED_KEY, '1'); } catch (e) { /* private mode */ } }
  function hasOpenedBefore() { try { return localStorage.getItem(USED_KEY) === '1'; } catch (e) { return false; } }

  /* Waits for the session rather than firing once into the void. This module is
     evaluated while the page is still parsing, long before Klaket has restored
     who is signed in — the first attempt always found no user and gave up, and
     onAuthStateChange did not bring it back. So it retries on a short leash:
     a few seconds of one-second checks, then it stops and leaves the warm to
     the pointer. Costs nothing once the conditions are met, and never becomes
     a timer that outlives the question it was asking. */
  let warmTries = 0;
  function warmIfReturning() {
    if (!hasOpenedBefore()) return;
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
    idle(() => {
      const me = MPH.session && MPH.session.user && MPH.session.user.id;
      if (enabled() && me) { warmSession(); return; }
      if (++warmTries > 8) return;
      setTimeout(warmIfReturning, 1000);
    });
  }

  async function signIn() {
    const me = MPH.session && MPH.session.user && MPH.session.user.id;
    if (signedInAs && signedInAs === me) return;
    if (signInFlight) return signInFlight;
    signInFlight = mintSession().finally(() => { signInFlight = null; });
    return signInFlight;
  }

  async function mintSession() {
    const { data } = await MPH.sb.auth.getSession();
    const token = data && data.session && data.session.access_token;
    if (!token) throw new Error('Sign in to Klaket first.');
    const res = await fetch(`${cfg.agentUrl}/api/mph/session`, {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ access_token: token }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || `The assistant didn't accept the sign-in (${res.status}).`);
    signedInAs = data.session.user.id;
  }

  // what the assistant sees about this page
  function context() {
    const r = MPH.route();
    const s = MPH.session || {};
    const prod = r.section === 'p' ? { type: 'production', id: r.productionId, name: prodTitle() || undefined } : undefined;
    return {
      url: location.href,
      title: document.title,
      route: { name: r.section === 'p' ? `production.${r.view}` : r.section, pathname: location.hash.replace(/^#/, ''), params: r.section === 'p' ? { productionId: r.productionId, tab: r.view } : {} },
      resource: prod,
      user: s.user ? { id: s.user.id, email: s.user.email, name: (s.profile && s.profile.full_name) || undefined } : undefined,
      organization: s.org ? { id: s.org.id, name: s.org.name } : undefined,
      data: { app: 'Klaket', tabs: ['overview', 'brief', 'concepts', 'script', 'treatment'], hashFormat: 'p.<production id>.<tab>' },
    };
  }

  const goTo = (payload) => {
    const p = payload || {};
    const hash = p.hash || (p.productionId ? `p.${p.productionId}.${p.tab || 'overview'}` : p.path);
    if (!hash) throw new Error('Say where to go: { hash: "p.<production id>.<tab>" }');
    MPH.go(String(hash).replace(/^#/, ''));
    return { ok: true, hash };
  };

  /* The other direction: Saud's answers carry deep links into Klaket, and
     inside the panel clicking one used to open a whole new browser tab — the
     producer lost both the page they were on and the conversation that sent
     them there. The assistant app now hands those clicks up instead of
     following them (agent/app/lib/embedded.ts), and this routes the app in
     place with the panel and the chat still open.

     Only messages from the assistant's own origin are listened to, and the
     payload goes through goTo(), which is the same validation every command
     from the bridge already passes. */
  addEventListener('message', (e) => {
    if (!cfg.agentUrl || e.origin !== new URL(cfg.agentUrl, location.href).origin) return;
    const d = e.data;
    if (!d || typeof d !== 'object') return;
    /* The panel saying it has mounted and is listening. Pushing the theme and
       the language on the iframe's `load` is too early — that fires while the
       assistant's bundle is still booting, so the first push lands on a window
       with nothing on it, which is how the panel ended up Arabic in its header
       and English in its chat. This is the push that actually arrives. */
    if (d.type === 'klaket-panel-ready') { pushTheme(); pushLang(); return; }
    /* Whether a run is in flight. Only the panel can know — the signal lives in
       the thread, inside the frame — and only this side can draw it, because the
       header is Klaket's chrome. One boolean crosses; nothing about the turn. */
    if (d.type === 'klaket-panel-state') { setPanelState(d); return; }
    if (d.type !== 'klaket-open') return;
    try { goTo({ hash: d.hash }); } catch (err) { /* not a route this app has */ }
  });

  function startBridge() {
    if (bridge) bridge.stop();
    bridge = window.AgentNativeHost.createAgentNativeBrowserSessionBridge({
      endpoint: `${cfg.agentUrl}/_agent-native/browser-sessions`, // sent with the assistant's cookie (credentials: include)
      session: { id: tabId, label: 'Klaket' },
      label: 'Klaket',
      getContext: context,
      commands: {
        navigate: (req) => goTo(req.payload),
        openResource: (req) => goTo(req.payload),
        'open-resource': (req) => goTo(req.payload),
        refreshData: () => MPH.refresh(),
        'refresh-data': () => MPH.refresh(),
      },
      // live actions on this tab (the assistant runs them with run-browser-session-action)
      actions: [{
        name: 'open-production-tab',
        description: 'Show the user a production in Klaket: tab is overview, brief, concepts (ideas), script or treatment.',
        schema: { type: 'object', properties: { production_id: { type: 'string' }, tab: { type: 'string', enum: ['overview', 'brief', 'concepts', 'script', 'treatment'] } }, required: ['production_id'] },
        run: ({ production_id, tab }) => goTo({ productionId: production_id, tab }),
      }],
    }).start();
  }

  const T = (en, ar) => (MPH.T ? MPH.T(en, ar) : en);
  const icon = (n, fallback) => (MPH.ui ? MPH.ui.icon(n) : (fallback || ''));

  /* ---- what Saud is reading -------------------------------------------
     The panel sits beside a production and the assistant is given that
     production as context, so the one thing the header has to say that the
     chat inside it cannot is which one. Without it the panel is a chat box
     that happens to be open, and a producer with four productions in four
     tabs has no way to tell whether the answer they are reading is about this
     one. The tab is in there too, because "overview" and "brief" are different
     questions about the same production.

     Read from the route on every view, not captured when the panel opened:
     the whole point of the redesign is that Saud routes the app in place while
     the conversation stays up, so the line has to follow that move. */
  /* The title as the top bar is already showing it, rather than a second read
     of the production row: it is on screen, it is the name the producer just
     clicked, and it is translated and truncated the same way. `.crumbs .here`
     was the first selector here and in context() above, and it is the wrong
     one — `.here` is the sub-page label (Cast, Shot List) and app.js leaves it
     out entirely on a production's own tabs, so both read undefined on exactly
     the screens the assistant is opened from. */
  const prodTitle = () => {
    const el = document.querySelector('.crumbs .tb-title');
    return (el && el.textContent.trim()) || '';
  };

  function reading() {
    const r = MPH.route ? MPH.route() : null;
    if (!r || r.section !== 'p') return null;
    const tab = r.view ? (MPH.t ? MPH.t(r.view[0].toUpperCase() + r.view.slice(1)) : r.view) : '';
    const code = document.querySelector('.crumbs .tb-meta .mono');
    /* The same thumbnail the top bar is showing, lifted rather than rebuilt:
       ui.prodThumb needs the production row and this runs from the DOM, and a
       second generated swatch would be a different colour from the one three
       centimetres to the left. */
    const thumb = document.querySelector('.crumbs .tb-prod .prod-thumb');
    return {
      name: prodTitle(),
      tab,
      id: r.productionId,
      code: (code && code.textContent.trim()) || '',
      thumb: thumb ? thumb.cloneNode(true) : null,
    };
  }

  /* The header is the only header (issue 9). The assistant app's own bar and
     thread rail are hidden while it is framed (agent/app/lib/embedded.ts), so
     History and New chat have to live here and be carried out in there — they
     go down the same postMessage channel rather than reloading the iframe,
     which would throw away the conversation to open a list of conversations. */
  function tell(command, extra) {
    if (!frame || !frame.contentWindow) return;
    try {
      frame.contentWindow.postMessage(Object.assign({ type: 'klaket-panel-command', command }, extra || {}), cfg.agentUrl);
    } catch (e) { /* closed or still loading */ }
  }

  /* Klaket's EN/عربي switch is the only language control a producer sees, and
     the panel is part of the same screen: an Arabic page with an English chat
     reading left-to-right down its edge is one app in two languages. The
     assistant is a separate origin so the two cannot share the setting, which
     is the same bind pushTheme() is in and this is the same answer. */
  function pushLang() {
    tell('locale', { locale: (MPH.state && MPH.state.lang) === 'ar' ? 'ar-SA' : 'en-US' });
  }

  /* Set from the panel, read by paintReading and by the top-bar button. Module
     scope rather than DOM attributes because the header is rebuilt from a
     template on every language switch, and flags written onto the old markup
     would not survive it.

     `outcome` is what the last finished run did, which is not the same as "not
     working": a cancelled run and a failed one both end with working false, and
     the button promises an answer only for "answered". */
  let working = false;
  let outcome = null;
  let counts = { tasks: 0, sources: 0 };

  function setPanelState(next) {
    const w = next.working === true;
    const o = next.outcome === 'answered' || next.outcome === 'failed' || next.outcome === 'stopped'
      ? next.outcome : null;
    const t = Number(next.tasks) > 0 ? Number(next.tasks) : 0;
    const sc = Number(next.sources) > 0 ? Number(next.sources) : 0;
    const changed = w !== working || o !== outcome || t !== counts.tasks || sc !== counts.sources;
    if (!changed) return;
    /* A finished answer is only news while the panel is shut. Opening it is how
       the news is consumed, so the flag is cleared there (see open()) and the
       button goes quiet without anyone having to dismiss it. */
    if (w && !working) seenAnswer = false;
    working = w; outcome = o; counts = { tasks: t, sources: sc };
    paintReading();
    paintCue();
  }

  /* Whether the producer has already been shown the finished answer. */
  let seenAnswer = true;

  /* The Slate header's live parts: the status line under the name, the two slate
     fields, the tab counts and the clapper strip. All of it is repainted rather
     than rebuilt, so a run starting does not throw away the header's markup. */
  function paintReading() {
    if (!panel) return;
    const r = reading();

    /* The status line, under the name, in the slot Marsad fills with "working".
       Always present so the header does not change height when a run starts —
       a header that grows a line mid-answer pushes the conversation down. */
    const st = panel.querySelector('[data-assistant-status]');
    if (st) {
      st.textContent = '';
      if (working) {
        const w = document.createElement('span');
        w.className = 'assistant-working';
        w.textContent = T('Working', 'يعمل');
        st.appendChild(w);
      } else if (outcome === 'failed') {
        st.textContent = T("Couldn't finish", 'لم يكتمل');
      } else {
        st.textContent = T('Ready', 'جاهز');
      }
    }

    /* Production and Page, each in its own field. They replace the single chip
       that used to carry both and a tab name besides: at 380px that read
       "Desert Drive · NF-2611 ·" and stopped, which told you the production and
       then lied about the rest by trailing off. Two fields each get their own
       ellipsis, and the full text on hover. */
    const slots = panel.querySelector('[data-assistant-slots]');
    if (slots) {
      const has = !!(r && r.name);
      slots.hidden = !has;
      if (has) {
        const prod = [r.name, r.code].filter(Boolean).join(' · ');
        const page = r.tab || '';
        const set = (sel, text) => {
          const el = slots.querySelector(sel);
          if (!el) return;
          el.textContent = text || '—';
          /* The title is the whole point of the ellipsis: a cut name with no way
             to read it is worse than no name. */
          if (text) el.title = text; else el.removeAttribute('title');
        };
        set('[data-assistant-slot="production"]', prod);
        set('[data-assistant-slot="page"]', page);
      }
    }

    /* The strip claps only while he works. It is the one piece of chrome that is
       pure decoration, so it is also the first thing dropped on a short screen. */
    const clap = panel.querySelector('[data-assistant-clap]');
    if (clap) clap.dataset.working = working ? '1' : '0';

    paintFaces();
    paintCounts();
  }

  /* Every face in Klaket's own chrome — the top-bar button and the panel header
     — reads the same run state. Set together so they can never disagree. */
  function paintFaces() {
    const mood = working ? 'working'
      : outcome === 'failed' ? 'error'
      : outcome === 'answered' && (!panel || panel.hidden) ? 'done'
      : 'ready';
    document.querySelectorAll('.tb-assistant .sf, .assistant-head .sf').forEach((el) => {
      el.dataset.mood = mood;
    });
  }

  /* The top-bar button. It is the only part of Saud visible when the panel is
     shut, so it is the only place that can say a run is still going or that an
     answer is waiting — and it has to do that without resizing the top bar
     under the producer's cursor, which is why the label is width-capped and
     the text swaps inside it rather than growing it. */
  function cueState() {
    const open = !!(panel && !panel.hidden);
    if (open) return { label: null, mood: working ? 'working' : 'ready', open: true, dot: false };
    if (working) return { label: T('Saud is working', 'سعود يشتغل'), mood: 'working', open: false, dot: false };
    /* Only "answered". A stopped or failed run also ends with working false, and
       sending someone to read an answer that was never written is worse than
       saying nothing — those get the quiet resting button. */
    if (outcome === 'answered' && !seenAnswer) {
      return { label: T('Answer ready', 'الجواب جاهز'), mood: 'done', open: false, dot: true };
    }
    return { label: null, mood: 'ready', open: false, dot: false };
  }

  function paintCue() {
    const btn = document.querySelector('[data-act="assistant"]');
    if (!btn) return;
    const st = cueState();
    btn.dataset.open = st.open ? '1' : '0';
    btn.dataset.dot = st.dot ? '1' : '0';
    const face = btn.querySelector('.sf');
    if (face) {
      face.dataset.mood = st.mood;
      /* On the teal fill the face inverts, and only the thing painting the teal
         knows that has happened. */
      if (st.open) face.dataset.on = 'teal'; else face.removeAttribute('data-on');
    }
    const label = btn.querySelector('[data-assistant-cue-label]');
    if (label) label.textContent = st.label || defaultCueLabel();
    /* The accessible name always carries the full sentence, including on phones
       where the label itself is hidden and only the face is drawn. */
    const name = st.label ? `${st.label} — ${defaultCueLabel()}` : cueTip();
    btn.setAttribute('aria-label', name);
    btn.setAttribute('title', name);
  }

  function defaultCueLabel() { return T('Ask Saud', 'اسأل سعود'); }
  function cueTip() {
    const what = (MPH.t ? MPH.t('AI production assistant') : 'AI production assistant');
    return `${defaultCueLabel()} — ${what}`;
  }

  function paintCounts() {
    if (!panel) return;
    const set = (tab, n) => {
      const el = panel.querySelector(`[data-assistant-tab="${tab}"] .assistant-tab-n`);
      if (!el) return;
      /* No zero. A count of nothing is the empty state's job to explain, and a
         "0" beside a tab reads as a number someone should act on. */
      el.textContent = n > 0 ? String(n) : '';
      el.hidden = !(n > 0);
    };
    set('tasks', counts.tasks);
    set('sources', counts.sources);
  }

  function headHTML() {
    const tabs = [
      ['chat', T('Chat', 'المحادثة')],
      ['tasks', T('Tasks', 'المهام')],
      ['sources', T('Sources', 'المصادر')],
    ];
    return `
      <div class="assistant-head">
        ${/* The clapper strip. Cream and teal on a slant, the stripes off a real
             clapperboard; it tilts on the same 1.15s beat as Saud's own clap
             while he is working, and is still otherwise. Decorative, and the
             first thing dropped when the screen is too short for all of this. */''}
        <div class="assistant-clap" data-assistant-clap data-working="0" aria-hidden="true"></div>
        <div class="assistant-head-row">
          ${/* Saud's face, not Klaket's mark. The mark belongs to the product;
               this panel is one assistant inside it, and the thing you are
               talking to should be the thing you see. 36px per the brief. */''}
          <span class="assistant-mark">${MPH.saudFace
            ? MPH.saudFace({ size: 36, mood: 'ready' })
            : icon('sparkles')}</span>
          <span class="assistant-id">
            <b class="assistant-name">${T('Saud', 'سعود')}</b>
            <span class="assistant-status small" data-assistant-status></span>
          </span>
          <span class="spacer"></span>
          <button class="assistant-ib" data-assistant-history title="${T('Your chats', 'محادثاتك')}" aria-label="${T('Your chats', 'محادثاتك')}">${icon('history', '☰')}</button>
          <button class="assistant-ib" data-assistant-new title="${T('New chat', 'محادثة جديدة')}" aria-label="${T('New chat', 'محادثة جديدة')}">${icon('plus', '+')}</button>
          <button class="assistant-ib" data-assistant-close title="${T('Close', 'إغلاق')}" aria-label="${T('Close', 'إغلاق')}">${icon('x', '✕')}</button>
        </div>
        ${/* What Saud is looking at, as two labelled fields. Hidden entirely when
             no production is open, rather than shown empty — two headings over
             two dashes is furniture explaining that there is nothing to say. */''}
        <div class="assistant-slots" data-assistant-slots hidden>
          <div>
            <small>${T('Production', 'العمل')}</small>
            <span data-assistant-slot="production"></span>
          </div>
          <div>
            <small>${T('Page', 'الصفحة')}</small>
            <span data-assistant-slot="page"></span>
          </div>
        </div>
        ${/* Sentence case in the UI face, not lowercase mono. Mono is Klaket's
             face for data and codes; a tab is a word you read, and in Arabic the
             mono stack has no glyphs at all. The counts come from the panel,
             which is the only side that knows them. */''}
        <nav class="assistant-tabs" role="tablist" aria-label="${T('Saud', 'سعود')}">
          ${tabs.map(([id, label]) => `<button type="button" role="tab" data-assistant-tab="${id}"
              aria-selected="${id === currentTab() ? 'true' : 'false'}">${MPH.esc(label)}<em class="assistant-tab-n" hidden></em></button>`).join('')}
        </nav>
      </div>`;
  }

  /* The header's own words are built from a template, so a language switch has
     to rebuild them — repainting only the Reading line would leave "New chat"
     and "Close" in English on an Arabic screen. The body is untouched on
     purpose: it holds the iframe, and re-creating that would reload the
     conversation to change a tooltip. */
  function wireHead() {
    panel.querySelector('[data-assistant-close]').addEventListener('click', close);
    panel.querySelector('[data-assistant-history]').addEventListener('click', () => tell('history'));
    /* History stays a header button rather than moving into the footer: the
       mock-up had no way back to a past chat at all, and "new thread" without
       "old threads" is a one-way door. */
    panel.querySelectorAll('[data-assistant-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        const next = b.dataset.assistantTab;
        if (next === tab) return;
        tab = next;
        panel.querySelectorAll('[data-assistant-tab]').forEach((x) =>
          x.setAttribute('aria-selected', String(x.dataset.assistantTab === tab)));
        tell('tab', { tab });
      });
    });
    panel.querySelector('[data-assistant-new]').addEventListener('click', () => tell('new-chat'));
    paintReading();
    if (window.lucide) window.lucide.createIcons();
  }

  function relabel() {
    const lang = MPH.state && MPH.state.lang;
    if (!panel) return;
    if (lang === builtLang) return paintReading();
    builtLang = lang;
    pushLang();
    panel.setAttribute('aria-label', T('Saud, Klaket assistant', 'سعود، مساعد كلاكيت'));
    const head = panel.querySelector('.assistant-head');
    /* The state line lives inside the head now, so rebuilding the head takes it
       with it — the separate removal this used to do would throw on the second
       language switch, having already been detached. */
    if (head) head.outerHTML = headHTML();
    wireHead();
    paintReading();
  }

  function build() {
    applyWidth(savedWidth());
    builtLang = MPH.state && MPH.state.lang;
    panel = document.createElement('aside');
    panel.className = 'assistant-panel';
    panel.setAttribute('aria-label', T('Saud, Klaket assistant', 'سعود، مساعد كلاكيت'));
    panel.innerHTML = `
      <div class="assistant-resize" data-assistant-resize role="separator" aria-orientation="vertical" aria-label="${T('Resize the assistant panel', 'تغيير عرض لوحة المساعد')}"></div>
      ${headHTML()}
      <div class="assistant-sheet" data-assistant-sheet hidden></div>
      <div class="assistant-starters" data-assistant-starters hidden></div>
      <div class="assistant-body"><div class="assistant-msg muted small">${T('Connecting…', 'جارٍ الاتصال…')}</div></div>`;
    document.body.appendChild(panel);
    wireHead();
    wireResize(panel.querySelector('[data-assistant-resize]'));
  }

  /* app.js re-renders the view on every navigation and on a language switch,
     and both change what this line should say — the production and tab for the
     first, the script and the word "Reading" for the second. */
  document.addEventListener('mph:view', () => { relabel(); paintSheet(); });

  /* Drag the handle to resize. The panel always docks to the inline end (issue 92), which is a physical
     side that flips with direction, so "wider" isn't simply "mouse moved left": it's "mouse moved away
     from whichever edge of the panel stays put while it's being resized" — in LTR that's the panel's right
     edge (pinned to the viewport), in RTL its left. Reading the panel's own rect once at drag-start and
     measuring from that fixed edge gets both directions right without a separate RTL branch. */
  function wireResize(handle) {
    if (!handle) return;
    handle.addEventListener('pointerdown', (e) => {
      if (e.button != null && e.button !== 0) return;
      e.preventDefault();
      const rtl = document.documentElement.dir === 'rtl';
      const fixedX = rtl ? panel.getBoundingClientRect().left : panel.getBoundingClientRect().right;
      handle.setPointerCapture(e.pointerId);
      document.body.classList.add('assistant-resizing');
      const onMove = (ev) => setWidth(rtl ? ev.clientX - fixedX : fixedX - ev.clientX);
      const onUp = () => {
        document.body.classList.remove('assistant-resizing');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }

  /* Saud follows Klaket's theme rather than keeping his own. The assistant is a separate origin, so the two
     cannot share a class or storage; agent-native listens for this message on its side, which is the supported
     way in. Sent on load and again whenever the producer changes the theme or the system does it for them. */
  function pushTheme() {
    if (!frame || !frame.contentWindow) return;
    const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    try {
      frame.contentWindow.postMessage({ type: 'agent-native-theme-update', theme, isDark: theme === 'dark' }, cfg.agentUrl);
    } catch (e) { /* the panel is closed or still loading; the next load pushes it again */ }
  }
  /* data-theme changes for both reasons: the top-bar switch, and the OS flipping under "system" */
  new MutationObserver(pushTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  async function open() {
    /* Opening is how a finished answer is consumed, so the button goes quiet
       here rather than waiting for anyone to dismiss it. */
    seenAnswer = true;
    if (!enabled()) return;
    rememberOpened();
    if (!panel) build();
    document.body.classList.add('assistant-open');
    panel.hidden = false;
    /* Before the sign-in, not after it. The call sheet is Klaket's own data
       read as the signed-in user; it has nothing to do with the sidecar being
       up. Painting it inside the try meant that when the assistant was down —
       which is exactly when you most want to see where the production stands —
       the error replaced the sheet as well as the thread. */
    paintSheet();
    const body = panel.querySelector('.assistant-body');
    const me = MPH.session && MPH.session.user && MPH.session.user.id;
    if (frame && signedInAs === me) return;
    try {
      await signIn();
      body.innerHTML = '';
      frame = document.createElement('iframe');
      frame.className = 'assistant-frame';
      frame.title = 'Saud, Klaket assistant';
      frame.allow = 'clipboard-read; clipboard-write; microphone';
      frame.src = `${cfg.agentUrl}/chat`;
      frame.addEventListener('load', () => { pushTheme(); pushLang(); });
      body.appendChild(frame);
      startBridge();
    } catch (err) {
      body.innerHTML = `<div class="assistant-msg">${MPH.ui ? MPH.ui.errorBox(err.message) : err.message}<p class="small muted">Is the assistant running? <code>cd agent && pnpm dev</code></p><button class="btn btn-sm btn-outline" data-assistant-retry>Try again</button></div>`;
      body.querySelector('[data-assistant-retry]').addEventListener('click', () => { frame = null; open(); });
      if (window.lucide) window.lucide.createIcons();
    }
    paintCue();
    paintFaces();
  }

  /* ---- the call sheet above the thread ----------------------------------
     Phase A of the "1st AD" panel. The thread stays in the iframe below; this
     region is host-side because every row is Klaket's own data read as the
     signed-in user, and because a second panel would mean a second iframe and
     a second sign-in for one conversation.

     Behind ?saud=2 until reviewed, so the live assistant is unchanged. */
  let sheetFor = null, sheetTimer = null;
  /* Held here, not in the iframe: the header draws the selected state, so this
     side has to know which one that is. Reset to chat on open, because a panel
     reopened on Sources would be showing a tab nobody chose. */
  let tab = 'chat';
  const currentTab = () => tab;

  /* Outside the sheet, deliberately. The sheet scrolls once it has more than a
     few rows, and starters rendered inside it sat below the fold of a region
     that does not look scrollable — present in the DOM and invisible on screen,
     which is the worst of both. They are an offer to act, not sheet content. */
  function paintStarters(list) {
    const box = panel && panel.querySelector('[data-assistant-starters]');
    if (!box) return;
    if (!list.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = list.map((q) =>
      `<button type="button" class="cs-starter" data-cs-say="${q.replace(/"/g, '&quot;')}">${
        q.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</button>`).join('');
  }

  async function paintSheet() {
    const slot = panel && panel.querySelector('[data-assistant-sheet]');
    if (!slot) return;
    const CS = MPH.callSheet;
    const r = MPH.route ? MPH.route() : null;
    const pid = r && r.section === 'p' ? r.productionId : null;
    stopSheetPoll();
    if (!CS || !CS.enabled() || !pid) {
      slot.hidden = true; slot.innerHTML = ''; sheetFor = null; paintStarters([]); return;
    }
    slot.hidden = false;
    if (sheetFor !== pid) slot.innerHTML = `<div class="cs cs-loading"><p class="small muted">${T('Reading the production…', 'يقرأ الإنتاج…')}</p></div>`;
    sheetFor = pid;
    try {
      const d = await CS.read(pid);
      /* The panel can be closed, or moved to another production, during the
         read. Throwing the result away beats painting the wrong sheet. */
      if (sheetFor !== pid || !panel || panel.hidden) return;
      slot.innerHTML = CS.html(d);
      paintStarters(CS.starters(d));
      if (MPH.icons) MPH.icons(slot);
      if (d.jobs.length || (d.rows.script && d.rows.script.breakdown_status === 'running')) startSheetPoll(pid);
    } catch (e) {
      slot.innerHTML = `<div class="cs"><p class="small muted">${T('Could not read the production.', 'تعذّر قراءة الإنتاج.')}</p></div>`;
    }
  }

  /* Nothing is in the supabase_realtime publication, so progress has to be
     polled. Two seconds is slow enough not to matter and fast enough that a
     step taking five does not look like a hang. It runs only while something
     is running, and stops itself the moment nothing is. */
  function startSheetPoll(pid) {
    stopSheetPoll();
    sheetTimer = setInterval(async () => {
      if (!panel || panel.hidden || sheetFor !== pid) return stopSheetPoll();
      try {
        const d = await MPH.callSheet.read(pid);
        if (sheetFor !== pid || !panel || panel.hidden) return;
        const slot = panel.querySelector('[data-assistant-sheet]');
        if (slot) {
          slot.innerHTML = MPH.callSheet.html(d);
          paintStarters(MPH.callSheet.starters(d));
          if (MPH.icons) MPH.icons(slot);
        }
        if (!(d.jobs.length || (d.rows.script && d.rows.script.breakdown_status === 'running'))) stopSheetPoll();
      } catch (e) { stopSheetPoll(); }
    }, 2000);
  }
  function stopSheetPoll() { if (sheetTimer) { clearInterval(sheetTimer); sheetTimer = null; } }

  /* Rows route the host app in place and the thread below stays where it was,
     which is the whole point of the panel living inside Klaket's chrome. */
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t || !panel || panel.hidden || !panel.contains(t)) return;
    /* A starter, or "Ask Saud to retry" under a run that failed. The sentence
       belongs in the composer and the composer is inside the iframe, on another
       origin — so it goes down the same channel History and New chat already
       use. Until this branch existed both buttons were drawn, pressed, and did
       nothing at all: data-cs-say was rendered in two places and read in none.

       The starters are deliberately NOT cleared here. postMessage is one way and
       carries no acknowledgement, so the host cannot tell a delivered question
       from one dropped by a panel too old to know the command — and clearing on
       a press that went nowhere takes the offer away without answering it, which
       is worse than the dead button this replaced. The sheet poll clears them
       once the thread is no longer empty, which is the real evidence. */
    const say = t.closest('[data-cs-say]');
    if (say) {
      const text = say.dataset.csSay;
      if (text) tell('ask', { text });
      return;
    }
    const go = t.closest('[data-cs-go]');
    if (go) {
      const r = MPH.route ? MPH.route() : null;
      if (r && r.productionId) MPH.go(`p.${r.productionId}.${go.dataset.csGo}`);
      return;
    }
    const toggle = t.closest('[data-cs-toggle]');
    if (toggle) {
      const rows = panel.querySelector('[data-cs-rows]');
      if (!rows) return;
      const openNow = rows.hasAttribute('hidden');
      if (openNow) rows.removeAttribute('hidden'); else rows.setAttribute('hidden', '');
      toggle.setAttribute('aria-expanded', String(openNow));
    }
  });

  function close() {
    stopSheetPoll();
    if (panel) panel.hidden = true;
    document.body.classList.remove('assistant-open');
    /* The button stops being the open one, and starts being the one that can
       report what is happening behind it. */
    paintCue();
    paintFaces();
  }

  const toggle = () => (panel && !panel.hidden ? close() : open());

  /* A different Klaket user signing in must not inherit the previous one's
     assistant — but that is a question about who, not about whether an event
     arrived. Supabase emits SIGNED_IN for far more than a sign-in: a token
     refresh, and every time the tab regains focus. The first version of this
     tore the panel down on any SIGNED_IN at all, so looking something up in
     another browser tab and coming back found Saud closed and the iframe
     destroyed — the conversation gone for the oldest reason in this redesign,
     and this time without even a click to blame.

     So it compares the user. Same person, however the event was raised:
     nothing happens. */
  function teardown() {
    if (bridge) bridge.stop();
    bridge = null; signedInAs = null;
    if (frame) frame.remove();
    frame = null; close();
  }
  if (MPH.sb) MPH.sb.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') return teardown();
    const who = session && session.user && session.user.id;
    if (signedInAs && who && who !== signedInAs) teardown();
  });

  /* Cmd/Ctrl-K opens the panel, Esc closes it. Both are guarded the same way
     the Productions shortcuts are: not while something is taking typing, and
     Esc only when the panel is actually open, so it does not swallow the key
     from a dialog or a menu that wants it more. */
  addEventListener('keydown', (e) => {
    const t = e.target;
    const typing = t && (t.matches && t.matches('input, textarea, select') || t.isContentEditable);
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
      if (!enabled()) return;
      e.preventDefault();
      if (panel && !panel.hidden) { close(); return; }
      open();
      return;
    }
    if (e.key !== 'Escape' || typing) return;
    if (!panel || panel.hidden) return;
    /* An open menu or modal is on top of the panel and owns Esc first. */
    if (document.querySelector('.pop, .am, .modal, dialog[open]')) return;
    e.preventDefault();
    close();
  });

  /* ------------------------------------------------------------------------
     Select a sentence on the page, ask Saud about it.

     Marsad's SelectionPopover, which is the one piece of its agent UI that is
     not inside the panel at all: it belongs to the page, because the thing
     being selected is on the page. Three actions, split on whether the question
     is already formed — explain and verify ask it, "ask about it" only hands
     the sentence to the composer and lets the producer write their own.

     Why this matters more in Klaket than in Marsad: a producer reading a script
     scene or a client's brief note is looking at the exact text they want to
     ask about. Retyping it into a chat box is the step this removes.

     Deliberately narrow about when it appears: not inside a form field (that is
     editing, not quoting), not inside the panel itself, and not for a selection
     short enough to be an accidental drag. */
  const SEL_MIN = 12;
  let selPop = null;
  let selText = '';

  function hideSelPop(clearSelection) {
    if (selPop) selPop.hidden = true;
    selText = '';
    /* Acting on a selection ends it. Without this the mouseup that follows the
       click re-ran offerSelection, found the same words still highlighted, and
       put the bar straight back — a popover that would not go away after you
       had used it. */
    if (clearSelection) {
      const sel = getSelection();
      if (sel) sel.removeAllRanges();
    }
  }

  function selPopHTML() {
    const b = (mode, label, hint) =>
      `<button type="button" class="btn btn-sm" data-sel-mode="${mode}" title="${hint}">${MPH.esc(label)}</button>`;
    return b('explain', T('Explain', 'اشرح'), T('Ask Saud what this means here', 'اسأل سعود عن معنى هذا هنا'))
      + b('verify', T('Check', 'تحقّق'), T('Ask Saud to check this against the production', 'اطلب من سعود التحقق من هذا مقابل العمل'))
      + b('ask', T('Ask about it', 'اسأل عنه'), T('Put it in the composer and write your own question', 'ضعه في مربع الكتابة واكتب سؤالك'));
  }

  function buildSelPop() {
    selPop = document.createElement('div');
    selPop.className = 'assistant-selpop';
    selPop.hidden = true;
    selPop.setAttribute('role', 'group');
    selPop.setAttribute('aria-label', T('Ask Saud about the selected text', 'اسأل سعود عن النص المحدد'));
    document.body.appendChild(selPop);
    selPop.addEventListener('mousedown', (e) => e.preventDefault()); // keep the selection alive
    selPop.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sel-mode]');
      if (!b || !selText) return;
      const text = selText;
      const mode = b.dataset.selMode;
      hideSelPop(true);
      /* Opened first when it is closed: the command is posted into the frame,
         and a frame that does not exist yet drops it silently — which is the
         dead-button failure this whole rebuild keeps finding. open() is async
         and resolves once the panel is up, so the ask waits for it. */
      Promise.resolve(panel && !panel.hidden ? null : open())
        .then(() => tell('ask', { text, mode }))
        .catch(() => { /* panel could not open; nothing to tell */ });
    });
  }

  /* Placed under the selection, flipped above when there is no room, and clamped
     to the viewport on the inline axis so it never hangs off either edge. Read
     from the rect rather than the pointer so a keyboard selection lands right. */
  function placeSelPop(rect) {
    const GAP = 8;
    selPop.hidden = false;
    const w = selPop.offsetWidth;
    const h = selPop.offsetHeight;
    let top = rect.bottom + GAP;
    if (top + h > innerHeight - 8) top = Math.max(8, rect.top - h - GAP);
    let left = rect.left + rect.width / 2 - w / 2;
    left = Math.max(8, Math.min(left, innerWidth - w - 8));
    selPop.style.top = `${Math.round(top + scrollY)}px`;
    selPop.style.left = `${Math.round(left + scrollX)}px`;
  }

  function readSelection() {
    if (!enabled()) return null;
    const sel = getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const text = sel.toString().trim().replace(/\s+/g, ' ');
    if (text.length < SEL_MIN) return null;
    const node = sel.anchorNode;
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el) return null;
    /* Not while editing, and not over the panel's own chrome — a selection in
       there is someone reading the conversation, which already has a composer. */
    if (el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return null;
    if (el.closest('.assistant-panel, .assistant-selpop')) return null;
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect || (!rect.width && !rect.height)) return null;
    return { text, rect };
  }

  function offerSelection() {
    const hit = readSelection();
    if (!hit) { hideSelPop(); return; }
    if (!selPop) buildSelPop();
    /* Rebuilt per offer so a language switch between two selections does not
       leave the previous language's words on the buttons. */
    selPop.innerHTML = selPopHTML();
    selText = hit.text;
    placeSelPop(hit.rect);
  }

  addEventListener('mouseup', () => setTimeout(offerSelection, 0));
  addEventListener('keyup', (e) => { if (e.shiftKey || e.key === 'Escape') setTimeout(offerSelection, 0); });
  addEventListener('mousedown', (e) => {
    if (selPop && !selPop.hidden && !e.target.closest('.assistant-selpop')) hideSelPop();
  });
  /* Wrapped, not passed by reference: hideSelPop's first argument decides whether
     to drop the selection as well, and a listener handed straight to
     addEventListener receives the Event there — which is truthy, so scrolling
     would have destroyed the very selection the producer was about to ask
     about. Scrolling hides the bar; the words stay highlighted. */
  addEventListener('scroll', () => hideSelPop(), { passive: true });
  /* Alt-A moves into the popover without reaching for the mouse — the one piece
     of Marsad's keyboard handling that is accessibility rather than style. */
  addEventListener('keydown', (e) => {
    if (!e.altKey || (e.key !== 'a' && e.key !== 'A')) return;
    if (!selPop || selPop.hidden) { offerSelection(); }
    const first = selPop && !selPop.hidden && selPop.querySelector('button');
    if (!first) return;
    e.preventDefault();
    first.focus();
  });

  /* cueState and paintCue are for the top bar, which app.js rebuilds on every
     render: it asks for the state when it draws the button, and this repaints
     it in place whenever the panel's state changes under it. */
  /* The button is rebuilt on every render, so this listens on the document
     rather than binding to an element that will not be there next time. */
  /* Klaket signs in asynchronously, so the warm waits for a session to exist
     rather than firing at parse time against nobody. */
  if (MPH.sb) MPH.sb.auth.onAuthStateChange(() => warmIfReturning());
  warmIfReturning();

  ['pointerenter', 'focusin'].forEach((ev) => {
    addEventListener(ev, (e) => {
      const t = e.target;
      if (t && t.closest && t.closest('[data-act="assistant"]')) warmSession();
    }, true);
  });

  MPH.assistant = { enabled, open, close, toggle, cueState, paintCue };
})();
