/* Home: what needs you, what is with the client, what Saud is working on, and
   what has gone wrong — across every production — plus requests and meetings
   that arrived without a production to file them under.

   The screen is organised around ONE question: what do I do next, and is it
   even mine to do? Every production's next step now carries an owner (you /
   client / Saud / a problem), so a brief sitting at the client reads as
   waiting rather than as work, and a failed agent is impossible to miss. The
   counts along the top are the same cards, grouped by that owner; clicking
   one filters the grid in place.

   What this replaced, and why: every card used to show a step computed from
   the script onwards, so a production whose brief was still a draft was told
   "Add the script" — and the Script screen then refused it, because script is
   locked until the client picks an idea. A home screen that tells you to do
   something the app forbids is worse than one that says nothing. The fix is
   in MPH.nextStep; this screen is what it looks like. */
MPH.view('home', {
  mount(root, ctx) {
    /* The triage chips filter the grid in place rather than reloading: the
       counts and the cards are the same data, and a round trip to re-sort
       eight cards would be slower than the eye. */
    root.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-owner-filter]');
      if (!chip) return;
      const grid = root.querySelector('[data-prod-grid]');
      if (!grid) return;
      const want = chip.dataset.ownerFilter;
      const same = grid.dataset.filter === want;
      grid.dataset.filter = same ? '' : want;
      root.querySelectorAll('[data-owner-filter]').forEach((c) => c.setAttribute('aria-pressed', String(!same && c === chip)));
    });

    root.addEventListener('click', async (e) => {
      const note = e.target.closest('[data-note]');
      if (note) { ctx.sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', note.dataset.note).is('read_at', null).then(() => {}); return; }
      const req = e.target.closest('[data-request]');
      if (req) {
        const id = req.dataset.request;
        const btn = e.target.closest('button');
        if (!btn) return;
        const title = req.querySelector('.strong').textContent;
        const read = (pid, src) => { if (MPH.briefs && MPH.briefs.read) MPH.briefs.read(ctx, pid, src, title); ctx.go(`#p.${pid}.brief`); };
        try {
          if (btn.matches('[data-request-dismiss]')) { ctx.api.must(await ctx.sb.from('unassigned_emails').update({ status: 'dismissed' }).eq('id', id)); ctx.toast('Request dismissed'); return ctx.reload(); }
          if (btn.matches('[data-request-create]')) {
            btn.disabled = true; btn.innerHTML = `${ctx.ui.spinner()}Creating…`;
            const out = await ctx.api.fn('email-intake', 'create_from_email', { email_id: id });
            ctx.toast('Production created. Reading the email into its brief…', 'plus');
            MPH.clearCache();
            return read(out.production_id, out.source_id);
          }
          if (btn.matches('[data-request-link]')) {
            const pid = req.querySelector('[data-request-prod]').value;
            if (!pid) return ctx.toast('Choose the production this email belongs to', 'list');
            btn.disabled = true;
            const out = await ctx.api.fn('email-intake', 'link_email', { email_id: id, production_id: pid });
            ctx.toast('Filed. Reading the email into the brief…', 'link');
            return read(pid, out.source_id);
          }
        } catch (ex) { btn.disabled = false; ctx.toastError(ex); ctx.reload(); }
        return;
      }
      const row = e.target.closest('[data-meeting]');
      if (!row) return;
      const id = row.dataset.meeting;
      if (e.target.closest('[data-meeting-dismiss]')) {
        try { ctx.api.must(await ctx.sb.from('unassigned_meetings').update({ status: 'dismissed' }).eq('id', id)); ctx.toast('Meeting dismissed'); ctx.reload(); }
        catch (ex) { ctx.toastError(ex); }
        return;
      }
      const btn = e.target.closest('[data-meeting-link]');
      if (!btn) return;
      const pid = row.querySelector('[data-meeting-prod]').value;
      if (!pid) return ctx.toast('Choose the production this meeting was about', 'list');
      btn.disabled = true;
      try {
        const src = ctx.api.must(await ctx.sb.rpc('link_meeting', { p_meeting: id, p_production: pid }));
        ctx.api.integrations('sync_people', { source_id: src }).catch(() => {}); // attendees become stakeholders
        const title = row.querySelector('.strong').textContent;
        if (MPH.briefs && MPH.briefs.read) MPH.briefs.read(ctx, pid, src, title);
        ctx.toast('Linked. Reading the transcript into the brief…', 'link');
        ctx.go(`#p.${pid}.brief`);
      } catch (ex) { btn.disabled = false; ctx.toastError(ex); }
    });
  },

  async load(ctx) {
    const manager = ['owner', 'producer'].includes(ctx.session.role);
    const none = Promise.resolve({ data: [], error: null });
    const [pr, nt, um, ue] = await Promise.all([
      ctx.sb.from('productions').select('*').order('updated_at', { ascending: false }),
      manager ? ctx.sb.from('notifications').select('*').eq('org_id', ctx.session.org.id).order('created_at', { ascending: false }).limit(8) : none,
      manager ? ctx.sb.from('unassigned_meetings').select('id, title, start_time, participants, report_url').eq('org_id', ctx.session.org.id).eq('status', 'open').order('received_at', { ascending: false }) : none,
      manager ? ctx.sb.from('unassigned_emails').select('id, subject, from_name, from_email, received_at, attachments, raw_content').eq('org_id', ctx.session.org.id).eq('status', 'open').order('received_at', { ascending: false }) : none,
    ]);
    const prods = ctx.api.must(pr);
    const notes = ctx.api.must(nt), meetings = ctx.api.must(um), requests = ctx.api.must(ue);
    const ids = prods.map((p) => p.id);
    if (!ids.length) return { prods, stats: {}, notes, meetings, requests };
    /* Shared with Productions — see MPH.progressFor in app.js. Two copies of
       these five queries would drift without either page looking wrong. */
    const stats = await MPH.progressFor(ctx.sb, ids);
    return { prods, stats, notes, meetings, requests };
  },

  render(ctx, { prods, stats, notes = [], meetings = [], requests = [] }) {
    const { ui, esc } = ctx;
    const s = ctx.session;
    const name = (s.profile.full_name || s.profile.email || '').split(' ')[0];
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const clientOnly = !s.orgs.length;
    const canCreate = ['owner', 'producer'].includes(s.role);
    const unread = notes.filter((n) => !n.read_at).length;

    /* The definition lives in app.js now, because Productions asks the same
       question and two copies would drift without either page looking wrong
       on its own. */
    const next = (p) => MPH.nextStep(p, stats[p.id] || {}, { clientOnly });

    /* Shoot dates carry their own urgency. A date that has already passed on
       a production still in pre-production is the loudest thing on the page;
       a week out is worth a colour; a month out is just a fact. */
    const shootNote = (p) => {
      if (!p.shoot_start) return ['', 'tiny muted'];
      const d = MPH.daysUntil(p.shoot_start);
      if (d < 0) return [ctx.t(`Shoot was ${Math.abs(d)} days ago`), 'tiny hm-late'];
      if (d === 0) return [ctx.t('Shooting today'), 'tiny hm-late'];
      if (d <= 7) return [ctx.t(`Shoot in ${d} days`), 'tiny hm-soon'];
      return [ctx.t(`Shoot in ${d} days`), 'tiny muted'];
    };

    const OWNER_ICON = { you: 'arrow-right', client: 'clock', agent: 'loader', problem: 'triangle-alert' };

    const card = (p) => {
      const st = stats[p.id] || {};
      const step = next(p);
      const owner = step.owner || 'you';
      const [shoot, shootCls] = shootNote(p);
      const rail = MPH.pipelineOf(st);
      const doneCount = rail.filter((r) => r.state === 'done').length;
      return `
        <div class="card hm-card" data-owner="${owner}">
          <a class="row" href="#p.${p.id}.overview">${ui.prodThumb(p, 36)}<div class="stack tight grow" style="gap:0"><span class="strong truncate">${esc(p.title)}</span><span class="tiny muted truncate">${esc(p.client_name || ctx.t('No client yet'))}${p.format ? ' · ' + esc(p.format) : ''}</span></div></a>
          <div class="row between">${ui.statusPill(p.status)}<span class="${shootCls}">${esc(shoot)}</span></div>
          <div class="hm-rail" role="img" aria-label="${esc(ctx.t(`${doneCount} of ${rail.length} steps done`))}">
            ${rail.map((r) => `<i class="hm-dot" data-state="${r.state}" title="${esc(ctx.t(r.label))}"></i>`).join('')}
          </div>
          ${owner === 'you'
            ? `<a class="btn btn-sm btn-outline" href="#${step.href}">${ui.icon(step.icon)}${esc(step.label)}</a>`
            : `<a class="hm-step" data-owner="${owner}" href="#${step.href}">${ui.icon(OWNER_ICON[owner] || step.icon)}<span class="stack tight" style="gap:0;min-width:0"><span class="small truncate">${esc(step.label)}</span>${step.detail ? `<span class="tiny hm-why">${esc(step.detail)}</span>` : ''}</span></a>`}
        </div>`;
    };

    /* Four questions, answered by a number. Shown only when there is something
       to count — an empty triage strip is noise, not reassurance. */
    /* Order by what it costs to ignore, not by what changed last. A failed
       agent first, then work that is yours with the nearest shoot date, then
       the things being done for you or to you, and wrapped productions last —
       they are history and were filling the top of the grid. updated_at, the
       old order, put whatever an agent touched most recently in front, which
       is the opposite of urgent. */
    const RANK = { problem: 0, you: 1, agent: 2, client: 3, done: 4 };
    const far = 9e9;
    const sorted = prods.slice().sort((a, b) => {
      const ra = RANK[next(a).owner || 'you'], rb = RANK[next(b).owner || 'you'];
      if (ra !== rb) return ra - rb;
      const da = a.shoot_start ? MPH.daysUntil(a.shoot_start) : far;
      const db = b.shoot_start ? MPH.daysUntil(b.shoot_start) : far;
      return da - db;
    });

    const owners = prods.map((p) => next(p).owner || 'you');
    const tally = { you: 0, client: 0, agent: 0, problem: 0, done: 0 };
    owners.forEach((o) => { tally[o] = (tally[o] || 0) + 1; });
    const CHIPS = [
      ['problem', ctx.t('Needs a fix'), 'triangle-alert'],
      ['you', ctx.t('Needs you'), 'circle-dot'],
      ['agent', ctx.t('Saud is working'), 'loader'],
      ['client', ctx.t('With the client'), 'clock'],
      ['done', ctx.t('Wrapped'), 'circle-check-big'],
    ];
    const triage = CHIPS.filter(([k]) => tally[k]).map(([k, label, icon]) =>
      `<button class="hm-chip" data-owner-filter="${k}" data-kind="${k}" aria-pressed="false">${ui.icon(icon)}<b>${tally[k]}</b><span>${esc(label)}</span></button>`).join('');

    return `
      <div class="page">
        ${ui.pageHead({
          eyebrow: MPH.date(MPH.today(), 'long'),
          title: `${greet}${name ? ', ' + esc(name) : ''}`,
          sub: clientOnly ? 'Productions shared with you.' : `${esc(s.org.name)} · ${prods.length} production${prods.length === 1 ? '' : 's'}`,
          actions: canCreate ? `<a class="btn btn-primary" href="#productions.new">${ui.icon('plus')}${ctx.t('New production')}</a>` : '',
        })}
        ${prods.length && triage ? `<div class="hm-triage">${triage}</div>` : ''}
        ${prods.length ? `<div class="cards" data-prod-grid data-filter="">${sorted.map(card).join('')}</div>` : ui.panel({ body: ui.empty('clapperboard', 'No productions yet',
          clientOnly ? 'When a company shares a production with you, it appears here.' : 'Create your first production, add its script, and the AI drafts the breakdown for you to review.',
          canCreate ? `<a class="btn btn-primary" href="#productions.new">${ui.icon('plus')}${ctx.t('New production')}</a>` : '') })}
        ${requests.length ? ui.panel({ title: `New requests · ${requests.length}`, icon: 'inbox', flush: true, actions: ui.lockNote('Internal'), body: `
          <div class="list">${requests.map((m) => {
            const body = String(m.raw_content || '').split('\n\n').slice(1).join(' ').replace(/\s+/g, ' ').slice(0, 160);
            return `
            <div class="list-row" data-request="${m.id}">${ui.icon('mail')}
              <div class="grow stack tight" style="gap:0;min-width:0"><span class="small strong truncate" dir="auto">${esc(m.subject || '(no subject)')}</span>
                <span class="tiny muted truncate" dir="auto">${esc(m.from_name ? `${m.from_name} <${m.from_email}>` : m.from_email || 'Unknown sender')} · ${esc(MPH.date(m.received_at))}${(m.attachments || []).length ? ` · ${(m.attachments || []).length} attachment${m.attachments.length === 1 ? '' : 's'}` : ''}</span>
                ${body ? `<span class="tiny faint truncate" dir="auto">${esc(body)}</span>` : ''}</div>
              <button class="btn btn-sm btn-primary" data-request-create>${ui.icon('plus')}Create production</button>
              <select class="select" data-request-prod aria-label="Production for this email" style="width:auto;max-width:200px"><option value="">Or file under…</option>${prods.map((p) => `<option value="${p.id}">${esc(p.title)}</option>`).join('')}</select>
              <button class="btn btn-sm btn-outline" data-request-link>${ui.icon('link')}File</button>
              <button class="btn btn-sm btn-ghost" data-request-dismiss>Dismiss</button>
            </div>`;
          }).join('')}</div>` }) : ''}
        ${meetings.length ? ui.panel({ title: `Unassigned meetings · ${meetings.length}`, icon: 'audio-lines', flush: true, actions: ui.lockNote('Internal'), body: `
          <div class="list">${meetings.map((m) => `
            <div class="list-row" data-meeting="${m.id}">${ui.icon('video')}
              <div class="grow stack tight" style="gap:0;min-width:0"><span class="small strong truncate" dir="auto">${esc(m.title || 'Meeting')}</span>
                <span class="tiny muted">${m.start_time ? esc(MPH.date(m.start_time, 'long')) + ' · ' : ''}${(m.participants || []).length} attended · Klaket couldn’t tell which production it was about.</span></div>
              <select class="select" data-meeting-prod aria-label="Production for this meeting" style="width:auto;max-width:220px"><option value="">Choose a production…</option>${prods.map((p) => `<option value="${p.id}">${esc(p.title)}</option>`).join('')}</select>
              <button class="btn btn-sm btn-primary" data-meeting-link>${ui.icon('link')}Link and read</button>
              <button class="btn btn-sm btn-ghost" data-meeting-dismiss>Dismiss</button>
            </div>`).join('')}</div>` }) : ''}
        ${notes.length ? ui.panel({ title: ctx.t('Updates'), icon: 'bell', flush: true,
          actions: unread ? `<span class="hm-unread">${unread} ${esc(ctx.t('new'))}</span>` : '', body: `
          <div class="list">${notes.map((n, ni) => `
            <a class="list-row ${n.read_at ? '' : 'strong hm-new'}" href="${esc(/^#[\w.\-]+$/.test(n.link || '') ? n.link : '#home')}" data-note="${n.id}">${MPH.logo({ variant: 'app-icon', size: 24, decorative: true })}${ni === 0 ? ui.bubble({ brief_updated: 'files', meeting_unassigned: 'message', new_request: 'message', extraction_failed: 'waiting', notetaker_error: 'waiting', gmail_confirmation: 'waiting' }[n.kind] || 'message', 'ink') : '' /* one talking bubble per screen: the newest update */}
              <div class="grow stack tight" style="gap:0;min-width:0"><span class="small truncate" dir="auto">${esc(n.title)}</span>${n.body ? `<span class="tiny muted" dir="auto">${esc(n.body)}</span>` : ''}</div>
              <span class="tiny faint nowrap">${esc(MPH.date(n.created_at))}</span></a>`).join('')}</div>` }) : ''}
        ${clientOnly || prods.length ? '' : `
        <div class="callout">${ui.icon('route')}<div class="stack tight"><span class="strong small">${esc(ctx.t('How a production runs'))}</span>
          <span class="small muted">${esc(ctx.t('Brief → ideas → script → AI breakdown → shot list → storyboard → schedule → budget and client bid → crew → call sheets sent by link.'))} <a class="accent" href="#team">${esc(ctx.t('Invite your team and clients'))}</a>.</span></div></div>`}
      </div>`;
  },
});
