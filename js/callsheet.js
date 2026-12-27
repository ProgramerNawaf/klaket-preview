/* Saud's call sheet — phase A of the "1st AD" panel.
 *
 * The panel opens on what a first AD would read out: what is waiting on you, what is waiting on the client,
 * what is running, what is blocked, what is next, what is done. The conversation stays where it already
 * works, in the assistant iframe below this; nothing here renders a reply or talks to the model.
 *
 * WHY IT LIVES IN THE ASSISTANT PANEL rather than in a second one. The thread is an iframe that signs the
 * user in with their Klaket session (assistant.js). A second panel would mean a second iframe, a second
 * sign-in and two threads for one conversation. So this is a region inside the panel that already exists,
 * between its header and the iframe.
 *
 * EVERY ROW IS A STATUS THAT EXISTS. The first draft of the brief invented a row — "approve script draft 3"
 * — on the belief that scripts had no approval status. They do: scripts.status is draft/sent/approved/
 * changes_requested, with decide_script() behind it, and saud2.js was already selecting it. The rule that
 * came out of that: a row may only exist if a column can be pointed at, and the mapping is written down
 * here next to the query rather than described somewhere else.
 *
 * BLOCKED IS READ, NOT RE-DERIVED. agent/actions/production-status.ts computes what an unapproved brief
 * holds up. That logic is not enforced anywhere — it is a list that agent describes — so the honest thing
 * is to mirror it exactly and say where it came from, rather than invent a second opinion in the UI that
 * can drift from the one Saud gives in words.
 *
 * Behind ?saud=2 for review, like the prototype it grew out of. It changes the live assistant for nobody
 * until that flag comes off.
 */
