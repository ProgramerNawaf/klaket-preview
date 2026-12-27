/* MPH UI helpers: small functions that return HTML strings. Build every screen with these. */
(function () {
  const { esc } = MPH;
  const UI = (MPH.ui = {});

  /* Lucide icon placeholder; the app calls lucide.createIcons() after each render (or call MPH.icons()) */
  UI.icon = (name, cls = '') => `<i data-lucide="${name}"${cls ? ` class="${cls}"` : ''}></i>`;

  /* Initials for an avatar, in either script.
   *
   * Arabic needs two things Latin does not. The definite article ال is part of almost every Saudi family
   * name, so taking the first character of "الزهراني" gives ا for everyone and the initials stop telling
   * people apart. And Arabic letters JOIN: ل followed by ا renders as the ligature لا, which is a word
   * meaning "no" — so "لينا الزهراني" came out as a monogram reading "no". A zero-width non-joiner between
   * the two letters keeps them as the two separate glyphs they are meant to be. */
  const AR_PARTICLE = /^(ال|أبو|ابو|أم|ام|بن|ابن|عبد)$/;
  const LA_PARTICLE = /^(al|el|bin|ibn|abu|umm|abd)[-']?$/i;
  UI.initials = (name) => {
    const words = String(name || '?').trim().split(/[\s]+/).filter(Boolean);
    const letters = [];
    for (const raw of words) {
      // strip a leading particle, whether it is its own word or glued to the name
      const w = raw.replace(/^(al|el)[-']/i, '').replace(/^ال(?=.)/, '');
      if (!w || AR_PARTICLE.test(raw) || LA_PARTICLE.test(raw)) continue;
      letters.push([...w][0]);
      if (letters.length === 2) break;
    }
    if (!letters.length) return '?';
    const arabic = /[\u0600-\u06FF]/.test(letters[0]);
    // \u200C is the zero-width non-joiner: it stops ل+ا becoming لا
    return arabic ? letters.join('\u200C') : letters.join('').toUpperCase();
  };

  /* avatar from a person-like object ({name|full_name|email}) or a name string. size: '', 'sm', 'lg', 'xl' */
  UI.av = (p, size = '') => {
    const name = typeof p === 'string' ? p : (p?.full_name || p?.name || p?.email || '?');
    return `<span class="av ${size}" style="--h:${MPH.hue(name)}" title="${esc(name)}">${esc(UI.initials(name))}</span>`;
  };
  UI.avStack = (list, max = 5, size = 'sm') => {
    const shown = list.slice(0, max).map((p) => UI.av(p, size)).join('');
    const more = list.length > max ? `<span class="av ${size}" style="background:var(--raised-2);color:var(--text-2)">+${list.length - max}</span>` : '';
    return `<span class="av-stack">${shown}${more}</span>`;
  };

  UI.pill = (text, kind = '', icon = '') => `<span class="pill ${kind}">${icon ? UI.icon(icon) : ''}${esc(text)}</span>`;
  /* Bubble words: the slate talks like the crew. One or two words, at most one talking bubble per screen.
     tone: 'ink' (paper on ink) · 'teal' (paper on teal) · 'signal' (red on ink: the screen's one red thing) */
  UI.WORDS = {
    message: ['رسالة جديدة', 'New message'], approved: ['تم الاعتماد', 'Approved'], waiting: ['بانتظارك', 'Waiting on you'],
    scene: ['مشهد جاهز', 'Scene ready'], files: ['وصلت الملفات', 'Files are in'], shoot: ['يوم التصوير', 'Shoot day'],
    callsheet: ['كول شيت', 'Call sheet'], schedule: ['الجدول تمام', 'Schedule’s set'], script: ['السكربت جاهز', 'Script’s ready'],
    wrap: ['خلصنا', 'That’s a wrap'],
  };
  UI.bubble = (key, tone = 'ink') => {
    const w = UI.WORDS[key]; if (!w) return '';
    const ar = MPH.state && MPH.state.lang === 'ar';
    return `<span class="bubble bubble-${tone}" lang="${ar ? 'ar' : 'en'}">${esc(ar ? w[0] : w[1])}</span>`;
  };

  UI.statusPill = (status) => {
    if (status === 'Shooting') return UI.bubble('shoot', 'teal');
    if (status === 'Delivered') return UI.bubble('wrap', 'teal');
    const kind = { 'Briefing': 'accent', 'Development': '', 'Bidding': 'warn', 'Pre-production': 'info', 'Post-production': 'market' }[status] ?? '';
    /* productions.status is stored in English and shown on five screens; MPH.statusLabel (views/productions.js)
       is the one place that names a stage, so the pill and the stage filter can never disagree. */
    return UI.pill(MPH.statusLabel ? MPH.statusLabel(status) : status, kind);
  };

  /* breakdown categories (ids match the database check constraint) */
  UI.CATEGORIES = [
    { id: 'cast', label: 'Cast', icon: 'user-round' },
    { id: 'extras', label: 'Extras', icon: 'users' },
    { id: 'props', label: 'Props', icon: 'coffee' },
    { id: 'wardrobe', label: 'Wardrobe', icon: 'shirt' },
    { id: 'makeup', label: 'Hair & Makeup', icon: 'brush' },
    { id: 'vehicles', label: 'Vehicles', icon: 'car' },
    { id: 'location', label: 'Locations', icon: 'map-pin' },
    { id: 'sfx', label: 'Special Effects', icon: 'flame' },
    { id: 'equipment', label: 'Special Equipment', icon: 'aperture' },
    { id: 'animals', label: 'Animals', icon: 'paw-print' },
    { id: 'sound', label: 'Sound & Music', icon: 'music' },
    { id: 'vfx', label: 'VFX & Graphics', icon: 'sparkles' },
    { id: 'stunts', label: 'Stunts', icon: 'zap' },
  ];
  UI.cat = (id) => UI.CATEGORIES.find((c) => c.id === id);
  UI.catTag = (id, text) => {
    const c = UI.cat(id);
    return `<span class="tag cat-${id}">${UI.icon(c?.icon || 'tag')}${esc(text ?? c?.label ?? id)}</span>`;
  };

  /* production cover: deterministic gradient from the production id */
  /* production tile without a header image: the theme's deep green (same for every production) */
  UI.coverStyle = () => 'background:var(--teal);';
  UI.prodThumb = (prod, size = 38) => prod.cover && MPH.sketch
    ? `<span class="prod-thumb" style="width:${size}px;height:${size}px;display:block;overflow:hidden;flex:none">${MPH.sketch(prod.cover, { wide: true })}</span>`
    : UI.prodThumbPlain(prod, size);
  UI.prodThumbPlain = (prod, size = 38) =>
    `<span class="prod-thumb" style="${UI.coverStyle(prod)};width:${size}px;height:${size}px;display:grid;place-items:center;color:var(--paper);font:500 ${Math.max(11, Math.round(size * 0.36))}px/1 var(--font-display)">${esc(UI.initials(prod.title))}</span>`;

  UI.stat = (value, label, extra = '') => `<div class="stat"><span class="v">${value}</span><span class="l">${esc(label)}</span>${extra}</div>`;

  UI.panel = ({ title, icon, actions = '', body = '', flush = false, cls = '' }) => `
    <section class="panel ${flush ? 'flush' : ''} ${cls}">
      ${title ? `<header class="panel-head">${icon ? UI.icon(icon) : ''}<h3 class="h3">${esc(title)}</h3>${actions}</header>` : ''}
      <div class="panel-body">${body}</div>
    </section>`;

  UI.empty = (icon, title, text = '', action = '') => `
    <div class="empty">${UI.icon(icon)}<div class="h3" style="color:var(--text)">${esc(title)}</div>${text ? `<p class="small" style="max-width:52ch">${esc(text)}</p>` : ''}${action}</div>`;

  UI.bar = (ratio, cls = '') => `<div class="bar ${cls}"><span style="width:${Math.max(0, Math.min(1, ratio || 0)) * 100}%"></span></div>`;
  UI.aiBadge = (text = 'AI') => `<span class="ai-badge">${UI.icon('sparkles')}${esc(text)}</span>`;

  UI.pageHead = ({ eyebrow = '', title, sub = '', actions = '' }) => `
    <header class="page-head">
      <div class="grow stack tight">
        ${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}
        <h1 class="h1">${title}</h1>
        ${sub ? `<p class="muted">${sub}</p>` : ''}
      </div>
      ${actions ? `<div class="toolbar">${actions}</div>` : ''}
    </header>`;

  UI.lockNote = (text = 'Internal only. Clients never see this.') => `<span class="lock-note">${UI.icon('lock')}${esc(text)}</span>`;

  /* loading: the page's shape (heading, a row of cards, a block), so the screen doesn't jump when the data lands */
  UI.loading = (text = 'Loading…') => `<div class="fl-skel" role="status" aria-label="${esc(text)}"><i class="s-eyebrow"></i><i class="s-title"></i><i class="s-sub"></i><div class="s-row"><i></i><i></i><i></i></div><i class="s-block"></i></div>`;
  UI.spinner = () => '<span class="spin sm"></span>';
  UI.errorBox = (msg) => `<div class="callout danger">${UI.icon('triangle-alert')}<span class="small">${esc(msg)}</span></div>`;

  /* WhatsApp glyph */
  UI.wa = (size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" style="flex:none"><path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z"/><path fill="#fff" d="M17.3 14.4c-.3-.1-1.7-.8-1.9-.9-.3-.1-.5-.1-.7.1l-.9 1.1c-.2.2-.3.2-.6.1a7.8 7.8 0 0 1-3.9-3.4c-.3-.5.3-.5.8-1.6.1-.2 0-.4 0-.5l-.9-2.1c-.2-.5-.5-.5-.7-.5h-.6a1.1 1.1 0 0 0-.8.4 3.3 3.3 0 0 0-1 2.5 5.8 5.8 0 0 0 1.2 3 13 13 0 0 0 5 4.4c1.8.8 2.6.9 3.5.7a3 3 0 0 0 2-1.4 2.4 2.4 0 0 0 .2-1.4c-.1-.2-.3-.3-.7-.5Z"/></svg>`;

  /* WhatsApp share link (opens WhatsApp with a prefilled message) */
  /* Saudi numbers: 05XXXXXXXX or 5XXXXXXXX become 9665XXXXXXXX; anything with a country code is kept */
  UI.waNumber = (phone) => {
    let d = String(phone || '').replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    if (/^05\d{8}$/.test(d)) d = '966' + d.slice(1);
    else if (/^5\d{8}$/.test(d)) d = '966' + d;
    return d;
  };
  UI.waLink = (phone, text) => `https://wa.me/${UI.waNumber(phone)}?text=${encodeURIComponent(text)}`;

  /* ---------- the language switch ----------
     One control, one placement rule, every shell. It used to be a single ghost button in the signed-in topbar
     that said "عربي" while the app was in English, which is the oldest ambiguity in bilingual chrome: the
     reader cannot tell whether a lone word names the language they are in or the one they would get. So it is
     a pair with the current one marked, exactly as the marketing site's island nav does it
     (site/core/nav.js), and each name is written in its own script, because somebody who cannot read the page
     must still be able to find their way out of it.

     Placement, everywhere: the end of the top bar, before the primary action. There was no switch at all on
     the public marketplace, a talent's public profile, sign-in, sign-up or onboarding, which are precisely
     the screens a visitor meets first and the ones where they have no account to carry a preference in. */
  UI.langToggle = (cls = '') => {
    const cur = MPH.state.lang === 'ar' ? 'ar' : 'en';
    const btn = (v, label, script) => `<button type="button" class="lang-seg-btn${v === cur ? ' on' : ''}" data-act="set-lang" data-lang="${v}" lang="${script}"${v === cur ? ' aria-current="true"' : ''}>${label}</button>`;
    /* English first in both directions. The pair is a control, not a sentence: flipping its order with the
       page makes the same two buttons swap places the moment you use them, and the one you just pressed is
       no longer where your eye left it. */
    return `<div class="lang-seg ${cls}" role="group" aria-label="${esc(MPH.T('Language', 'اللغة'))}" dir="ltr">${btn('en', 'EN', 'en')}${btn('ar', 'عربي', 'ar')}</div>`;
  };
})();
