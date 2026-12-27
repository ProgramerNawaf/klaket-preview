/* Marketplace: finding crew and cast on Klaket.
 *
 * A top-level screen, not a production tab — it is the one place in the app you reach without a production in
 * hand, which is why it reads nothing from ctx.production.
 *
 * Everything on it comes from three functions: talent_search, talent_facets and talent_public. They are
 * security-definer and they never select phone or email, so there is no path from this screen to a talent's
 * contact details. That is deliberate: contact comes after a booking is accepted, not before.
 *
 * A person holds more than one role, and is rated per role. When you filter by a role, the card shows THAT
 * role's rating and names it — a gaffer searching as a key grip is a different job with a different record.
 */
(() => {
  const { esc } = MPH;

  const RATING_MIN = 3;          // §4.4: under three ratings a profile reads "New", never a number
  const PAGE = 24;
  // talent_search's own limit, and so the most a "Saved" view ever needs to ask for: enough to cover every
  // saved person who still matches whatever is in the rail, in one request, no pagination of its own.
  const SAVED_LIMIT = 60;

  /* Department, city, language and role are LISTS. "Riyadh or Jeddah" is the ordinary question a producer
     asks, and the old singular could not express it: picking a second city replaced the first. */
  const BLANK = { q: '', roles: [], depts: [], cities: [], kind: '', langs: [], verified: false, travels: false,
                  minRating: 0, age: '', skills: [], dialects: [], maxRate: '', sort: 'rating', page: 0,
                  freeFrom: '', freeTo: '' };
  // not a filter: which groups are expanded, what is typed in the role search, whether the phone sheet is up,
  // whether the grid is showing only the saved set
  const VIEW = { open: null, roleQ: '', sheet: false, saved: false };
  const st = (ctx) => (ctx.state.mk ||= { ...BLANK, ...VIEW, open: null });
  const LIST = ['roles', 'depts', 'cities', 'langs', 'skills', 'dialects'];

  /* How many separate choices are in force. Drives the "Filters (3)" badge and whether Clear is offered at
     all — an always-present Clear on an unfiltered page is a control that does nothing. */
  const activeCount = (s) =>
    LIST.reduce((n, k) => n + s[k].length, 0) +
    (s.kind ? 1 : 0) + (s.verified ? 1 : 0) + (s.travels ? 1 : 0) +
    (s.minRating ? 1 : 0) + (s.age ? 1 : 0) + (s.maxRate ? 1 : 0) + (s.freeFrom || s.freeTo ? 1 : 0);

  const stars = (n) => {
    const full = Math.round(Number(n) || 0);
    return `<span class="mk-stars" aria-hidden="true">${'★'.repeat(full)}${'☆'.repeat(5 - full)}</span>`;
  };

  /* A rating is only shown once there are enough of them to mean something.
   *
   * The number itself is already the matched role's figure, not the overall (talent_search's own
   * coalesce(sr.rating_avg, ov.rating_avg)), which is deliberate: a gaffer searching for a gaffer should
   * see the gaffer rating. But the card never said so, so "4.8" here and "4.6" on the profile's Overall
   * looked like two systems disagreeing rather than one system answering two different questions. Naming
   * the role ON the rating, not just two lines above it, is what makes that disagreement legible. */
  const ratingBit = (r, role, headline) => {
    const n = Number(r.rating_count) || 0;
    if (n < RATING_MIN) return `<span class="mk-new">${MPH.state.lang === 'ar' ? 'جديد' : 'New'}</span>`;
    const ar = MPH.state.lang === 'ar';
    /* "as Director of Photography" beneath a card already headed Director of
       Photography says nothing and costs two lines — it is what pushed these
       cards to three. It earns its place only when the rating is for a role
       other than the one the card announces. */
    const asRole = role && role !== headline
      ? `<span class="mk-dim">${ar ? `· كـ ${esc(role)}` : `· as ${esc(role)}`}</span>` : '';
    return `${stars(r.rating_avg)}<b>${Number(r.rating_avg).toFixed(1)}</b><span class="mk-dim">(${n})</span>${asRole}`;
  };

  /* The rating's own accessible name, which always states the role even where
     repeating it on screen would only cost a line.
   *
   * Suppressing the visible "· as X" on a card already headed X is right — it
   * says nothing to someone looking at it. But "already headed" is a fact about
   * POSITION, and position is exactly what a screen reader does not convey: out
   * of the visual order the number is a bare "4.8" attached to nothing. It is
   * also no help to the reader this issue is actually about, the one comparing a
   * card reading 4.8 against the same person's profile reading 4.6 — those are
   * the Director of Photography stat and the overall across every job they do,
   * and nothing on the card has ever said which of the two it is showing.
   *
   * So the tie lives in the label and the tooltip rather than in another line. */
  const ratingLabel = (r, role) => {
    const n = Number(r.rating_count) || 0;
    if (n < RATING_MIN || !role) return '';
    const ar = MPH.state.lang === 'ar';
    const avg = Number(r.rating_avg).toFixed(1);
    const text = ar ? `${avg} كـ ${role} · ${n} تقييمات` : `${avg} as ${role} · ${n} ratings`;
    return ` aria-label="${esc(text)}" title="${esc(text)}"`;
  };

  /* YouTube and Vimeo both give a poster frame from the id alone, so a reel costs no extra request. */
  function reelThumb(url) {
    if (!url) return '';
    const yt = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/.exec(url);
    if (yt) return `https://img.youtube.com/vi/${yt[1]}/mqdefault.jpg`;
    return '';
  }
  /* The profile editor shows the same poster frames beside a person's own reel
     links, and two copies of this regex would drift the day Vimeo is added. */
  MPH.reelThumb = reelThumb;

  /* ---- when somebody is next free ----------------------------------------
     A producer scanning cards wants to know who can start soon, and the answer
     was only reachable by opening one profile at a time.

     Sixty days out, because past that "free" stops meaning anything — the work
     is not booked yet and neither is the person. The FIRST free run only: that
     is the one a producer can act on, and later gaps are somebody else's.

     Three shapes rather than one, because a single phrasing would be wrong in
     two of them: a run starting today is "free now", a run reaching the horizon
     is open-ended, and only a bounded future run is a pair of dates. */
  const HORIZON = 60;
  async function freeWindows(ctx, ids) {
    const out = {};
    if (!ids.length) return out;
    const DAY = 86400000;
    const t0 = Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');
    const start = new Date(t0).toISOString().slice(0, 10);
    const end = new Date(t0 + HORIZON * DAY).toISOString().slice(0, 10);
    const { data, error } = await ctx.sb.from('talent_unavailable')
      .select('talent_id, starts_on, ends_on')
      .in('talent_id', ids).lte('starts_on', end).gte('ends_on', start);
    /* A failed read means no badge, never a wrong one: saying nothing beats
       telling a producer somebody is free on a day they are shooting. */
    if (error) return out;

    const blocked = new Map();
    (data || []).forEach((u) => {
      if (!blocked.has(u.talent_id)) blocked.set(u.talent_id, new Set());
      const set = blocked.get(u.talent_id);
      const z = Date.parse(u.ends_on + 'T00:00:00Z');
      for (let x = Math.max(t0, Date.parse(u.starts_on + 'T00:00:00Z')); x <= z && x <= t0 + HORIZON * DAY; x += DAY) {
        set.add(x);
      }
    });

    ids.forEach((id) => {
      const set = blocked.get(id) || new Set();
      let a = null, b = null;
      for (let i = 0; i <= HORIZON; i += 1) {
        const day = t0 + i * DAY;
        if (set.has(day)) { if (a !== null) break; continue; }
        if (a === null) a = day;
        b = day;
      }
      out[id] = a === null ? null : {   // null = blocked solid for sixty days
        from: new Date(a).toISOString().slice(0, 10),
        to: new Date(b).toISOString().slice(0, 10),
        now: a === t0,
        openEnded: b >= t0 + HORIZON * DAY,
      };
    });
    return out;
  }

  const freeLabel = (w) => {
    if (!w) return '';
    const ar = MPH.state.lang === 'ar';
    const T = (en, arx) => (ar ? arx : en);
    if (w.now && w.openEnded) return T('Free now', 'متاح الآن');
    if (w.now) return T(`Free to ${MPH.date(w.to)}`, `متاح حتى ${MPH.date(w.to)}`);
    if (w.openEnded) return T(`Free from ${MPH.date(w.from)}`, `متاح من ${MPH.date(w.from)}`);
    return T(`Free ${MPH.date(w.from)}–${MPH.date(w.to)}`, `متاح ${MPH.date(w.from)}–${MPH.date(w.to)}`);
  };


  /* ---- your own card, as a producer sees it ------------------------------
     A freelancer browsing the marketplace is also listed in it, and until now
     had no way to see what their card actually looks like from the other side.

     Built from my_talent and mapped into the shape the search returns, rather
     than rendered from a second template: a preview drawn differently from the
     real thing is a preview of something that does not exist. The one honest
     difference is the hidden state — a producer cannot see them at all then,
     and that is the single most useful thing this card can say. */
  function myCard(ctx, me, free) {
    if (!me) return '';
    const ui = ctx.ui;
    const ar = MPH.state.lang === 'ar';
    const T = (en, arx) => (ar ? arx : en);
    const primary = (me.roles || []).find((x) => x.primary) || (me.roles || [])[0] || null;
    const overall = (me.ratings || []).find((x) => !x.role_id) || (me.ratings || [])[0] || null;
    const reel = (me.media || []).find((m) => m.kind === 'reel');
    /* The same fields talent_search returns, under the same names, so card()
       cannot tell this apart from a row it was given. */
    const row = {
      id: me.id, handle: me.handle, name_en: me.name_en, name_ar: me.name_ar,
      photo_path: me.photo_path, city: me.city, travels: me.travels, kind: me.kind,
      years_exp: me.years_exp, verified: !!me.verified, origin: 'real',
      day_rate: me.show_rate ? me.day_rate : null,
      primary_role_en: primary && primary.en, primary_role_ar: primary && primary.ar,
      match_role_en: null, match_role_ar: null,
      rating_avg: overall && overall.avg, rating_count: overall && overall.count,
      verified_credits: (me.credits || []).filter((c) => c.verified).length,
      reel_url: reel && reel.url,
    };
    const hidden = me.visibility === 'hidden';
    return `
      <section class="mk-mine${hidden ? ' is-hidden' : ''}">
        <p class="mk-mine-cap">${ui.icon(hidden ? 'eye-off' : 'eye')}<span>${
          esc(hidden
            ? T('Hidden — producers cannot find you', 'مخفي — الشركات ما تقدر تلقاك')
            : T('You, as producers see you', 'أنت، كما يراك المنتجون'))}</span></p>
        ${card(ctx, row, null, free)}
      </section>`;
  }

  const card = (ctx, r, savedSet, free) => {
    const ui = ctx.ui;
    const saved = !!(savedSet && savedSet.has(r.id));
    const ar = MPH.state.lang === 'ar';
    const T = (en, arx) => (ar ? arx : en);
    const name = ar && r.name_ar ? r.name_ar : r.name_en;
    // the role that matched the filter, not always the primary — or a producer searching for a gaffer sees
    // a card headed "Director" and stops trusting the results
    const role = ar ? (r.match_role_ar || r.primary_role_ar) : (r.match_role_en || r.primary_role_en);
    const thumb = reelThumb(r.reel_url);
    /* The card leads with the PERSON, not with their showreel's title card.
     *
     * It used to be the other way round, and a page of eleven people showed eleven video thumbnails —
     * which, for anyone who had not uploaded a reel, meant eleven identical grey clapperboards. You could
     * scroll the whole marketplace without seeing a face. That is the wrong way round for the one product
     * where the question is "who am I hiring": every talent marketplace worth copying leads with the
     * headshot and treats the reel as a badge on it. So the photo fills the frame, the monogram stands in
     * at the same size when there is none — an initial is a poor substitute for a face but an honest one,
     * and it is still a person-shaped thing in a person-shaped space — and the reel becomes a play badge. */
    /* 16:9, and it shows work rather than a monogram. A reel poster first, then
       their photo, then a plain tinted panel — a letter blown up to fill the
       best space on the card tells a producer nothing, and this is the space
       that sells somebody. Identity moves to the small avatar beside the name,
       which is where a face belongs at this size. */
    const poster = reelThumb(r.reel_url);
    const face = poster
      ? `<img class="mk-hero-img" src="${esc(poster)}" alt="" loading="lazy">`
      : r.photo_path
        ? `<img class="mk-hero-img" src="${esc(ctx.api.talentPhotoUrl(r.photo_path))}" alt="" loading="lazy">`
        : `<span class="mk-hero-blank" style="--h:${MPH.hue(name || '')}" aria-hidden="true"></span>`;
    return `<article class="mk-card" data-handle="${esc(r.handle)}" tabindex="0" role="button"
             aria-label="${esc(name)}, ${esc(role || '')}">
      <div class="mk-shot${r.photo_path ? '' : ' is-mono'}">
        ${face}
        ${r.reel_url ? `<span class="mk-play" title="${esc(T('Has a showreel', 'لديه showreel'))}">${ui.icon('play')}</span>` : ''}
        ${ctx.session ? `<button class="mk-save${saved ? ' on' : ''}" data-mk-save="${esc(r.id)}"
          aria-pressed="${saved}" title="${esc(saved ? T('Saved — click to remove', 'محفوظ — اضغط للإزالة') : T('Save for later', 'حفظ'))}"
          aria-label="${esc(saved ? T('Remove from saved', 'إزالة من المحفوظات') : T('Save for later', 'حفظ'))}">${ui.icon(saved ? 'bookmark-check' : 'bookmark')}</button>` : ''}
      </div>
      <div class="mk-body">
        ${r.origin === 'sample'
          /* 20261128170000 required this and nothing ever drew it: ten of the
             profiles in here were written to fill an empty marketplace, and a
             producer reading four credits and a rating had no way to tell. The
             booking is refused server-side either way; this is so nobody gets
             that far believing it is a person. */
          ? `<p class="mk-sample">${ui.icon('info')}${esc(T('Sample profile', 'ملف نموذجي'))}</p>` : ''}
        <div class="mk-who">
          <span class="mk-av" style="--h:${MPH.hue(name || '')}" aria-hidden="true">${
            r.photo_path ? `<img src="${esc(ctx.api.talentPhotoUrl(r.photo_path))}" alt="" loading="lazy">` : esc(ui.initials(name))}</span>
          <h3 class="mk-name"><span class="mk-name-t" dir="auto">${esc(name)}</span>${r.verified ? `<span class="mk-tick" title="${esc(T('Verified by Klaket', 'موثّق من كلاكيت'))}">${ui.icon('badge-check')}</span>` : ''}</h3>
        </div>
        <p class="mk-role">${esc(role || '')}</p>
        <p class="mk-meta">
          ${r.city ? `${ui.icon('map-pin')}${esc(MPH.cities.label(r.city))}` : ''}
          ${r.travels ? `<span class="mk-dim">· ${esc(T('travels', 'يسافر'))}</span>` : ''}
          ${r.years_exp ? `<span class="mk-dim">· ${esc(MPH.yearsLabel(r.years_exp))}</span>` : ''}
        </p>
        <p class="mk-rate-row"${ratingLabel(r, role)}>${ratingBit(r, role, role)}</p>
        ${/* The one thing a producer scanning a grid cannot get any other way
             without opening every profile. Absent rather than guessed when the
             availability read failed, and absent when they are solidly booked
             for the next two months — "not free" is what the silence means. */
          freeLabel(free) ? `<p class="mk-free">${ui.icon('calendar-check')}${esc(freeLabel(free))}</p>` : ''}
        ${r.verified_credits ? `<p class="mk-credits">${ui.icon('circle-check')}${esc(ar ? `${r.verified_credits} عمل موثّق` : `${r.verified_credits} verified ${r.verified_credits === 1 ? 'credit' : 'credits'}`)}</p>` : ''}
        ${r.day_rate
          /* Isolated, because "2,800 SAR" followed by "/day" is a run of Latin
             and neutral characters inside an Arabic card: bidi reorders it and
             the price ends up reading "SAR/day 2,800". And the unit now uses
             the wording talent-me.js already settled on for the same idea,
             rather than an untranslated "/day" beside Arabic. */
          ? `<p class="mk-money" dir="ltr">${Number(r.day_rate).toLocaleString('en-US')} SAR<span class="mk-dim">${T('/day', ' · باليوم')}</span></p>`
          /* §review 86: `r.day_rate` is null for two different reasons — nobody has put a rate on file, or
             there is one and it is kept private (talent_search's `case when v.show_rate then v.day_rate end`
             makes both land here as null) — and by the time the card sees it the two are indistinguishable
             without exposing the hidden figure. An empty line read as the card forgetting to load; this
             reads as the card choosing not to say, which is true either way: ask and find out. */
          : `<p class="mk-rate-ask mk-dim">${esc(T('Rate on request', 'السعر عند الطلب'))}</p>`}
      </div>
    </article>`;
  };

  /* ---------------------------------------------------------------- filter controls

     Every option says how many people it would leave, counted against everything else already selected.
     That one number is what the rail was missing: without it the only way to learn that nobody in Dammam
     does sound was to pick Dammam, lose the rest of your selection, and read "Nobody matches that".
     An option that would leave nobody is shown, dimmed and disabled, rather than hidden — seeing the zero
     is the answer to the question, and a list that silently reorders itself as you click is worse. */
  const n0 = (counts, v) => Number((counts || {})[v] || 0);

  /* Stored as ISO codes, which is right for a column and wrong for a label: a producer scanning the rail
     reads "Arabic", not "ar". Intl knows every code either way round, so nothing here needs a table. */
  const langName = (code, lang) => {
    try {
      const n = new Intl.DisplayNames([lang === 'ar' ? 'ar' : 'en'], { type: 'language' }).of(String(code));
      return n && n !== code ? n : String(code).toUpperCase();
    } catch (e) { void e; return String(code).toUpperCase(); }
  };

  const optRow = (field, v, label, count, on, kind = 'checkbox') => `
    <label class="mk-opt${count ? '' : ' mk-opt-0'}${on ? ' on' : ''}">
      <input type="${kind}" ${kind === 'radio' ? `name="mk-${field}"` : ''} data-f-opt="${field}" data-v="${esc(String(v))}"
             ${on ? 'checked' : ''} ${count || on ? '' : 'disabled'}>
      <span class="mk-opt-l" dir="auto">${esc(label)}</span>
      <span class="mk-opt-n num">${count}</span>
    </label>`;

  /* A collapsed group still has to say what it is doing, or closing it hides the filter rather than the
     control. So the header carries the selection itself — "Camera, Art" — not just a count. */
  const group = (s, id, title, summary, body, { force = false } = {}) => {
    const open = s.open === null ? force : s.open === id || (Array.isArray(s.open) && s.open.includes(id));
    return `<details class="mk-g" data-g="${id}"${open ? ' open' : ''}>
      <summary><span class="mk-g-t">${esc(title)}</span>${summary
        ? `<span class="mk-g-s" dir="auto">${esc(summary)}</span>` : ''}<span class="mk-g-caret"></span></summary>
      <div class="mk-g-b">${body}</div>
    </details>`;
  };

  /* Long lists are cut to six with the rest behind a disclosure, because a department list that runs to
     nine wrapped pills was most of why the rail felt like a wall. Anything already chosen is pulled to the
     top so it can never be the thing hidden. */
  const SHOW = 6;
  const ZEROS_UP_TO = 12;
  const capped = (items, field, s, more, { keepZeros = false } = {}) => {
    const chosen = s[field] || [];
    /* An empty option is worth showing in a short group — "Other 0" answers the question without a click —
       and is a wall in a long one. The role list holds fifty-six crafts of which forty are empty on a young
       marketplace, so there the zeros are dropped. Typing in the role search brings them back, because
       then they are what was asked for and "no match" is the useful answer.
       §87: the dropped count used to print as "<n> more with nobody yet" — a sentence that told the
       producer how many options were missing without telling them anything they could act on. Omitting
       them is the fix; there is nothing useful left to say about what was left out. */
    const dropZeros = !keepZeros && items.length > ZEROS_UP_TO;
    const list = dropZeros ? items.filter((i) => i.n > 0 || chosen.includes(String(i.v))) : items;
    const sorted = [...list].sort((a, b) => (chosen.includes(String(b.v)) ? 1 : 0) - (chosen.includes(String(a.v)) ? 1 : 0));
    const head = sorted.slice(0, SHOW), tail = sorted.slice(SHOW);
    const row = (i) => optRow(field, i.v, i.label, i.n, chosen.includes(String(i.v)));
    return head.map(row).join('') +
      (tail.length ? `<details class="mk-more-opts"><summary>${esc(more)} (${tail.length})</summary>
        ${tail.map(row).join('')}</details>` : '');
  };

  /* Skills and dialects stay as chips: they are short, unordered and read as tags rather than as a list
     somebody scans down. */
  const multiChips = (field, items, chosen) => `<div class="mk-chips" role="group">
      ${items.map((v) => `<button class="mk-chip${chosen.includes(v) ? ' on' : ''}" data-f-multi="${field}" data-v="${esc(v)}">${esc(v)}</button>`).join('')}
    </div>`;

  /* The one filter that is still a single choice, and still pills, because it is the axis everything else
     hangs off: choosing Cast changes which groups below are even relevant. */
  const segmented = (name, items, now, allLabel, allCount) => `<div class="mk-seg" role="group">
      <button class="mk-seg-b${now ? '' : ' on'}" data-f="${name}" data-v="" aria-pressed="${!now}">${esc(allLabel)}<span class="num">${allCount}</span></button>
      ${items.map((i) => `<button class="mk-seg-b${now === String(i.v) ? ' on' : ''}" data-f="${name}" data-v="${esc(i.v)}"
        aria-pressed="${now === String(i.v)}">${esc(i.label)}<span class="num">${i.n}</span></button>`).join('')}
    </div>`;

  function renderPage(ctx, d) {
    const ui = ctx.ui;
    const s = st(ctx);
    const ar = MPH.state.lang === 'ar';
    const T = (en, arx) => (ar ? arx : en);
    const fc = d.counts || {};
    const by = (list) => Object.fromEntries((list || []).map((x) => [String(x.v), x.n]));
    const cDept = by(fc.depts), cCity = by(fc.cities), cLang = by(fc.langs), cKind = by(fc.kinds), cRole = by(fc.roles);
    const roles = d.facets.roles || [];
    const nActive = activeCount(s);

    /* "Cast" was in two groups at once — a value under Who, and a department under Department — so the
       same filter was offered twice with different results. The department list follows Who instead:
       choosing Cast makes a department choice meaningless, and choosing Crew takes Cast out of it. */
    const castDept = (r) => r.dept === 'Cast' || r.kind === 'cast';
    const roleScope = roles.filter((r) => (s.kind === 'cast' ? castDept(r) : s.kind === 'crew' ? !castDept(r) : true));
    /* Cast is deliberately not in this list even when Who is Everyone. It was in both groups, and picking it
       in either did the same thing — the same filter offered twice, under two names, which is most of why
       the rail read as arbitrary. Who owns that distinction; Department means the crew departments. */
    /* The VALUE stays the English dept — it is what the database stores and what the filter sends — and only
       the LABEL is translated. Filtering on a translated string would match nothing. */
    const deptAr = Object.fromEntries((d.facets.roles || []).map((r) => [r.dept, r.dept_ar || r.dept]));
    const deptLabel = (v) => (ar ? (deptAr[v] || v) : v);
    const deptItems = [...new Set(roleScope.filter((r) => !castDept(r)).map((r) => r.dept))].filter(Boolean)
      .map((v) => ({ v, label: deptLabel(v), n: n0(cDept, v) }))
      .sort((x, y) => y.n - x.n || String(x.v).localeCompare(String(y.v)));
    const inDept = (s.depts.length ? roleScope.filter((r) => s.depts.includes(r.dept)) : roleScope);
    const rq = (s.roleQ || '').trim().toLowerCase();
    const roleItems = inDept
      .filter((r) => !rq || String(r.en || '').toLowerCase().includes(rq) || String(r.ar || '').includes(rq))
      .map((r) => ({ v: r.id, label: ar ? r.ar : r.en, n: n0(cRole, r.id) }))
      .sort((x, y) => y.n - x.n || String(x.label).localeCompare(String(y.label)));
    /* The value is the code the filter sends; the label is the name in the
     language on screen. They used to be the same string, which is exactly how
     one city could become two. */
    const cityItems = (fc.cities || []).map((x) => ({ v: x.v, label: MPH.cities.label(x.v), n: x.n }));
    const langItems = (fc.langs || []).map((x) => ({ v: x.v, label: langName(x.v, MPH.state.lang), n: x.n }));
    const skills = (d.facets.skills || []).filter(Boolean);
    const dialects = (d.facets.dialects || []).filter(Boolean);
    /* The rail already refuses to offer an option nobody is behind. This row did not, so as soon as a
       department narrowed things its tail filled up with roles counting 0 — a filter whose own label
       promises an empty grid. Same field, same question, so it now follows the same rule. A role already
       chosen stays at any count, or there would be no way left to switch it back off. */
    const chipRoles = roleItems.filter((x) => x.n > 0 || s.roles.includes(x.v)).slice(0, 8);
    const roleName = (id) => { const r = roles.find((x) => x.id === id); return r ? (ar ? r.ar : r.en) : ''; };
    const some = (arr, all) => (arr.length ? arr.join(', ') : all);

    const head = ui.pageHead({
      eyebrow: 'Klaket',
      title: T('Marketplace', 'السوق'),
      sub: `${d.total} ${d.total === 1 ? T('person', 'شخص') : T('people', 'أشخاص')} · ${T('crew and cast across Saudi Arabia', 'طاقم وممثلون في السعودية')}`,
    });

    /* Everything in force, in one line, each removable on its own. Without it a collapsed group can hide a
       filter the reader has forgotten setting, and the only remedy is to clear the lot and start again. */
    const pills = [];
    if (s.kind) pills.push({ f: 'kind', v: '', label: s.kind === 'cast' ? T('Cast', 'تمثيل') : T('Crew', 'طاقم') });
    s.depts.forEach((v) => pills.push({ f: 'depts', v, label: deptLabel(v) }));
    s.roles.forEach((v) => pills.push({ f: 'roles', v, label: roleName(v) || T('Role', 'مهنة') }));
    s.cities.forEach((v) => pills.push({ f: 'cities', v, label: MPH.cities.label(v) }));
    s.langs.forEach((v) => pills.push({ f: 'langs', v, label: langName(v, MPH.state.lang) }));
    s.skills.forEach((v) => pills.push({ f: 'skills', v, label: v }));
    s.dialects.forEach((v) => pills.push({ f: 'dialects', v, label: v }));
    if (s.freeFrom || s.freeTo) pills.push({ f: 'free', v: '',
      label: `${T('Free', 'متاح')} ${s.freeFrom || '…'}${(s.freeTo && s.freeTo !== s.freeFrom) ? ` → ${s.freeTo}` : ''}` });
    if (s.minRating) pills.push({ f: 'minRating', v: '', label: `${s.minRating}+ ★` });
    if (s.age) pills.push({ f: 'age', v: '', label: `${T('plays', 'يؤدي')} ${s.age}` });
    if (s.maxRate) pills.push({ f: 'maxRate', v: '', label: `≤ ${s.maxRate} SAR` });
    if (s.verified) pills.push({ f: 'verified', v: '', label: T('Verified', 'موثّق') });
    if (s.travels) pills.push({ f: 'travels', v: '', label: T('Travels', 'يسافر') });

    const activeBar = pills.length ? `<div class="mk-active">
      ${pills.map((p) => `<button class="mk-pill" data-f-drop="${p.f}" data-v="${esc(String(p.v))}"
        aria-label="${esc(T('Remove', 'إزالة'))} ${esc(p.label)}"><span dir="auto">${esc(p.label)}</span>${ui.icon('x')}</button>`).join('')}
      <button class="mk-clear-link" data-mk-clear>${esc(T('Clear all', 'مسح الكل'))}</button>
    </div>` : '';

    /* §85: the shortlist already worked — toggle_shortlist wrote it, my_shortlist read it back — but
       nothing ever showed it to the person who built it. This is that: the same grid, filtered to the
       ids my_shortlist returned, rather than a second screen the saved set would have to be kept in sync
       with. It only covers whoever the current filters would already show (see SAVED_LIMIT above), so a
       saved person who no longer matches the rail — a city changed, a role dropped — drops out of view
       until the filters that hid them are cleared, same as anyone else. */
    const shownRows = s.saved ? d.rows.filter((r) => d.saved.has(r.id)) : d.rows;
    const shownTotal = s.saved ? shownRows.length : d.total;

    const rail = `<aside class="mk-rail${s.sheet ? ' is-open' : ''}" id="mk-rail">
      <div class="mk-rail-head">
        <h2>${esc(T('Filters', 'عوامل التصفية'))}</h2>
        <button class="mk-sheet-x" data-mk-sheet="0" aria-label="${esc(T('Close filters', 'إغلاق'))}">${ui.icon('x')}</button>
      </div>
      <div class="mk-rail-scroll">
        <label class="mk-search">
          ${ui.icon('search')}
          <input type="search" data-mk-q value="${esc(s.q)}" dir="auto"
                 placeholder="${esc(T('Search a name, a craft, a city', 'ابحث بالاسم أو المهنة أو المدينة'))}" aria-label="${esc(T('Search talent', 'بحث'))}">
        </label>

        ${segmented('kind', [{ v: 'crew', label: T('Crew', 'طاقم'), n: n0(cKind, 'crew') },
                             { v: 'cast', label: T('Cast', 'تمثيل'), n: n0(cKind, 'cast') }],
                    s.kind, T('Everyone', 'الجميع'), Number(fc.total || 0))}

        ${/* The filter a producer reaches for first and the one the rail did not have: every other control
              narrows by who somebody is, this one answers whether they can actually do the job. Kept open
              by default for that reason. "Free" means no block of theirs overlaps the window. */''}
        ${group(s, 'free', T('Free on', 'متاح في'),
          s.freeFrom || s.freeTo ? `${s.freeFrom || '…'} → ${s.freeTo || s.freeFrom}` : T('Any dates', 'أي تاريخ'),
          `<div class="mk-dates">
             <label><span class="tiny faint">${esc(T('From', 'من'))}</span>
               <input type="date" data-f-date="freeFrom" value="${esc(s.freeFrom || '')}"></label>
             <label><span class="tiny faint">${esc(T('To', 'إلى'))}</span>
               <input type="date" data-f-date="freeTo" value="${esc(s.freeTo || '')}"></label>
           </div>
           <p class="mk-none">${esc(T('Shows only people with no clashing dates. Anyone who has not filled in a calendar counts as free.',
                                       'يعرض فقط من ليس لديهم ارتباط في هذه التواريخ. من لم يسجّل أيامه يُعتبر متاحًا.'))}</p>`,
          { force: !!(s.freeFrom || s.freeTo) })}

        ${s.kind === 'cast' ? '' : group(s, 'dept', T('Department', 'القسم'), some(s.depts.map(deptLabel), T('All', 'الكل')),
          capped(deptItems, 'depts', s, T('Show all', 'عرض الكل')), { force: true })}

        ${group(s, 'role', T('Role', 'المهنة'), some(s.roles.map(roleName).filter(Boolean), T('Any', 'أي')),
          `${inDept.length > 8 ? `<label class="mk-find">${ui.icon('search')}
             <input type="search" data-mk-roleq value="${esc(s.roleQ || '')}" dir="auto"
                    placeholder="${esc(T('Find a craft', 'ابحث عن مهنة'))}" aria-label="${esc(T('Find a role', 'ابحث عن مهنة'))}"></label>` : ''}
           ${roleItems.length ? capped(roleItems, 'roles', s, T('Show all', 'عرض الكل'), { keepZeros: !!rq })
                              : `<p class="mk-none">${esc(T('No craft matches that', 'لا توجد مهنة مطابقة'))}</p>`}`)}

        ${group(s, 'city', T('City', 'المدينة'), some(s.cities, T('Anywhere', 'كل المدن')),
          capped(cityItems, 'cities', s, T('Show all', 'عرض الكل')))}

        ${group(s, 'rating', T('Rating', 'التقييم'), s.minRating ? `${s.minRating}+` : T('Any', 'أي'),
          `${optRow('minRating', '', T('Any rating', 'أي تقييم'), Number(fc.total || 0), !s.minRating, 'radio')}
           ${optRow('minRating', '4', '4.0+ ★', n0(fc.ratings, '4'), String(s.minRating) === '4', 'radio')}
           ${optRow('minRating', '4.5', '4.5+ ★', n0(fc.ratings, '4.5'), String(s.minRating) === '4.5', 'radio')}`)}

        ${langItems.length ? group(s, 'lang', T('Language', 'اللغة'), some(s.langs.map((v) => langName(v, MPH.state.lang)), T('Any', 'أي')),
          capped(langItems, 'langs', s, T('Show all', 'عرض الكل'))) : ''}

        ${/* Only for cast, and only because these are the questions a casting director actually asks.
              Showing them to somebody searching for a gaffer would be noise. */''}
        ${s.kind === 'cast' ? group(s, 'casting', T('Casting', 'بيانات التمثيل'),
            [s.age ? `${T('plays', 'يؤدي')} ${s.age}` : '', ...s.skills, ...s.dialects].filter(Boolean).join(', ') || T('Any', 'أي'),
            `<label class="mk-num"><span>${esc(T('Plays age', 'يؤدي عمر'))}</span>
               <input type="number" min="0" max="120" data-f-num="age" value="${esc(String(s.age || ''))}" placeholder="30"></label>
             ${skills.length ? `<div class="mk-sub"><span>${esc(T('Skills', 'مهارات'))}</span>${multiChips('skills', skills, s.skills)}</div>` : ''}
             ${dialects.length ? `<div class="mk-sub"><span>${esc(T('Dialects', 'اللهجات'))}</span>${multiChips('dialects', dialects, s.dialects)}</div>` : ''}`,
            { force: true }) : ''}

        ${/* A rate only means something once a role is chosen: the unit comes from the role, and somebody
              holding one above-the-line and one below-the-line role has no single unit of their own. */''}
        ${s.roles.length ? group(s, 'rate', T('Day rate', 'السعر اليومي'), s.maxRate ? `≤ ${s.maxRate}` : T('Any', 'أي'),
          `<label class="mk-num"><span>${esc(T('Up to', 'حتى'))}</span>
             <input type="number" min="0" step="250" data-f-num="maxRate" value="${esc(String(s.maxRate || ''))}" placeholder="3000">
             <span class="mk-dim">SAR</span></label>`, { force: true }) : ''}

        <div class="mk-toggles">
          <label class="mk-check"><input type="checkbox" data-f-chk="verified"${s.verified ? ' checked' : ''}>
            <span>${esc(T('Verified only', 'موثّق فقط'))}</span></label>
          <label class="mk-check"><input type="checkbox" data-f-chk="travels"${s.travels ? ' checked' : ''}>
            <span>${esc(T('Willing to travel', 'يسافر للعمل'))}</span></label>
        </div>
      </div>
      <div class="mk-sheet-foot">
        <button class="btn btn-ghost btn-sm" data-mk-clear ${nActive ? '' : 'disabled'}>${esc(T('Clear', 'مسح'))}</button>
        <button class="btn btn-primary grow" data-mk-sheet="0">${esc(T('Show', 'عرض'))} ${shownTotal} ${esc(shownTotal === 1 ? T('result', 'نتيجة') : T('results', 'نتيجة'))}</button>
      </div>
    </aside>`;

    const results = shownRows.length
      ? `${myCard(ctx, d.mine, (d.free || {})[d.mine && d.mine.id])}
         <div class="mk-grid">${shownRows.map((r) => card(ctx, r, d.saved, (d.free || {})[r.id])).join('')}</div>
         ${!s.saved && d.total > d.rows.length
            ? `<div class="mk-more"><button class="btn btn-outline" data-mk-more>${ui.icon('chevron-down')}${esc(T('Show more', 'عرض المزيد'))}</button></div>` : ''}`
      : (s.saved
          ? ui.empty('bookmark', T('Nothing saved matches this', 'لا شيء محفوظ يطابق هذا'),
              T('Nobody you have saved matches the current filters. Clear them, or turn Saved off to see everyone again.',
                'لا أحد ممن حفظته يطابق عوامل التصفية الحالية. امسحها، أو أطفئ "المحفوظون" لرؤية الجميع.'),
              `<button class="btn btn-sm btn-outline" data-mk-saved-toggle>${esc(T('Show everyone', 'عرض الجميع'))}</button>`)
          : ui.empty('search-x', T('Nobody matches that', 'لا أحد يطابق البحث'),
              T('Loosen a filter — the number beside each option says how many people it would leave.',
                'خفّف أحد عوامل التصفية — الرقم بجانب كل خيار يوضح عدد الأشخاص المتبقين.'),
              nActive ? `<button class="btn btn-sm btn-outline" data-mk-clear>${esc(T('Clear all', 'مسح الكل'))}</button>` : ''));

    return `<div class="page mk-page">
      ${head}
      <div class="mk-layout">
        ${rail}
        <button class="mk-scrim" data-mk-sheet="0" tabindex="-1" aria-hidden="true"></button>
        <section class="mk-results">
          <div class="mk-top">
            <button class="mk-filter-btn" data-mk-sheet="1" aria-controls="mk-rail" aria-expanded="${!!s.sheet}">
              ${ui.icon('sliders-horizontal')}${esc(T('Filters', 'تصفية'))}${nActive ? `<span class="mk-badge num">${nActive}</span>` : ''}</button>
            ${ctx.session ? `<button class="mk-saved-btn${s.saved ? ' on' : ''}" data-mk-saved-toggle
                aria-pressed="${!!s.saved}" title="${esc(T('People you have saved for later', 'من حفظته لوقت لاحق'))}">
                ${ui.icon('bookmark')}${esc(T('Saved', 'المحفوظون'))}${d.saved.size ? `<span class="mk-badge num">${d.saved.size}</span>` : ''}</button>` : ''}
            <div class="mk-count" role="status" aria-live="polite">${shownTotal} ${shownTotal === 1 ? T('result', 'نتيجة') : T('results', 'نتيجة')}</div>
            <label class="mk-sort"><span>${esc(T('Sort', 'ترتيب'))}</span>
              <span class="mk-sort-w">
                <select data-f-sel="sort" aria-label="${esc(T('Sort results', 'ترتيب النتائج'))}">
                  ${[['rating', T('Best rated', 'الأعلى تقييمًا')], ['credits', T('Most credits', 'الأكثر أعمالًا')],
                     ['recent', T('Recently active', 'الأحدث نشاطًا')], ['name', T('Name', 'الاسم')]]
                    .map(([v, l]) => `<option value="${v}"${s.sort === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}
                </select>${ui.icon('chevron-down')}</span></label>
          </div>
          <!-- The crafts people actually search by, one tap away. They were
               reachable only by opening Role in the rail and scrolling the whole
               taxonomy; these are the ones with somebody behind them, commonest
               first, which is the question a producer arrives with. -->
          ${/* Applied filters belong OVER the results, not inside the panel. They were in the rail, which on a
                phone IS the sheet — so the one thing that explains the "3" on the Filters button was hidden
                behind the Filters button. Out here they are readable without opening anything, and each one
                still removes exactly the value it names. */''}
          ${activeBar}
          ${chipRoles.length > 1 ? `<div class="mk-rolechips" role="group" aria-label="${esc(T('Craft', 'المهنة'))}">
            ${s.roles.length ? `<button type="button" class="chip" data-mk-roleclear>${esc(T('Any craft', 'أي مهنة'))}</button>` : ''}
            ${chipRoles.map((x) => `<button type="button" class="chip${s.roles.includes(x.v) ? ' on' : ''}"
              data-mk-rolechip="${esc(x.v)}" aria-pressed="${s.roles.includes(x.v)}">${esc(x.label)}<span class="faint">${x.n}</span></button>`).join('')}
          </div>` : ''}
          ${results}
        </section>
      </div>
    </div>`;
  }

  /* The one place the filter state becomes query parameters. Both the search and the counts take exactly
     the same arguments, so the numbers beside the options can never describe a different question than
     the results do. */
  const params = (s) => ({
    p_q: s.q || null,
    p_role_ids: s.roles.length ? s.roles : null,
    p_depts: s.depts.length ? s.depts : null,
    p_cities: s.cities.length ? s.cities : null,
    p_travels: s.travels ? true : null,
    p_min_rating: s.minRating ? Number(s.minRating) : null,
    p_verified: !!s.verified,
    p_langs: s.langs.length ? s.langs : null,
    p_kind: s.kind || null,
    p_age: s.age ? Number(s.age) : null,
    p_skills: s.skills.length ? s.skills : null,
    p_dialects: s.dialects.length ? s.dialects : null,
    p_max_rate: s.maxRate ? Number(s.maxRate) : null,
    // one end is enough: a single day is a window of one
    p_free_from: s.freeFrom || s.freeTo || null,
    p_free_to: s.freeTo || s.freeFrom || null,
  });

  async function search(ctx) {
    const s = st(ctx);
    /* §85: "Saved" is a read over the same search, not a second screen — it fetches the one page everyone
       in the current filters could be on (the RPC's own cap, 60) instead of the usual 24, so the saved
       set is not missing anyone just because they fell on page two. No pagination of its own: a shortlist
       is meant to be short. */
    const limit = s.saved ? SAVED_LIMIT : PAGE;
    const offset = s.saved ? 0 : s.page * PAGE;
    const { data, error } = await ctx.sb.rpc('talent_search',
      { ...params(s), p_sort: s.sort || 'rating', p_limit: limit, p_offset: offset });
    if (error) throw new Error(error.message);
    const rows = data || [];
    return { rows, total: rows.length ? Number(rows[0].total) : 0 };
  }

  async function counts(ctx) {
    const { data, error } = await ctx.sb.rpc('talent_facet_counts', params(st(ctx)));
    // the numbers are an aid, not the page: if they fail the filters still work, they just stop advising
    if (error) { console.warn('facet counts', error.message); return {}; }
    return data || {};
  }

  MPH.view('marketplace', {
    async load(ctx) {
    /* The city list before anything renders: a card holds a code, and the name
       it shows comes from here. Without it the page prints "riyadh" at people.
       One query, 21 rows, resolved once per page load. */
    await MPH.cities.load();
      /* Arriving from a production's Crew & Talent with its shoot dates in the address: the search opens
         already narrowed to people free for that shoot. Applied once, on arrival — after that the rail is
         the producer's to change, so a repaint must not keep forcing it back. */
      const [from, to] = ctx.params || [];
      if (from && /^\d{4}-\d{2}-\d{2}$/.test(from) && ctx.state.mkFrom !== from) {
        ctx.state.mkFrom = from;
        Object.assign(st(ctx), { freeFrom: from, freeTo: /^\d{4}-\d{2}-\d{2}$/.test(to || '') ? to : from, page: 0 });
      }
      const [facets, found, fc, saved] = await Promise.all([
        ctx.sb.rpc('talent_facets').then((r) => { if (r.error) throw new Error(r.error.message); return r.data || {}; }),
        search(ctx),
        counts(ctx),
        // a visitor with no account keeps no shortlist, and asking would only 401
        ctx.session ? ctx.sb.rpc('my_shortlist', {}).then((r) => new Set(r.data || [])) : Promise.resolve(new Set()),
      ]);
      /* When each of these people is next free, read from talent_unavailable —
         the same rows the Free-on filter uses, so a card cannot claim a day the
         filter would have excluded them for. One query for the page rather than
         one per card. */
      const free = await freeWindows(ctx, (found.rows || []).map((r) => r.id));
      /* A freelancer browsing the marketplace is also IN it, and had no way to
         see what a producer sees. Only asked for when there is a session;
         my_talent returns null for anyone without a profile. */
      const mine = ctx.session ? await ctx.sb.rpc('my_talent').then((r) => (r.error ? null : r.data)) : null;
      /* Their own free window is not in the page's results — they may be
         filtered out of their own search — so it is asked for separately. */
      if (mine && mine.id && !(mine.id in free)) Object.assign(free, await freeWindows(ctx, [mine.id]));
      return { facets, counts: fc, rows: found.rows, total: found.total, saved, free, mine };
    },

    render: renderPage,

    mount(root, ctx, d) {
      const s = st(ctx);

      /* Which groups are open is a property of the page, not of the filters, so it is read back off the DOM
         before every repaint. Otherwise ticking a box inside a group would close the group under the cursor. */
      const readOpen = () => {
        const els = root.querySelectorAll('details.mk-g');
        if (els.length) s.open = [...els].filter((x) => x.open).map((x) => x.dataset.g);
      };
      const paint = () => {
        if (!root.isConnected) return;
        root.innerHTML = renderPage(ctx, d);
        MPH.icons();
      };

      const rerun = async ({ append = false, keepFocus = '' } = {}) => {
        readOpen();
        try {
          const [found, fc] = await Promise.all([search(ctx), counts(ctx)]);
          d.rows = append ? d.rows.concat(found.rows) : found.rows;
          d.total = found.total;
          d.counts = fc;
          paint();
          if (keepFocus) {
            const el = root.querySelector(keepFocus);
            if (el) { el.focus(); if (el.setSelectionRange && el.value) el.setSelectionRange(el.value.length, el.value.length); }
          }
        } catch (ex) { ctx.toastError(ex); }
      };

      // a list filter toggles; everything else is set outright
      const toggle = (field, value) => {
        if (LIST.includes(field)) {
          const set = new Set(s[field]);
          set.has(value) ? set.delete(value) : set.add(value);
          s[field] = [...set];
          // the role list is scoped to the department, so a role outside the new scope cannot stay chosen
          if (field === 'depts' && s.roles.length) {
            const inScope = new Set((d.facets.roles || [])
              .filter((r) => !s.depts.length || s.depts.includes(r.dept)).map((r) => r.id));
            s.roles = s.roles.filter((id) => inScope.has(id));
          }
        } else if (field === 'minRating') {
          s.minRating = value ? Number(value) : 0;
        } else {
          s[field] = value;
        }
        s.page = 0;
      };

      root.addEventListener('click', async (e) => {
        const sheet = e.target.closest('[data-mk-sheet]');
        if (sheet) { readOpen(); s.sheet = sheet.dataset.mkSheet === '1'; return void paint(); }

        const seg = e.target.closest('[data-f]');
        if (seg) {
          const f = seg.dataset.f;
          s[f] = seg.dataset.v;
          /* Who reshapes what is below it: the department and role lists are scoped by it, and the casting
             questions only exist for cast. Carrying the old choices across would filter on options that are
             no longer offered — a result set nothing on screen explains. */
          if (f === 'kind') Object.assign(s, { depts: [], roles: [], skills: [], dialects: [], age: '', maxRate: '', roleQ: '' });
          s.page = 0;
          return void rerun();
        }

        /* The chip row above the results toggles the same `roles` filter the
           rail does, so the two can never disagree about what is selected. */
        const rc = e.target.closest('[data-mk-rolechip]');
        if (rc) {
          const v = rc.dataset.mkRolechip;
          s.roles = s.roles.includes(v) ? s.roles.filter((x) => x !== v) : [...s.roles, v];
          s.page = 0;
          return void rerun();
        }
        if (e.target.closest('[data-mk-roleclear]')) { s.roles = []; s.page = 0; return void rerun(); }

        const drop = e.target.closest('[data-f-drop]');
        if (drop) {
          const f = drop.dataset.fDrop, v = drop.dataset.v;
          if (f === 'free') { s.freeFrom = ''; s.freeTo = ''; }
          else if (LIST.includes(f)) s[f] = s[f].filter((x) => String(x) !== v);
          else if (f === 'verified' || f === 'travels') s[f] = false;
          else if (f === 'minRating') s.minRating = 0;
          else s[f] = '';
          s.page = 0;
          return void rerun();
        }

        if (e.target.closest('[data-mk-saved-toggle]')) {
          s.saved = !s.saved;
          s.page = 0;
          return void rerun();
        }

        const sv = e.target.closest('[data-mk-save]');
        if (sv) {
          e.stopPropagation();                      // saving is not opening the profile
          const id = sv.dataset.mkSave;
          sv.disabled = true;
          try {
            const r = ctx.api.must(await ctx.sb.rpc('toggle_shortlist', { p_talent: id }));
            r.saved ? d.saved.add(id) : d.saved.delete(id);
            sv.classList.toggle('on', r.saved);
            sv.setAttribute('aria-pressed', String(r.saved));
            sv.innerHTML = ctx.ui.icon(r.saved ? 'bookmark-check' : 'bookmark');
            if (MPH.icons) MPH.icons();
            sv.disabled = false;
          } catch (ex) { sv.disabled = false; ctx.toastError(ex); }
          return;
        }

        if (e.target.closest('[data-mk-clear]')) {
          const sheet0 = s.sheet;
          Object.assign(s, { ...BLANK, ...VIEW, open: s.open, sheet: sheet0 });
          return void rerun();
        }
        const multi = e.target.closest('[data-f-multi]');
        if (multi) { toggle(multi.dataset.fMulti, multi.dataset.v); return void rerun(); }
        if (e.target.closest('[data-mk-more]')) { s.page += 1; return void rerun({ append: true }); }
        const c = e.target.closest('.mk-card');
        if (c) MPH.go(`t.${c.dataset.handle}`);
      });

      root.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && s.sheet) { s.sheet = false; return void paint(); }
        const c = e.target.closest('.mk-card');
        if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); MPH.go(`t.${c.dataset.handle}`); }
      });

      root.addEventListener('change', (e) => {
        const dt = e.target.closest('[data-f-date]');
        if (dt) {
          s[dt.dataset.fDate] = dt.value;
          // picked back to front, which a producer will do: read it as the window they meant
          if (s.freeFrom && s.freeTo && s.freeFrom > s.freeTo) { const x = s.freeFrom; s.freeFrom = s.freeTo; s.freeTo = x; }
          s.page = 0;
          return void rerun();
        }
        const opt = e.target.closest('[data-f-opt]');
        if (opt) { toggle(opt.dataset.fOpt, opt.dataset.v); return void rerun(); }
        const sel = e.target.closest('[data-f-sel]');
        if (sel) { s[sel.dataset.fSel] = sel.value; s.page = 0; return void rerun(); }
        const chk = e.target.closest('[data-f-chk]');
        if (chk) { s[chk.dataset.fChk] = chk.checked; s.page = 0; return void rerun(); }
      });

      let nt = null, qt = null, rt = null;
      root.addEventListener('input', (e) => {
        const num = e.target.closest('[data-f-num]');
        if (num) {
          clearTimeout(nt);
          const sel = `[data-f-num="${num.dataset.fNum}"]`;
          nt = setTimeout(() => { s[num.dataset.fNum] = num.value; s.page = 0; rerun({ keepFocus: sel }); }, 350);
          return;
        }
        /* Finding a craft among forty is a local filter over a list already in hand, so it never hits the
           database — it only redraws the one group, and the field keeps the caret. */
        const rqi = e.target.closest('[data-mk-roleq]');
        if (rqi) {
          clearTimeout(rt);
          rt = setTimeout(() => { s.roleQ = rqi.value; readOpen(); paint();
            const el = root.querySelector('[data-mk-roleq]');
            if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 150);
          return;
        }
        const q = e.target.closest('[data-mk-q]');
        if (!q) return;
        clearTimeout(qt);
        qt = setTimeout(() => {
          s.q = q.value.trim(); s.page = 0;
          rerun({ keepFocus: '[data-mk-q]' });
        }, 250);
      });
    },
  });
})();
