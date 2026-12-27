/* Productions: list, filter, create. #productions.new opens the create form.
   The status names are database values (productions.status) and so are the stage filters built from them:
   the English spelling is stored and only the label is translated, which is why STATUS_AR is a lookup and
   not a replacement list. */
const PROD_STATUS_AR = {
  All: 'الكل', Briefing: 'الموجز', Development: 'التطوير', Bidding: 'العرض', 'Pre-production': 'ما قبل الإنتاج',
  Shooting: 'التصوير', 'Post-production': 'ما بعد الإنتاج', Delivered: 'تم التسليم',
};
const prodT = (en, ar) => MPH.T(en, ar);
MPH.statusLabel = (s) => prodT(s, PROD_STATUS_AR[s] || s);   // ui.statusPill reads this too

/* ---------------------------------------------------------------------------
   The Productions list: what it shows, in what order, and how you narrow it.

   The page used to sort by created_at, which meant a delivery two months late
   sorted exactly like one two months away, and a chip click refetched the
   whole view to filter rows already in memory. Everything here is in memory
   and in the URL: the state is five values, the list is derived from them,
   and the URL carries them so a filtered list can be sent to somebody.
   --------------------------------------------------------------------------- */
const PQ = {
  cache: { prods: [], stats: {} },
  redraw: null,
  /* The stage order, in one place. rows() kept its own copy, and the menu, the
     board and the progress bar all have to agree with it — three copies of an
     ordered list is three chances to disagree about what follows Bidding. */
  STAGES: ['Briefing', 'Development', 'Bidding', 'Pre-production', 'Shooting', 'Post-production', 'Delivered'],

  /* ---- state, which lives in the URL ---------------------------------
     It used to live in ctx.state, so it was lost on reload and could not be
     shared. replaceState rather than pushState: narrowing a list is not a
     place in history you want the Back button to walk through. */
  read() {
    let p;
    try { p = new URLSearchParams(location.search); } catch (e) { p = new URLSearchParams(); }
    return {
      scope: p.get('scope') || 'active',
      stage: p.get('stage') || '',
      q: p.get('q') || '',
      sort: p.get('sort') || 'attention',
      /* Which shape the same rows are drawn in. In the URL with the rest, so
         "here is the board, filtered to Shooting" is one link. Validated
         against the list rather than trusted: ?view=anything is a URL anyone
         can type, and an unknown value must fall back, not render nothing. */
      view: ['list', 'board', 'timeline'].includes(p.get('view')) ? p.get('view') : 'list',
    };
  },
  write(patch) {
    const now = Object.assign(PQ.read(), patch);
    const p = new URLSearchParams(location.search);
    Object.entries({ scope: 'active', stage: '', q: '', sort: 'attention', view: 'list' }).forEach(([k, dflt]) => {
      if (now[k] && now[k] !== dflt) p.set(k, now[k]); else p.delete(k);
    });
    const qs = p.toString();
    history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
  },

  /* ---- dates, said the way a person would ------------------------------
     "12 Dec" tells you nothing about whether to worry. Up to a fortnight out
     the relative form is the useful one; past that, the date is. */
  rel(ctx, iso, kind) {
    const T = MPH.T;
    if (!iso) return { text: T('Not set', 'غير محدد'), tone: 'faint' };
    const d = MPH.daysUntil(iso);
    const when = MPH.date(iso);
    if (kind === 'delivery' && d < 0) {
      return { text: T(`${Math.abs(d)} days late (was ${when})`, `متأخر ${Math.abs(d)} يوم (كان ${when})`), tone: 'late' };
    }
    if (d < 0) return { text: when, tone: 'faint' };
    if (d === 0) return { text: T('Today', 'اليوم'), tone: 'soon' };
    if (d === 1) return { text: T('Tomorrow', 'غدًا'), tone: 'soon' };
    if (d <= 14) return { text: T(`in ${d} days`, `خلال ${d} يوم`), tone: d <= 7 ? 'soon' : '' };
    return { text: when, tone: '' };
  },

  shooting(p) {
    if (!p.shoot_start) return false;
    const a = MPH.daysUntil(p.shoot_start);
    const b = p.shoot_end ? MPH.daysUntil(p.shoot_end) : a;
    return a <= 0 && b >= 0;
  },
  late(p) {
    return !!p.delivery && p.status !== 'Delivered' && MPH.daysUntil(p.delivery) < 0;
  },

  /* ---- the order ------------------------------------------------------
     "Needs attention" is four buckets, not a score: late first, then what is
     happening today, then what is coming, then everything with no dates. A
     score would be tunable and unexplainable; buckets can be read off the
     screen and argued with. */
  rank(p) {
    if (PQ.late(p)) return 0;
    if (PQ.shooting(p)) return 1;
    const next = [p.shoot_start, p.delivery]
      .filter((d) => d && MPH.daysUntil(d) >= 0)
      .sort()[0];
    return next ? 2 : 3;
  },
  nextDate(p) {
    return [p.shoot_start, p.delivery].filter((d) => d && MPH.daysUntil(d) >= 0).sort()[0] || null;
  },
  sorted(list, sort) {
    const by = {
      attention: (a, b) => {
        const r = PQ.rank(a) - PQ.rank(b);
        if (r) return r;
        if (PQ.rank(a) === 0) return MPH.daysUntil(a.delivery) - MPH.daysUntil(b.delivery);
        const an = PQ.nextDate(a), bn = PQ.nextDate(b);
        if (an && bn) return an < bn ? -1 : an > bn ? 1 : 0;
        return (b.created_at || '').localeCompare(a.created_at || '');
      },
      shoot: (a, b) => (a.shoot_start || '9999').localeCompare(b.shoot_start || '9999'),
      delivery: (a, b) => (a.delivery || '9999').localeCompare(b.delivery || '9999'),
      recent: (a, b) => (b.created_at || '').localeCompare(a.created_at || ''),
      az: (a, b) => (a.title || '').localeCompare(b.title || '', undefined, { sensitivity: 'base' }),
    };
    return [...list].sort(by[sort] || by.attention);
  },

  /* ---- search ---------------------------------------------------------- */
  hay(p) {
    return [p.title, p.title_ar, p.client_name, p.code, p.format]
      .filter(Boolean).join(' ').toLowerCase();
  },
  mark(text, q, esc) {
    const s = String(text == null ? '' : text);
    if (!q) return esc(s);
    const i = s.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return esc(s);
    return esc(s.slice(0, i)) + '<mark class="pl__hit">' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length));
  },

  inScope(p, scope) {
    /* Archived is a state of its own, orthogonal to stage: an archived row is
       never in Active, Delivered or All, and the Archived tab is nothing but
       those rows. "All" means all the live ones — a tab that quietly included
       archived work would make the counts disagree with every other view. */
    if (scope === 'archived') return !!p.archived_at;
    if (p.archived_at) return false;
    if (scope === 'delivered') return p.status === 'Delivered';
    if (scope === 'all') return true;
    return p.status !== 'Delivered';
  },
  apply(prods, q) {
    const term = q.q.trim().toLowerCase();
    return PQ.sorted(prods.filter((p) =>
      PQ.inScope(p, q.scope)
      && (!q.stage || p.status === q.stage)
      && (!term || PQ.hay(p).includes(term))), q.sort);
  },

  /* ---- the header line ------------------------------------------------
     What this page knows and the breadcrumb does not. Only the true parts:
     a clause is dropped rather than printed as zero. */
  summary(ctx, prods) {
    const T = MPH.T;
    /* Archived rows are in `prods` now so the Archived tab can find them, which
       means every count here has to exclude them explicitly. Miss one and the
       subtitle says "15 active" directly above a tab reading 13. */
    const live = prods.filter((p) => !p.archived_at && p.status !== 'Delivered');
    const bits = [T(`${live.length} active`, `${live.length} نشِط`)];
    const now = live.filter(PQ.shooting).length;
    if (now) bits.push(T(`${now} shooting now`, `${now} قيد التصوير`));
    const late = live.filter(PQ.late).length;
    if (late) bits.push(T(`${late} delivery late`, `${late} تسليم متأخر`));
    const week = live.filter((p) => p.shoot_start && MPH.daysUntil(p.shoot_start) >= 0 && MPH.daysUntil(p.shoot_start) <= 7).length;
    if (week) bits.push(T(`${week} shoot this week`, `${week} تصوير هذا الأسبوع`));
    return bits.join(' · ');
  },

  /* ---- the controls ---------------------------------------------------- */
  controls(ctx, prods, q) {
    const { esc } = ctx;
    const T = MPH.T;
    const tab = (id, label, n) => `<button type="button" class="pl__tab ${q.scope === id ? 'on' : ''}"
      data-scope="${id}" aria-pressed="${q.scope === id}">${esc(label)}<span class="faint">${n}</span></button>`;
    const live = prods.filter((p) => !p.archived_at && p.status !== 'Delivered');
    const done = prods.filter((p) => !p.archived_at && p.status === 'Delivered');
    const gone = prods.filter((p) => p.archived_at);

    /* Only stages that have rows, and only within the current tab. Eight
       fixed chips meant most of them read zero on most workspaces. */
    const pool = prods.filter((p) => PQ.inScope(p, q.scope));
    const stages = [...new Set(pool.map((p) => p.status))]
      .sort((a, b) => pool.filter((p) => p.status === b).length - pool.filter((p) => p.status === a).length);

    const SORTS = [
      ['attention', T('Needs attention', 'يحتاج انتباهك')],
      ['shoot', T('Shoot date', 'تاريخ التصوير')],
      ['delivery', T('Delivery date', 'تاريخ التسليم')],
      ['recent', T('Recently added', 'الأحدث إضافة')],
      ['az', T('A–Z', 'أ–ي')],
    ];

    return `
      <div class="pl__controls" data-plist-controls>
        <div class="pl__tabs" role="group" aria-label="${esc(T('Show', 'اعرض'))}">
          ${tab('active', T('Active', 'النشِطة'), live.length)}
          ${tab('delivered', T('Delivered', 'المسلَّمة'), done.length)}
          ${tab('all', T('All', 'الكل'), live.length + done.length)}
          ${gone.length ? tab('archived', T('Archived', 'المؤرشفة'), gone.length) : ''}
        </div>
        <div class="pl__search">
          ${MPH.ui.icon('search')}
          <input class="input pl__q" data-plist-q type="search" dir="auto"
                 value="${esc(q.q)}" placeholder="${esc(T('Search title, client, code  /', 'ابحث بالعنوان أو العميل أو الرمز  /'))}"
                 aria-label="${esc(T('Search productions', 'ابحث في الإنتاجات'))}">
          ${q.q ? `<button type="button" class="pl__x" data-clear-q aria-label="${esc(T('Clear search', 'امسح البحث'))}">${MPH.ui.icon('x')}</button>` : ''}
        </div>
        <div class="pl__views" role="group" aria-label="${esc(T('View', 'العرض'))}">
          ${[['list', 'list', T('List', 'قائمة'), '1'],
             ['board', 'columns-3', T('Board', 'لوحة'), '2'],
             ['timeline', 'gantt-chart', T('Timeline', 'جدول زمني'), '3']]
            .map(([id, icon, label, key]) => `<button type="button" class="pl__view ${q.view === id ? 'on' : ''}"
              data-view="${id}" aria-pressed="${q.view === id}"
              title="${esc(label)} (${key})" aria-label="${esc(label)}">${MPH.ui.icon(icon)}</button>`).join('')}
        </div>
        <details class="pl__sort" data-sortmenu${q.view === 'timeline' ? ' hidden' : ''}>
          <summary class="btn btn-sm btn-outline">${MPH.ui.icon('arrow-up-down')}<span>${esc((SORTS.find((s) => s[0] === q.sort) || SORTS[0])[1])}</span></summary>
          <div class="pl__sortmenu" role="menu">
            ${SORTS.map(([id, label]) => `<button type="button" role="menuitemradio" aria-checked="${q.sort === id}"
              class="pl__sortitem ${q.sort === id ? 'on' : ''}" data-sort="${id}">${esc(label)}</button>`).join('')}
          </div>
        </details>
        ${stages.length > 1 ? `<div class="pl__chips" role="group" aria-label="${esc(T('Stage', 'المرحلة'))}">
          <button type="button" class="chip ${!q.stage ? 'on' : ''}" data-stage="" aria-pressed="${!q.stage}">${esc(T('Any stage', 'أي مرحلة'))}</button>
          ${stages.map((s) => `<button type="button" class="chip ${q.stage === s ? 'on' : ''}" data-stage="${esc(s)}" aria-pressed="${q.stage === s}">${esc(MPH.statusLabel(s))}<span class="faint">${pool.filter((p) => p.status === s).length}</span></button>`).join('')}
        </div>` : ''}
      </div>`;
  },

  /* ---- the rows -------------------------------------------------------- */
  rows(ctx, prods, stats, q, canCreate) {
    const { ui, esc } = ctx;
    const T = MPH.T;
    const list = PQ.apply(prods, q);
    const term = q.q.trim();

    if (!prods.length) return PQ.empty(ctx, canCreate);

    if (!list.length) return PQ.nothing(ctx, prods, q);

    return `<div class="panel flush"><div class="pl">
      ${list.map((p) => {
        const [label, href, icon] = MPH.nextStep(p, stats[p.id] || {}, { clientOnly: !ctx.session.orgs.length });
        const shoot = PQ.rel(ctx, p.shoot_start, 'shoot');
        const del = PQ.rel(ctx, p.delivery, 'delivery');
        const now = PQ.shooting(p);
        const step = Math.max(1, PQ.STAGES.indexOf(p.status) + 1);
        const title = (MPH.state.lang === 'ar' && p.title_ar) || p.title;
        return `
          <div class="pl__row prow">
            <div class="pl__who">
              ${ui.prodThumb(p, 32)}
              <div class="pl__names">
                <a class="pl__title prow__link" dir="auto" href="#p.${p.id}.overview">${PQ.mark(title, term, esc)}</a>
                <span class="pl__meta tiny muted">${[p.client_name && PQ.mark(p.client_name, term, esc), p.format && PQ.mark(p.format, term, esc), p.code && PQ.mark(p.code, term, esc)].filter(Boolean).join(' · ')}</span>
              </div>
            </div>
            <div class="pl__stage">
              ${ui.statusPill(p.status)}
              <span class="pl__bar" aria-hidden="true">${PQ.STAGES.map((_, i) => `<i class="${i < step ? 'on' : ''}"></i>`).join('')}</span>
            </div>
            <div class="pl__next">
              <a class="btn btn-sm btn-outline" href="#${href}">${ui.icon(icon)}<span>${esc(label)}</span></a>
            </div>
            <div class="pl__date ${now ? 'is-now' : shoot.tone === 'soon' ? 'is-soon' : ''}">
              <span class="tiny muted">${T('Shoot', 'التصوير')}</span>
              <span>${now ? T('Shooting now', 'التصوير جارٍ') : esc(shoot.text)}</span>
            </div>
            <div class="pl__date ${del.tone === 'late' ? 'is-late' : del.tone === 'soon' ? 'is-soon' : ''}">
              <span class="tiny muted">${T('Delivery', 'التسليم')}</span>
              <span>${esc(del.text)}</span>
            </div>
            <button type="button" class="pl__more" data-more="${p.id}" aria-haspopup="menu"
              aria-expanded="false" aria-label="${esc(T('More', 'المزيد'))}">${ui.icon('ellipsis')}</button>
          </div>`;
      }).join('')}
    </div></div>`;
  },

  empty(ctx, canCreate) {
    const { ui } = ctx;
    const T = MPH.T;
    return ui.panel({ body: ui.empty('clapperboard',
      ctx.t('No productions yet'),
      T('Give it a title, a client and some dates — Klaket tracks the brief, crew, schedule and budget as it moves from Briefing to Delivered.',
        'أعطه عنوانًا وعميلًا وتواريخ، وكلاكيت يتابع الموجز والطاقم والجدول والميزانية من الموجز إلى التسليم.'),
      /* One call to action. There used to be two New production buttons on
         this screen at once, in the header and here. */
      canCreate ? `<div class="stack" style="align-items:center;gap:8px">
        <button class="btn btn-primary" data-new>${ui.icon('plus')}${ctx.t('New production')}</button>
        <a class="btn btn-ghost btn-sm" href="#team">${ui.icon('user-plus')}${ctx.t('Or invite someone to start one')}</a>
      </div>` : '') });
  },

  /* ---- the row menu ----------------------------------------------------
     Everything you can do to a production without opening it. It is the same
     menu on a list row and a board card, because the card is the row in
     another shape and giving them different verbs would be a trap. */
  menuHTML(ctx, p, can) {
    const T = MPH.T;
    const { esc, ui } = ctx;
    const item = (act, icon, label, extra = '') =>
      `<button type="button" role="menuitem" class="pop-item" data-act="${act}"${extra}>${ui.icon(icon)}<span>${esc(label)}</span></button>`;
    const stages = PQ.STAGES.map((st) => `
      <button type="button" role="menuitemradio" class="pop-item" data-act="stage:${esc(st)}"
              aria-checked="${st === p.status}">
        <span class="pop-tick">${st === p.status ? ui.icon('check') : ''}</span>
        <span>${esc(MPH.statusLabel(st))}</span></button>`).join('');
    return `
      <div class="pop-sec">
        ${item('open', 'arrow-right', T('Open', 'افتح'))}
        ${can ? item('edit', 'pencil', T('Edit details', 'عدّل التفاصيل')) : ''}
        ${can ? item('duplicate', 'copy-plus', T('Duplicate', 'نسخة جديدة')) : ''}
        ${item('link', 'link', T('Copy link', 'انسخ الرابط'))}
      </div>
      ${can ? `<div class="pop-sep" role="separator"></div>
      <div class="pop-sec" role="group" aria-label="${esc(T('Move to stage', 'انقل إلى مرحلة'))}">
        <p class="pop-head">${T('Move to stage', 'انقل إلى مرحلة')}</p>
        ${stages}
      </div>
      <div class="pop-sep" role="separator"></div>
      <div class="pop-sec">
        ${p.archived_at
          ? item('restore', 'archive-restore', T('Restore', 'استعادة'))
          : item('archive', 'archive', T('Archive', 'أرشفة'))}
      </div>` : ''}`;
  },

  /* The menu's verbs. Kept here rather than in mount() so the list, the board
     and anything later all run the same code for "Duplicate". */
  async act(ctx, act, p) {
    const T = MPH.T;
    if (act === 'open') return MPH.go(`p.${p.id}.overview`);
    if (act === 'edit') return MPH.openProductionForm(ctx, p);
    if (act === 'link') {
      const url = location.origin + (MPH.routes ? MPH.routes.toPath({ section: 'p', productionId: p.id, view: 'overview' }) : `/app/p/${p.id}/overview`);
      try {
        await navigator.clipboard.writeText(url);
        MPH.toast(T('Link copied', 'نُسخ الرابط'), 'link');
      } catch (e) {
        /* Clipboard needs a secure context and a user gesture, and refuses in
           some embedded browsers. Showing the URL beats a silent failure. */
        MPH.toast(url, 'link');
      }
      return null;
    }
    if (act.startsWith('stage:')) {
      const to = act.slice(6);
      if (to === p.status) return null;
      const from = p.status;
      ctx.api.must(await ctx.sb.from('productions').update({ status: to }).eq('id', p.id));
      p.status = to;
      PQ.redraw && PQ.redraw();
      MPH.toast(T(`Moved to ${MPH.statusLabel(to)}`, `نُقل إلى ${MPH.statusLabel(to)}`), 'check', '', {
        label: T('Undo', 'تراجع'),
        onClick: async () => {
          try {
            ctx.api.must(await ctx.sb.from('productions').update({ status: from }).eq('id', p.id));
            p.status = from; PQ.redraw && PQ.redraw();
          } catch (ex) { MPH.toastError(ex); }
        },
      });
      return null;
    }
    if (act === 'restore') {
      ctx.api.must(await ctx.sb.from('productions').update({ archived_at: null }).eq('id', p.id));
      p.archived_at = null;
      PQ.redraw && PQ.redraw();
      MPH.toast(T('Restored', 'تمت الاستعادة'), 'archive-restore');
      return null;
    }
    if (act === 'archive') {
      const at = new Date().toISOString();
      ctx.api.must(await ctx.sb.from('productions').update({ archived_at: at }).eq('id', p.id));
      /* Marked in the cache rather than removed from it. The scope filter is
         what takes it out of Active, and the Archived tab still needs the row
         — dropping it meant Archive could not be seen or undone afterwards. */
      p.archived_at = at;
      PQ.redraw && PQ.redraw();
      MPH.toast(T('Archived', 'تمت الأرشفة'), 'archive', '', {
        label: T('Undo', 'تراجع'),
        onClick: async () => {
          try {
            ctx.api.must(await ctx.sb.from('productions').update({ archived_at: null }).eq('id', p.id));
            p.archived_at = null;
            PQ.redraw && PQ.redraw();
          } catch (ex) { MPH.toastError(ex); }
        },
      });
      return null;
    }
    if (act === 'duplicate') {
      /* The shell, not the work. A duplicate is "same client, same shape, new
         job" — copying the script, breakdown and dates would produce a
         production that claims to be further along than it is, and dates that
         are certainly wrong. Stage resets to Briefing for the same reason. */
      const copy = {
        org_id: p.org_id,
        title: `${p.title} (copy)`,
        title_ar: p.title_ar ? `${p.title_ar} (نسخة)` : null,
        client_name: p.client_name, agency: p.agency, format: p.format,
        language: p.language, picture_style: p.picture_style,
        status: 'Briefing', created_by: ctx.session.user.id,
      };
      const made = ctx.api.must(await ctx.sb.from('productions').insert(copy).select('*').single());
      PQ.cache.prods = [made, ...PQ.cache.prods];
      PQ.redraw && PQ.redraw();
      MPH.toast(T('Duplicated', 'تم النسخ'), 'copy-plus', '', {
        label: T('Open it', 'افتحه'), onClick: () => MPH.go(`p.${made.id}.overview`),
      });
      return null;
    }
    return null;
  },

  /* ---- board -----------------------------------------------------------
     One column per stage, and only the stages that have something in them —
     seven empty columns is a filing cabinet, not a board.

     No drag. Moving happens through the same ⋯ menu the list row uses, which
     is keyboard-reachable and works on a phone, neither of which is true of
     a drag target. Drag can be added on top later; it cannot be the only way. */
  board(ctx, prods, stats, q, can) {
    const { ui, esc } = ctx;
    const T = MPH.T;
    const list = PQ.apply(prods, q);
    if (!prods.length) return PQ.empty(ctx, can);
    if (!list.length) return PQ.nothing(ctx, prods, q);

    const cols = PQ.STAGES.map((st) => ({ st, items: list.filter((p) => p.status === st) }))
      .filter((c) => c.items.length);
    const term = q.q.trim();

    return `<div class="pb" role="list">
      ${cols.map(({ st, items }) => `
        <section class="pb__col" role="listitem">
          <header class="pb__head">
            ${ui.statusPill(st)}
            <span class="pb__n">${items.length}</span>
          </header>
          <div class="pb__cards">
            ${items.map((p) => {
              const del = PQ.rel(ctx, p.delivery, 'delivery');
              const now = PQ.shooting(p);
              const title = (MPH.state.lang === 'ar' && p.title_ar) || p.title;
              const [label, href, icon] = MPH.nextStep(p, stats[p.id] || {}, { clientOnly: !ctx.session.orgs.length });
              return `
                <article class="pb__card prow">
                  <div class="pb__top">
                    <a class="pb__title prow__link" dir="auto" href="#p.${p.id}.overview">${PQ.mark(title, term, esc)}</a>
                    <button type="button" class="pl__more" data-more="${p.id}" aria-haspopup="menu"
                      aria-expanded="false" aria-label="${esc(T('More', 'المزيد'))}">${ui.icon('ellipsis')}</button>
                  </div>
                  ${p.client_name ? `<p class="tiny muted truncate">${PQ.mark(p.client_name, term, esc)}</p>` : ''}
                  <a class="btn btn-sm btn-outline pb__next" href="#${href}">${ui.icon(icon)}<span>${esc(label)}</span></a>
                  <p class="pb__when tiny ${now ? 'is-now' : del.tone === 'late' ? 'is-late' : del.tone === 'soon' ? 'is-soon' : 'muted'}">
                    ${now ? T('Shooting now', 'التصوير جارٍ')
                          : p.delivery ? `${T('Delivery', 'التسليم')} · ${esc(del.text)}`
                          : T('No dates yet', 'لا تواريخ بعد')}
                  </p>
                </article>`;
            }).join('')}
          </div>
        </section>`).join('')}
    </div>`;
  },

  /* ---- timeline --------------------------------------------------------
     The question this answers is the one neither other view can: what
     overlaps. A list sorted by date still hides that two shoots want the same
     week, because they are two rows apart and the dates are text.

     Scale is fixed at a day per unit across the span of what is shown, so two
     bars that look level ARE level. Anything with no dates is listed under
     the chart rather than dropped — "undated" is a state worth seeing. */
  timeline(ctx, prods, stats, q, can) {
    const { ui, esc } = ctx;
    const T = MPH.T;
    const list = PQ.apply(prods, q);
    if (!prods.length) return PQ.empty(ctx, can);
    if (!list.length) return PQ.nothing(ctx, prods, q);

    const day = 86400000;
    const at = (iso) => (iso ? Date.parse(iso + 'T00:00:00Z') : null);
    const dated = list.filter((p) => p.shoot_start || p.delivery);
    const undated = list.filter((p) => !p.shoot_start && !p.delivery);

    if (!dated.length) {
      return ui.panel({ body: ui.empty('calendar-off',
        T('Nothing here has dates yet', 'لا شيء هنا له تواريخ'),
        T('A timeline needs a shoot or a delivery date. Add one and it appears here.',
          'الجدول الزمني يحتاج تاريخ تصوير أو تسليم. أضف واحدًا ويظهر هنا.')) });
    }

    const marks = [];
    dated.forEach((p) => {
      [at(p.shoot_start), at(p.shoot_end), at(p.delivery)].forEach((v) => { if (v) marks.push(v); });
    });
    const today = Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');
    marks.push(today);
    let min = Math.min(...marks), max = Math.max(...marks);
    /* A week of air either side, so a bar that starts on the first day shown
       is not flush against the edge and unreadable. */
    min -= 7 * day; max += 7 * day;
    const span = Math.max(1, (max - min) / day);
    const pct = (v) => ((v - min) / day / span) * 100;

    /* One label per month in range. Weeks would be unreadable over a year and
       a single range label tells you nothing about where you are. */
    const ticks = [];
    const d0 = new Date(min);
    let cur = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1);
    while (cur < max) {
      ticks.push({ at: cur, label: new Date(cur).toLocaleDateString(MPH.state.lang === 'ar' ? 'ar-SA' : 'en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' }) });
      const n = new Date(cur);
      cur = Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 1);
    }

    const term = q.q.trim();
    return `<div class="panel flush"><div class="tl">
      <div class="tl__chart" style="--tl-today:${pct(today)}%">
        <div class="tl__axis" aria-hidden="true">
          ${ticks.map((t) => `<span class="tl__tick" style="inset-inline-start:${pct(t.at)}%">${esc(t.label)}</span>`).join('')}
        </div>
        <div class="tl__now" style="inset-inline-start:${pct(today)}%" aria-hidden="true"><span>${T('Today', 'اليوم')}</span></div>
        ${dated.map((p) => {
          const s = at(p.shoot_start), e = at(p.shoot_end) || s, d = at(p.delivery);
          const title = (MPH.state.lang === 'ar' && p.title_ar) || p.title;
          const late = d && d < today && p.status !== 'Delivered';
          return `
            <div class="tl__row prow">
              <a class="tl__name prow__link truncate" dir="auto" href="#p.${p.id}.overview">${PQ.mark(title, term, esc)}</a>
              <div class="tl__track">
                ${s ? `<span class="tl__bar ${PQ.shooting(p) ? 'is-now' : ''}"
                    style="inset-inline-start:${pct(s)}%;inline-size:${Math.max(0.6, pct(e) - pct(s))}%"
                    title="${esc(T('Shoot', 'التصوير'))} ${esc(MPH.date(p.shoot_start))}${p.shoot_end && p.shoot_end !== p.shoot_start ? '–' + esc(MPH.date(p.shoot_end)) : ''}"></span>` : ''}
                ${d ? `<span class="tl__del ${late ? 'is-late' : ''}" style="inset-inline-start:${pct(d)}%"
                    title="${esc(T('Delivery', 'التسليم'))} ${esc(MPH.date(p.delivery))}"></span>` : ''}
              </div>
              <button type="button" class="pl__more" data-more="${p.id}" aria-haspopup="menu"
                aria-expanded="false" aria-label="${esc(T('More', 'المزيد'))}">${ui.icon('ellipsis')}</button>
            </div>`;
        }).join('')}
      </div>
      ${undated.length ? `<div class="tl__rest">
        <p class="tiny muted">${T(`${undated.length} with no dates yet`, `${undated.length} بلا تواريخ بعد`)}</p>
        <div class="tl__chips">${undated.map((p) => `<a class="chip" href="#p.${p.id}.overview" dir="auto">${PQ.mark((MPH.state.lang === 'ar' && p.title_ar) || p.title, term, esc)}</a>`).join('')}</div>
      </div>` : ''}
    </div></div>`;
  },

  /* The "your filter matched nothing" panel, shared by all three views —
     it was written for the list and the other two need exactly it. */
  nothing(ctx, prods, q) {
    const { ui } = ctx;
    const T = MPH.T;
    const term = q.q.trim();
    /* Where the hidden matches actually are, rather than assuming Delivered.
       Once archived rows joined `prods`, "N more in Delivered" started counting
       archived ones too and pointing at the wrong tab — a message whose whole
       job is to say where something went cannot afford to guess. */
    const hits = term ? prods.filter((p) => PQ.hay(p).includes(term.toLowerCase()) && !PQ.inScope(p, q.scope)) : [];
    const inArchive = hits.filter((p) => p.archived_at).length;
    const inDelivered = hits.length - inArchive;
    const where = inDelivered && inArchive
      ? T(`${inDelivered} more in Delivered, ${inArchive} in Archived`, `${inDelivered} أخرى في المسلَّمة و${inArchive} في المؤرشفة`)
      : inDelivered ? T(`${inDelivered} more in Delivered`, `${inDelivered} أخرى في المسلَّمة`)
      : inArchive ? T(`${inArchive} more in Archived`, `${inArchive} أخرى في المؤرشفة`)
      : '';
    /* Send them to the tab that actually holds the matches. */
    const to = inDelivered ? 'all' : inArchive ? 'archived' : '';
    return ui.panel({ body: ui.empty('search-x',
      term ? T(`Nothing matches “${term}”`, `لا نتائج لـ "${term}"`) : T('Nothing at this stage', 'لا شيء في هذي المرحلة'),
      where,
      to
        ? `<button class="btn btn-sm btn-outline" data-show-delivered="${to}">${T('Show them', 'اعرضها')}</button>`
        : (term ? `<button class="btn btn-sm btn-outline" data-clear-q>${T('Clear search', 'امسح البحث')}</button>` : '')) });
  },

  /* Three shapes of the same filtered rows. One dispatcher so render() and
     redraw() can never pick differently — they used to both name rows(), and
     the moment a second view existed that was two places to keep in step. */
  draw(ctx, prods, stats, q, can) {
    if (q.view === 'board') return PQ.board(ctx, prods, stats, q, can);
    if (q.view === 'timeline') return PQ.timeline(ctx, prods, stats, q, can);
    return PQ.rows(ctx, prods, stats, q, can);
  },

  /* After a redraw the element that was used has been replaced, so focus is
     put back on its replacement rather than lost to <body>. */
  restoreFocus(root, selector) {
    if (!selector) return;
    const el = root.querySelector(selector);
    if (!el) return;
    if (el.matches('input')) { const v = el.value; el.focus(); el.setSelectionRange(v.length, v.length); }
    else el.focus({ preventScroll: true });
  },
};

