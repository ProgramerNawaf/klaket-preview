/* Cast (#p.<id>.cast)
   One face per character, for the whole production. The Cast Agent writes the sheet — from the script's visual
   blueprint where the Script Agent has run, otherwise read off the scenes and the shot list — and paints three
   candidate plates for each person. The producer picks one. From then on every picture the platform paints (the
   treatment's frames, the storyboard, the shot list, the cover) is painted with that plate in the request, so the
   same character is the same person everywhere instead of being described again from scratch each time.
   Nothing is canon until someone picks it: an unchosen character still contributes its written anchors, which is
   exactly where the project stood before this screen existed. */
(function () {
  const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;
  /* The wardrobe sheet is read by the costume and art departments, who asked for it in Arabic — so this
     one section is bilingual even though the rest of the Cast page is not yet. */
  const T = (en, ar) => (MPH.state && MPH.state.lang === 'ar' ? ar : en);
  const VARIANT = { front: 'Front', three_quarter: 'Three-quarter', profile: 'Profile', upload: 'Photograph' };
  const people = (d) => d.cast.filter((m) => m.kind !== 'location');
  const places = (d) => d.cast.filter((m) => m.kind === 'location');
  const platesOf = (d, m) => d.plates.filter((p) => p.cast_member_id === m.id);

  /* ------------------------------------------------------------ pieces */
  function statsHtml(ctx, d) {
    const { ui } = ctx;
    const n = people(d).length, set = people(d).filter((m) => m.chosen_plate_id).length;
    return `
      <div class="sl-stat">${ui.icon('users')}<div><span class="v num">${n}</span><span class="l">${n === 1 ? 'Character' : 'Characters'}</span></div></div>
      <div class="sl-stat">${ui.icon('map-pin')}<div><span class="v num">${places(d).length}</span><span class="l">Places</span></div></div>
      <div class="sl-stat grow">${ui.icon('circle-check')}<div class="grow"><span class="v num">${n ? Math.round((set / n) * 100) : 0}%</span><span class="l">${set} of ${n} with a face chosen</span>${ui.bar(n ? set / n : 0)}</div></div>`;
  }

  function plateHtml(ctx, d, m, p) {
    const { esc } = ctx;
    const url = d.urls[p.image_path];
    const on = m.chosen_plate_id === p.id;
    return `<button type="button" class="cast-plate ${on ? 'is-on' : ''}" data-plate="${p.id}" data-member="${m.id}"
      aria-pressed="${on}" title="${on ? 'This is the canon face' : 'Make this the canon face'}">
      ${url ? `<img src="${esc(url)}" alt="${esc(VARIANT[p.variant] || p.variant)} plate for ${esc(m.name)}" loading="lazy">` : '<span class="cast-plate-missing"></span>'}
      <span class="cast-plate-tag">${esc(VARIANT[p.variant] || p.variant)}${on ? ' · chosen' : ''}</span>
    </button>`;
  }

  function memberHtml(ctx, d, m) {
    const { ui, esc } = ctx;
    const list = platesOf(d, m);
    const anchors = m.anchors || [];
    const busy = d.busy.has(m.id);
    return `<article class="cast-card ${m.chosen_plate_id ? 'is-set' : ''}">
      <header>
        <div class="grow">
          <h3 dir="auto">${esc(m.name)}${m.age ? ` <span class="muted">${esc(String(m.age))}</span>` : ''}</h3>
          <p class="tiny faint">${esc([m.role, m.kind === 'location' ? 'Place' : null, m.source === 'derived' ? 'read from the shot list' : 'from the script blueprint'].filter(Boolean).join(' · '))}</p>
        </div>
        ${ctx.canEdit ? `<button class="btn btn-xs btn-outline" data-paint="${m.id}" ${busy ? 'disabled' : ''}>${busy ? `${ui.spinner()}Painting…` : `${ui.icon('sparkles')}${list.length ? 'More plates' : 'Paint plates'}`}</button>` : ''}
      </header>
      ${m.appearance ? `<p dir="auto">${esc(m.appearance)}</p>` : ''}
      ${m.wardrobe ? `<p class="dim" dir="auto">${ui.icon('shirt')}${esc(m.wardrobe)}</p>` : ''}
      ${m.props ? `<p class="dim" dir="auto">${ui.icon('package')}${esc(m.props)}</p>` : ''}
      ${anchors.length ? `<ul class="cast-anchors">${anchors.map((a) => `<li dir="auto">${esc(a)}</li>`).join('')}</ul>` : ''}
      ${list.length
        ? `<div class="cast-plates">${list.map((p) => plateHtml(ctx, d, m, p)).join('')}</div>
           ${m.chosen_plate_id ? '' : '<p class="tiny faint">Pick one. Until you do, this character is described in words only — the same as before.</p>'}`
        : `<p class="tiny faint">No plate yet. ${ctx.canEdit ? 'Paint three candidates and pick the one that is this person.' : ''}</p>`}
    </article>`;
  }

  /* ------------------------------------------------------------ wardrobe & props
     The costume and art departments' sheet, which is the same facts as the cards above read along a
     different axis: not "who is this person" but "what do I have to have ready, for whom, on which day".
     So it is grouped by scene in shooting order, and a character appears under a scene only when there is
     something to prepare for them there. */
  const lookKey = (r) => `${r.cast_member_id}:${r.scene_id}`;

  function lookRow(ctx, d, r) {
    const { esc, ui } = ctx;
    const props = r.props || [];
    const editing = d.editing === lookKey(r);
    return `<div class="wd-row ${editing ? 'is-editing' : ''}" data-look="${esc(lookKey(r))}">
      <div class="wd-who"><strong dir="auto">${esc(r.character_name)}</strong>${r.character_role ? `<span class="tiny faint" dir="auto">${esc(r.character_role)}</span>` : ''}</div>
      ${editing ? `<form class="wd-what wd-form" data-wd-save="${esc(lookKey(r))}">
        <label class="tiny faint">${esc(T('Wears', 'يلبس'))}
          <input name="wardrobe" dir="auto" value="${esc(r.wardrobe || r.default_wardrobe || '')}" placeholder="${esc(T('Fabric, colour, cut, condition — enough to shop from', 'القماش واللون والقَصّة والحالة — بتفصيل يكفي للشراء'))}">
        </label>
        <label class="tiny faint">${esc(T('Carries', 'يحمل'))} <span class="faint">${esc(T('(separate with commas)', '(افصل بينها بفواصل)'))}</span>
          <input name="props" dir="auto" value="${esc(props.join(', '))}" placeholder="${esc(T('Car keys, leather holdall', 'مفاتيح السيارة، حقيبة جلدية'))}">
        </label>
        <label class="tiny faint">${esc(T('Continuity', 'الاستمرارية'))}
          <input name="continuity" dir="auto" value="${esc(r.continuity || '')}" placeholder="${esc(T('What the next scene has to match', 'ما يجب أن يطابقه المشهد التالي'))}">
        </label>
        <div class="row gap">
          <button type="submit" class="btn btn-xs btn-primary">${ui.icon('check')}${esc(T('Save', 'حفظ'))}</button>
          <button type="button" class="btn btn-xs btn-ghost" data-wd-cancel="1">${esc(T('Cancel', 'إلغاء'))}</button>
        </div>
      </form>` : `<div class="wd-what">
        ${/* A scene where nothing differs says so in three words. Reprinting the character's whole default
              paragraph under every scene is what makes a breakdown unreadable — and it reads as though the
              agent wrote the same thing five times rather than as "nothing extra to prepare here". */''}
        ${r.changed === false
          ? `<p class="wd-same">${ui.icon('equal')}${esc(T('As the default look', 'نفس اللبس الأساسي'))}</p>`
          : r.wardrobe ? `<p dir="auto">${esc(r.wardrobe)}</p>` : `<p class="faint">${esc(T('No wardrobe written yet.', 'لم يُكتب اللبس بعد.'))}</p>`}
        ${props.length ? `<div class="wd-props">${props.map((x) => `<span class="tag" dir="auto">${ui.icon('package')}${esc(x)}</span>`).join('')}</div>` : ''}
        ${r.continuity ? `<p class="wd-cont" dir="auto">${ui.icon('link')}${esc(r.continuity)}</p>` : ''}
        ${r.look_source === 'person' ? `<p class="tiny faint">${ui.icon('user-pen')}${esc(T('Corrected by hand', 'عُدّل يدويًا'))}</p>` : ''}
      </div>`}
      ${ctx.canEdit && !editing ? `<button class="btn btn-xs btn-ghost wd-edit" data-wd-edit="${esc(lookKey(r))}" title="${esc(T('Correct this', 'تعديل'))}">${ui.icon('pencil')}</button>` : ''}
    </div>`;
  }

  /* Which language the agents WRITE this production's documents in — a different thing from the language
     the reader's interface is in, and deliberately a property of the production: a wardrobe sheet is a
     document the whole crew shares, so it cannot be rewritten into a different language by whoever happens
     to press the button next. It sits here because this is the screen where the effect is visible. */
  const prodLang = (ctx) => (ctx.production.language === 'ar' ? 'ar' : 'en');
  function langPicker(ctx) {
    const { esc } = ctx;
    if (!ctx.canEdit) return '';
    const cur = prodLang(ctx);
    return `<span class="wd-lang" title="${esc(T('The language the agents write this production\u2019s sheets in', 'اللغة التي يكتب بها الوكلاء كشوف هذا الإنتاج'))}">
      <span class="tiny faint">${esc(T('Agents write in', 'يكتب الوكلاء بـ'))}</span>
      <span class="seg" role="group">
        ${[['en', 'EN'], ['ar', 'ع']].map(([v, l]) => `<button type="button" data-prodlang="${v}"
          class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}
      </span></span>`;
  }

  function wardrobeHtml(ctx, d) {
    const { ui, esc } = ctx;
    if (!d.looks.length) {
      return `<section class="stack tight" id="wardrobe">
        <h2 class="h2">${ui.icon('shirt')}${esc(T('Wardrobe & props', 'الملابس والإكسسوارات'))}</h2>
        <div class="wd-empty">
          <p>${esc(T('What each character wears and carries, scene by scene — the sheet the costume and art departments pack from. The characters can be invented; what they wear cannot be, because somebody has to buy it.',
                        'ما يلبسه كل شخصية وما تحمله، مشهدًا بمشهد — الكشف الذي يجهّز منه قسم الملابس وقسم الديكور. الشخصيات قد تكون متخيّلة، أما الملابس فلا، لأن أحدًا عليه أن يشتريها.'))}</p>
          ${ctx.canEdit ? `<button class="btn btn-primary btn-sm" data-looks ${d.dressing ? 'disabled' : ''}>${d.dressing ? `${ui.spinner()}${esc(T('Writing… you can leave this page', 'جارٍ الكتابة… يمكنك مغادرة الصفحة'))}` : `${ui.icon('sparkles')}${esc(T('Write the wardrobe sheet', 'اكتب كشف الملابس'))}`}</button>` : ''}
        </div>
      </section>`;
    }
    // group by scene, keeping the order the function returned (shoot day, then scene)
    const groups = [];
    d.looks.forEach((r) => {
      const last = groups[groups.length - 1];
      if (last && last.scene_id === r.scene_id) last.rows.push(r);
      else groups.push({ scene_id: r.scene_id, no: r.scene_no, heading: r.scene_heading, day: r.shoot_day,
                         wardrobe: r.scene_wardrobe || [], props: r.scene_props || [], rows: [r] });
    });
    const nProps = new Set(d.looks.flatMap((r) => r.props || [])).size;
    return `<section class="stack tight" id="wardrobe">
      <div class="row between wrap">
        <h2 class="h2 grow">${ui.icon('shirt')}${esc(T('Wardrobe & props', 'الملابس والإكسسوارات'))}</h2>
        ${langPicker(ctx)}
        ${ctx.canEdit ? `<button class="btn btn-outline btn-sm" data-looks ${d.dressing ? 'disabled' : ''}>${d.dressing ? `${ui.spinner()}${esc(T('Writing… you can leave this page', 'جارٍ الكتابة… يمكنك مغادرة الصفحة'))}` : `${ui.icon('refresh-cw')}${esc(T('Rewrite the sheet', 'إعادة كتابة الكشف'))}`}</button>` : ''}
      </div>
      <p class="tiny faint">${esc(MPH.state && MPH.state.lang === 'ar'
          ? `${groups.length} مشهد للتجهيز · ${nProps} إكسسوار`
          : `${plural(groups.length, 'scene')} to dress · ${plural(nProps, 'distinct prop')}`)}. ${esc(T(
          'Anything you correct here stays corrected: rewriting the sheet only replaces what the agent wrote.',
          'أي تعديل تجريه هنا يبقى كما هو: إعادة كتابة الكشف تستبدل ما كتبه الوكيل فقط.'))}</p>
      <div class="wd-sheet">
        ${groups.map((g) => `<article class="wd-scene">
          <header>
            <span class="wd-no num">${esc(String(g.no ?? ''))}</span>
            <div class="grow"><h3 dir="auto">${esc(g.heading || 'Scene')}</h3>
              ${g.day ? `<p class="tiny faint">${ui.icon('calendar')}${esc(MPH.date(g.day, 'day'))}</p>` : `<p class="tiny faint">${esc(T('Not scheduled yet', 'غير مجدول بعد'))}</p>`}</div>
          </header>
          ${g.rows.map((r) => lookRow(ctx, d, r)).join('')}
          ${(g.wardrobe.length || g.props.length) ? `<footer class="wd-from-script">
            <span class="tiny faint">${ui.icon('file-text')}${esc(T('From the script breakdown:', 'من تفكيك السيناريو:'))}</span>
            ${[...g.wardrobe, ...g.props].map((x) => `<span class="tag dim" dir="auto">${esc(x)}</span>`).join('')}
          </footer>` : ''}
        </article>`).join('')}
      </div>
    </section>`;
  }

  function renderPage(ctx, d) {
    const { ui } = ctx;
    if (!d.cast.length) {
      return `<div class="page">${ui.empty('users', 'No cast sheet yet',
        'The Cast Agent reads the script blueprint — or, where there is no script, the scenes and the shot list — and writes down who recurs. Then it paints a face for each, and you choose.')}
        ${ctx.canEdit ? `<div class="row center"><button class="btn btn-primary" data-build ${d.building ? 'disabled' : ''}>${d.building ? `${ui.spinner()}Reading the production…` : `${ui.icon('sparkles')}Build the cast sheet`}</button></div>` : ''}
      </div>`;
    }
    return `<div class="page stack">
      <div class="sl-stats">${statsHtml(ctx, d)}</div>
      <div class="row between wrap">
        <p class="tiny faint grow">Every picture the platform paints is painted with the chosen plates of whoever is in it, so the treatment, the storyboard and the shot list show the same people.</p>
        ${ctx.canEdit ? `<button class="btn btn-outline btn-sm" data-build ${d.building ? 'disabled' : ''}>${d.building ? `${ui.spinner()}Re-reading…` : `${ui.icon('refresh-cw')}Re-read the production`}</button>` : ''}
      </div>
      ${people(d).length ? `<section class="stack tight"><h2 class="h2">${ui.icon('users')}${plural(people(d).length, 'character')}</h2>
        <div class="cast-grid">${people(d).map((m) => memberHtml(ctx, d, m)).join('')}</div></section>` : ''}
      ${places(d).length ? `<section class="stack tight"><h2 class="h2">${ui.icon('map-pin')}${plural(places(d).length, 'place')}</h2>
        <div class="cast-grid">${places(d).map((m) => memberHtml(ctx, d, m)).join('')}</div></section>` : ''}
      ${people(d).length ? wardrobeHtml(ctx, d) : ''}
    </div>`;
  }

  /* ------------------------------------------------------------ view */
  MPH.view('cast', {
    async load(ctx) {
      const pid = ctx.production.id;
      if (ctx.isClient) return { cast: [], plates: [], urls: {}, looks: [], busy: new Set(), building: false, dressing: false, editing: null };
      const [cm, cp, wd, jb] = await Promise.all([
        ctx.sb.from('cast_members').select('*').eq('production_id', pid).order('sort'),
        ctx.sb.from('cast_plates').select('id, cast_member_id, variant, image_path, created_at').eq('production_id', pid).order('created_at'),
        ctx.sb.rpc('wardrobe_sheet', { p_production: pid }),
        // a run started before this screen was opened — or on somebody else's machine — is still this
        // production's run, so the page joins it rather than offering to start a second one
        ctx.sb.from('agent_jobs').select('id, status, last_error, created_at').eq('production_id', pid)
          .eq('agent', 'cast').order('created_at', { ascending: false }).limit(1).maybeSingle(),
      ]);
      const job = (jb && !jb.error && jb.data) || null;
      const d = { cast: ctx.api.must(cm) || [], plates: ctx.api.must(cp) || [], urls: {},
                  // the sheet is a convenience, not the page: a production with no scenes yet still has a cast
                  looks: (wd && !wd.error && wd.data) || [], busy: new Set(), building: false, editing: null,
                  // dressing is true while a job is in flight, whoever started it
                  dressing: !!job && ['queued', 'running', 'waiting'].includes(job.status), job };
      const paths = d.plates.map((p) => p.image_path).filter(Boolean);
      if (paths.length) d.urls = await ctx.api.mediaUrls(paths);
      return d;
    },

    render(ctx, d) {
      if (ctx.isClient) return `<div class="page">${ctx.ui.empty('lock', 'Not shared with clients', 'The cast sheet is an internal continuity document.')}</div>`;
      return renderPage(ctx, d);
    },

    mount(root, ctx, d) {
      if (ctx.isClient) return;
      const paint = () => { if (!root.isConnected) return; root.innerHTML = renderPage(ctx, d); MPH.icons(); };
      const reload = async () => {
        const fresh = await MPH.views.cast.load(ctx);
        d.cast = fresh.cast; d.plates = fresh.plates; d.urls = fresh.urls; d.looks = fresh.looks; d.job = fresh.job;
        paint();
      };

      /* Saving a correction. `source` becomes 'person' and that is the whole point of the column: the next
         agent run deletes only its own rows, so a garment somebody fixed on set is not quietly reverted. */
      /* Poll until the job settles. Three seconds for the first minute, then six — the same cadence the
         Brief and Script screens use, so a slow agent is not also a busy one. */
      let watching = null;
      const watch = async (jobId) => {
        if (watching === jobId) return;
        watching = jobId;
        const started = Date.now();
        try {
          while (root.isConnected && Date.now() - started < 10 * 60e3) {
            await new Promise((r) => setTimeout(r, Date.now() - started < 60e3 ? 3000 : 6000));
            const { data: j } = await ctx.sb.from('agent_jobs').select('status, last_error').eq('id', jobId).maybeSingle();
            if (!j) break;
            if (j.status === 'failed') throw new Error(j.last_error || T('The Cast Agent could not write the wardrobe sheet.', 'تعذّر على وكيل الكاست كتابة كشف الملابس.'));
            if (j.status === 'done') {
              await reload();
              const n = d.looks.length;
              ctx.toast(n ? `${T('Wardrobe sheet ready', 'كشف الملابس جاهز')} · ${n}` : T('Nothing to dress yet', 'لا يوجد ما يُجهَّز بعد'), 'shirt');
              return;
            }
          }
        } catch (ex) { ctx.toastError(ex); }
        finally { watching = null; d.dressing = false; if (root.isConnected) paint(); }
      };
      // a run that was already going when the screen opened is picked up without a click
      if (d.dressing && d.job) watch(d.job.id);

      root.addEventListener('submit', async (e) => {
        const form = e.target.closest('[data-wd-save]');
        if (!form) return;
        e.preventDefault();
        if (!ctx.canEdit) return;
        const r = d.looks.find((x) => lookKey(x) === form.dataset.wdSave);
        if (!r) return;
        const fd = new FormData(form);
        const wardrobe = String(fd.get('wardrobe') || '').trim();
        const continuity = String(fd.get('continuity') || '').trim();
        const props = String(fd.get('props') || '').split(',').map((x) => x.trim()).filter(Boolean);
        const btn = form.querySelector('[type="submit"]');
        if (btn) btn.disabled = true;
        try {
          const { error } = await ctx.sb.from('cast_looks').upsert({
            production_id: ctx.production.id, cast_member_id: r.cast_member_id, scene_id: r.scene_id,
            wardrobe: wardrobe || null, props, continuity: continuity || null, source: 'person',
          }, { onConflict: 'cast_member_id,scene_id' });
          if (error) throw error;
          r.wardrobe = wardrobe; r.props = props; r.continuity = continuity; r.look_source = 'person';
          d.editing = null; paint();
          ctx.toast('Corrected — the agent will not overwrite this', 'circle-check');
        } catch (ex) { if (btn) btn.disabled = false; ctx.toastError(ex); }
      });

      root.addEventListener('click', async (e) => {
        let b;
        if ((b = e.target.closest('[data-build]'))) {
          if (!ctx.canEdit || d.building) return;
          d.building = true; paint();
          try {
            const r = await ctx.api.fn('agents', 'build_cast', { production_id: ctx.production.id });
            await reload();
            ctx.toast(r.count ? `${plural(r.count, 'entry')} — ${r.source === 'blueprint' ? 'from the script blueprint' : 'read from the scenes and shot list'}` : 'Nobody recurs often enough to be worth a plate', 'users');
          } catch (ex) { ctx.toastError(ex); } finally { d.building = false; paint(); }
          return;
        }
        if ((b = e.target.closest('[data-prodlang]'))) {
          if (!ctx.canEdit) return;
          const v = b.dataset.prodlang, prev = prodLang(ctx);
          if (v === prev) return;
          ctx.production.language = v; paint();
          try {
            ctx.api.must(await ctx.sb.from('productions').update({ language: v }).eq('id', ctx.production.id));
            // the sheet already written stays in the old language until somebody asks for it again
            ctx.toast(T('Saved. Rewrite the sheet to have it written in this language.',
                        'تم الحفظ. أعد كتابة الكشف ليُكتب بهذه اللغة.'), 'languages');
          } catch (ex) { ctx.production.language = prev; paint(); ctx.toastError(ex); }
          return;
        }
        if ((b = e.target.closest('[data-looks]'))) {
          if (!ctx.canEdit || d.dressing) return;
          /* Queued, not awaited. Writing a paragraph of wardrobe for every character in every scene takes
             about twenty seconds; held open as a request that was twenty seconds of a dead button, and
             leaving the screen threw the work away. Now the job runs on the server and the page watches
             it, so the producer can go and do something else — or close the tab — and come back to it. */
          d.dressing = true; paint();
          try {
            const r = await ctx.api.fn('agents', 'build_looks', { production_id: ctx.production.id });
            d.job = { id: r.job_id, status: 'queued' };
            watch(r.job_id);
          } catch (ex) { d.dressing = false; paint(); ctx.toastError(ex); }
          return;
        }
        if ((b = e.target.closest('[data-wd-edit]'))) {
          if (!ctx.canEdit) return;
          d.editing = b.dataset.wdEdit; paint();
          const f = root.querySelector('.wd-form input[name="wardrobe"]');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
          return;
        }
        if (e.target.closest('[data-wd-cancel]')) { d.editing = null; paint(); return; }
        if ((b = e.target.closest('[data-paint]'))) {
          if (!ctx.canEdit) return;
          const id = b.dataset.paint;
          if (d.busy.has(id)) return;
          d.busy.add(id); paint();
          try {
            const r = await ctx.api.fn('agents', 'paint_plates', { production_id: ctx.production.id, cast_member_id: id });
            await reload();
            if (r.failed) ctx.toast(`${r.failed} plate${r.failed === 1 ? '' : 's'} couldn't be painted — ${r.reason || 'unknown reason'}`, 'image-off');
          } catch (ex) { ctx.toastError(ex); } finally { d.busy.delete(id); paint(); }
          return;
        }
        if ((b = e.target.closest('[data-plate]'))) {
          if (!ctx.canEdit) return;
          const m = d.cast.find((x) => x.id === b.dataset.member);
          if (!m) return;
          // clicking the chosen plate again unsets it, so a face can be taken back without repainting
          const next = m.chosen_plate_id === b.dataset.plate ? null : b.dataset.plate;
          const prev = m.chosen_plate_id;
          m.chosen_plate_id = next; paint();
          try {
            await ctx.api.fn('agents', 'choose_plate', { production_id: ctx.production.id, cast_member_id: m.id, plate_id: next });
            ctx.toast(next ? `${m.name} is set — pictures painted from now on use this face` : `${m.name} has no chosen face again`, next ? 'circle-check' : 'undo-2');
          } catch (ex) { m.chosen_plate_id = prev; paint(); ctx.toastError(ex); }
        }
      });
    },
  });
})();