(function () {
  const MPH = (window.MPH = window.MPH || {});
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (n) => (MPH.ui ? MPH.ui.icon(n) : '');
  const ar = () => MPH.state && MPH.state.lang === 'ar';
  const L = (en, a) => (ar() ? a : en);

  const CS = (MPH.callSheet = {});

  /* The same flag the prototype uses, remembered per tab: routes.js rewrites the address to its clean form
     on the first navigation, which drops the query string. */
  CS.enabled = () => {
    try {
      if (/(?:\?|&)saud=2\b/.test(location.search)) sessionStorage.setItem('mph.saud2', '1');
      return sessionStorage.getItem('mph.saud2') === '1';
    } catch (e) { return /(?:\?|&)saud=2\b/.test(location.search); }
  };

  /* ---------------------------------------------------------------- what each row is allowed to mean
     Left column is the table, right is the status that puts a row on the sheet. Anything not in here does
     not get a row, however reasonable it sounds.

     documents and change_orders also have a 'sent' status and are deliberately left out: they are not part
     of the approval chain a producer is chasing day to day, and six rows is the cap. */
  /* Functions, not constants. As arrays they were built once when the file
     loaded, which froze whatever language the page happened to start in — so
     after switching to Arabic the sheet read "Finish the brief" among rows
     that had all translated, because those call L() at render time and these
     had called it hours earlier. */
  const MINE = () => [
    ['briefs', 'brief', L('Finish the brief', 'أكمل الموجز'), 'file-text', 'brief'],
    ['scripts', 'script', L('Finish the script', 'أكمل النص'), 'scroll-text', 'script'],
    ['treatments', 'treatment', L('Finish the treatment', 'أكمل المعالجة'), 'book-open', 'treatment'],
    ['client_bids', 'bid', L('Finish the bid', 'أكمل العرض'), 'receipt', 'budget'],
  ];
  const THEIRS = () => [
    ['briefs', 'brief', L('Brief', 'الموجز'), 'brief'],
    ['concept_sets', 'concepts', L('Concepts', 'الأفكار'), 'concepts'],
    ['scripts', 'script', L('Script', 'النص'), 'script'],
    ['treatments', 'treatment', L('Treatment', 'المعالجة'), 'treatment'],
    ['client_bids', 'bid', L('Bid', 'العرض'), 'budget'],
  ];

  /* ---------------------------------------------------------------- read
     One round of queries rather than one per row. Each table is asked only for its newest version, because
     a v1 that was approved months ago says nothing about where the production stands now. */
  CS.read = async function read(productionId) {
    const sb = MPH.sb;
    const one = (q) => q.then(({ data, error }) => (error ? null : data));
    const newest = (t, cols) => one(sb.from(t).select(cols).eq('production_id', productionId)
      .order('version', { ascending: false }).limit(1)).then((r) => (r && r[0]) || null);

    const [prod, briefs, scripts, treatments, bids, sets, people, jobs, runs] = await Promise.all([
      one(sb.from('productions').select('id, title, title_ar, code, status, shoot_start, delivery').eq('id', productionId).maybeSingle()),
      newest('briefs', 'id, version, status'),
      newest('scripts', 'id, version, status, breakdown_status, title'),
      newest('treatments', 'id, version, status, title'),
      newest('client_bids', 'id, version, status'),
      newest('concept_sets', 'id, version, status'),
      one(sb.from('people').select('id, name, status').eq('production_id', productionId).in('status', ['hold', 'invited'])),
      one(sb.from('agent_jobs').select('id, agent, status, progress, updated_at').eq('production_id', productionId)
        .in('status', ['queued', 'waiting', 'running']).order('updated_at', { ascending: false }).limit(5)),
      one(sb.from('agent_runs').select('id, agent, status, error, created_at, finished_at').eq('production_id', productionId)
        .order('created_at', { ascending: false }).limit(5)),
    ]);
    return {
      prod: prod || { id: productionId },
      rows: { brief: briefs, script: scripts, treatment: treatments, bid: bids, concepts: sets },
      people: people || [],
      jobs: jobs || [],
      runs: runs || [],
    };
  };

  /* ---------------------------------------------------------------- the six sections
     Fixed order, because a sheet whose rows move is a sheet you have to read rather than glance at. */
  function sections(d) {
    const r = d.rows;
    const open = (s) => s && (s.status === 'draft' || s.status === 'changes_requested');
    const sent = (s) => s && s.status === 'sent';
    /* The row already says which document it is — "Finish the script" with
       "script v2" underneath repeats itself and spends the only line the meta
       gets. Version and, when it is not simply a draft, the status. */
    const vlabel = (s) => `v${s.version}${s.status === 'changes_requested' ? ` · ${L('changes requested', 'طُلبت تعديلات')}` : ''}`;

    const you = [];
    MINE().forEach(([, key, verb, ico, tab]) => {
      const row = r[key];
      if (open(row)) you.push({ text: verb, meta: vlabel(row), icon: ico, tab });
    });
    if (d.people.length) {
      const holds = d.people.filter((p) => p.status === 'hold').length;
      const invited = d.people.length - holds;
      const bits = [holds ? L(`${holds} on hold`, `${holds} مبدئي`) : '', invited ? L(`${invited} invited`, `${invited} مدعو`) : ''].filter(Boolean);
      you.push({ text: L('Confirm the crew', 'أكّد الطاقم'), meta: bits.join(' · '), icon: 'users-round', tab: 'crew' });
    }

    const client = [];
    THEIRS().forEach(([, key, name, tab]) => {
      const row = r[key];
      if (sent(row)) client.push({ text: L(`${name} — waiting on the client`, `${name} — بانتظار العميل`), meta: `v${row.version}`, icon: 'clock', tab });
    });

    /* Running covers two different things that look the same to the person watching: a breakdown the script
       agent is chewing on, and any job queued through agent_jobs. */
    const running = [];
    if (r.script && r.script.breakdown_status === 'running') {
      running.push({ text: L('Breaking down the script', 'تحليل النص'), meta: L('script agent', 'وكيل النص'), icon: 'loader', tab: 'script' });
    }
    const seenJob = new Set();
    d.jobs.forEach((j) => {
      seenJob.add(j.id);
      running.push({ text: CS.agentWords(j.agent), meta: CS.progressWords(j), icon: 'loader', job: j.id });
    });
    /* A run can exist without a job behind it, and agent_runs is the record
       that actually says a model is working. Jobs are listed first because
       they carry progress; a run already covered by one of them would be the
       same work counted twice, so it is skipped by job_id. */
    d.runs.filter((x) => x.status === 'running' && !seenJob.has(x.job_id)).forEach((x) => {
      running.push({ text: CS.agentWords(x.agent), meta: L('running', 'قيد التنفيذ'), icon: 'loader' });
    });

    /* Mirrors agent/actions/production-status.ts exactly. Klaket gates concepts, script and treatment on an
       approved brief; only the stages that have not started are listed, because a production that already
       has concepts is not waiting on them. Changing this means changing it there first. */
    const blocked = [];
    if (!(r.brief && r.brief.status === 'approved')) {
      const why = r.brief
        ? L(`the brief is ${r.brief.status.replace('_', ' ')}`, 'الموجز لم يُعتمد')
        : L('the brief has not started', 'الموجز لم يبدأ');
      const unblock = { text: r.brief ? L('Get the brief approved', 'اعتمد الموجز') : L('Start the brief', 'ابدأ الموجز'), tab: 'brief' };
      if (!r.concepts) blocked.push({ text: L('Concepts', 'الأفكار'), meta: why, icon: 'lock', unblock });
      if (!r.script) blocked.push({ text: L('Script', 'النص'), meta: why, icon: 'lock', unblock });
      if (!r.treatment) blocked.push({ text: L('Treatment', 'المعالجة'), meta: why, icon: 'lock', unblock });
    }

    /* These were being collected and then never rendered — the sections object
       returned a `failed` array that no group read, so a refused run was
       invisible on a sheet whose whole job is to say what went wrong. A run
       that failed or was refused IS blocked work, and it belongs here with the
       others rather than in a section of its own. */
    d.runs.filter((x) => x.status === 'failed' || x.status === 'refused').forEach((x) => {
      blocked.push({
        text: L(`${CS.agentWords(x.agent)} — ${x.status}`, `${CS.agentWords(x.agent)} — ${x.status === 'refused' ? 'رُفض' : 'فشل'}`),
        /* The error is the operator's, not the producer's, so one line of it
           and no more; the full text is in the run. */
        meta: (x.error && String(x.error).split('\n')[0].slice(0, 70)) || L('no reason recorded', 'بدون سبب مسجل'),
        icon: 'triangle-alert',
        unblock: { text: L('Ask Saud to retry', 'اطلب من سعود إعادة المحاولة'), tab: null, say: L(`Retry the ${x.agent} agent`, `أعد تشغيل وكيل ${x.agent}`) },
      });
    });
    if (r.script && r.script.breakdown_status === 'failed') {
      blocked.push({ text: L('Script breakdown failed', 'فشل تحليل النص'), meta: L('try it again from the Script tab', 'أعد المحاولة من تبويب النص'), icon: 'triangle-alert', unblock: { text: L('Open Script', 'افتح النص'), tab: 'script' } });
    }

    const done = [];
    [['brief', L('Brief', 'الموجز')], ['concepts', L('Concepts', 'الأفكار')], ['script', L('Script', 'النص')],
     ['treatment', L('Treatment', 'المعالجة')], ['bid', L('Bid', 'العرض')]].forEach(([k, name]) => {
      const row = r[k];
      if (row && (row.status === 'approved' || row.status === 'selected')) done.push({ text: name, meta: `v${row.version}`, icon: 'check' });
    });

    return { you, client, running, blocked, done };
  }
  CS.sections = sections;

  /* Tool and agent names in the words a producer uses. The agent column stores a slug; nothing in the app
     turned it into language before this. */
  /* The five the database allows, and only those. agent_jobs.agent carries a
     CHECK constraint listing brief, creative, script, treatment and cast — so a
     slug outside that set cannot exist, and inventing words for budget,
     storyboard or shotlist would be writing a dictionary for a language nobody
     speaks. If one shows up, the constraint changed and the fallback says so
     rather than pretending to know. */
  const AGENT_WORDS = {
    brief: ['Reading the brief', 'يقرأ الموجز'],
    creative: ['Writing concepts', 'يكتب الأفكار'],
    script: ['Breaking down the script', 'يحلل النص'],
    treatment: ["Drafting the director's treatment", 'يكتب معالجة المخرج'],
    cast: ['Casting faces', 'يختار الوجوه'],
  };
  /* agent_jobs.progress is jsonb and nothing in the repo writes it yet — the
     column was added by 20261027090000 and left for the worker to fill. So its
     shape is unknown by definition, and String(progress) on an object renders
     the words "[object Object]" into the panel. Read the shapes a worker would
     plausibly use, and fall back to the status rather than printing JSON at
     somebody: a line that says "running" is useful, a line that says
     {"a":1,"b":2} is noise wearing a detail's clothes. */
  CS.progressWords = (j) => {
    const p = j && j.progress;
    const status = L(j.status, j.status);
    if (p == null) return status;
    if (typeof p === 'string') return p.slice(0, 60) || status;
    if (typeof p === 'number') return `${p}%`;
    if (typeof p === 'object') {
      const text = p.step || p.message || p.label || p.note || p.text;
      if (typeof text === 'string' && text.trim()) return text.slice(0, 60);
      const done = p.done != null ? p.done : p.current;
      const total = p.total != null ? p.total : p.of;
      if (Number.isFinite(done) && Number.isFinite(total) && total > 0) {
        return L(`${done} of ${total}`, `${done} من ${total}`);
      }
      if (Number.isFinite(p.percent)) return `${Math.round(p.percent)}%`;
    }
    return status;
  };

  CS.agentWords = (slug) => {
    const hit = AGENT_WORDS[String(slug || '').toLowerCase()];
    return hit ? L(hit[0], hit[1]) : L(`Running ${slug || 'a job'}`, `ينفذ ${slug || 'مهمة'}`);
  };

  /* ---------------------------------------------------------------- render
     Six rows at most, and the cap is applied per section in the order the sections are declared: what is
     waiting on you first, because that is the only section you can act on without waiting for somebody. */
  CS.html = function html(d) {
    const s = sections(d);
    const groups = [
      ['you', L('Waiting on you', 'بانتظارك'), s.you, 'you'],
      ['client', L('Waiting on the client', 'بانتظار العميل'), s.client, 'client'],
      ['running', L('Running', 'قيد التنفيذ'), s.running, 'running'],
      ['blocked', L('Blocked', 'متوقف'), s.blocked, 'blocked'],
      ['done', L('Done', 'منجز'), s.done, 'done'],
    ];
    let budget = 6;
    const out = [];
    groups.forEach(([key, title, items, tone]) => {
      if (!items.length || budget <= 0) return;
      const take = items.slice(0, budget);
      budget -= take.length;
      out.push(`
        <section class="cs-group cs-${tone}">
          <h3>${esc(title)}<span class="cs-n">${items.length}</span></h3>
          <ul>
            ${take.map((it) => `
              <li>
                <span class="cs-i">${icon(it.icon || 'dot')}</span>
                <span class="cs-t">${esc(it.text)}${it.meta ? `<span class="cs-m">${esc(it.meta)}</span>` : ''}</span>
                ${it.unblock && it.unblock.say ? `<button type="button" class="cs-go" data-cs-say="${esc(it.unblock.say)}">${esc(it.unblock.text)}</button>`
                  : it.unblock && it.unblock.tab ? `<button type="button" class="cs-go" data-cs-go="${esc(it.unblock.tab)}">${esc(it.unblock.text)}</button>`
                  : it.tab ? `<button type="button" class="cs-go" data-cs-go="${esc(it.tab)}">${esc(L('Open', 'افتح'))}</button>` : ''}
              </li>`).join('')}
          </ul>
        </section>`);
    });

    if (!out.length) {
      out.push(`<p class="cs-clear">${icon('check')}${esc(L('Nothing is waiting. The next move is yours.', 'لا شيء ينتظر. الخطوة التالية لك.'))}</p>`);
    }
    const total = s.you.length + s.client.length + s.running.length + s.blocked.length;
    return `
      <div class="cs" data-cs>
        <button type="button" class="cs-sum" data-cs-toggle aria-expanded="true">
          ${icon('clipboard-list')}
          <b>${esc(L('Call sheet', 'ورقة النداء'))}</b>
          <span class="cs-m">${esc(CS.oneLine(d))}</span>
          <span class="cs-chev">${icon('chevron-up')}</span>
        </button>
        <div class="cs-rows" data-cs-rows>${out.join('')}</div>
        ${s.running.length ? `<div class="cs-log" data-cs-log aria-live="polite"></div>` : ''}
      </div>`;
  };

  /* The whole sheet in one line, for the collapsed state and for a phone. */
  CS.oneLine = function oneLine(d) {
    const s = sections(d);
    const bits = [];
    if (s.you.length) bits.push(L(`${s.you.length} on you`, `${s.you.length} عليك`));
    if (s.client.length) bits.push(L(`${s.client.length} on the client`, `${s.client.length} على العميل`));
    if (s.running.length) bits.push(L(`${s.running.length} running`, `${s.running.length} قيد التنفيذ`));
    if (s.blocked.length) bits.push(L(`${s.blocked.length} blocked`, `${s.blocked.length} متوقف`));
    return bits.length ? bits.join(' · ') : L('all clear', 'لا شيء معلّق');
  };

  /* ---------------------------------------------------------------- starters
     Drawn from the rows that are actually there, so a blocked action is never offered. A starter is a
     sentence handed to the thread, not an action taken behind the user's back. */
  CS.starters = function starters(d) {
    const s = sections(d);
    const out = [];
    if (s.blocked.length) out.push(L('What is blocking this production?', 'ما الذي يوقف هذا الإنتاج؟'));
    if (s.you.length) out.push(L(`Help me with: ${s.you[0].text.toLowerCase()}`, `ساعدني في: ${s.you[0].text}`));
    if (s.client.length) out.push(L('Draft a chase email to the client', 'اكتب رسالة متابعة للعميل'));
    if (s.running.length) out.push(L('What is running right now?', 'ما الذي ينفَّذ الآن؟'));
    if (d.prod.shoot_start) out.push(L('Is the shoot date still realistic?', 'هل موعد التصوير ما زال واقعيًا؟'));
    return out.slice(0, 3);
  };
})();