MPH.view('productions', {
  async load(ctx) {
    /* Archived rows are fetched and then hidden by the scope, rather than
       excluded here. Filtering them out at the query made Archive a one-way
       door: the row vanished, the only way back was an Undo toast, and once
       that expired the production could not be reached from anywhere in the
       app. A destructive action needs somewhere to go and look. */
    const prods = ctx.api.must(await ctx.sb.from('productions').select('*')
      .order('created_at', { ascending: false }));
    /* The same counts Home loads, so both pages can answer "what next?" the
       same way. One round of five queries over every id, not per row. */
    const stats = await MPH.progressFor(ctx.sb, prods.map((p) => p.id));
    return { prods, stats };
  },

  render(ctx, { prods, stats }) {
    const { ui, esc } = ctx;
    /* The redraw filters from here rather than refetching. Set on render so
       a reload replaces it rather than leaving the previous workspace's
       rows behind. */
    PQ.cache = { prods, stats };
    const q = PQ.read();
    const canCreate = ['owner', 'producer'].includes(ctx.session.role);

    return `
      <div class="page plist" data-plist>
        ${ui.pageHead({
          title: ctx.t('Productions'),
          /* The org name was here, directly under a breadcrumb that already
             says it. Replaced with something only this page knows. */
          sub: `<span data-plist-sum>${PQ.summary(ctx, prods)}</span>`,
          actions: canCreate ? `<button class="btn btn-primary" data-new>${ui.icon('plus')}${ctx.t('New production')}</button>` : '',
        })}
        ${prods.length ? PQ.controls(ctx, prods, q) : ''}
        <div data-plist-rows>${PQ.draw(ctx, prods, stats, q, canCreate)}</div>
      </div>`;
  },

  mount(root, ctx) {
    const redraw = (keepFocus) => {
      const q = PQ.read();
      const box = root.querySelector('[data-plist-rows]');
      const head = root.querySelector('[data-plist-controls]');
      if (!box) return;
      /* Only the list and the control strip are rewritten. The whole view
         used to be refetched and redrawn for a chip click — a round trip to
         filter data already in memory, which flickered and dropped focus. */
      box.innerHTML = PQ.draw(ctx, PQ.cache.prods, PQ.cache.stats, q,
        ['owner', 'producer'].includes(ctx.session.role));
      if (head) head.outerHTML = PQ.controls(ctx, PQ.cache.prods, q);
      /* The subtitle counts the same rows the tabs do. Archiving one took it
         out of the cache and redrew the list and the tabs but not this, so the
         page said "15 active" directly above a tab reading 14. */
      const sum = root.querySelector('[data-plist-sum]');
      if (sum) sum.innerHTML = PQ.summary(ctx, PQ.cache.prods);
      MPH.icons(root);
      if (MPH.routes) MPH.routes.cleanLinks(root);
      PQ.restoreFocus(root, keepFocus);
    };
    PQ.redraw = redraw;

    root.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-stage]');
      if (chip) { PQ.write({ stage: chip.dataset.stage }); return redraw(`[data-stage="${chip.dataset.stage}"]`); }
      const scope = e.target.closest('[data-scope]');
      if (scope) { PQ.write({ scope: scope.dataset.scope, stage: '' }); return redraw(`[data-scope="${scope.dataset.scope}"]`); }
      const sort = e.target.closest('[data-sort]');
      if (sort) { PQ.write({ sort: sort.dataset.sort }); return redraw('[data-sortmenu]'); }
      if (e.target.closest('[data-clear-q]')) { PQ.write({ q: '' }); return redraw('[data-plist-q]'); }
      const show = e.target.closest('[data-show-delivered]');
      if (show) { PQ.write({ scope: show.dataset.showDelivered || 'all' }); return redraw('[data-plist-q]'); }
      const view = e.target.closest('[data-view]');
      if (view) { PQ.write({ view: view.dataset.view }); return redraw(`[data-view="${view.dataset.view}"]`); }
      const more = e.target.closest('[data-more]');
      if (more) {
        e.preventDefault();
        const p = PQ.cache.prods.find((x) => x.id === more.dataset.more);
        if (!p) return;
        const can = ['owner', 'producer'].includes(ctx.session.role);
        return MPH.menu(more, PQ.menuHTML(ctx, p, can), {
          label: MPH.T('Production actions', 'إجراءات الإنتاج'),
          onPick: (act) => { PQ.act(ctx, act, p).catch(MPH.toastError); },
        });
      }
      if (e.target.closest('[data-new]')) MPH.openProductionForm(ctx);
    });

    let typing = null;
    root.addEventListener('input', (e) => {
      if (!e.target.matches('[data-plist-q]')) return;
      clearTimeout(typing);
      const v = e.target.value;
      /* Debounced, because every keystroke re-sorts and re-renders the list
         and the URL is rewritten with it. */
      typing = setTimeout(() => { PQ.write({ q: v }); redraw('[data-plist-q]'); }, 140);
    });

    root.addEventListener('keydown', (e) => {
      if (e.target.matches('[data-plist-q]') && e.key === 'Escape') {
        e.preventDefault(); PQ.write({ q: '' }); redraw('[data-plist-q]');
      }
    });
    /* "/" focuses search from anywhere on the page, unless something else is
       already taking typing. */
    if (PQ.slash) removeEventListener('keydown', PQ.slash);
    PQ.slash = (e) => {
      /* Bound to window, so it has to be removed on the next mount or every
         visit leaves another handler behind, each holding a detached root. */
      if (!document.body.contains(root)) { removeEventListener('keydown', PQ.slash); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      /* Not while something is taking typing. "1" is a character before it is
         a shortcut, and stealing it inside the search box would be worse than
         having no shortcut at all. */
      if (t && (t.matches('input, textarea, select') || t.isContentEditable)) return;
      if (e.key === '/') {
        const box = root.querySelector('[data-plist-q]');
        if (!box) return;
        e.preventDefault(); box.focus(); box.select();
        return;
      }
      const view = { 1: 'list', 2: 'board', 3: 'timeline' }[e.key];
      /* Only when the switcher is on screen: with no productions there are no
         views to switch between, and the key should do nothing rather than
         rewrite the URL for a control that is not there. */
      if (!view || !root.querySelector('[data-view]')) return;
      e.preventDefault();
      PQ.write({ view });
      redraw(`[data-view="${view}"]`);
    };
    addEventListener('keydown', PQ.slash);

    if (ctx.params[0] === 'new' && ['owner', 'producer'].includes(ctx.session.role)) MPH.openProductionForm(ctx);
  },
});

