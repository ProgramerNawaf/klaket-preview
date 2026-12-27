/* A freelancer's Home: the next job, what is waiting on them, and the next two weeks.
 *
 * Home used to be a production house's dashboard, and a freelancer who reached it saw an empty copy of it —
 * "0 productions" above a button to create one they had no workspace for. app.js resolves this view instead
 * when the signed-in person has no production house.
 *
 * THE PASS NEVER GOES EMPTY. It is a ladder, in this order, because each rung answers the same question
 * ("am I working, and when?") with the best thing currently true:
 *   1. a booking that is accepted and has not finished — the job;
 *   2. an accepted booking further out — still a job, just not this week;
 *   3. the request most worth answering — not a job yet, but the thing to do about one;
 *   4. nothing booked, which is a real state and should read as a prompt rather than a blank.
 *
 * CALL TIME COMES FROM ONE PLACE. my_call_time() returns a call and a location for somebody actually booked
 * on a production with a PUBLISHED call sheet, and nothing otherwise. The pass shows dates until it answers,
 * and never guesses: a wrong call time is worse than no call time, because somebody acts on it.
 */
(function () {
  const MPH = (window.MPH = window.MPH || {});
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ar = () => MPH.state && MPH.state.lang === 'ar';
  const T = (en, a) => (ar() ? a : en);

  const DAY = 86400000;
  const iso = (d) => d.toISOString().slice(0, 10);
  const today = () => iso(new Date());
  const days = (from, to) => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / DAY);

  /* The same words the Productions list uses for a date, so the two pages do not describe time differently. */
  function when(d) {
    if (!d) return T('date to come', 'التاريخ لاحقًا');
    const n = days(today(), d);
    if (n === 0) return T('today', 'اليوم');
    if (n === 1) return T('tomorrow', 'غدًا');
    if (n > 0 && n <= 14) return T(`in ${n} days`, `بعد ${n} يوم`);
    return MPH.date ? MPH.date(d) : d;
  }

  /* ---------------------------------------------------------------- the pass */
  function pass(ctx, d) {
    const ui = ctx.ui;
    const t = today();
    const accepted = (d.bookings || []).filter((b) => b.status === 'accepted');
    const live = accepted.filter((b) => (b.ends_on || b.starts_on) >= t)
      .sort((a, b) => String(a.starts_on).localeCompare(String(b.starts_on)));
    const next = live[0] || null;
    const sent = (d.bookings || []).filter((b) => b.status === 'sent')
      .sort((a, b) => String(a.starts_on).localeCompare(String(b.starts_on)));

    if (next) {
      const call = d.call && d.call[next.production_id];
      const span = next.ends_on && next.ends_on !== next.starts_on
        ? `${MPH.date(next.starts_on)} – ${MPH.date(next.ends_on)}` : MPH.date(next.starts_on);
      return `
        <section class="th-pass is-booked">
          <p class="th-pass-k">${esc(T('Your next job', 'شغلتك القادمة'))}</p>
          <h2 class="th-pass-t" dir="auto">${esc(next.production || T('A production', 'إنتاج'))}</h2>
          <p class="th-pass-when"><b>${esc(when(next.starts_on))}</b><span class="th-dim"> · ${esc(span)}</span></p>
          ${call && call.call_time
            /* Only when my_call_time answered. Until a call sheet is published
               there is no call time to show, and inventing one from the shoot
               date would have people turning up at a time nobody set. */
            ? `<p class="th-call">${ui.icon('alarm-clock')}<b>${esc(T('CALL', 'النداء'))} ${esc(call.call_time)}</b>${
                call.location ? `<span class="th-dim"> · ${esc(call.location)}</span>` : ''}</p>`
            : `<p class="th-call th-dim">${ui.icon('clock')}${esc(T('Call time comes with the call sheet', 'وقت النداء يجي مع ورقة النداء'))}</p>`}
        </section>`;
    }

    if (sent.length) {
      const b = sent[0];
      return `
        <section class="th-pass is-asking">
          <p class="th-pass-k">${esc(T('Waiting on you', 'بانتظارك'))}</p>
          <h2 class="th-pass-t" dir="auto">${esc(b.production || T('A production', 'إنتاج'))}</h2>
          <p class="th-pass-when">${esc(MPH.date(b.starts_on))}${b.ends_on && b.ends_on !== b.starts_on ? ` – ${esc(MPH.date(b.ends_on))}` : ''}
            <span class="th-dim"> · ${esc(when(b.starts_on))}</span></p>
          <p class="th-call th-dim">${esc(T(`${sent.length} request${sent.length === 1 ? '' : 's'} to answer`, `${sent.length} طلب بانتظار ردّك`))}</p>
        </section>`;
    }

    return `
      <section class="th-pass is-empty">
        <p class="th-pass-k">${esc(T('Nothing booked', 'لا حجوزات'))}</p>
        <h2 class="th-pass-t">${esc(T('No job on the books yet', 'ما فيه شغل محجوز بعد'))}</h2>
        <p class="th-call th-dim">${esc(T('Houses find you in the marketplace. A fuller profile gets found more.', 'الشركات تلقاك في السوق. الملف الأكمل يُلقى أكثر.'))}</p>
      </section>`;
  }

  /* ---------------------------------------------------------------- two weeks
     Busy, hold and booked come from talent_unavailable; an open request is drawn dashed, because it is not
     yet a commitment and should not look like one. A free day is a button: tapping it blocks the day, which
     is the thing a freelancer actually does between jobs. A booked day is not, because accept_booking wrote
     it and talent_unavail_del refuses to let it be cleared here. */
  function strip(ctx, d) {
    const t = today();
    const start = new Date(t + 'T00:00:00Z');
    const marks = new Map();
    (d.dates || []).forEach((u) => {
      for (let x = u.starts_on; x <= u.ends_on; x = iso(new Date(Date.parse(x + 'T00:00:00Z') + DAY))) {
        /* booked wins over hold wins over busy: the strongest claim on the day
           is the one worth seeing. */
        const rank = { booked: 3, hold: 2, busy: 1 };
        if ((rank[u.kind] || 0) >= (rank[marks.get(x)] || 0)) marks.set(x, u.kind);
      }
    });
    const pending = new Set();
    (d.bookings || []).filter((b) => b.status === 'sent').forEach((b) => {
      for (let x = b.starts_on; x <= (b.ends_on || b.starts_on); x = iso(new Date(Date.parse(x + 'T00:00:00Z') + DAY))) {
        if (!marks.has(x)) pending.add(x);
      }
    });

    const cells = [];
    for (let i = 0; i < 14; i += 1) {
      const dt = new Date(start.getTime() + i * DAY);
      const key = iso(dt);
      const kind = marks.get(key) || '';
      const isPending = pending.has(key);
      const label = dt.toLocaleDateString(ar() ? 'ar-SA' : 'en-GB', { weekday: 'narrow', timeZone: 'UTC' });
      const num = dt.getUTCDate();
      const locked = kind === 'booked';
      cells.push(`
        <button type="button" class="th-day${kind ? ` is-${kind}` : ''}${isPending ? ' is-pending' : ''}"
          data-th-day="${key}" ${locked ? 'disabled aria-disabled="true"' : ''}
          title="${esc(MPH.date(key))}${kind ? ` — ${esc(T(kind, kind))}` : ''}"
          aria-label="${esc(MPH.date(key))}${kind ? `, ${esc(T(kind, kind))}` : `, ${esc(T('free', 'متاح'))}`}">
          <span class="th-dow">${esc(label)}</span><span class="th-num">${num}</span></button>`);
    }
    return `
      <section class="panel th-strip">
        <header class="th-h"><h2>${esc(T('Next two weeks', 'الأسبوعان القادمان'))}</h2>
          <span class="th-dim tiny">${esc(T('Tap a free day to block it', 'اضغط يومًا متاحًا لحجزه'))}</span></header>
        <div class="th-days">${cells.join('')}</div>
        <div class="th-key tiny th-dim">
          <span><i class="th-sw is-booked"></i>${esc(T('booked', 'محجوز'))}</span>
          <span><i class="th-sw is-hold"></i>${esc(T('hold', 'مبدئي'))}</span>
          <span><i class="th-sw is-busy"></i>${esc(T('busy', 'مشغول'))}</span>
          <span><i class="th-sw is-pending"></i>${esc(T('request', 'طلب'))}</span>
        </div>
      </section>`;
  }

  /* ---------------------------------------------------------------- coming up */
  function comingUp(ctx, d) {
    const t = today();
    const rows = (d.bookings || [])
      .filter((b) => b.status === 'accepted' && (b.ends_on || b.starts_on) >= t)
      .sort((a, b) => String(a.starts_on).localeCompare(String(b.starts_on)))
      .slice(1, 6);
    if (!rows.length) return '';
    return `
      <section class="panel th-up">
        <header class="th-h"><h2>${esc(T('Coming up', 'قادم'))}</h2></header>
        <ul>${rows.map((b) => `
          <li><span class="grow truncate" dir="auto">${esc(b.production || T('A production', 'إنتاج'))}</span>
            <span class="th-dim">${esc(MPH.date(b.starts_on))}</span></li>`).join('')}</ul>
      </section>`;
  }

  /* ---------------------------------------------------------------- the view */
  MPH.view('talent-home', {
    async load(ctx) {
      await MPH.cities.load();
      /* my_talent already carries the bookings — the same source the profile
         page reads, so Home and Requests cannot show a different list. */
      const me = await ctx.sb.rpc('my_talent').then((r) => (r.error ? null : r.data));
      const dates = await ctx.sb.rpc('my_unavailable').then((r) => r.data || []);
      const bookings = (me && me.bookings) || [];
      /* Only for the production actually on the pass. Asking for every booking
         would be a round trip each to answer a question the page asks once. */
      const call = {};
      const t = today();
      const next = (bookings || [])
        .filter((b) => b.status === 'accepted' && (b.ends_on || b.starts_on) >= t)
        .sort((a, b) => String(a.starts_on).localeCompare(String(b.starts_on)))[0];
      if (next && next.production_id) {
        const r = await ctx.sb.rpc('my_call_time', { p_production: next.production_id });
        /* The function may not be on this database yet. A missing call time is
           the same as not having one: the pass shows dates. */
        if (!r.error && r.data) call[next.production_id] = r.data;
      }
      return { me, bookings: bookings || [], dates: dates || [], call };
    },

    render(ctx, d) {
      MPH.hasTalent = !!d.me;
      /* Home counts the same list the Requests page does, so the badge is right
         whichever of the two you landed on first. */
      MPH.talentOpenRequests = (d.bookings || []).filter((b) => b.status === 'sent').length;
      if (MPH.refreshRail) MPH.refreshRail();
      const ui = ctx.ui;
      if (!d.me) {
        /* No profile yet: Home has nothing to stand on, so it says the one
           thing worth doing rather than drawing an empty pass. */
        return `<div class="page th-page">${ui.empty('id-card',
          T('Make your profile first', 'أنشئ ملفك أولًا'),
          T('Houses find you in the marketplace, and your jobs and dates show up here once they do.',
            'الشركات تلقاك في السوق، وشغلك وتواريخك تظهر هنا بعدها.'),
          `<a class="btn btn-primary" href="#me">${ui.icon('user-plus')}${esc(T('Create my profile', 'أنشئ ملفي'))}</a>`)}</div>`;
      }
      const t = d.me;
      const first = ((ar() ? (t.name_ar || t.name_en) : (t.name_en || t.name_ar)) || '').split(' ')[0];
      const st = MPH.talentStrength(t);
      const open = (d.bookings || []).filter((b) => b.status === 'sent');

      return `
        <div class="page th-page">
          ${ui.pageHead({
            eyebrow: 'Klaket',
            title: T(`Hello${first ? ', ' + first : ''}`, `هلا${first ? '، ' + first : ''}`),
            sub: open.length
              ? T(`${open.length} request${open.length === 1 ? '' : 's'} waiting on you`, `${open.length} طلب بانتظارك`)
              : T('Nothing waiting on you', 'لا شيء ينتظرك'),
            actions: `<label class="th-avail">
              <input type="checkbox" data-th-avail ${t.visibility !== 'hidden' ? 'checked' : ''}>
              <span>${esc(T('Available for work', 'متاح للعمل'))}</span></label>`,
          })}
          ${pass(ctx, d)}
          <div class="th-cols">
            <div class="th-main">
              ${strip(ctx, d)}
              ${comingUp(ctx, d)}
            </div>
            <div class="th-side">
              ${st.pct < 100 ? `<section class="panel th-checklist">
                <header class="th-h"><h2>${esc(T('Your profile', 'ملفك'))}</h2><span class="th-pct">${st.pct}%</span></header>
                <div class="th-bar"><i style="inline-size:${st.pct}%"></i></div>
                <ul>${st.missing.map((m) => `<li>${ui.icon('circle')}<span>${esc(m)}</span></li>`).join('')}</ul>
                <a class="btn btn-sm btn-outline" href="#me">${esc(T('Finish it', 'أكمله'))}</a>
              </section>` : ''}
            </div>
          </div>
        </div>`;
    },

    mount(root, ctx, d) {
      /* Tapping a free day blocks it. One day, inserted as busy — the kind the
         person owns, as opposed to booked, which accept_booking writes and the
         delete policy will not let them clear. */
      root.addEventListener('click', async (e) => {
        const cell = e.target.closest('[data-th-day]');
        if (cell && !cell.disabled) {
          const day = cell.dataset.thDay;
          const had = cell.classList.contains('is-busy');
          cell.disabled = true;
          try {
            if (had) {
              ctx.api.must(await ctx.sb.from('talent_unavailable').delete()
                .eq('talent_id', d.me.id).eq('starts_on', day).eq('ends_on', day).eq('kind', 'busy'));
              cell.classList.remove('is-busy');
            } else {
              ctx.api.must(await ctx.sb.from('talent_unavailable')
                .insert({ talent_id: d.me.id, starts_on: day, ends_on: day, kind: 'busy' }));
              cell.classList.add('is-busy');
            }
          } catch (ex) { MPH.toastError(ex); } finally { cell.disabled = false; }
          return;
        }
      });

      /* "Available for work" is the who-can-find-me setting, not a new one:
         hidden means nobody, and anything else means findable. Turning it back
         on restores 'public' rather than inventing a third state. */
      root.addEventListener('change', async (e) => {
        if (!e.target.matches('[data-th-avail]')) return;
        const on = e.target.checked;
        try {
          ctx.api.must(await ctx.sb.from('talent_profiles')
            .update({ visibility: on ? 'public' : 'hidden' }).eq('id', d.me.id));
          MPH.toast(on ? T('Houses can find you', 'الشركات تقدر تلقاك') : T('Hidden from the marketplace', 'مخفي من السوق'));
        } catch (ex) { e.target.checked = !on; MPH.toastError(ex); }
      });
    },
  });
})();
