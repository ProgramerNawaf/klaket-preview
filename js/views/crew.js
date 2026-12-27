/* Crew & Talent (#p.<id>.crew)
   Everyone on the job, grouped by department: status (changeable inline), phone with a WhatsApp link, default call,
   and day rate × days for owners and producers only. Add one person, pull the cast from the AI Breakdown, or paste a
   list from a spreadsheet. */
(function () {
  const DEPTS = ['Production', 'Direction', 'Camera', 'Grip & Electric', 'Lighting', 'Art', 'Wardrobe', 'Hair & Makeup', 'Sound', 'Locations', 'Transport', 'Catering', 'Post', 'Casting', 'Cast', 'Extras', 'Vendors', 'Client'];
  const KIND = { crew: 'Crew', talent: 'Talent', extra: 'Extra', vendor: 'Vendor', client: 'Client' };
  const KIND_FILTER = [['all', 'All'], ['crew', 'Crew'], ['talent', 'Talent'], ['extra', 'Extras'], ['vendor', 'Vendors']];
  const STATUS = { confirmed: 'Confirmed', hold: 'On hold', invited: 'Invited' };
  /* Every list above is a set of DATABASE values. people.dept, people.kind and people.status are written in
     English and read back by the call sheet, the breakdown and the schedule, so the English spelling is the
     record and Arabic only ever happens on the way to the screen. t() does that; nothing here is ever
     translated on the way in. */
  const t = (x) => MPH.t(x);
  const T = (en, ar) => MPH.T(en, ar);
  /* talent_id, role_id and wrapped_at are in here because this file reads all
     three: the Rate button counts rows that have them, and the link control
     shows whether a person is attached to a Klaket profile. They were missing,
     so for anyone who is not an owner or producer the count was computed over
     columns that had never been fetched and came out zero every time. The
     Rate button simply never appeared for a head of department, which is the
     role most likely to know who actually did the work. None of the three is
     internal: a profile id is public, a wrap stamp is a time. Money stays out,
     which is what day_rate's absence is for. */
  const PUBLIC_COLS = 'id, production_id, name, role, dept, kind, phone, email, default_call, status, notes, created_at, talent_id, role_id, wrapped_at';

  const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;
  /* The same count in Arabic, where there is no "add an s" and the noun itself changes. */
  const count = (n, one, many, oneAr, manyAr) => MPH.plural(n, one, many, oneAr, manyAr);
  const canonDept = (s) => { const v = String(s || '').trim(); if (!v) return ''; return DEPTS.find((x) => x.toLowerCase() === v.toLowerCase()) || v; };
  const deptOf = (p) => canonDept(p.dept) || ({ talent: 'Cast', extra: 'Extras', vendor: 'Vendors', client: 'Client' }[p.kind]) || 'No department';
  const deptRank = (d) => { const i = DEPTS.indexOf(d); return i >= 0 ? i : d === 'No department' ? 999 : 500; };
  const cost = (p) => (Number(p.day_rate) || 0) * (Number(p.days) || 0);
  const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  /* WhatsApp needs an international number: Saudi national format (05XXXXXXXX) becomes 9665XXXXXXXX */
  const waNumber = (ph) => {
    let n = String(ph || '').replace(/\D/g, '');
    if (n.startsWith('00')) n = n.slice(2);
    else if (/^0\d{8,9}$/.test(n)) n = '966' + n.slice(1); // national format, e.g. 05XXXXXXXX
    else if (/^5\d{8}$/.test(n)) n = '966' + n;
    return n.length >= 8 ? n : '';
  };
  const clean = (v, max = 200) => { const s = String(v ?? '').trim(); return s ? s.slice(0, max) : null; };

  /* ------------------------------------------------------------ pieces */
  function summaryHtml(ctx, d) {
    const { ui } = ctx;
    const n = d.people.length;
    const conf = d.people.filter((p) => p.status === 'confirmed').length;
    const hold = d.people.filter((p) => p.status === 'hold').length;
    const inv = d.people.filter((p) => p.status === 'invited').length;
    const talent = d.people.filter((p) => p.kind === 'talent').length;
    const tile = (inner) => `<div class="panel"><div class="panel-body">${inner}</div></div>`;
    let money;
    if (ctx.canSeeInternal) {
      const total = d.people.reduce((a, p) => a + cost(p), 0);
      const missing = d.people.filter((p) => p.day_rate == null || !p.days).length;
      money = ui.stat(MPH.sar(total), t('Crew and talent cost'), `<span class="tiny">${ui.lockNote(t('Internal · day rate × days'))}</span>${missing ? `<span class="tiny faint">${T(`${plural(missing, 'person', 'people')} without a rate or days`, `${count(missing, 'person', 'people', 'شخص', 'أشخاص')} بلا أجر أو أيام`)}</span>` : ''}`);
    } else {
      const depts = new Set(d.people.map(deptOf)).size;
      money = ui.stat(String(depts), depts === 1 ? t('Department') : t('Departments'));
    }
    return `
      ${tile(ui.stat(String(n), T(n === 1 ? 'Person on the job' : 'People on the job', n === 1 ? 'شخص على العمل' : 'أشخاص على العمل'),
        `<span class="tiny faint">${T(`${n - talent} crew and vendors · ${talent} talent`, `${n - talent} طاقم وموردون · ${talent} مواهب`)}</span>`))}
      ${tile(ui.stat(`${conf}<span class="cr-of"> ${T('of', 'من')} ${n}</span>`, t('Confirmed people'), ui.bar(n ? conf / n : 0)))}
      ${tile(ui.stat(String(hold + inv), t('Not confirmed yet'), `<span class="tiny faint">${T(`${hold} on hold · ${inv} invited`, `${hold} حجز مبدئي · ${inv} مدعو`)}</span>`))}
      ${tile(money)}`;
  }

  function rowHtml(ctx, p) {
    const { ui, esc } = ctx;
    const ed = ctx.canEdit, internal = ctx.canSeeInternal;
    const wa = waNumber(p.phone);
    const me = ctx.session && ctx.session.profile && ctx.session.profile.full_name;
    /* The WhatsApp message is written in the language the sender is reading, which is the one they would
       have typed it in. It goes to a phone, not to a screen we control, so it carries no markup. */
    const msg = T(`${p.kind === 'vendor' ? 'Hello' : `Hi ${firstName(p.name)}`}, ${me ? `this is ${me} ` : ''}about ${ctx.production.title}.`,
      `${p.kind === 'vendor' ? 'السلام عليكم' : `هلا ${firstName(p.name)}`}، ${me ? `معك ${me} ` : ''}بخصوص ${ctx.production.title}.`);
    const sub = [p.kind && p.kind !== 'crew' ? t(KIND[p.kind]) : '', p.email || ''].filter(Boolean);
    const q = [p.name, p.role, deptOf(p), p.phone, p.email].filter(Boolean).join(' ').toLowerCase();
    const st = STATUS[p.status] ? p.status : 'confirmed';
    return `
      <tr class="cr-row" data-id="${p.id}" data-kind="${esc(p.kind || 'crew')}" data-q="${esc(q)}">
        <td><div class="row cr-who">${ui.av(p.name)}<div class="stack" style="gap:1px;min-width:0">
          ${ed ? `<button class="cr-name strong truncate" data-edit dir="auto" title="${esc(T(`Edit ${p.name}`, `تعديل ${p.name}`))}">${esc(p.name)}</button>` : `<span class="strong truncate" dir="auto">${esc(p.name)}</span>`}
          ${sub.length || p.talent_id ? `<span class="tiny muted truncate">${[...sub.map(esc), p.talent_id ? `<span class="cr-linked">${t('Klaket profile')}</span>` : ''].filter(Boolean).join(' · ')}</span>` : ''}
        </div></div></td>
        <td class="small" dir="auto">${esc(p.role || '')}${p.notes ? ` <span class="cr-note" title="${esc(p.notes)}">${ui.icon('sticky-note')}</span>` : ''}</td>
        <td>${ed
          ? `<select class="cr-status cr-st-${st}" data-status aria-label="${esc(T(`Status for ${p.name}`, `حالة ${p.name}`))}">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${k === st ? 'selected' : ''}>${esc(t(l))}</option>`).join('')}</select>`
          : ui.pill(t(STATUS[st]), { confirmed: 'ok', hold: 'warn', invited: 'info' }[st])}</td>
        <td>${p.phone ? `<span class="row nowrap cr-phone"><a class="num muted" href="tel:${esc(String(p.phone).replace(/[^\d+]/g, ''))}" dir="ltr">${esc(p.phone)}</a>${wa ? `<a class="cr-wa" href="${esc(ui.waLink(wa, msg))}" target="_blank" rel="noopener" title="${esc(T(`Message ${firstName(p.name)} on WhatsApp`, `راسل ${firstName(p.name)} على واتساب`))}" aria-label="${esc(T(`Message ${p.name} on WhatsApp`, `راسل ${p.name} على واتساب`))}">${ui.wa(16)}</a>` : ''}</span>` : `<span class="tiny faint">${t('No phone')}</span>`}</td>
        <td class="num small">${MPH.time(p.default_call) || '<span class="faint">—</span>'}</td>
        ${internal ? `
          <td class="r num small">${p.day_rate != null ? MPH.sar(p.day_rate, { bare: true }) : '<span class="faint">—</span>'}</td>
          <td class="r num small">${p.days != null ? esc(p.days) : '<span class="faint">—</span>'}</td>
          <td class="r num small strong">${cost(p) ? MPH.sar(cost(p), { bare: true }) : '<span class="faint">—</span>'}</td>` : ''}
        ${ed ? `<td class="r"><div class="row cr-acts">
          <button class="btn btn-ghost btn-xs btn-icon${p.talent_id ? ' is-linked' : ''}" data-link
            aria-label="${esc(p.talent_id ? T(`Klaket profile linked to ${p.name}`, `ملف كلاكيت مرتبط بـ${p.name}`) : T(`Link ${p.name} to a Klaket profile`, `اربط ${p.name} بملف كلاكيت`))}"
            title="${esc(t(p.talent_id ? 'Linked to a Klaket profile' : 'Link to a Klaket profile'))}">${ui.icon(p.talent_id ? 'link' : 'link-2')}</button>
          <button class="btn btn-ghost btn-xs btn-icon" data-edit aria-label="${esc(T(`Edit ${p.name}`, `تعديل ${p.name}`))}" title="${esc(t('Edit'))}">${ui.icon('pencil')}</button>
          <button class="btn btn-ghost btn-xs btn-icon cr-del" data-del aria-label="${esc(T(`Remove ${p.name}`, `أزل ${p.name}`))}" title="${esc(t('Remove from the job'))}">${ui.icon('trash-2')}</button>
        </div></td>` : ''}
      </tr>`;
  }

  function tableHtml(ctx, d) {
    const { ui, esc } = ctx;
    const internal = ctx.canSeeInternal, ed = ctx.canEdit;
    const colN = 5 + (internal ? 3 : 0) + (ed ? 1 : 0);
    const groups = new Map();
    d.people.forEach((p) => { const k = deptOf(p); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); });
    const ordered = [...groups.entries()].sort((a, b) => deptRank(a[0]) - deptRank(b[0]) || a[0].localeCompare(b[0]));
    return `
      <div class="panel flush"><div class="table-wrap">
        <table class="table cr-table">
          <thead><tr>
            <th>${t('Person')}</th><th>${t('Role')}</th><th>${t('Status')}</th><th>${t('Phone')}</th><th>${t('Call')}</th>
            ${internal ? `<th class="r"><span class="cr-lock" title="${esc(t('Internal: owners and producers only'))}">${ui.icon('lock')}</span>${t('Day rate')}</th><th class="r">${t('Days')}</th><th class="r">${t('Total')}</th>` : ''}
            ${ed ? `<th class="r"><span class="cr-sr">${t('Actions')}</span></th>` : ''}
          </tr></thead>
          ${ordered.map(([dept, list]) => `
            <tbody class="cr-group">
              <tr class="group"><td colspan="${colN}"><div class="row"><span>${esc(t(dept))}</span><span class="tiny faint">${list.length}</span><span class="spacer"></span>${internal && list.some((p) => cost(p)) ? `<span class="tiny faint num">${MPH.sar(list.reduce((a, p) => a + cost(p), 0))}</span>` : ''}</div></td></tr>
              ${list.map((p) => rowHtml(ctx, p)).join('')}
            </tbody>`).join('')}
        </table>
        <div class="cr-none" data-cr-none hidden>${ui.empty('search-x', t('No one matches'), t('Try another filter or search.'), `<button class="btn btn-sm btn-outline" data-clear>${t('Clear filters')}</button>`)}</div>
      </div></div>`;
  }

  function renderPage(ctx, d) {
    const { ui, esc } = ctx;
    const p = ctx.production;
    const ed = ctx.canEdit;
    let kind = ctx.state.crKind || 'all';
    /* §4.6: this opens the search already narrowed to the shoot — not a blank marketplace the producer has
       to re-describe their own production to. The dates come from the production, so the first thing they
       see is people who are actually free for it. */
    const mkParams = [p.shoot_start || '', p.shoot_end || p.shoot_start || ''].filter(Boolean);
    const market = `<a class="btn btn-ghost btn-sm" href="#marketplace${mkParams.length ? '.' + mkParams.join('.') : ''}"
      title="${esc(mkParams.length ? T(`Find crew and cast free ${mkParams.join(' – ')}`, `ابحث عن طاقم وممثلين متاحين ${mkParams.join(' – ')}`) : t('Find crew and cast on Klaket'))}">${ui.icon('store')}${t('Find on Klaket')}</a>`;
    /* Rating is offered only when there is somebody to rate: a linked person who has wrapped, or any linked
       person once the production is delivered. Offering it earlier means a button that can only say no. */
    const rateable = d.people.filter((x) => x.talent_id && (x.wrapped_at || p.status === 'Delivered')).length;
    const rateBtn = rateable
      ? `<a class="btn btn-outline btn-sm" href="#p.${esc(p.id)}.rate-crew">${ui.icon('star')}${t('Rate your crew')} (${rateable})</a>`
      : '';
    const head = ui.pageHead({
      title: ctx.t('Crew & Talent'),
      sub: `${d.people.length
        ? T(`${plural(d.people.length, 'person', 'people')} on ${esc(p.title)}, grouped by department.`,
            `${count(d.people.length, 'person', 'people', 'شخص', 'أشخاص')} على ${esc(p.title)}، مرتّبين بالأقسام.`)
        : esc(p.title)} ${ctx.canSeeInternal ? ui.lockNote(t('Day rates and cost are internal. Clients never see this module.')) : ''}`,
      actions: `${rateBtn}${market}${ed ? `
        <button class="btn btn-outline btn-sm" data-from-bd>${ui.icon('scan-text')}${t('Add from breakdown')}</button>
        <button class="btn btn-outline btn-sm" data-bulk>${ui.icon('clipboard-paste')}${t('Paste a list')}</button>
        <button class="btn btn-primary btn-sm" data-add>${ui.icon('user-plus')}${t('Add person')}</button>` : ''}`,
    });

    if (!d.people.length) {
      return `
        <div class="page cr-page">
          ${head}
          ${ui.panel({ body: ui.empty('users', t('No one on this job yet'),
            t(ed ? 'Add your crew and cast one by one, paste a list straight from a spreadsheet, or pull the cast roles from the AI Breakdown and fill in who plays them.' : 'Producers and heads of department add the crew and cast here.'),
            ed ? `<div class="row wrap" style="justify-content:center">
                <button class="btn btn-primary btn-sm" data-add>${ui.icon('user-plus')}${t('Add person')}</button>
                <button class="btn btn-outline btn-sm" data-bulk>${ui.icon('clipboard-paste')}${t('Paste a list')}</button>
                <button class="btn btn-outline btn-sm" data-from-bd>${ui.icon('scan-text')}${t('Add cast from breakdown')}</button>
              </div>` : '') })}
        </div>`;
    }

    const counts = { all: d.people.length };
    d.people.forEach((x) => { counts[x.kind] = (counts[x.kind] || 0) + 1; });
    const kinds = KIND_FILTER.filter(([k]) => k === 'all' || counts[k]);
    if (kinds.length <= 2 || !kinds.some(([k]) => k === kind)) { kind = 'all'; ctx.state.crKind = 'all'; }
    const toolbar = `
      <div class="toolbar cr-toolbar">
        ${kinds.length > 2 ? `<div class="seg" role="group" aria-label="${esc(t('Show'))}">${kinds.map(([k, l]) => `<button class="${kind === k ? 'on' : ''}" data-kind-filter="${k}" aria-pressed="${kind === k}">${esc(t(l))}<span class="faint num">${counts[k] || 0}</span></button>`).join('')}</div>` : ''}
        <label class="cr-search">${ui.icon('search')}<input data-search value="${esc(ctx.state.crQ || '')}" placeholder="${esc(t('Search name, role, department, phone'))}" aria-label="${esc(t('Search people'))}"></label>
      </div>`;

    return `
      <div class="page full cr-page">
        ${head}
        <div class="grid-4 cr-summary" data-cr-summary>${summaryHtml(ctx, d)}</div>
        ${toolbar}
        ${tableHtml(ctx, d)}
      </div>`;
  }

  function applyFilter(root, ctx) {
    const kind = ctx.state.crKind || 'all';
    const q = String(ctx.state.crQ || '').trim().toLowerCase();
    let shown = 0;
    root.querySelectorAll('tbody.cr-group').forEach((tb) => {
      let n = 0;
      tb.querySelectorAll('tr.cr-row').forEach((tr) => {
        const ok = (kind === 'all' || tr.dataset.kind === kind) && (!q || tr.dataset.q.includes(q));
        tr.hidden = !ok; if (ok) n++;
      });
      tb.hidden = !n; shown += n;
    });
    const none = root.querySelector('[data-cr-none]');
    if (none) none.hidden = shown > 0 || !root.querySelector('tbody.cr-group');
  }

  /* ------------------------------------------------------------ add / edit one person */
  function openPerson(ctx, d, person, paint) {
    const { ui, esc } = ctx;
    const internal = ctx.canSeeInternal;
    const v = person || { kind: 'crew', status: 'confirmed' };
    const depts = [...new Set([...DEPTS, ...d.people.map((x) => canonDept(x.dept)).filter(Boolean)])];
    const el = ctx.modal(ctx.frame({
      title: person ? esc(T(`Edit ${person.name}`, `تعديل ${person.name}`)) : t('Add person'),
      sub: person ? esc(person.role || '') : esc(T(`To ${ctx.production.title}`, `إلى ${ctx.production.title}`)),
      body: `
        <form class="stack" data-person-form>
          <div class="grid-2">
            <div class="field"><label for="pp-name">${t('Full name')}</label><input id="pp-name" class="input" dir="auto" required maxlength="120" value="${esc(v.name || '')}" placeholder="${esc(t('e.g. Bader Al-Otaibi'))}"></div>
            <div class="field"><label for="pp-role">${t('Role')}</label><input id="pp-role" class="input" dir="auto" maxlength="120" value="${esc(v.role || '')}" placeholder="${esc(t('e.g. Gaffer, or the character name'))}"></div>
          </div>
          <div class="grid-2">
            <div class="field"><label for="pp-dept">${t('Department')}</label><input id="pp-dept" class="input" list="pp-depts" dir="auto" maxlength="60" value="${esc(v.dept || '')}" placeholder="${esc(t('e.g. Camera'))}">
              <!-- The option's VALUE is the English department, which is what is stored; the label beside it is
                   the Arabic, so an Arabic reader picks a word they know and the database still gets 'Camera'. -->
              <datalist id="pp-depts">${depts.map((x) => `<option value="${esc(x)}"${t(x) !== x ? ` label="${esc(t(x))}"` : ''}></option>`).join('')}</datalist></div>
            <div class="field"><label for="pp-kind">${t('Type')}</label><select id="pp-kind" class="select">${Object.entries(KIND).filter(([k]) => k !== 'client').map(([k, l]) => `<option value="${k}" ${v.kind === k ? 'selected' : ''}>${esc(t(l))}</option>`).join('')}</select></div>
          </div>
          <div class="grid-2">
            <div class="field"><label for="pp-status">${t('Status')}</label><select id="pp-status" class="select">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${v.status === k ? 'selected' : ''}>${esc(t(l))}</option>`).join('')}</select></div>
            <div class="field"><label for="pp-call">${t('Default call time')}</label><input id="pp-call" class="input" type="time" value="${esc(MPH.time(v.default_call))}"></div>
          </div>
          <div class="grid-2">
            <div class="field"><label for="pp-phone">${t('Phone (WhatsApp)')}</label><input id="pp-phone" class="input num" type="tel" inputmode="tel" dir="ltr" maxlength="40" value="${esc(v.phone || '')}" placeholder="+966 5x xxx xxxx"></div>
            <div class="field"><label for="pp-email">${t('Email (optional)')}</label><input id="pp-email" class="input" type="email" dir="ltr" maxlength="120" value="${esc(v.email || '')}" placeholder="name@company.com"></div>
          </div>
          ${internal ? `
          <div class="grid-2">
            <div class="field"><label for="pp-rate">${t('Day rate (SAR)')} ${ui.lockNote(t('Internal'))}</label><input id="pp-rate" class="input num" type="number" min="0" step="50" inputmode="decimal" value="${v.day_rate ?? ''}"></div>
            <div class="field"><label for="pp-days">${t('Days')}</label><input id="pp-days" class="input num" type="number" min="0" step="1" inputmode="numeric" value="${v.days ?? ''}"></div>
          </div>` : ''}
          <div class="field"><label for="pp-notes">${t('Notes (optional)')}</label><textarea id="pp-notes" class="textarea" dir="auto" style="min-height:60px" placeholder="${esc(t('Agent, dietary needs, guardian for a minor…'))}">${esc(v.notes || '')}</textarea></div>
          <div data-pp-error hidden></div>
        </form>`,
      foot: `<button class="btn btn-ghost" data-close>${t('Cancel')}</button><button class="btn btn-primary" data-pp-save>${person ? t('Save changes') : `${ui.icon('user-plus')}${t('Add person')}`}</button>`,
    }));
    const err = (m) => { const b = el.querySelector('[data-pp-error]'); b.hidden = false; b.innerHTML = ui.errorBox(m); MPH.icons(); };
    const save = async () => {
      const val = (id) => el.querySelector(id).value;
      const row = {
        name: clean(val('#pp-name'), 120), role: clean(val('#pp-role'), 120), dept: clean(canonDept(val('#pp-dept')), 60),
        kind: val('#pp-kind'), status: val('#pp-status'), default_call: clean(val('#pp-call')),
        phone: clean(val('#pp-phone'), 40), email: clean(val('#pp-email'), 120), notes: clean(val('#pp-notes'), 2000),
      };
      if (!row.name) return err(t('Add the person’s name.'));
      if (row.email && !/^\S+@\S+\.\S+$/.test(row.email)) return err(t('That email address doesn’t look right.'));
      if (internal) {
        const r = val('#pp-rate').trim(), n = val('#pp-days').trim();
        row.day_rate = r === '' ? null : Number(r);
        row.days = n === '' ? null : Math.round(Number(n));
        if ((row.day_rate != null && !(row.day_rate >= 0)) || (row.days != null && !(row.days >= 0))) return err(t('Day rate and days must be zero or more.'));
      }
      const btn = el.querySelector('[data-pp-save]');
      btn.disabled = true;
      // the rate is stored separately in people_rates (owners/producers only)
      const { day_rate: rate, ...personRow } = row;
      const saveRate = async (personId) => {
        if (!internal) return;
        ctx.api.must(await ctx.sb.from('people_rates').upsert({ person_id: personId, production_id: ctx.production.id, day_rate: rate, updated_at: new Date().toISOString() }));
      };
      try {
        if (person) {
          ctx.api.must(await ctx.sb.from('people').update(personRow).eq('id', person.id));
          await saveRate(person.id);
          Object.assign(person, row);
          ctx.toast(T(`${row.name} saved`, `تم حفظ ${row.name}`));
        } else {
          const ins = ctx.api.must(await ctx.sb.from('people').insert({ ...personRow, production_id: ctx.production.id }).select(internal ? '*' : PUBLIC_COLS).single());
          await saveRate(ins.id);
          d.people.push({ ...ins, day_rate: internal ? rate : undefined });
          ctx.toast(T(`${row.name} added`, `تمت إضافة ${row.name}`), 'user-plus');
        }
        ctx.closeOverlay();
        paint();
      } catch (ex) { btn.disabled = false; err(ex.message); }
    };
    el.querySelector('[data-pp-save]').addEventListener('click', save);
    el.addEventListener('submit', (e) => { e.preventDefault(); save(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); save(); } });
  }

  /* ------------------------------------------------------------ link to a Klaket profile
     people.talent_id is the only thread between somebody on this list and a
     profile in the marketplace, and it decides who can be rated and who earns
     a verified credit when the production is delivered. Until this existed the
     only thing that ever set it was accepting a booking, so the loop closed
     for people booked through Klaket and for nobody else, while rate-crew's
     empty state pointed the producer at a control on this tab that was not
     here. This is that control.

     The rules are the RPC's, not this file's: who may link, whether a profile
     is real, and whether it is already spoken for on this production are all
     decided in SQL, the same way bookings and ratings are. */
  function openLink(ctx, d, person, paint) {
    const { ui, esc } = ctx;
    const el = ctx.modal(ctx.frame({
      title: esc(T(`Link ${person.name}`, `اربط ${person.name}`)),
      sub: t(person.talent_id ? 'Linked to a Klaket profile' : 'Find their profile on Klaket'),
      body: `
        <div class="stack cr-link">
          ${person.talent_id ? `
            <div class="note" data-lk-current>
              ${ui.icon('link')} ${t('This person is linked to a Klaket profile. Ratings and verified credits for this production go to it.')}
              <div class="row" style="margin-top:.6rem">
                <button class="btn btn-sm btn-outline" data-lk-unlink>${ui.icon('unlink')}${t('Unlink')}</button>
              </div>
            </div>` : ''}
          <div class="field">
            <label for="lk-q">${t('Search Klaket')}</label>
            <input id="lk-q" class="input" dir="auto" autocomplete="off" placeholder="${esc(t('Name, craft or city'))}"
                   value="${esc(person.name || '')}">
          </div>
          <div data-lk-results class="stack" style="gap:.4rem"></div>
          <div data-lk-error hidden></div>
        </div>`,
      foot: `<button class="btn btn-ghost" data-close>${t('Close')}</button>`,
    }));

    const results = el.querySelector('[data-lk-results]');
    const input = el.querySelector('#lk-q');
    const err = (m) => { const b = el.querySelector('[data-lk-error]'); b.hidden = false; b.innerHTML = ui.errorBox(m); MPH.icons(); };
    const clearErr = () => { const b = el.querySelector('[data-lk-error]'); b.hidden = true; b.innerHTML = ''; };

    const rowFor = (r) => {
      /* The name in the language being read, falling back to the other one: a profile with only an Arabic
         name is still a person, and showing "Unnamed" beside their own face would be the wrong answer. */
      const ar = MPH.state.lang === 'ar';
      const name = (ar ? (r.name_ar || r.name_en) : (r.name_en || r.name_ar)) || t('Unnamed');
      const bits = [(ar ? (r.match_role_ar || r.primary_role_ar) : null) || r.match_role_en || r.primary_role_en, r.city].filter(Boolean);
      const rating = r.rating_count >= 3 && r.rating_avg != null
        ? T(`${Number(r.rating_avg).toFixed(1)} from ${plural(r.rating_count, 'rating')}`,
            `${Number(r.rating_avg).toFixed(1)} من ${count(r.rating_count, 'rating', 'ratings', 'تقييم', 'تقييمات')}`)
        : t('New');
      const face = r.photo_path
        ? `<img class="cr-lk-face" src="${esc(ctx.api.talentPhotoUrl(r.photo_path))}" alt="" loading="lazy">`
        : ui.av(name);
      return `
        <button type="button" class="cr-lk-row" data-lk-pick="${esc(r.id)}">
          ${face}
          <span class="stack" style="gap:1px;min-width:0;text-align:start">
            <span class="strong truncate" dir="auto">${esc(name)}${r.verified ? ` ${ui.icon('badge-check')}` : ''}</span>
            <span class="tiny muted truncate">${bits.map(esc).join(' · ') || '&nbsp;'}</span>
          </span>
          <span class="tiny faint nowrap">${esc(rating)}</span>
        </button>`;
    };

    let seq = 0;
    const search = async (q) => {
      const mine = ++seq;
      results.innerHTML = `<p class="tiny faint">${t('Searching…')}</p>`;
      try {
        const { data, error } = await ctx.sb.rpc('talent_search', { p_q: q || null, p_limit: 8, p_offset: 0 });
        if (error) throw new Error(error.message);
        if (mine !== seq) return;                       // a later keystroke already won
        const rows = data || [];
        results.innerHTML = rows.length
          ? rows.map(rowFor).join('')
          : `<p class="tiny faint">${t('Nobody on Klaket matches that. They may not have a profile yet.')}</p>`;
        MPH.icons();
      } catch (ex) { if (mine === seq) { results.innerHTML = ''; err(ex.message); } }
    };

    let timer;
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => search(input.value.trim()), 220); });
    search((person.name || '').trim());
    setTimeout(() => input.focus(), 0);

    el.addEventListener('click', async (e) => {
      const pick = e.target.closest('[data-lk-pick]');
      if (pick) {
        clearErr();
        pick.disabled = true;
        try {
          const out = ctx.api.must(await ctx.sb.rpc('link_person_talent',
            { p_person: person.id, p_talent: pick.dataset.lkPick }));
          const got = Array.isArray(out) ? out[0] : out;
          person.talent_id = (got && got.talent_id) || pick.dataset.lkPick;
          if (got && got.role_id) person.role_id = got.role_id;
          ctx.closeOverlay();
          paint();
          ctx.toast(T(`${person.name} linked to Klaket`, `تم ربط ${person.name} بكلاكيت`), 'link');
        } catch (ex) { pick.disabled = false; err(ex.message); }
        return;
      }
      const un = e.target.closest('[data-lk-unlink]');
      if (un) {
        clearErr();
        un.disabled = true;
        try {
          ctx.api.must(await ctx.sb.rpc('unlink_person_talent', { p_person: person.id }));
          person.talent_id = null;
          ctx.closeOverlay();
          paint();
          ctx.toast(T(`${person.name} unlinked`, `تم فك ارتباط ${person.name}`), 'unlink');
        } catch (ex) { un.disabled = false; err(ex.message); }
      }
    });
  }

  /* ------------------------------------------------------------ cast from the breakdown */
  function openFromBreakdown(ctx, d, paint) {
    const { ui, esc } = ctx;
    const pid = ctx.production.id;
    const roles = new Map();
    d.cast.forEach((c) => {
      const n = String(c.name || '').trim(); if (!n) return;
      const k = n.toLowerCase();
      if (!roles.has(k)) roles.set(k, { name: n, scenes: new Set() });
      roles.get(k).scenes.add(c.scene_id);
    });
    const taken = () => new Set(d.people.map((x) => String(x.role || '').trim().toLowerCase()).filter(Boolean));
    const open = () => [...roles.values()].filter((r) => !taken().has(r.name.toLowerCase()));

    const el = ctx.modal(ctx.frame({
      title: t('Add cast from the breakdown'),
      sub: t('Accepted cast roles that aren’t on the job yet'),
      body: '<div class="stack" data-bd-body></div>',
      foot: '<div class="row stb-modal-foot" data-bd-foot></div>',
    }), { wide: true });
    const body = el.querySelector('[data-bd-body]');
    const foot = el.querySelector('[data-bd-foot]');

    const draw = () => {
      const list = open();
      if (!roles.size) {
        body.innerHTML = ui.empty('scan-text', t('No accepted cast yet'), t('Run the AI Breakdown and accept its cast suggestions. Each character then shows up here, ready for you to add the actor who plays them.'),
          `<a class="btn btn-primary btn-sm" href="#p.${pid}.script">${ui.icon('scan-text')}${t('Open AI Breakdown')}</a>`);
        foot.innerHTML = `<button class="btn btn-ghost" data-close>${t('Close')}</button>`;
      } else if (!list.length) {
        body.innerHTML = ui.empty('circle-check', t('Every cast role is on the job'), t('All the accepted cast roles in the breakdown already have someone assigned.'));
        foot.innerHTML = `<button class="btn btn-primary" data-close>${t('Done')}</button>`;
      } else {
        body.innerHTML = `
          <p class="small muted">${t('Type who plays each role, then add them. They join as talent with the character as their role, under Cast. Not cast yet? Type “TBC” and update the name once they’re booked.')}</p>
          <div class="cr-bd-list">${list.map((r) => `
            <div class="cr-bd-row" data-char="${esc(r.name)}">
              <div class="stack" style="gap:1px;min-width:0"><span class="strong truncate" dir="auto">${esc(r.name)}</span><span class="tiny muted">${T(plural(r.scenes.size, 'scene'), count(r.scenes.size, 'scene', 'scenes', 'مشهد', 'مشاهد'))}</span></div>
              <input class="input" data-actor dir="auto" maxlength="120" placeholder="${esc(t('Actor’s name'))}" aria-label="${esc(T(`Actor playing ${r.name}`, `الممثل الذي يؤدي ${r.name}`))}">
              <input class="input num" data-phone type="tel" dir="ltr" inputmode="tel" maxlength="40" placeholder="${esc(t('Phone (optional)'))}" aria-label="${esc(T(`Phone for the actor playing ${r.name}`, `جوال الممثل الذي يؤدي ${r.name}`))}">
              <button class="btn btn-sm btn-outline" data-add-one>${ui.icon('plus')}${t('Add')}</button>
            </div>`).join('')}</div>`;
        foot.innerHTML = `<button class="btn btn-ghost" data-close>${t('Close')}</button><span class="spacer"></span><button class="btn btn-primary" data-add-all>${ui.icon('user-plus')}${t('Add everyone with a name')}</button>`;
      }
      MPH.icons();
    };

    const add = async (rows) => {
      const picks = rows.map((row) => ({
        row,
        rec: {
          production_id: pid, name: clean(row.querySelector('[data-actor]').value, 120), role: row.dataset.char,
          dept: 'Cast', kind: 'talent', status: 'invited', phone: clean(row.querySelector('[data-phone]').value, 40),
        },
      })).filter((x) => x.rec.name);
      if (!picks.length) {
        const first = rows[0] && rows[0].querySelector('[data-actor]');
        if (first) first.focus();
        return ctx.toast(t('Type the actor’s name first (or TBC)'), 'info');
      }
      el.querySelectorAll('[data-add-one], [data-add-all]').forEach((b) => { b.disabled = true; });
      try {
        const ins = ctx.api.must(await ctx.sb.from('people').insert(picks.map((x) => x.rec)).select(ctx.canSeeInternal ? '*' : PUBLIC_COLS));
        d.people.push(...ins);
        paint();
        ctx.toast(ins.length === 1
          ? T(`${ins[0].name} added as ${ins[0].role}`, `تمت إضافة ${ins[0].name} في دور ${ins[0].role}`)
          : T(`${ins.length} cast added`, `تمت إضافة ${ins.length} من الممثلين`), 'user-plus');
        const keep = new Map([...body.querySelectorAll('.cr-bd-row')].map((r) => [r.dataset.char, [r.querySelector('[data-actor]').value, r.querySelector('[data-phone]').value]]));
        draw();
        body.querySelectorAll('.cr-bd-row').forEach((r) => { const k = keep.get(r.dataset.char); if (k) { r.querySelector('[data-actor]').value = k[0]; r.querySelector('[data-phone]').value = k[1]; } });
      } catch (ex) {
        el.querySelectorAll('[data-add-one], [data-add-all]').forEach((b) => { b.disabled = false; });
        ctx.toastError(ex);
      }
    };

    el.addEventListener('click', (e) => {
      let b;
      if ((b = e.target.closest('[data-add-one]'))) add([b.closest('.cr-bd-row')]);
      else if (e.target.closest('[data-add-all]')) add([...body.querySelectorAll('.cr-bd-row')]);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('.cr-bd-row input')) { e.preventDefault(); add([e.target.closest('.cr-bd-row')]); }
    });
    draw();
    const first = body.querySelector('[data-actor]');
    if (first) first.focus();
  }

  /* ------------------------------------------------------------ bulk paste */
  function openBulk(ctx, d, paint) {
    const { ui, esc } = ctx;
    const picks = new Map();
    const el = ctx.modal(ctx.frame({
      title: t('Paste a list'),
      sub: t('Add many people at once, straight from a spreadsheet or a message'),
      body: `
        <div class="field">
          <label for="cb-text">${t('One person per line: Name, Role, Department, Phone')}</label>
          <textarea id="cb-text" class="textarea cr-bulk-ta" dir="auto" rows="7" placeholder="${esc(T('Bader Al-Otaibi, Gaffer, Grip \u0026 Electric, 0551234567\nNoura Al-Harbi, Wardrobe stylist, Wardrobe, +966 55 765 4321\nFaisal Al-Qahtani, Sound mixer, Sound', 'بدر العتيبي, Gaffer, Grip \u0026 Electric, 0551234567\nنورة الحربي, Wardrobe stylist, Wardrobe, +966 55 765 4321\nفيصل القحطاني, Sound mixer, Sound'))}"></textarea>
          <span class="tiny faint">${t('Commas or tabs both work, so you can paste columns from Excel or Google Sheets. Only the name is required; leave a field empty with two commas.')}</span>
        </div>
        <div class="grid-2">
          <div class="field"><label for="cb-kind">${t('Add as')}</label><select id="cb-kind" class="select">${Object.entries(KIND).filter(([k]) => k !== 'client').map(([k, l]) => `<option value="${k}">${esc(t(l))}</option>`).join('')}</select><span class="tiny faint">${t('Anyone in the Cast department is added as talent.')}</span></div>
          <div class="field"><label for="cb-status">${t('Status')}</label><select id="cb-status" class="select">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}">${esc(t(l))}</option>`).join('')}</select></div>
        </div>
        <div data-cb-preview></div>`,
      foot: `<button class="btn btn-ghost" data-close>${t('Cancel')}</button><button class="btn btn-primary" data-cb-import disabled>${ui.icon('users')}<span data-cb-label>${t('Paste a list first')}</span></button>`,
    }), { wide: true });
    const ta = el.querySelector('#cb-text');
    const prev = el.querySelector('[data-cb-preview]');
    const btn = el.querySelector('[data-cb-import]');
    let rows = [];

    const parse = () => {
      const existing = new Set(d.people.map((x) => String(x.name || '').trim().toLowerCase()));
      const seen = new Set();
      const lines = ta.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      return lines.map((line, i) => {
        const parts = (line.includes('\t') ? line.split('\t') : line.split(',')).map((x) => x.trim());
        const [name = '', role = '', dept = '', ...rest] = parts;
        const phone = rest.join(', ').trim();
        if (i === 0 && /^name$/i.test(name)) return null;
        const key = name.toLowerCase();
        let note = '';
        if (!name) note = t('Missing name');
        else if (existing.has(key)) note = t('Already on the job');
        else if (seen.has(key)) note = t('Listed twice');
        seen.add(key);
        return { line, name, role, dept: canonDept(dept), phone, note };
      }).filter(Boolean);
    };
    /* ticked by default unless flagged; the user's own ticks win */
    const checked = (r) => !!r.name && (picks.has(r.line) ? picks.get(r.line) : !r.note);

    const draw = () => {
      rows = parse();
      if (!rows.length) { prev.innerHTML = ''; }
      else {
        prev.innerHTML = `
          <div class="table-wrap cr-bulk-wrap"><table class="table cr-bulk-table">
            <thead><tr><th class="sl-check-c"><span class="cr-sr">${t('Add')}</span></th><th>${t('Name')}</th><th>${t('Role')}</th><th>${t('Department')}</th><th>${t('Phone')}</th><th></th></tr></thead>
            <tbody>${rows.map((r, i) => `
              <tr class="${checked(r) ? '' : 'is-off'}">
                <td class="sl-check-c"><input type="checkbox" class="sl-check" data-cb-pick="${i}" ${checked(r) ? 'checked' : ''} ${r.name ? '' : 'disabled'} aria-label="${esc(T(`Add ${r.name || 'this line'}`, `أضف ${r.name || 'هذا السطر'}`))}"></td>
                <td class="small strong" dir="auto">${esc(r.name) || '<span class="faint">—</span>'}</td>
                <td class="small" dir="auto">${esc(r.role)}</td>
                <td class="small" dir="auto">${esc(t(r.dept))}</td>
                <td class="small num" dir="ltr">${esc(r.phone)}</td>
                <td class="tiny">${r.note ? `<span class="${r.name ? 'muted' : 'cr-bad'}">${esc(r.note)}</span>` : ''}</td>
              </tr>`).join('')}</tbody>
          </table></div>`;
      }
      const n = rows.filter(checked).length;
      btn.disabled = !n;
      el.querySelector('[data-cb-label]').textContent = n
        ? T(`Add ${plural(n, 'person', 'people')}`, `أضف ${count(n, 'person', 'people', 'شخص', 'أشخاص')}`)
        : rows.length ? t('Nothing selected') : t('Paste a list first');
    };
    const redraw = MPH.debounce(draw, 150);
    ta.addEventListener('input', redraw);
    prev.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-cb-pick]'); if (!cb) return;
      picks.set(rows[+cb.dataset.cbPick].line, cb.checked);
      draw();
    });
    btn.addEventListener('click', async () => {
      const kind = el.querySelector('#cb-kind').value, status = el.querySelector('#cb-status').value;
      const recs = rows.filter(checked).map((r) => ({
        production_id: ctx.production.id, name: r.name.slice(0, 120), role: clean(r.role, 120), dept: clean(r.dept, 60), phone: clean(r.phone, 40),
        kind: r.dept.toLowerCase() === 'cast' ? 'talent' : kind, status,
      }));
      if (!recs.length) return;
      btn.disabled = true; btn.innerHTML = `${ui.spinner()}${t('Adding…')}`;
      try {
        const ins = ctx.api.must(await ctx.sb.from('people').insert(recs).select(ctx.canSeeInternal ? '*' : PUBLIC_COLS));
        d.people.push(...ins);
        ctx.closeOverlay();
        paint();
        ctx.toast(T(`${plural(ins.length, 'person', 'people')} added`, `تمت إضافة ${count(ins.length, 'person', 'people', 'شخص', 'أشخاص')}`), 'users');
      } catch (ex) {
        btn.disabled = false; btn.innerHTML = `${ui.icon('users')}<span data-cb-label>${t('Try again')}</span>`; MPH.icons();
        ctx.toastError(ex);
      }
    });
  }

  /* ------------------------------------------------------------ view */
  MPH.view('crew', {
    async load(ctx) {
      const pid = ctx.production.id;
      const [people, cast] = await Promise.all([
        // rates come from people_rates, which the database only returns to owners/producers
        ctx.sb.from('people').select(ctx.canSeeInternal ? '*, people_rates(day_rate)' : PUBLIC_COLS).eq('production_id', pid).order('created_at'),
        ctx.canEdit
          ? ctx.sb.from('elements').select('name, scene_id').eq('production_id', pid).eq('category', 'cast').eq('status', 'accepted')
          : Promise.resolve({ data: [], error: null }),
      ]);
      const rows = (ctx.api.must(people) || []).map(({ people_rates: pr, ...p }) => ({ ...p, day_rate: pr ? pr.day_rate : null }));
      return { people: rows, cast: ctx.api.must(cast) || [] };
    },

    render: renderPage,

    mount(root, ctx, d) {
      const paint = () => { if (!root.isConnected) return; root.innerHTML = renderPage(ctx, d); MPH.icons(); applyFilter(root, ctx); };
      const person = (el) => { const tr = el.closest('tr[data-id]'); return tr && d.people.find((x) => x.id === tr.dataset.id); };
      applyFilter(root, ctx);

      root.addEventListener('click', async (e) => {
        let b;
        if ((b = e.target.closest('[data-kind-filter]'))) {
          ctx.state.crKind = b.dataset.kindFilter;
          root.querySelectorAll('[data-kind-filter]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
          return applyFilter(root, ctx);
        }
        if (e.target.closest('[data-clear]')) {
          ctx.state.crKind = 'all'; ctx.state.crQ = '';
          return paint();
        }
        if (!ctx.canEdit) return;
        if (e.target.closest('[data-add]')) return openPerson(ctx, d, null, paint);
        if (e.target.closest('[data-bulk]')) return openBulk(ctx, d, paint);
        if (e.target.closest('[data-from-bd]')) return openFromBreakdown(ctx, d, paint);
        if ((b = e.target.closest('[data-link]'))) { const p = person(b); if (p) openLink(ctx, d, p, paint); return; }
        if ((b = e.target.closest('[data-edit]'))) { const p = person(b); if (p) openPerson(ctx, d, p, paint); return; }
        if ((b = e.target.closest('[data-del]'))) {
          const p = person(b);
          if (!p) return;
          if (!b.dataset.armed) {
            b.dataset.armed = '1';
            const html = b.innerHTML;
            b.classList.add('is-armed'); b.textContent = t('Remove?');
            setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.classList.remove('is-armed'); b.innerHTML = html; } }, 3000);
            return;
          }
          b.disabled = true;
          try {
            ctx.api.must(await ctx.sb.from('people').delete().eq('id', p.id));
            d.people.splice(d.people.indexOf(p), 1);
            paint();
            ctx.toast(T(`${p.name} removed from the job`, `تمت إزالة ${p.name} من العمل`), 'user-minus');
          } catch (ex) { b.disabled = false; ctx.toastError(ex); }
        }
      });

      root.addEventListener('input', (e) => {
        if (e.target.matches('[data-search]')) { ctx.state.crQ = e.target.value; applyFilter(root, ctx); }
      });

      root.addEventListener('change', async (e) => {
        const sel = e.target.closest('[data-status]');
        if (!sel || !ctx.canEdit) return;
        const p = person(sel);
        if (!p) return;
        const prev = p.status;
        p.status = sel.value;
        sel.className = `cr-status cr-st-${p.status}`;
        const sum = root.querySelector('[data-cr-summary]');
        const refresh = () => { if (sum) { sum.innerHTML = summaryHtml(ctx, d); MPH.icons(); } };
        refresh();
        try { ctx.api.must(await ctx.sb.from('people').update({ status: p.status }).eq('id', p.id)); }
        catch (ex) { p.status = prev; sel.value = prev; sel.className = `cr-status cr-st-${prev}`; refresh(); ctx.toastError(ex); }
      });
    },
  });
})();
