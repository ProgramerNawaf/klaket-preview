/* Shot List (#p.<id>.shotlist)
   Shots grouped by scene, or in shooting order (by shoot day, from the stripboard). Cells save on change and patch
   the DOM in place, rows reorder inside a scene (drag the handle or use the arrows), and "Suggest shots" asks the AI
   for coverage that the user reviews before anything is written.
   Export PDF: the list on A4 landscape in Klaket colours, through the browser's print window. */
(function () {
  const SIZES = ['EWS', 'WS', 'MWS', 'MS', 'MCU', 'CU', 'ECU', 'Insert', 'OTS', 'POV', 'Two-shot'];
  const SIZE_NAMES = { EWS: 'Extreme wide shot', WS: 'Wide shot', MWS: 'Medium wide shot', MS: 'Medium shot', MCU: 'Medium close-up', CU: 'Close-up', ECU: 'Extreme close-up', Insert: 'Insert', OTS: 'Over the shoulder', POV: 'Point of view', 'Two-shot': 'Two-shot' };
  const ANGLES = ['Eye level', 'High', 'Low', 'Overhead', 'Aerial', 'Dutch'];
  const MOVES = ['Static', 'Pan', 'Tilt', 'Dolly', 'Tracking', 'Crane', 'Drone', 'Handheld', 'Gimbal', 'Car mount', 'Push in', 'Pull out'];

  /* AI runs survive re-renders and navigation: scene id -> pending promise / finished result.
     Finished results are also saved to ai_pending, so "Decide later" survives a reload. */
  const aiRuns = new Map();
  const aiReady = new Map();

  const fmtMin = (m) => { m = Math.round(Number(m) || 0); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? ' ' + r + 'm' : ''}` : `${r}m`; };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;
  const letters = (i) => { let s = ''; let n = i + 1; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
  const letterIndex = (str) => { let n = 0; for (const c of str) n = n * 26 + (c.charCodeAt(0) - 64); return n - 1; };
  const reEsc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const byNum = (a, b) => String(a.num).localeCompare(String(b.num), undefined, { numeric: true });
  const sceneOrder = (a, b) => ((a.sort || 0) - (b.sort || 0)) || byNum(a, b);
  const shotOrder = (a, b) => ((a.sort || 0) - (b.sort || 0)) || String(a.created_at || '').localeCompare(String(b.created_at || ''));
  const shotsOf = (d, sceneId) => d.shots.filter((s) => s.scene_id === sceneId).sort(shotOrder);
  const sortedDays = (d) => d.days.slice().sort((a, b) => a.day_no - b.day_no);
  const findScene = (d, id) => d.scenes.find((s) => s.id === id);
  const txt = (v, max = 500) => { const s = String(v ?? '').trim(); return s ? s.slice(0, max) : null; };
  const int = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 ? n : null; };

  /* next shot codes for a scene: scene number + letter, continuing after the highest letter already used */
  function codeSeq(scene, list) {
    const num = String(scene.num).trim();
    const re = new RegExp('^' + reEsc(num) + '([A-Z]+)$', 'i');
    let max = list.length - 1;
    list.forEach((s) => { const m = re.exec(String(s.code || '').trim()); if (m) max = Math.max(max, letterIndex(m[1].toUpperCase())); });
    return (k) => `${num}${letters(max + 1 + k)}`;
  }

  /* ------------------------------------------------------------ pieces */
  function statsHtml(ctx, d) {
    const { ui } = ctx;
    const n = d.shots.length, done = d.shots.filter((s) => s.done).length;
    const setups = new Set(d.shots.filter((s) => s.setup != null).map((s) => s.scene_id + ':' + s.setup)).size;
    const total = d.shots.reduce((a, s) => a + (Number(s.est_minutes) || 0), 0);
    const pct = n ? Math.round((done / n) * 100) : 0;
    return `
      <div class="sl-stat">${ui.icon('list-video')}<div><span class="v num">${n}</span><span class="l">${n === 1 ? 'Shot' : 'Shots'}</span></div></div>
      <div class="sl-stat">${ui.icon('aperture')}<div><span class="v num">${setups}</span><span class="l">Camera setups</span></div></div>
      <div class="sl-stat">${ui.icon('timer')}<div><span class="v num">${fmtMin(total)}</span><span class="l">Est. shooting time${d.days.length ? ` over ${plural(d.days.length, 'shoot day')}` : ''}</span></div></div>
      <div class="sl-stat grow">${ui.icon('circle-check')}<div class="grow"><span class="v num">${pct}%</span><span class="l">${done} of ${n} done</span>${ui.bar(n ? done / n : 0)}</div></div>`;
  }

  function sceneMeta(d, sc, mode) {
    const list = shotsOf(d, sc.id);
    const setups = new Set(list.filter((s) => s.setup != null).map((s) => s.setup)).size;
    const est = list.reduce((a, s) => a + (Number(s.est_minutes) || 0), 0);
    const parts = [];
    if (mode === 'scene') {
      const day = d.days.find((x) => x.id === sc.shoot_day_id);
      parts.push(day ? `Day ${day.day_no}${day.date ? ' · ' + MPH.date(day.date, 'day') : ''}` : 'Unscheduled');
    }
    parts.push(plural(list.length, 'shot'));
    if (setups) parts.push(plural(setups, 'setup'));
    if (est) parts.push(fmtMin(est));
    return parts.join(' · ');
  }

  function dayMeta(d, day, scenes) {
    const ids = new Set(scenes.map((s) => s.id));
    const shots = d.shots.filter((s) => ids.has(s.scene_id));
    const est = shots.reduce((a, s) => a + (Number(s.est_minutes) || 0), 0);
    if (!scenes.length) return day ? 'No scenes scheduled on this day' : '';
    const parts = [];
    if (day && day.location) parts.push(day.location);
    if (day && day.crew_call) parts.push(`crew call ${MPH.time(day.crew_call)}`);
    parts.push(plural(scenes.length, 'scene'), plural(shots.length, 'shot'));
    if (est) parts.push(`${fmtMin(est)} on camera`);
    return parts.join(' · ');
  }

  /* header AI button; an empty, idle scene already shows the call to action in its empty row */
  function aiBtn(ctx, sc, shotCount) {
    const { ui } = ctx;
    if (aiRuns.has(sc.id)) return `<button class="btn btn-xs btn-outline" data-ai-scene disabled>${ui.spinner()}Suggesting…</button>`;
    if (aiReady.has(sc.id)) {
      const n = ((aiReady.get(sc.id) || {}).shots || []).length;
      return `<button class="btn btn-xs btn-primary" data-ai-scene>${ui.icon('sparkles')}Review ${plural(n, 'suggestion')}</button>`;
    }
    return shotCount ? `<button class="btn btn-xs btn-outline" data-ai-scene>${ui.icon('sparkles')}Suggest shots</button>` : '';
  }

  function cols(ctx) { return ctx.canEdit ? 13 : 11; }

  /* AI illustration of the shot, drawn in the pitch style (MPH.sketch). Click to see it large or redraw it. */
  function picCell(ctx, s) {
    const { ui, esc } = ctx;
    const inner = s.illustration ? MPH.sketch(s.illustration) : ctx.canEdit ? `${ui.icon('sparkles')}<span>Draw</span>` : '';
    return `<td class="sl-c-pic"><button type="button" class="sl-pic ${s.illustration ? '' : 'is-empty'}" data-pic="${s.id}" aria-label="Picture for shot ${esc(s.code || '')}">${inner}</button></td>`;
  }
  function paintPic(ctx, s) {
    const el = document.querySelector(`#view [data-pic="${s.id}"]`);
    if (!el) return;
    el.classList.remove('is-drawing');
    el.classList.toggle('is-empty', !s.illustration);
    el.innerHTML = s.illustration ? MPH.sketch(s.illustration) : ctx.canEdit ? `${ctx.ui.icon('sparkles')}<span>Draw</span>` : '';
    MPH.icons();
  }
  /* ask the AI to illustrate these shots; pictures appear as each batch comes back */
  async function illustrateShots(ctx, d, ids, btn) {
    if (!ids.length) return;
    ids.forEach((id) => { const el = document.querySelector(`#view [data-pic="${id}"]`); if (el) { el.classList.add('is-drawing'); el.innerHTML = ctx.ui.spinner(); } });
    const label = btn && btn.innerHTML;
    if (btn) { btn.disabled = true; btn.innerHTML = `${ctx.ui.spinner()}Drawing 0 of ${ids.length}`; }
    try {
      await MPH.illus.shots(ctx, ids, (done, total, specs) => {
        Object.entries(specs).forEach(([id, spec]) => { const s = d.shots.find((x) => x.id === id); if (s) { s.illustration = spec; paintPic(ctx, s); } });
        if (btn) btn.innerHTML = `${ctx.ui.spinner()}Drawing ${done} of ${total}`;
      });
      ctx.toast(`Drew ${plural(ids.length, 'shot')}`, 'sparkles');
    } catch (ex) { ctx.toastError(ex); }
    finally {
      ids.forEach((id) => { const s = d.shots.find((x) => x.id === id); if (s) paintPic(ctx, s); });
      if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = label; MPH.icons(); }
      const missing = d.shots.filter((s) => !s.illustration).length;
      const all = document.querySelector('#view [data-illus-all]');
      if (all) { all.hidden = !missing; const n = all.querySelector('[data-illus-n]'); if (n) n.textContent = missing; }
    }
  }
  function openPic(ctx, d, s) {
    const { ui, esc } = ctx;
    const el = ctx.modal(ctx.frame({
      title: `Shot ${esc(s.code || '')}`,
      sub: esc([s.size, s.angle, s.movement, s.lens].filter(Boolean).join(' · ')),
      body: `<div class="sl-pic-big">${s.illustration ? MPH.sketch(s.illustration) : ui.empty('image', 'No picture yet', ctx.canEdit ? 'Let the AI draw it from the shot and its scene.' : '')}</div>
        ${s.description ? `<p class="small" dir="auto">${esc(s.description)}</p>` : ''}
        ${ctx.canEdit ? `<div class="row wrap" style="gap:8px;align-items:center"><span class="tiny muted">${esc(ctx.t('Picture style'))}</span>${MPH.illus.stylePicker(ctx)}</div>` : ''}`,
      foot: `<button class="btn btn-ghost" data-close>Close</button>${ctx.canEdit ? `<button class="btn btn-primary" data-redraw>${ui.icon('sparkles')}${s.illustration ? 'Redraw with AI' : 'Draw with AI'}</button>` : ''}`,
    }), { wide: true });
    MPH.illus.wireStyle(ctx, el);
    const b = el.querySelector('[data-redraw]');
    if (b) b.addEventListener('click', async () => {
      b.disabled = true; b.innerHTML = `${ui.spinner()}Drawing`;
      try {
        const specs = await MPH.illus.shots(ctx, [s.id]);
        if (specs[s.id]) { s.illustration = specs[s.id]; paintPic(ctx, s); el.querySelector('.sl-pic-big').innerHTML = MPH.sketch(s.illustration); }
      } catch (ex) { ctx.toastError(ex); }
      b.disabled = false; b.innerHTML = `${ui.icon('sparkles')}Redraw with AI`; MPH.icons();
    });
  }

  function rowHtml(ctx, s, i, count) {
    const { ui, esc } = ctx;
    const ed = ctx.canEdit;
    const code = s.code || '';
    if (!ed) {
      return `
        <tr class="sl-row ${s.done ? 'is-done' : ''}" data-shot="${s.id}" data-scene="${s.scene_id}">
          <td class="sl-check-c"><input type="checkbox" class="sl-check" ${s.done ? 'checked' : ''} disabled aria-label="Shot ${esc(code)} done"></td>
          ${picCell(ctx, s)}
          <td class="sl-c-code"><span class="sl-code mono">${esc(code) || '<span class="faint">—</span>'}</span>${s.ai ? `<span class="sl-ai-dot" title="Suggested by AI">${ui.icon('sparkles')}</span>` : ''}</td>
          <td class="sl-c-size">${s.size ? `<span class="sl-size" title="${esc(SIZE_NAMES[s.size] || s.size)}">${esc(s.size)}</span>` : ''}</td>
          <td class="sl-c-angle small">${esc(s.angle || '')}</td>
          <td class="sl-c-move small">${esc(s.movement || '')}</td>
          <td class="sl-c-lens small num">${esc(s.lens || '')}</td>
          <td class="sl-c-desc"><span class="sl-desc" dir="auto">${esc(s.description || '')}</span></td>
          <td class="sl-c-subject small muted" dir="auto">${esc(s.subject || '')}</td>
          <td class="sl-c-setup r">${s.setup != null ? `<span class="sl-setup num">${esc(s.setup)}</span>` : ''}</td>
          <td class="sl-c-est r num small">${s.est_minutes != null ? fmtMin(s.est_minutes) : ''}</td>
        </tr>`;
    }
    const opts = (list, val) => {
      const all = val && !list.includes(val) ? [val, ...list] : list;
      return `<option value=""></option>${all.map((v) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(v)}</option>`).join('')}`;
    };
    const label = `shot ${code || i + 1}`;
    return `
      <tr class="sl-row ${s.done ? 'is-done' : ''}" data-shot="${s.id}" data-scene="${s.scene_id}">
        <td class="sl-grip-c"><span class="sl-grip" data-grip title="Drag to reorder">${ui.icon('grip-vertical')}</span></td>
        <td class="sl-check-c"><input type="checkbox" class="sl-check" data-done ${s.done ? 'checked' : ''} aria-label="Mark ${esc(label)} as done"></td>
        ${picCell(ctx, s)}
        <td class="sl-c-code"><div class="sl-code-wrap"><input class="cell-input mono sl-code-in" data-f="code" value="${esc(code)}" maxlength="12" aria-label="Shot code">${s.ai ? `<span class="sl-ai-dot" title="Suggested by AI">${ui.icon('sparkles')}</span>` : ''}</div></td>
        <td class="sl-c-size"><select class="cell-input" data-f="size" aria-label="Shot size for ${esc(label)}" title="${esc(SIZE_NAMES[s.size] || 'Shot size')}">${opts(SIZES, s.size)}</select></td>
        <td class="sl-c-angle"><select class="cell-input" data-f="angle" aria-label="Camera angle for ${esc(label)}">${opts(ANGLES, s.angle)}</select></td>
        <td class="sl-c-move"><select class="cell-input" data-f="movement" aria-label="Camera movement for ${esc(label)}">${opts(MOVES, s.movement)}</select></td>
        <td class="sl-c-lens"><input class="cell-input" data-f="lens" value="${esc(s.lens || '')}" placeholder="35mm" maxlength="40" aria-label="Lens for ${esc(label)}"></td>
        <td class="sl-c-desc"><textarea class="cell-input sl-desc-in" data-f="description" rows="1" dir="auto" placeholder="What the shot shows" aria-label="Description of ${esc(label)}">${esc(s.description || '')}</textarea></td>
        <td class="sl-c-subject"><input class="cell-input" data-f="subject" value="${esc(s.subject || '')}" dir="auto" placeholder="Who or what" aria-label="Subject of ${esc(label)}"></td>
        <td class="sl-c-setup"><input class="cell-input num" data-f="setup" type="number" min="1" step="1" inputmode="numeric" value="${s.setup ?? ''}" aria-label="Setup number for ${esc(label)}"></td>
        <td class="sl-c-est"><input class="cell-input num" data-f="est_minutes" type="number" min="0" step="5" inputmode="numeric" value="${s.est_minutes ?? ''}" aria-label="Estimated minutes for ${esc(label)}"></td>
        <td class="sl-c-acts"><div class="sl-acts">
          <span class="sl-updown">
            <button class="btn btn-ghost btn-xs btn-icon" data-move="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(label)} up" title="Move up">${ui.icon('chevron-up')}</button>
            <button class="btn btn-ghost btn-xs btn-icon" data-move="1" ${i === count - 1 ? 'disabled' : ''} aria-label="Move ${esc(label)} down" title="Move down">${ui.icon('chevron-down')}</button>
          </span>
          <button class="btn btn-ghost btn-xs btn-icon sl-del" data-del aria-label="Delete ${esc(label)}" title="Delete shot">${ui.icon('trash-2')}</button>
        </div></td>
      </tr>`;
  }

  function groupHtml(ctx, d, sc, mode) {
    const { ui, esc } = ctx;
    const ed = ctx.canEdit, n = cols(ctx);
    const list = shotsOf(d, sc.id);
    const done = list.filter((s) => s.done).length;
    return `
      <tbody class="sl-group" data-scene="${sc.id}">
        <tr class="group sl-group-h"><td colspan="${n}"><div class="row sl-gh k-edge k-${MPH.sceneKind(sc)}">
          <span class="sl-scn mono">Sc. ${esc(sc.num)}</span>
          <span class="strong sl-heading" dir="auto">${esc(sc.heading || sc.location || 'Untitled scene')}</span>
          <span class="tiny faint" data-sl-meta>${esc(sceneMeta(d, sc, mode))}</span>
          <span class="spacer"></span>
          <span class="sl-prog" data-sl-prog ${list.length ? '' : 'hidden'}><span class="tiny muted num" data-sl-count>${done}/${list.length}</span><span class="sl-mini" data-sl-bar>${ui.bar(list.length ? done / list.length : 0)}</span></span>
          ${ed && list.length > 1 ? `<button class="btn btn-xs btn-ghost" data-renumber title="Reset codes to ${esc(sc.num)}A, ${esc(sc.num)}B… in the current order">${ui.icon('list-ordered')}Renumber</button>` : ''}
          ${ed ? `<span data-ai-slot>${aiBtn(ctx, sc, list.length)}</span>` : ''}
        </div></td></tr>
        ${list.map((s, i) => rowHtml(ctx, s, i, list.length)).join('')}
        ${!list.length ? `<tr class="sl-empty-row"><td colspan="${n}"><div class="row wrap">
            <span class="small muted">No shots in this scene yet.</span>
            ${ed ? `<button class="btn btn-xs btn-outline" data-ai-scene>${ui.icon('sparkles')}Suggest shots with AI</button><button class="btn btn-xs btn-ghost" data-add-shot>${ui.icon('plus')}Add a shot</button>` : ''}
          </div></td></tr>` : ''}
        ${ed && list.length ? `<tr class="sl-add"><td colspan="${n}"><button class="btn btn-ghost btn-xs" data-add-shot>${ui.icon('plus')}Add shot to Sc. ${esc(sc.num)}</button></td></tr>` : ''}
      </tbody>`;
  }

  function dayHead(ctx, d, day, scenes) {
    const { ui, esc } = ctx;
    const n = cols(ctx);
    if (!day) {
      return `
        <tbody class="sl-day" data-day="none"><tr class="sl-day-h is-none"><td colspan="${n}"><div class="row wrap">
          ${ui.icon('archive')}<span class="strong">Unscheduled</span>
          <span class="tiny faint" data-sl-daymeta>${esc(dayMeta(d, null, scenes))}</span>
          <span class="spacer"></span><a class="btn btn-xs btn-ghost" href="#p.${ctx.production.id}.stripboard">${ui.icon('rows-3')}Schedule on the stripboard</a>
        </div></td></tr></tbody>`;
    }
    return `
      <tbody class="sl-day" data-day="${day.id}"><tr class="sl-day-h"><td colspan="${n}"><div class="row wrap">
        <span class="sl-day-tag">Day ${esc(day.day_no)}</span>
        <span class="strong">${day.date ? MPH.date(day.date, 'long') : 'Date not set'}</span>
        <span class="tiny faint" data-sl-daymeta>${esc(dayMeta(d, day, scenes))}</span>
      </div></td></tr></tbody>`;
  }

  function orderedGroups(d) {
    const scenes = d.scenes.slice().sort(sceneOrder);
    const days = sortedDays(d);
    const dayIds = new Set(days.map((x) => x.id));
    const out = days.map((day) => ({
      day,
      scenes: scenes.filter((s) => s.shoot_day_id === day.id).sort((a, b) => ((a.day_sort || 0) - (b.day_sort || 0)) || sceneOrder(a, b)),
    }));
    const un = scenes.filter((s) => !s.shoot_day_id || !dayIds.has(s.shoot_day_id));
    if (un.length) out.push({ day: null, scenes: un });
    return out;
  }

  function bodyHtml(ctx, d, mode) {
    if (mode === 'scene') return d.scenes.slice().sort(sceneOrder).map((sc) => groupHtml(ctx, d, sc, mode)).join('');
    return orderedGroups(d).map((g) => dayHead(ctx, d, g.day, g.scenes) + g.scenes.map((sc) => groupHtml(ctx, d, sc, mode)).join('')).join('');
  }

  function renderPage(ctx, d) {
    const { ui, esc } = ctx;
    const p = ctx.production;
    const mode = ctx.state.slMode === 'order' ? 'order' : 'scene';
    const ed = ctx.canEdit;

    if (!d.scenes.length) {
      return `
        <div class="page sl-page">
          ${ui.pageHead({ title: ctx.t('Shot List'), sub: esc(p.title) })}
          ${ui.panel({ body: ui.empty('list-video', 'No scenes to plan shots for yet',
            'The shot list is built scene by scene. Add the script and run the AI Breakdown first; every scene it finds appears here, ready for coverage.',
            `<a class="btn btn-primary" href="#p.${p.id}.script">${ui.icon('scan-text')}Open AI Breakdown</a>`) })}
        </div>`;
    }

    const head = ui.pageHead({
      title: ctx.t('Shot List'),
      sub: `${plural(d.scenes.length, 'scene')}${ed ? ' · changes save as you go' : ''}`,
      /* Three tiers, not six equal buttons. One filled action (the AI draw), the rest outlined, and the picture
         style labelled as what it is — a production setting that happens to live here, not a thing to press now.
         The by-scene / shooting-order switch is view state, so it has moved down to sit on the table it reorders. */
      actions: `
        ${ed ? `<button class="btn btn-primary" data-illus-all ${d.shots.some((s) => !s.illustration) ? '' : 'hidden'}>${ui.icon('sparkles')}Draw <span data-illus-n>${d.shots.filter((s) => !s.illustration).length}</span> shots with AI</button>` : ''}
        ${ed ? `<label class="btn btn-outline" title="Add the shots from a shot list you already have (PDF or photo)">${ui.icon('file-up')}Upload shot list<input type="file" accept="application/pdf,image/*" data-sl-import hidden></label>` : ''}
        ${d.shots.length ? `<button class="btn btn-outline" data-sl-export title="A PDF of the shot list in Klaket colours">${ui.icon('file-down')}Export PDF</button>` : ''}
        ${ed ? `<span class="sl-setting"><span class="tiny faint">${esc(ctx.t('Picture style'))}</span>${MPH.illus.stylePicker(ctx)}</span>` : ''}`,
    });

    const intro = `
      <div class="callout" data-sl-intro ${d.shots.length ? 'hidden' : ''}>${ui.icon('sparkles')}
        <div class="stack tight" style="gap:2px">
          <span class="strong small">Start the shot list</span>
          <span class="small">${ed ? 'Use <strong>Suggest shots</strong> on a scene and the AI proposes coverage from the script and breakdown. You pick what to keep; nothing is added until you do. Or add shots by hand.' : 'No shots have been planned yet. Producers and heads of department can build the shot list.'}</span>
        </div>
      </div>`;

    const noDays = mode === 'order' && !d.days.length
      ? `<div class="callout info">${ui.icon('calendar-days')}<span class="small">No shoot days yet, so every scene is unscheduled. Build the schedule on the <a class="accent" href="#p.${p.id}.stripboard">Stripboard</a> and this view follows it.</span></div>` : '';

    const th = `<tr>
      ${ed ? '<th class="sl-grip-c"><span class="sl-sr">Reorder</span></th>' : ''}
      <th class="sl-check-c"><span class="sl-sr">Done</span></th>
      <th class="sl-c-pic">Picture</th>
      <th class="sl-c-code">Shot</th><th class="sl-c-size">Size</th><th class="sl-c-angle">Angle</th><th class="sl-c-move">Movement</th>
      <th class="sl-c-lens">Lens</th><th class="sl-c-desc">Description</th><th class="sl-c-subject">Subject</th>
      <th class="sl-c-setup r">Setup</th><th class="sl-c-est r">Est. min</th>
      ${ed ? '<th class="sl-c-acts"><span class="sl-sr">Actions</span></th>' : ''}
    </tr>`;

    return `
      <div class="page full sl-page">
        ${head}
        <div class="sl-stats" data-sl-stats>${statsHtml(ctx, d)}</div>
        ${intro}${noDays}
        <div class="panel flush">
          <div class="sl-tablebar">
            <div class="seg" role="group" aria-label="Order">
              <button class="${mode === 'scene' ? 'on' : ''}" data-mode="scene" aria-pressed="${mode === 'scene'}">${ui.icon('clapperboard')}By scene</button>
              <button class="${mode === 'order' ? 'on' : ''}" data-mode="order" aria-pressed="${mode === 'order'}">${ui.icon('list-ordered')}Shooting order</button>
            </div>
            <span class="tiny faint">${mode === 'order' ? 'Grouped by shoot day, from the stripboard' : 'Scene by scene, as the script runs'}</span>
          </div>
          <div class="table-wrap">
            <table class="table sl-table ${ed ? 'is-edit' : ''}">
              <thead>${th}</thead>
              ${bodyHtml(ctx, d, mode)}
            </table>
          </div>
        </div>
        ${ed ? `<p class="tiny faint sl-hint">${ui.icon('info')}Drag the handle or use the arrows to reorder shots inside a scene. Enter saves a cell, Esc undoes the edit. Codes stay put when you reorder; use Renumber to reset them.</p>` : ''}
      </div>`;
  }

  /* ------------------------------------------------------------ reading an uploaded shot list
     A photo, or a PDF of up to two pages, is read in one call. A longer PDF is cut into two-page parts (pdf-lib, in
     the browser) and read three at a time, because one call over a long list runs past the server's time limit. A
     part that is still too slow is halved, down to one page. The shots come back in page order. */
  const IMPORT_PAGES = 2, IMPORT_PARALLEL = 3;
  const loadLib = (src, name) => window[name] ? Promise.resolve(window[name]) : new Promise((ok, bad) => {
    const el = document.createElement('script'); el.src = src; el.onload = () => ok(window[name]); el.onerror = () => bad(new Error('A PDF helper couldn’t load. Check the connection and try again.'));
    document.head.appendChild(el);
  });
  async function readShotList(ctx, file, stage) {
    const pid = ctx.production.id;
    const ask = (path, pages) => ctx.api.ai('import_shots', { production_id: pid, file_path: path, ...(pages ? { pages } : {}) });
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    let src = null, n = 1;
    if (isPdf) {
      const PDFLib = await loadLib('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js', 'PDFLib');
      src = await PDFLib.PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      n = src.getPageCount();
    }
    if (!isPdf || n <= IMPORT_PAGES) {
      const path = await ctx.api.uploadMedia(pid, file, 'internal', 'shotlists');
      try { return await ask(path); } catch (err) { if (err.code !== 'too_slow' || !isPdf || n < 2) throw err; }
    }
    const parts = [];
    for (let a = 0; a < n; a += IMPORT_PAGES) parts.push({ idx: Array.from({ length: Math.min(IMPORT_PAGES, n - a) }, (_, k) => a + k) });
    const uploaded = [];
    const stamp = Date.now();
    let made = 0;
    const next = () => parts.find((x) => !x.out && !x.busy);
    const worker = async () => {
      for (let part = next(); part; part = next()) {
        part.busy = true;
        try {
          const out = await PDFLib.PDFDocument.create();
          (await out.copyPages(src, part.idx)).forEach((pg) => out.addPage(pg));
          const f = new File([await out.save()], `${stamp}-part-${++made}.pdf`, { type: 'application/pdf' });
          const path = await ctx.api.uploadMedia(pid, f, 'internal', 'shotlists/parts');
          uploaded.push(path);
          const a = part.idx[0] + 1, b = part.idx[part.idx.length - 1] + 1;
          part.out = await ask(path, `${a === b ? a : `${a}–${b}`} of ${n}`);
        } catch (err) {
          if (err.code !== 'too_slow' || part.idx.length < 2) throw err;
          const h = Math.ceil(part.idx.length / 2);
          parts.splice(parts.indexOf(part), 1, { idx: part.idx.slice(0, h) }, { idx: part.idx.slice(h) });
        }
        stage(`Read ${parts.filter((x) => x.out).length} of ${parts.length} parts (${n} pages)`);
      }
    };
    stage(`Reading ${n} pages in ${parts.length} parts`);
    try { await Promise.all(Array.from({ length: Math.min(IMPORT_PARALLEL, parts.length) }, worker)); }
    finally { if (uploaded.length) ctx.api.removeMedia(uploaded).catch(() => {}); }
    const notes = [...new Set(parts.map((x) => String((x.out && x.out.notes) || '').trim()).filter(Boolean))];
    return { shots: parts.flatMap((x) => (x.out && x.out.shots) || []), notes: notes.join(' ') };
  }

  /* ------------------------------------------------------------ import an existing shot list
     The file is saved under the production's internal files, the AI reads it into shots matched to scenes, and the
     user ticks what to add (like suggested shots). Codes from the document are kept; missing ones continue the scene's. */
  function openImport(ctx, d, file) {
    const { ui, esc } = ctx;
    const el = ctx.modal(ctx.frame({
      title: 'Upload a shot list',
      sub: esc(file.name),
      body: '<div class="stack" data-im-body></div>',
      foot: '<div class="row sl-ai-foot" data-im-foot></div>',
    }), { wide: true });
    const body = el.querySelector('[data-im-body]');
    const foot = el.querySelector('[data-im-foot]');
    const paint = (b, f) => { body.innerHTML = b; foot.innerHTML = f; MPH.icons(); };
    const scenes = d.scenes.slice().sort(sceneOrder);
    const sceneOpts = (sel) => `<option value="">Choose a scene…</option>${scenes.map((sc) => `<option value="${esc(sc.id)}" ${sc.id === sel ? 'selected' : ''}>Sc. ${esc(sc.num)} · ${esc(sc.heading || sc.location || '')}</option>`).join('')}`;

    const run = async () => {
      paint(`<div class="sl-ai-running"><span class="spin"></span><div class="stack tight" style="gap:2px"><span class="strong">Reading ${esc(file.name)}…</span><span class="small muted">The AI copies every shot from your list and files each one under its scene. A long list is read a few pages at a time and takes a minute or two. Nothing is added until you choose.</span><span class="small strong" data-im-stage></span></div></div>`,
        '<button class="btn btn-ghost" data-close>Cancel</button>');
      try {
        preview(await readShotList(ctx, file, (msg) => { const m = body.querySelector('[data-im-stage]'); if (m) m.textContent = msg; }));
      } catch (ex) {
        paint(ui.errorBox(ex.message || String(ex)), `<button class="btn btn-ghost" data-close>Close</button><button class="btn btn-primary" data-im-retry>${ui.icon('rotate-ccw')}Try again</button>`);
        foot.querySelector('[data-im-retry]').addEventListener('click', run);
      }
    };

    const preview = (out) => {
      const shots = (Array.isArray(out && out.shots) ? out.shots : []).map((s) => ({ ...s, scene_id: findScene(d, s.scene_id) ? s.scene_id : '' }));
      if (!shots.length) {
        return paint(ui.empty('file-search', 'No shots found', 'The AI couldn’t find a shot list in this file. Try a PDF or a clear photo of the list.'), '<button class="btn btn-ghost" data-close>Close</button>');
      }
      const unmatched = shots.filter((s) => !s.scene_id).length;
      paint(`
        ${out.notes ? `<div class="callout">${ui.icon('sparkles')}<span class="small" dir="auto">${esc(out.notes)}</span></div>` : ''}
        <p class="small muted">${plural(shots.length, 'shot')} found${unmatched ? `; ${plural(unmatched, 'shot')} need a scene before they can be added` : ''}. Untick any you don’t want. They’re added after each scene’s existing shots, and everything stays editable.</p>
        <div class="table-wrap sl-ai-wrap"><table class="table sl-ai-table">
          <thead><tr><th class="sl-check-c"><input type="checkbox" class="sl-check" data-im-all checked aria-label="Select all shots"></th><th>Scene</th><th>Shot</th><th>Size</th><th>Angle</th><th>Movement</th><th>Lens</th><th>Description</th><th class="r">Est.</th></tr></thead>
          <tbody>${shots.map((s, i) => `
            <tr>
              <td class="sl-check-c"><input type="checkbox" class="sl-check" data-im-pick="${i}" ${s.scene_id ? 'checked' : 'disabled'} aria-label="Add shot ${i + 1}"></td>
              <td><select class="cell-input" data-im-scene="${i}" aria-label="Scene for shot ${i + 1}">${sceneOpts(s.scene_id)}</select></td>
              <td class="mono strong nowrap">${esc(s.code || '')}</td>
              <td>${s.size ? `<span class="sl-size" title="${esc(SIZE_NAMES[s.size] || s.size)}">${esc(s.size)}</span>` : ''}</td>
              <td class="small nowrap">${esc(s.angle || '')}</td>
              <td class="small nowrap">${esc(s.movement || '')}</td>
              <td class="small nowrap num">${esc(s.lens || '')}</td>
              <td class="small sl-ai-desc" dir="auto">${esc(s.description || '')}${s.subject ? `<span class="muted"> · ${esc(s.subject)}</span>` : ''}</td>
              <td class="r num small nowrap">${int(s.est_minutes) ? fmtMin(int(s.est_minutes)) : ''}</td>
            </tr>`).join('')}</tbody>
        </table></div>`,
      `<span class="spacer"></span><button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" data-im-add>${ui.icon('plus')}<span data-im-label></span></button>`);

      const sync = () => {
        const picks = [...body.querySelectorAll('[data-im-pick]')];
        const k = picks.filter((cb) => cb.checked).length;
        picks.forEach((cb) => cb.closest('tr').classList.toggle('is-off', !cb.checked));
        const all = body.querySelector('[data-im-all]');
        const can = picks.filter((cb) => !cb.disabled).length;
        all.checked = !!k && k === can; all.indeterminate = k > 0 && k < can;
        foot.querySelector('[data-im-label]').textContent = k ? `Add ${plural(k, 'shot')}` : 'Select shots to add';
        foot.querySelector('[data-im-add]').disabled = !k;
      };
      body.onchange = (e) => {
        const t = e.target;
        if (t.matches('[data-im-all]')) body.querySelectorAll('[data-im-pick]:not(:disabled)').forEach((cb) => { cb.checked = t.checked; });
        if (t.dataset.imScene != null) {
          const i = +t.dataset.imScene;
          shots[i].scene_id = t.value;
          const cb = body.querySelector(`[data-im-pick="${i}"]`);
          cb.disabled = !t.value; cb.checked = !!t.value;
        }
        sync();
      };
      sync();

      foot.querySelector('[data-im-add]').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const picks = [...body.querySelectorAll('[data-im-pick]:checked')].map((cb) => shots[+cb.dataset.imPick]).filter((s) => s.scene_id);
        if (!picks.length) return;
        btn.disabled = true; btn.innerHTML = `${ui.spinner()}Adding…`;
        const rows = [];
        scenes.forEach((sc) => {
          const mine = picks.filter((s) => s.scene_id === sc.id);
          if (!mine.length) return;
          const now = shotsOf(d, sc.id);
          const used = new Set(now.map((s) => String(s.code || '').trim().toUpperCase()));
          const next = codeSeq(sc, now);
          const base = now.reduce((m, s) => Math.max(m, (s.sort || 0) + 1), 0);
          const setupNow = now.reduce((m, s) => Math.max(m, Number(s.setup) || 0), 0);
          let k = 0;
          mine.forEach((s, j) => {
            let code = txt(s.code, 20);
            if (!code || used.has(code.toUpperCase())) code = next(k++);
            used.add(code.toUpperCase());
            rows.push({
              production_id: ctx.production.id, scene_id: sc.id, code,
              size: txt(s.size, 20), angle: txt(s.angle, 40), movement: txt(s.movement, 40), lens: txt(s.lens, 40),
              description: txt(s.description, 2000), subject: txt(s.subject, 200),
              setup: int(s.setup) ? setupNow + int(s.setup) : null,
              est_minutes: int(s.est_minutes) || 15, ai: false, sort: base + j,
            });
          });
        });
        try {
          const ins = ctx.api.must(await ctx.sb.from('shots').insert(rows).select());
          ctx.closeOverlay();
          ctx.toast(`Added ${plural(ins.length, 'shot')} from ${file.name}`, 'file-check');
          ctx.reload();
        } catch (ex) {
          btn.disabled = false; btn.innerHTML = `${ui.icon('plus')}Try again`; MPH.icons();
          ctx.toastError(ex);
        }
      });
    };
    run();
  }

  /* ------------------------------------------------------------ AI coverage */
  function openAi(ctx, d, sc, hooks) {
    const { ui, esc } = ctx;
    const el = ctx.modal(ctx.frame({
      title: `Suggest shots for Sc. ${esc(sc.num)}`,
      sub: esc(sc.heading || ''),
      body: '<div class="stack" data-ai-body></div>',
      foot: '<div class="row sl-ai-foot" data-ai-foot></div>',
    }), { wide: true });
    const body = el.querySelector('[data-ai-body]');
    const foot = el.querySelector('[data-ai-foot]');
    const paint = (b, f) => { body.innerHTML = b; foot.innerHTML = f; MPH.icons(); };

    const running = () => paint(
      `<div class="sl-ai-running"><span class="spin"></span><div class="stack tight" style="gap:2px"><span class="strong">Planning coverage for Sc. ${esc(sc.num)}…</span><span class="small muted">The AI reads the scene and its confirmed elements, then groups shots into camera setups. This usually takes 20 to 40 seconds. You can close this window; the suggestions will wait for you.</span></div></div>`,
      '<button class="btn btn-ghost" data-close>Close</button>');

    const failed = (err) => paint(ui.errorBox(err.message || String(err)),
      `<button class="btn btn-ghost" data-close>Close</button><button class="btn btn-primary" data-ai-retry>${ui.icon('rotate-ccw')}Try again</button>`);

    const preview = (out) => {
      const shots = Array.isArray(out && out.shots) ? out.shots : [];
      if (!shots.length) {
        return paint(ui.empty('sparkles', 'No shots proposed', 'The AI didn’t return any shots for this scene. Check the scene has script text in the breakdown, then try again.'),
          `<button class="btn btn-ghost" data-ai-discard>Discard</button><button class="btn btn-primary" data-ai-retry>${ui.icon('rotate-ccw')}Try again</button>`);
      }
      const existing = shotsOf(d, sc.id);
      const setupBase = existing.reduce((m, s) => Math.max(m, Number(s.setup) || 0), 0);
      const code = codeSeq(sc, existing);
      paint(`
        ${out.notes ? `<div class="callout">${ui.icon('sparkles')}<span class="small" dir="auto">${esc(out.notes)}</span></div>` : ''}
        <p class="small muted">${plural(shots.length, 'shot')} proposed. Untick any you don’t want. Codes continue from ${esc(code(0))}${setupBase ? ` and setups are numbered after the scene’s existing setup ${setupBase}` : ''}. Everything stays editable after you add it.</p>
        <div class="table-wrap sl-ai-wrap"><table class="table sl-ai-table">
          <thead><tr><th class="sl-check-c"><input type="checkbox" class="sl-check" data-ai-all checked aria-label="Select all shots"></th><th>Shot</th><th>Size</th><th>Angle</th><th>Movement</th><th>Lens</th><th>Description</th><th>Subject</th><th class="r">Setup</th><th class="r">Est.</th></tr></thead>
          <tbody>${shots.map((s, i) => `
            <tr data-ai-row="${i}">
              <td class="sl-check-c"><input type="checkbox" class="sl-check" data-ai-pick="${i}" checked aria-label="Add shot ${i + 1}"></td>
              <td class="mono strong nowrap" data-ai-code="${i}"></td>
              <td>${s.size ? `<span class="sl-size" title="${esc(SIZE_NAMES[s.size] || s.size)}">${esc(s.size)}</span>` : ''}</td>
              <td class="small nowrap">${esc(s.angle || '')}</td>
              <td class="small nowrap">${esc(s.movement || '')}</td>
              <td class="small nowrap num">${esc(s.lens || '')}</td>
              <td class="small sl-ai-desc" dir="auto">${esc(s.description || '')}</td>
              <td class="small muted" dir="auto">${esc(s.subject || '')}</td>
              <td class="r num small">${int(s.setup) != null ? setupBase + int(s.setup) : ''}</td>
              <td class="r num small nowrap">${int(s.est_minutes) != null ? fmtMin(int(s.est_minutes)) : ''}</td>
            </tr>`).join('')}</tbody>
        </table></div>`,
      `<button class="btn btn-ghost" data-ai-discard>Discard suggestions</button><span class="spacer"></span><button class="btn btn-ghost" data-close>Decide later</button><button class="btn btn-primary" data-ai-add>${ui.icon('plus')}<span data-ai-add-label></span></button>`);

      const sync = () => {
        const picks = [...body.querySelectorAll('[data-ai-pick]')];
        let k = 0;
        picks.forEach((cb) => {
          const i = cb.dataset.aiPick;
          body.querySelector(`[data-ai-code="${i}"]`).textContent = cb.checked ? code(k++) : '—';
          cb.closest('tr').classList.toggle('is-off', !cb.checked);
        });
        const all = body.querySelector('[data-ai-all]');
        all.checked = k === picks.length; all.indeterminate = k > 0 && k < picks.length;
        foot.querySelector('[data-ai-add-label]').textContent = k ? `Add ${plural(k, 'shot')}` : 'Select shots to add';
        foot.querySelector('[data-ai-add]').disabled = !k;
      };
      body.onchange = (e) => {
        if (e.target.matches('[data-ai-all]')) body.querySelectorAll('[data-ai-pick]').forEach((cb) => { cb.checked = e.target.checked; });
        sync();
      };
      sync();

      foot.querySelector('[data-ai-add]').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const picks = [...body.querySelectorAll('[data-ai-pick]:checked')].map((cb) => shots[+cb.dataset.aiPick]);
        if (!picks.length) return;
        btn.disabled = true; btn.innerHTML = `${ui.spinner()}Adding…`;
        const now = shotsOf(d, sc.id);
        const next = codeSeq(sc, now);
        const base = now.reduce((m, s) => Math.max(m, (s.sort || 0) + 1), 0);
        const setupNow = now.reduce((m, s) => Math.max(m, Number(s.setup) || 0), 0);
        const rows = picks.map((s, k) => ({
          production_id: ctx.production.id, scene_id: sc.id, code: next(k),
          size: txt(s.size, 20), angle: txt(s.angle, 40), movement: txt(s.movement, 40), lens: txt(s.lens, 40),
          description: txt(s.description, 2000), subject: txt(s.subject, 200),
          setup: int(s.setup) != null ? setupNow + int(s.setup) : null,
          est_minutes: int(s.est_minutes) ?? 15, ai: true, sort: base + k,
        }));
        try {
          const ins = ctx.api.must(await ctx.sb.from('shots').insert(rows).select());
          d.shots.push(...ins);
          aiReady.delete(sc.id);
          ctx.api.pending.close(ctx.production.id, 'shots', sc.id, 'applied').catch(() => {});
          ctx.closeOverlay();
          hooks.refreshScene(sc.id);
          ctx.toast(`Added ${plural(ins.length, 'shot')} to Sc. ${sc.num}. Drawing them now…`, 'sparkles');
          illustrateShots(ctx, d, ins.map((s) => s.id)); // pictures fill in as they arrive
        } catch (ex) {
          btn.disabled = false; btn.innerHTML = `${ui.icon('plus')}Try again`; MPH.icons();
          ctx.toastError(ex);
        }
      });
    };

    const start = () => {
      running();
      let run = aiRuns.get(sc.id);
      if (!run) {
        run = ctx.api.ai('shots', { production_id: ctx.production.id, scene_id: sc.id });
        aiRuns.set(sc.id, run);
        hooks.aiState(sc);
        run.then((out) => { aiReady.set(sc.id, out); ctx.api.pending.save(ctx.production.id, 'shots', sc.id, out).catch(() => {}); }, () => {}).finally(() => { aiRuns.delete(sc.id); hooks.aiState(sc); });
      }
      run.then((out) => {
        if (el.isConnected) preview(out);
        else ctx.toast(`Shot suggestions for Sc. ${sc.num} are ready to review`, 'sparkles');
      }, (err) => {
        if (el.isConnected) failed(err);
        else ctx.toastError(new Error(`Shot suggestions for Sc. ${sc.num} failed: ${err.message || err}`));
      });
    };

    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-ai-retry]')) { aiReady.delete(sc.id); start(); }
      else if (e.target.closest('[data-ai-discard]')) {
        aiReady.delete(sc.id); hooks.aiState(sc); ctx.closeOverlay();
        ctx.api.pending.close(ctx.production.id, 'shots', sc.id, 'discarded').catch(ctx.toastError);
      }
    });

    if (aiReady.has(sc.id)) preview(aiReady.get(sc.id)); else start();
  }

  /* ------------------------------------------------------------ export PDF
     A print window holding the list on A4 landscape in Klaket colours: a teal band with the wordmark, one table
     a scene, and the wordmark in every page's footer. The browser's Save as PDF makes the file. The order follows
     the view — scene by scene, or by shoot day in shooting order — and the pictures, descriptions and set tick
     boxes are each optional.
     Nothing is cut: a scene's title and column heads repeat on every page it runs onto, no heading is left at the
     foot of a page, no row is split, the footer is held out of the flow, and a painted frame is fitted whole into
     its cell rather than cropped to fill it. */
  function exportSections(d, mode) {
    const hasShots = (sc) => shotsOf(d, sc.id).length > 0;
    if (mode === 'order') {
      return orderedGroups(d).map((g) => ({ day: g.day, scenes: g.scenes.filter(hasShots) })).filter((g) => g.scenes.length);
    }
    return [{ day: undefined, scenes: d.scenes.slice().sort(sceneOrder).filter(hasShots) }];
  }

  async function exportPdf(ctx, d, opts) {
    const { esc } = ctx;
    const w = window.open('', '_blank'); // opened before any await, so pop-up blockers see the click
    if (!w) throw new Error('Allow pop-ups for this site to export the PDF.');
    w.document.write('<!doctype html><title>Preparing the shot list…</title><p style="font:14px sans-serif;padding:24px">Preparing the shot list…</p>');
    const p = ctx.production;
    const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
    const fontLinks = [...document.querySelectorAll('link[rel="stylesheet"]')].filter((l) => /fonts\.googleapis/.test(l.href))
      .map((l) => `<link rel="stylesheet" href="${esc(l.href)}">`).join('')
      /* the page loads IBM Plex Mono 500 only; the export sets 600 and 700, which the browser would fake */
      + '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600;700&display=swap">';

    const sections = exportSections(d, opts.mode);
    const shots = sections.flatMap((g) => g.scenes.flatMap((sc) => shotsOf(d, sc.id)));
    const pics = opts.pics && shots.some((s) => s.illustration);

    const colGroup = `<colgroup>
      ${opts.ticks ? '<col class="c-tick">' : ''}${pics ? '<col class="c-pic">' : ''}
      <col class="c-code"><col class="c-size"><col class="c-angle"><col class="c-move"><col class="c-lens">
      ${opts.desc ? '<col class="c-desc">' : ''}<col class="${opts.desc ? 'c-subj' : ''}"><col class="c-setup"><col class="c-est">
    </colgroup>`;
    const colCount = (opts.ticks ? 1 : 0) + (pics ? 1 : 0) + (opts.desc ? 1 : 0) + 8;
    const headRow = `<tr>
      ${opts.ticks ? '<th></th>' : ''}${pics ? '<th>Picture</th>' : ''}
      <th>Shot</th><th>Size</th><th>Angle</th><th>Movement</th><th>Lens</th>
      ${opts.desc ? '<th>Description</th>' : ''}<th>Subject</th><th class="r">Setup</th><th class="r">Est.</th>
    </tr>`;
    const rowHtml = (s) => `<tr class="${s.done ? 'is-done' : ''}">
      ${opts.ticks ? `<td class="kx-tick"><span class="kx-box">${s.done ? '✓' : ''}</span></td>` : ''}
      ${pics ? `<td>${s.illustration ? `<div class="kx-pic">${MPH.sketch(s.illustration)}</div>` : '<div class="kx-pic is-empty"></div>'}</td>` : ''}
      <td><span class="kx-code">${esc(s.code || '—')}</span></td>
      <td>${s.size ? `<span class="kx-size">${esc(s.size)}</span>` : ''}</td>
      <td>${esc(s.angle || '')}</td>
      <td>${esc(s.movement || '')}</td>
      <td class="mono">${esc(s.lens || '')}</td>
      ${opts.desc ? `<td dir="auto">${esc(s.description || '')}</td>` : ''}
      <td dir="auto" class="dim">${esc(s.subject || '')}</td>
      <td class="r mono">${s.setup != null ? esc(String(s.setup)) : ''}</td>
      <td class="r mono">${s.est_minutes != null ? esc(fmtMin(s.est_minutes)) : ''}</td>
    </tr>`;
    /* Will a scene print taller than a third of a page? Roughly, in mm: a page holds 185mm (A4 landscape
       less the margins), a scene head is about 13mm, and a row is as tall as its picture — or 6.5mm of text. */
    const rowMm = pics ? (opts.desc ? 14 : 21) : 6.5;
    const sceneTall = (sc) => 13 + shotsOf(d, sc.id).length * rowMm > 60;
    /* The scene title sits in <thead> with the column heads, so the two can never be split from the rows
       below them, and both repeat at the top of every page a long scene runs onto — a crew member holding
       page three still sees which scene the shots belong to. A scene short enough to sit inside one page is
       kept whole as well, so small scenes are never cut in two. */
    const sceneHtml = (sc) => `<section class="kx-scene${sceneTall(sc) ? '' : ' kx-keep'}">
      <table>${colGroup}
        <thead>
          <tr class="kx-scr"><th colspan="${colCount}"><div class="kx-sc"><span class="kx-scn">Sc. ${esc(sc.num)}</span><span dir="auto">${esc(sc.heading || sc.location || 'Untitled scene')}</span><em>${esc(sceneMeta(d, sc, opts.mode))}</em></div></th></tr>
          ${headRow}
        </thead>
        <tbody>${shotsOf(d, sc.id).map(rowHtml).join('')}</tbody>
      </table>
    </section>`;
    const dayHtml = (g) => {
      if (g.day === undefined) return '';
      if (!g.day) return `<h2 class="kx-day is-none"><span>Unscheduled</span><em>${esc(dayMeta(d, null, g.scenes))}</em></h2>`;
      return `<h2 class="kx-day"><span class="kx-dtag">Day ${esc(String(g.day.day_no))}</span><span>${g.day.date ? esc(MPH.date(g.day.date, 'long')) : 'Date not set'}</span><em>${esc(dayMeta(d, g.day, g.scenes))}</em></h2>`;
    };
    /* A day heading travels with the scene under it. A short scene is tied to the heading in one block that
       moves to the next page whole; a long one only needs room for its head, which .kx-dgrp reserves by
       carrying blank page below the heading. Either way no day heading prints alone at the foot of a page. */
    const dayGroup = (g) => {
      const head = dayHtml(g);
      if (!head) return g.scenes.map(sceneHtml).join('');
      const [first, ...rest] = g.scenes;
      if (first && !sceneTall(first)) return `<div class="kx-keep">${head}${sceneHtml(first)}</div>${rest.map(sceneHtml).join('')}`;
      return `<div class="kx-dgrp">${head}</div>${g.scenes.map(sceneHtml).join('')}`;
    };

    /* AI pictures are signed lazily on the page; the print window needs them signed up front */
    const tmp = document.createElement('div');
    tmp.innerHTML = sections.map(dayGroup).join('');
    const lazy = [...tmp.querySelectorAll('svg.sk image[data-media]')];
    const signed = lazy.length ? await ctx.api.mediaUrls([...new Set(lazy.map((el) => el.getAttribute('data-media')))]).catch(() => ({})) : {};
    /* On screen a painted frame fills its box and is cropped to do so (xMidYMid slice). On paper nothing may
       be lost: the frame is fitted whole inside the cell (meet), on the dark ground, like a letterboxed still.
       The drawing underneath is dropped — it would otherwise show through the bars — but ONLY once the
       picture it is being traded for has actually arrived. That is done below, per picture, in the print
       window; here the drawings are left standing.

       Dropping them up front is what produced a 28-page shot list of empty teal rectangles. A 225-shot
       export has to fetch 225 full-size stills into a window that has never seen them, the print was fired
       on a flat eight-second timer, and every cell whose picture had not landed had already had its
       drawing deleted — so it printed as bare --band. The storyboard never showed this because its frames
       carry image_path and render as plain <img> the browser already had, and because it keeps its drawing
       whatever happens. A missing picture should cost you the picture, not the cell. */
    lazy.forEach((el) => { if (!signed[el.getAttribute('data-media')]) el.remove(); });
    const body = tmp.innerHTML;

    const setups = new Set(shots.filter((s) => s.setup != null).map((s) => s.scene_id + ':' + s.setup)).size;
    const est = shots.reduce((a, s) => a + (Number(s.est_minutes) || 0), 0);
    const sceneCount = sections.reduce((a, g) => a + g.scenes.length, 0);
    const when = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const title = `${p.title} · Shot list`;
    const sub = [p.code, p.client_name].filter(Boolean).join(' · ');
    if (w.closed) return w;
    w.document.close(); w.document.open(); // replace the "Preparing" note
    w.document.write(`<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><title>${esc(title)}</title>${fontLinks}
      <style>
        @page { size: A4 landscape; margin: 10mm 10mm 12mm; }
        :root { --ink: #121212; --ink-2: #4A4744; --paper: #F6EBD9; --rule: #E3D7C3; --teal: #0F5C57; --band: #0A3F3C; --tint: #FAF5EC; }
        html, body { margin: 0; background: #fff; color: var(--ink); font: 400 9pt/1.4 "IBM Plex Sans", "IBM Plex Sans Arabic", sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .kx-head { display: flex; align-items: flex-end; gap: 8mm; background: var(--band); color: var(--paper); border-radius: 4mm; padding: 6mm 7mm; margin-bottom: 5mm; break-inside: avoid; }
        .kx-head img { height: 8mm; width: auto; display: block; }
        .kx-head .kx-ti { flex: 1; min-width: 0; }
        .kx-eye { font: 600 7.5pt/1 "IBM Plex Mono", monospace; letter-spacing: .14em; text-transform: uppercase; color: #ACD062; }
        .kx-head h1 { margin: 1.5mm 0 0; font: 900 19pt/1.1 "Cairo", sans-serif; }
        .kx-head .kx-sub { font-size: 8.5pt; color: rgba(246, 235, 217, .8); }
        .kx-meta { text-align: end; font-size: 8.5pt; line-height: 1.6; color: rgba(246, 235, 217, .8); white-space: nowrap; }
        .kx-meta b { color: var(--paper); font-weight: 600; }
        .kx-day { display: flex; align-items: baseline; gap: 3mm; margin: 6mm 0 3mm; padding: 2mm 3mm; border-radius: 2mm; background: var(--tint); border-inline-start: 1.2mm solid var(--teal); font: 700 11pt/1.3 "Cairo", sans-serif; break-after: avoid; break-inside: avoid; }
        .kx-day.is-none { border-inline-start-color: var(--rule); color: var(--ink-2); }
        .kx-dgrp { break-inside: avoid; padding-bottom: ${13 + rowMm}mm; margin-bottom: -${13 + rowMm}mm; }
        .kx-dtag { font: 700 8.5pt "IBM Plex Mono", monospace; color: #fff; background: var(--teal); border-radius: 1.2mm; padding: .8mm 2mm; }
        .kx-day em, .kx-sc em { margin-inline-start: auto; font: 400 8pt "IBM Plex Sans", sans-serif; font-style: normal; color: var(--ink-2); }
        .kx-scene { margin-top: 4mm; }
        .kx-keep { break-inside: avoid; }
        .kx-scr th { background: none; border: 0; padding: 0 0 2mm; text-transform: none; letter-spacing: 0; color: var(--ink); }
        .kx-sc { display: flex; align-items: baseline; gap: 3mm; padding-bottom: 1.6mm; border-bottom: .4mm solid var(--teal); font: 700 10.5pt/1.3 "Cairo", sans-serif; }
        .kx-scn { font: 600 8.5pt "IBM Plex Mono", monospace; color: #fff; background: var(--teal); border-radius: 1.2mm; padding: .6mm 2mm; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        thead { display: table-header-group; }
        th { text-align: start; font: 600 7.5pt/1.2 "IBM Plex Mono", monospace; letter-spacing: .06em; text-transform: uppercase; color: var(--teal); background: #F3ECDF; padding: 1.6mm 2mm; border-bottom: .3mm solid var(--rule); }
        td { padding: 1.6mm 2mm; border-bottom: .25mm solid var(--rule); vertical-align: top; overflow-wrap: break-word; word-break: normal; hyphens: none; break-inside: avoid; }
        tr { break-inside: avoid; }
        tbody tr:nth-child(even) td { background: #FBF7F0; }
        .r { text-align: end; }
        .mono { font-family: "IBM Plex Mono", monospace; font-size: 8pt; }
        .dim { color: var(--ink-2); }
        .kx-code { font: 700 9pt "IBM Plex Mono", monospace; color: var(--band); }
        .kx-size { font: 600 7.5pt "IBM Plex Mono", monospace; color: var(--teal); background: #F3ECDF; border-radius: 1mm; padding: .4mm 1.4mm;
            /* Never break the shot size. td sets overflow-wrap: break-word for long
               descriptions, and in a 13mm column it split "Two-shot" into "Two",
               "-", "sho", "t" and "Insert" into "Ins", "ert" — each fragment
               drawing its own chip background, stacked down the cell. Seven rows
               of the عشوه sheet came out several times the height of their
               neighbours, which is what made the list look unaligned.
               The column is 20mm because "Two-shot", the longest size Klaket
               names, measures 15.5mm at this size plus 2mm of cell padding each
               side; nowrap in a narrower column would spill instead of wrap. */
            white-space: nowrap; overflow-wrap: normal; word-break: keep-all; }
        .kx-tick { text-align: center; }
        .kx-box { display: inline-block; width: 3.4mm; height: 3.4mm; line-height: 3.2mm; text-align: center; font-size: 7pt; color: var(--teal); border: .35mm solid var(--teal); border-radius: .8mm; }
        .kx-pic { aspect-ratio: 16 / 9; border-radius: 1.6mm; overflow: hidden; background: var(--band); border: .25mm solid var(--rule); }
        .kx-pic.is-empty { background: #F3ECDF; }
        /* No overscan here, unlike the storyboard. That crop exists to hide the pale paper margin some
           generated drawings carry, and it only makes sense when the picture is filling its box. This
           sheet deliberately fits the whole frame inside the cell (meet) so nothing is lost, and on the
           dark ground a paper edge reads as part of the still. Scaling would crop the very thing meet
           was chosen to preserve. */
        .kx-pic svg.sk, .kx-pic img { width: 100%; height: 100%; display: block; }
        .is-done td { color: var(--ink-2); }
        .is-done .kx-code { text-decoration: line-through; }
        .c-tick { width: 7mm } .c-pic { width: 25mm } .c-code { width: 14mm } .c-size { width: 20mm } .c-angle { width: 20mm }
        .c-move { width: 21mm } .c-lens { width: 13mm } .c-subj { width: 29mm } .c-setup { width: 14mm } .c-est { width: 12mm }
        /* no description column: spend the room on a picture worth looking at, and widen the rest to match */
        .nd .c-tick { width: 8mm } .nd .c-pic { width: 36mm } .nd .c-code { width: 16mm } .nd .c-size { width: 20mm }
        .nd .c-angle { width: 26mm } .nd .c-move { width: 30mm } .nd .c-lens { width: 18mm }
        .nd .c-setup { width: 14mm } .nd .c-est { width: 14mm }
        /* The whole sheet is one table so its <tfoot> can carry the footer: a table footer group is drawn at
           the foot of every page AND its height is held back from the flow, so the wordmark is on every page
           and never lands on a row. A fixed footer cannot do this — Chrome clips a fixed box to the page area
           and wraps anything below it onto the top of the next page, over the content. */
        .kx-sheet { width: 100%; border-collapse: collapse; }
        .kx-sheet > tfoot { display: table-footer-group; }
        .kx-sheet > tbody > tr, .kx-sheet > tfoot > tr { break-inside: auto; }
        .kx-sheet > tbody > tr > td, .kx-sheet > tfoot > tr > td { padding: 0; border: 0; break-inside: auto; }
        .kx-foot { display: flex; align-items: center; gap: 4mm; padding-top: 3mm; font-size: 7.5pt; color: var(--ink-2); }
        .kx-foot img { height: 4mm; width: auto; }
        .kx-foot span:last-child { margin-inline-start: auto; }
      </style></head>
      <body class="${opts.desc ? '' : 'nd'}">
        <table class="kx-sheet">
        <tfoot><tr><td>
          <footer class="kx-foot"><img src="${esc(base)}brand/klaket-wordmark-ink.svg" alt="Klaket"><span dir="auto">${esc(p.title)} · Shot list${opts.mode === 'order' ? ' · shooting order' : ''}</span><span>${esc(MPH.api.publicHost())} · Exported ${esc(when)}</span></footer>
        </td></tr></tfoot>
        <tbody><tr><td>
        <header class="kx-head">
          <img src="${esc(base)}brand/klaket-wordmark-cream.svg" alt="Klaket">
          <div class="kx-ti"><div class="kx-eye">Shot list</div><h1 dir="auto">${esc(p.title)}</h1>${sub ? `<div class="kx-sub" dir="auto">${esc(sub)}</div>` : ''}</div>
          <div class="kx-meta"><b>${esc(plural(shots.length, 'shot'))}</b> · ${esc(plural(sceneCount, 'scene'))}<br>${setups ? `${esc(plural(setups, 'setup'))} · ` : ''}${est ? `${esc(fmtMin(est))} on camera · ` : ''}${esc(when)}</div>
        </header>
        ${body}
        </td></tr></tbody>
        </table>
      </body></html>`);
    w.document.close();
    const ready = w.document.fonts && w.document.fonts.ready ? w.document.fonts.ready : Promise.resolve();
    const imgs = [...w.document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })));
    /* Each picture is given its href only once the bytes are in, and the drawing it replaces is dropped in
       the same breath. A cell therefore holds exactly one of the two at every moment: the still if it
       arrived, the drawing if it did not. Nothing can print empty.

       Preloading through `new Image()` rather than listening on the SVG <image> because load events on
       SVGImageElement are not dependable across browsers, and this export is printed from Safari as often
       as from Chrome. The decoded image is then in cache, so setting href paints immediately. */
    const svgPics = [...w.document.querySelectorAll('svg.sk image[data-media]')].map((el) => {
      const url = signed[el.getAttribute('data-media')];
      if (!url) return null;
      return new Promise((done) => {
        const pre = new Image();
        pre.onload = () => {
          el.setAttribute('href', url);
          el.setAttribute('preserveAspectRatio', 'xMidYMid meet');
          const svg = el.closest('svg.sk');
          if (svg) {
            svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
            const art = svg.querySelector('g');
            if (art) art.remove();            // traded for the still, now that there is one
          }
          done();
        };
        pre.onerror = () => { el.remove(); done(); };   // the drawing stays
        pre.src = url;
      });
    }).filter(Boolean);
    /* Eight seconds was the whole budget however many pictures there were. That is fine for the twenty a
       short needs and hopeless for the 225 a feature's coverage runs to, which is the size at which this
       started printing blank. Scale it with the work, and cap it so a dead network cannot hang the window
       open for ever. Whatever has arrived when the budget runs out is what prints — and the rest print as
       drawings, which is a shot list you can still read. */
    const budget = Math.min(120000, 8000 + svgPics.length * 350);
    Promise.race([Promise.all([ready, ...imgs, ...svgPics]), new Promise((r) => setTimeout(r, budget))])
      .then(() => setTimeout(() => { w.focus(); w.print(); }, 250));
    return w;
  }

  function openExport(ctx, d) {
    const { ui } = ctx;
    const mode = ctx.state.slMode === 'order' ? 'order' : 'scene';
    const hasPics = d.shots.some((s) => s.illustration);
    const planned = d.scenes.filter((sc) => shotsOf(d, sc.id).length).length;
    const el = ctx.modal(ctx.frame({
      title: 'Export the shot list',
      sub: `${plural(d.shots.length, 'shot')} · ${plural(planned, 'scene')}`,
      body: `
        <div class="field"><span class="label">Order</span>
          <div class="stack tight">
            <label class="row small"><input type="radio" name="sl-x-mode" value="scene" ${mode === 'scene' ? 'checked' : ''}><span class="strong">By scene</span><span class="muted">Scene by scene, as the script runs</span></label>
            <label class="row small"><input type="radio" name="sl-x-mode" value="order" ${mode === 'order' ? 'checked' : ''}><span class="strong">Shooting order</span><span class="muted">Grouped by shoot day, from the stripboard</span></label>
          </div></div>
        <label class="row small"><input type="checkbox" id="sl-x-pics" ${hasPics ? 'checked' : 'disabled'}>Include the pictures${hasPics ? '' : ' <span class="muted">— none drawn yet</span>'}</label>
        <label class="row small"><input type="checkbox" id="sl-x-desc" checked>Include descriptions</label>
        <label class="row small"><input type="checkbox" id="sl-x-ticks" checked>Tick boxes, to mark shots off on set</label>
        <p class="tiny faint">Opens a print window in Klaket colours. Choose “Save as PDF” there. Nothing is shared.</p>`,
      foot: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="sl-x-go">${ui.icon('file-down')}Export PDF</button>`,
    }));
    el.querySelector('#sl-x-go').addEventListener('click', () => {
      const picked = (el.querySelector('input[name="sl-x-mode"]:checked') || {}).value || 'scene';
      const done = exportPdf(ctx, d, {
        mode: picked,
        pics: el.querySelector('#sl-x-pics').checked,
        desc: el.querySelector('#sl-x-desc').checked,
        ticks: el.querySelector('#sl-x-ticks').checked,
      });
      done.then(() => { ctx.closeOverlay(); ctx.toast('Choose “Save as PDF” in the print window', 'file-down'); }, (ex) => ctx.toastError(ex));
    });
  }

  /* ------------------------------------------------------------ view */
  MPH.view('shotlist', {
    async load(ctx) {
      const pid = ctx.production.id;
      const [scenes, shots, days, pending] = await Promise.all([
        ctx.sb.from('active_scenes').select('id, num, heading, int_ext, day_night, location, sort, shoot_day_id, day_sort').eq('production_id', pid),
        ctx.sb.from('shots').select('*').eq('production_id', pid),
        ctx.sb.from('shoot_days').select('id, day_no, date, location, crew_call').eq('production_id', pid),
        ctx.canEdit ? ctx.api.pending.list(pid, 'shots') : [],
      ]);
      const d = { scenes: ctx.api.must(scenes), shots: ctx.api.must(shots), days: ctx.api.must(days) };
      const ids = new Set(d.scenes.map((s) => s.id));
      d.shots = d.shots.filter((s) => ids.has(s.scene_id));
      /* saved suggestions from an earlier visit wait for review again (a run in flight or in memory wins) */
      pending.forEach((p) => { if (ids.has(p.scene_id) && !aiRuns.has(p.scene_id) && !aiReady.has(p.scene_id)) aiReady.set(p.scene_id, p.payload); });
      return d;
    },

    render: renderPage,

    mount(root, ctx, d) {
      MPH.illus.wireStyle(ctx, root);
      if (!d.scenes.length) return;
      root.addEventListener('change', (e) => {
        const f = e.target.matches('[data-sl-import]') && e.target.files && e.target.files[0];
        if (!f) return;
        e.target.value = '';
        if (f.size > 20 * 1024 * 1024) { ctx.toast('That file is larger than 20 MB', 'triangle-alert'); return; }
        openImport(ctx, d, f);
      });
      const { ui, esc } = ctx;
      const mode = () => (ctx.state.slMode === 'order' ? 'order' : 'scene');
      let queue = Promise.resolve();
      const enqueue = (fn) => { queue = queue.then(fn, fn); return queue; };

      const autosize = (ta) => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; };
      const needsAutosize = !(window.CSS && CSS.supports && CSS.supports('field-sizing', 'content'));
      const sizeAll = (scope) => { if (needsAutosize) scope.querySelectorAll('.sl-desc-in').forEach(autosize); };

      /* group rows pin their contents to the visible width of the scrolling table (see --slw in the CSS) */
      let ro = null;
      const watchWidth = () => {
        const wrap = root.querySelector('.table-wrap');
        if (ro) ro.disconnect();
        if (!wrap || !window.ResizeObserver) return;
        let last = 0;
        ro = new ResizeObserver(() => {
          if (!root.isConnected) { ro.disconnect(); return; }
          const w = wrap.clientWidth;
          if (w === last) return; // height changes (rows wrapping) don't matter
          last = w;
          requestAnimationFrame(() => wrap.style.setProperty('--slw', w + 'px'));
        });
        ro.observe(wrap);
      };

      const repaint = () => { root.innerHTML = renderPage(ctx, d); MPH.icons(); sizeAll(root); watchWidth(); };

      const updateSummary = () => {
        const st = root.querySelector('[data-sl-stats]');
        if (st) st.innerHTML = statsHtml(ctx, d);
        const intro = root.querySelector('[data-sl-intro]');
        if (intro) intro.hidden = d.shots.length > 0;
        d.scenes.forEach((sc) => {
          const tb = root.querySelector(`tbody.sl-group[data-scene="${sc.id}"]`);
          if (!tb) return;
          const list = shotsOf(d, sc.id);
          const done = list.filter((s) => s.done).length;
          tb.querySelector('[data-sl-meta]').textContent = sceneMeta(d, sc, mode());
          tb.querySelector('[data-sl-prog]').hidden = !list.length;
          tb.querySelector('[data-sl-count]').textContent = `${done}/${list.length}`;
          tb.querySelector('[data-sl-bar]').innerHTML = ui.bar(list.length ? done / list.length : 0);
        });
        if (mode() === 'order') {
          orderedGroups(d).forEach((g) => {
            const m = root.querySelector(`tbody.sl-day[data-day="${g.day ? g.day.id : 'none'}"] [data-sl-daymeta]`);
            if (m) m.textContent = dayMeta(d, g.day, g.scenes);
          });
        }
        MPH.icons();
      };

      const refreshScene = (sceneId) => {
        const sc = findScene(d, sceneId);
        const tb = root.querySelector(`tbody.sl-group[data-scene="${sceneId}"]`);
        if (!sc || !tb) return repaint();
        const tmp = document.createElement('table');
        tmp.innerHTML = groupHtml(ctx, d, sc, mode());
        const fresh = tmp.querySelector('tbody');
        tb.replaceWith(fresh);
        MPH.icons();
        sizeAll(fresh);
        updateSummary();
      };

      /* the AI button of a scene, wherever the current view is (runs outlive re-renders) */
      const aiState = (sc) => {
        const slot = document.querySelector(`#view tbody.sl-group[data-scene="${sc.id}"] [data-ai-slot]`);
        if (slot) { slot.innerHTML = aiBtn(ctx, sc, shotsOf(d, sc.id).length); MPH.icons(); }
      };
      const hooks = { refreshScene, aiState };

      const flash = (el) => { el.classList.remove('sl-saved'); void el.offsetWidth; el.classList.add('sl-saved'); };

      /* two-step confirm on destructive buttons */
      const armed = (btn, label) => {
        if (btn.dataset.armed) return true;
        btn.dataset.armed = '1';
        const html = btn.innerHTML;
        const wrap = btn.closest('.sl-acts');
        btn.classList.add('is-armed'); if (wrap) wrap.classList.add('is-armed');
        btn.textContent = label;
        setTimeout(() => {
          if (!btn.isConnected) return;
          delete btn.dataset.armed; btn.classList.remove('is-armed'); if (wrap) wrap.classList.remove('is-armed');
          btn.innerHTML = html;
        }, 3000);
        return false;
      };

      const persistOrder = (list) => {
        const changed = [];
        list.forEach((s, i) => { if ((s.sort || 0) !== i || s.sort == null) { s.sort = i; changed.push(s); } });
        if (!changed.length) return;
        enqueue(async () => {
          const res = await Promise.all(changed.map((s) => ctx.sb.from('shots').update({ sort: s.sort }).eq('id', s.id)));
          const bad = res.find((r) => r.error);
          if (bad) { ctx.toastError(new Error(`The new order didn’t save: ${bad.error.message}`)); ctx.reload(); }
        });
      };

      const moveShot = (id, toIndex) => {
        const s = d.shots.find((x) => x.id === id);
        if (!s) return;
        const list = shotsOf(d, s.scene_id);
        const from = list.indexOf(s);
        if (toIndex < 0 || toIndex >= list.length || toIndex === from) return;
        list.splice(from, 1); list.splice(toIndex, 0, s);
        persistOrder(list);
        refreshScene(s.scene_id);
      };

      const addShot = async (sceneId, btn) => {
        const sc = findScene(d, sceneId);
        const list = shotsOf(d, sceneId);
        const last = list[list.length - 1];
        const row = {
          production_id: ctx.production.id, scene_id: sceneId, code: codeSeq(sc, list)(0),
          angle: 'Eye level', movement: 'Static', setup: last ? (last.setup ?? 1) : 1, est_minutes: 15,
          sort: list.reduce((m, x) => Math.max(m, (x.sort || 0) + 1), 0),
        };
        if (btn) btn.disabled = true;
        try {
          const ins = ctx.api.must(await ctx.sb.from('shots').insert(row).select().single());
          d.shots.push(ins);
          refreshScene(sceneId);
          const ta = root.querySelector(`tr[data-shot="${ins.id}"] [data-f="description"]`);
          if (ta) ta.focus();
        } catch (ex) { ctx.toastError(ex); if (btn && btn.isConnected) btn.disabled = false; }
      };

      const renumber = async (sceneId) => {
        const sc = findScene(d, sceneId);
        const list = shotsOf(d, sceneId);
        const changed = [];
        list.forEach((s, i) => { const c = `${String(sc.num).trim()}${letters(i)}`; if (s.code !== c) { s.code = c; changed.push(s); } });
        if (!changed.length) return ctx.toast('Codes are already in order', 'list-ordered');
        refreshScene(sceneId);
        enqueue(async () => {
          const res = await Promise.all(changed.map((s) => ctx.sb.from('shots').update({ code: s.code }).eq('id', s.id)));
          const bad = res.find((r) => r.error);
          if (bad) { ctx.toastError(new Error(bad.error.message)); ctx.reload(); } else ctx.toast(`Sc. ${sc.num} renumbered`, 'list-ordered');
        });
      };

      const delShot = async (id) => {
        const s = d.shots.find((x) => x.id === id);
        if (!s) return;
        const idx = d.shots.indexOf(s);
        d.shots.splice(idx, 1);
        refreshScene(s.scene_id);
        try {
          ctx.api.must(await ctx.sb.from('shots').delete().eq('id', id));
          ctx.toast(s.code ? `Shot ${s.code} deleted` : 'Shot deleted', 'trash-2');
        } catch (ex) { d.shots.splice(idx, 0, s); refreshScene(s.scene_id); ctx.toastError(ex); }
      };

      /* ---------- clicks */
      root.addEventListener('click', (e) => {
        const t = e.target;
        const m = t.closest('[data-mode]');
        if (m) { if (ctx.state.slMode !== m.dataset.mode) { ctx.state.slMode = m.dataset.mode; repaint(); } return; }
        const pic = t.closest('[data-pic]');
        if (pic) {
          const s = d.shots.find((x) => x.id === pic.dataset.pic);
          if (!s || pic.classList.contains('is-drawing')) return;
          if (!s.illustration && ctx.canEdit) illustrateShots(ctx, d, [s.id]); else openPic(ctx, d, s);
          return;
        }
        if (t.closest('[data-sl-export]')) return openExport(ctx, d);
        if (!ctx.canEdit) return;
        const all = t.closest('[data-illus-all]');
        if (all) { illustrateShots(ctx, d, d.shots.filter((s) => !s.illustration).map((s) => s.id), all); return; }
        const group = t.closest('tbody.sl-group');
        const sceneId = group && group.dataset.scene;
        let b;
        if ((b = t.closest('[data-ai-scene]'))) { if (!b.disabled) openAi(ctx, d, findScene(d, sceneId), hooks); return; }
        if ((b = t.closest('[data-add-shot]'))) return addShot(sceneId, b);
        if ((b = t.closest('[data-renumber]'))) { if (armed(b, 'Click again to renumber')) renumber(sceneId); return; }
        const tr = t.closest('tr[data-shot]');
        if (!tr) return;
        if ((b = t.closest('[data-move]'))) {
          const list = shotsOf(d, tr.dataset.scene);
          const from = list.findIndex((s) => s.id === tr.dataset.shot);
          const dir = +b.dataset.move;
          moveShot(tr.dataset.shot, from + dir);
          const again = root.querySelector(`tr[data-shot="${tr.dataset.shot}"] [data-move="${dir}"]`);
          const other = root.querySelector(`tr[data-shot="${tr.dataset.shot}"] [data-move="${-dir}"]`);
          if (again && !again.disabled) again.focus(); else if (other) other.focus();
          return;
        }
        if ((b = t.closest('[data-del]'))) { if (armed(b, 'Delete?')) delShot(tr.dataset.shot); }
      });

      /* ---------- inline edits: save on change, patch the DOM */
      root.addEventListener('change', async (e) => {
        const el = e.target;
        const tr = el.closest('tr[data-shot]');
        if (!tr || !ctx.canEdit) return;
        const s = d.shots.find((x) => x.id === tr.dataset.shot);
        if (!s) return;
        if (el.matches('[data-done]')) {
          const prev = s.done;
          s.done = el.checked; tr.classList.toggle('is-done', s.done); updateSummary();
          try { ctx.api.must(await ctx.sb.from('shots').update({ done: s.done }).eq('id', s.id)); }
          catch (ex) { s.done = prev; el.checked = prev; tr.classList.toggle('is-done', prev); updateSummary(); ctx.toastError(ex); }
          return;
        }
        const f = el.dataset.f;
        if (!f) return;
        let v;
        if (f === 'setup' || f === 'est_minutes') {
          v = el.value.trim() === '' ? null : int(el.value);
          el.value = v ?? '';
        } else v = txt(el.value, f === 'description' ? 2000 : 200);
        if ((s[f] ?? null) === v) return;
        const prev = s[f];
        s[f] = v;
        if (f === 'size') el.title = SIZE_NAMES[v] || 'Shot size';
        if (f === 'setup' || f === 'est_minutes') updateSummary();
        try {
          ctx.api.must(await ctx.sb.from('shots').update({ [f]: v }).eq('id', s.id));
          flash(el);
        } catch (ex) {
          s[f] = prev; el.value = prev ?? '';
          if (f === 'setup' || f === 'est_minutes') updateSummary();
          ctx.toastError(ex);
        }
      });

      root.addEventListener('focusin', (e) => { if (e.target.matches('.cell-input')) e.target.dataset.orig = e.target.value; });
      root.addEventListener('keydown', (e) => {
        const el = e.target;
        if (!el.matches || !el.matches('input.cell-input, textarea.cell-input')) return;
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); el.blur(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (el.dataset.orig != null) el.value = el.dataset.orig; if (needsAutosize && el.tagName === 'TEXTAREA') autosize(el); el.blur(); }
      });
      if (needsAutosize) root.addEventListener('input', (e) => { if (e.target.matches('.sl-desc-in')) autosize(e.target); });

      /* ---------- drag to reorder inside a scene (only from the handle, so text selection in cells still works) */
      let drag = null;
      const clearMarks = () => root.querySelectorAll('.drop-before, .drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
      root.addEventListener('mousedown', (e) => {
        const g = e.target.closest('[data-grip]');
        if (g) g.closest('tr').draggable = true;
      });
      root.addEventListener('mouseup', () => { if (!drag) root.querySelectorAll('tr[draggable="true"]').forEach((x) => { x.draggable = false; }); });
      root.addEventListener('dragstart', (e) => {
        const tr = e.target.closest && e.target.closest('tr.sl-row');
        if (!tr || !tr.draggable) return;
        drag = { id: tr.dataset.shot, scene: tr.dataset.scene };
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', drag.id); } catch (err) { /* restricted */ }
        requestAnimationFrame(() => tr.classList.add('is-dragging'));
      });
      root.addEventListener('dragover', (e) => {
        if (!drag) return;
        const tr = e.target.closest && e.target.closest('tr.sl-row');
        clearMarks();
        if (!tr || tr.dataset.scene !== drag.scene || tr.dataset.shot === drag.id) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const r = tr.getBoundingClientRect();
        tr.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
      });
      root.addEventListener('drop', (e) => {
        if (!drag) return;
        const tr = e.target.closest && e.target.closest('tr.sl-row');
        if (!tr || tr.dataset.scene !== drag.scene || tr.dataset.shot === drag.id) return;
        e.preventDefault();
        const before = e.clientY < tr.getBoundingClientRect().top + tr.getBoundingClientRect().height / 2;
        const list = shotsOf(d, drag.scene).filter((s) => s.id !== drag.id);
        let to = list.findIndex((s) => s.id === tr.dataset.shot);
        if (!before) to += 1;
        const id = drag.id;
        drag = null;
        moveShot(id, to);
      });
      root.addEventListener('dragend', () => {
        drag = null; clearMarks();
        root.querySelectorAll('.is-dragging').forEach((x) => x.classList.remove('is-dragging'));
        root.querySelectorAll('tr[draggable="true"]').forEach((x) => { x.draggable = false; });
      });

      sizeAll(root);
      watchWidth();
    },
  });
})();