/* create or edit a production (shared with Overview) */
MPH.openProductionForm = (ctx, prod = null) => {
  // a new production starts in the step-by-step wizard (js/flow.js); this form edits an existing one
  if (!prod && MPH.flow) return MPH.flow.newProduction(ctx);
  const { ui, esc } = ctx;
  const v = (k) => esc(prod?.[k] ?? '');
  const statuses = ['Briefing', 'Development', 'Bidding', 'Pre-production', 'Shooting', 'Post-production', 'Delivered'];
  const el = ctx.modal(ctx.frame({
    title: prod ? prodT('Edit production', 'تعديل الإنتاج') : ctx.t('New production'),
    sub: prod ? '' : prodT('You can change any of this later.', 'تقدر تغيّر أي شيء من هذا لاحقًا.'),
    body: `
      <form id="pf" class="stack">
        <div class="grid-2">
          <div class="field"><label for="pf-title">${ctx.t('Title')}</label><input id="pf-title" class="input" required value="${v('title')}" placeholder="${esc(prodT('e.g. Desert Launch', 'مثال: إطلاق الصحراء'))}"></div>
          <div class="field"><label for="pf-title-ar">${ctx.t('Arabic title (optional)')}</label><input id="pf-title-ar" class="input ar" dir="rtl" value="${v('title_ar')}"></div>
        </div>
        <div class="grid-2">
          <div class="field"><label for="pf-client">${ctx.t('Client')}</label><input id="pf-client" class="input" value="${v('client_name')}" placeholder="${esc(prodT('Brand or client', 'العلامة أو العميل'))}"></div>
          <div class="field"><label for="pf-agency">${prodT('Agency (optional)', 'الوكالة (اختياري)')}</label><input id="pf-agency" class="input" value="${v('agency')}"></div>
        </div>
        <div class="grid-2">
          <div class="field"><label for="pf-format">${ctx.t('Format')}</label><input id="pf-format" class="input" value="${v('format')}" placeholder="TVC · 60s + 30s"></div>
          <!-- value="" would post an empty status: the option's text is the value when none is given, so the
               English name has to be set explicitly now that the label is translated. -->
          <div class="field"><label for="pf-status">${ctx.t('Status')}</label><select id="pf-status" class="select">${statuses.map((s) => `<option value="${esc(s)}" ${((prod?.status) || 'Briefing') === s ? 'selected' : ''}>${esc(MPH.statusLabel(s))}</option>`).join('')}</select></div>
        </div>
        <div class="grid-3">
          <div class="field"><label for="pf-start">${prodT('Shoot starts', 'بداية التصوير')}</label><input id="pf-start" class="input" type="date" value="${v('shoot_start')}"></div>
          <div class="field"><label for="pf-end">${prodT('Shoot ends', 'نهاية التصوير')}</label><input id="pf-end" class="input" type="date" value="${v('shoot_end')}"></div>
          <div class="field"><label for="pf-delivery">${prodT('Delivery', 'التسليم')}</label><input id="pf-delivery" class="input" type="date" value="${v('delivery')}"></div>
        </div>
        <div class="field"><label for="pf-summary">${prodT('One-line summary (optional)', 'ملخص بسطر واحد (اختياري)')}</label><textarea id="pf-summary" class="textarea" dir="auto" style="min-height:60px">${v('summary')}</textarea></div>
        <div id="pf-error" hidden></div>
      </form>`,
    foot: `<button class="btn btn-ghost" data-close>${ctx.t('Cancel')}</button><button class="btn btn-primary" id="pf-save">${prod ? ctx.t('Save changes') : `${ui.icon('plus')}${prodT('Create production', 'أنشئ الإنتاج')}`}</button>`,
  }));
  el.querySelector('#pf-save').addEventListener('click', async () => {
    const val = (id) => el.querySelector(id).value.trim() || null;
    const row = {
      title: val('#pf-title'), title_ar: val('#pf-title-ar'), client_name: val('#pf-client'), agency: val('#pf-agency'),
      format: val('#pf-format'), status: el.querySelector('#pf-status').value,
      shoot_start: val('#pf-start'), shoot_end: val('#pf-end'), delivery: val('#pf-delivery'), summary: val('#pf-summary'),
    };
    const err = el.querySelector('#pf-error');
    if (!row.title) { err.hidden = false; err.innerHTML = ui.errorBox(prodT('Give the production a title.', 'أعطِ الإنتاج عنوانًا.')); return MPH.icons(); }
    try {
      if (prod) {
        ctx.api.must(await ctx.sb.from('productions').update(row).eq('id', prod.id));
        ctx.closeOverlay(); ctx.toast(prodT('Saved', 'تم الحفظ')); ctx.refreshAll();
      } else {
        row.org_id = ctx.session.org.id;
        row.created_by = ctx.session.user.id;
        row.code = await MPH.flow.nextCode(ctx);
        const created = ctx.api.must(await ctx.sb.from('productions').insert(row).select().single());
        ctx.closeOverlay(); ctx.toast(prodT(`${created.title} created. Drawing its header image…`, `تم إنشاء ${created.title}. جارٍ رسم صورة الترويسة…`), 'sparkles');
        // the AI draws a header image from the title and description; it appears on the overview when ready
        MPH.illus.cover(ctx, created.id).then(() => { if (location.hash.includes(created.id)) ctx.refreshAll(); }).catch(() => {});
        ctx.go(`p.${created.id}.brief`);
      }
    } catch (ex) { err.hidden = false; err.innerHTML = ui.errorBox(ex.message); MPH.icons(); }
  });
};
