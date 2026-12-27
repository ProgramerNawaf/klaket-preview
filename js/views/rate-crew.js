/* Rate your crew: the other half of the marketplace's promise.
 *
 * A rating here is the only kind that exists on Klaket. There is no open review by strangers, because the
 * database will not accept one: rate_talent takes the `people` row, which only exists because this production
 * actually booked this person, and it refuses until they have wrapped. Everything on this screen is therefore
 * a thin shell over a rule that holds whether or not the screen is involved.
 *
 * The rating is recorded against the role they did the job in, so a gaffer who also keys is not averaged into
 * one number that describes neither job.
 */
(() => {
  const { esc } = MPH;
  const t = (x) => MPH.t(x);
  const T = (en, ar) => MPH.T(en, ar);

  /* The key is the rate_talent argument; the label is only ever shown. */
  const CRITERIA = [
    ['skill', 'Skill', 'الحرفية'],
    ['reliability', 'Reliability', 'الالتزام'],
    ['communication', 'Communication', 'التواصل'],
    ['teamwork', 'Teamwork', 'روح الفريق'],
  ];

  const starRow = (name, value, label) => `<div class="rc-stars" role="radiogroup" aria-label="${esc(label)}" data-rc-group="${esc(name)}">
      ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="rc-star${n <= (value || 0) ? ' on' : ''}"
          role="radio" aria-checked="${n === value}" aria-label="${esc(T(`${n} of 5`, `${n} من 5`))}" data-rc-set="${esc(name)}" data-rc-val="${n}">★</button>`).join('')}
    </div>`;

  function renderPage(ctx, d) {
    const ui = ctx.ui;
    const rows = d.crew || [];
    const ready = rows.filter((r) => r.wrapped);
    const waiting = rows.filter((r) => !r.wrapped);
    const done = ready.filter((r) => r.already_rated).length;

    const head = ui.pageHead({
      eyebrow: t('Crew & Talent'),
      title: t('Rate your crew'),
      sub: ready.length
        ? T(`${done} of ${ready.length} rated · only you and your team can see who you rated`,
            `قيّمت ${done} من ${ready.length} · أنت وفريقك فقط من يرى من قيّمت`)
        : T('Nobody has wrapped yet.', 'لم ينتهِ أحد من عمله بعد.'),
    });

    if (!rows.length) {
      return `<div class="page rc-page">${head}${ui.empty('users', t('Nobody to rate yet'),
        T('Ratings are for people booked through Klaket and linked to a profile. Link someone on the Crew & Talent tab, or book them from the Marketplace.',
          'التقييم لمن تم حجزه عبر كلاكيت ومرتبط بملف. اربط أحدهم من شاشة الطاقم والمواهب، أو احجزه من السوق.'),
        `<a class="btn btn-sm btn-outline" href="#marketplace">${T('Open the Marketplace', 'افتح السوق')}</a>`)}</div>`;
    }

    const card = (r) => `<article class="rc-row${r.already_rated ? ' is-done' : ''}" data-rc-person="${esc(r.person_id)}">
      <div class="rc-who">
        <b>${esc(r.name)}</b>
        <span class="rc-role">${esc((MPH.state.lang === 'ar' && r.role_ar) || r.role_en || r.role || '')}</span>
      </div>
      ${r.already_rated
        ? `<div class="rc-done">${ui.icon('circle-check')}${T(`Rated ${r.overall}/5`, `قيّمته ${r.overall}/5`)} <button class="btn btn-xs btn-ghost" data-rc-edit>${T('Change', 'عدّل')}</button></div>`
        : `<div class="rc-form">
             ${starRow(`overall:${r.person_id}`, 0, T(`Overall for ${r.name}`, `التقييم العام لـ${r.name}`))}
             <button class="btn btn-sm btn-outline" data-rc-more>${ui.icon('sliders-horizontal')}${T('Detail', 'التفاصيل')}</button>
             <button class="btn btn-sm btn-primary" data-rc-save disabled>${ui.icon('check')}${t('Save')}</button>
           </div>
           <div class="rc-detail" hidden>
             ${CRITERIA.map(([k, label, labelAr]) => `<label class="rc-crit"><span>${esc(T(label, labelAr))}</span>${starRow(`${k}:${r.person_id}`, 0, T(label, labelAr))}</label>`).join('')}
             <label class="rc-crit rc-again"><span>${T('Would you hire them again?', 'تشتغل معه مرة ثانية؟')}</span>
               <span class="rc-yn">
                 <button type="button" class="rc-chip" data-rc-again="yes">${T('Yes', 'نعم')}</button>
                 <button type="button" class="rc-chip" data-rc-again="no">${T('No', 'لا')}</button>
               </span></label>
             <label class="rc-note"><span>${T('Anything worth saying (optional)', 'أي ملاحظة تستحق الذكر (اختياري)')}</span>
               <textarea rows="2" dir="auto" data-rc-body placeholder="${esc(T('What they were like to work with.', 'كيف كان العمل معه.'))}"></textarea></label>
           </div>`}
    </article>`;

    return `<div class="page rc-page">
      ${head}
      ${ready.length ? `<section class="panel"><div class="rc-list">${ready.map(card).join('')}</div></section>` : ''}
      ${waiting.length ? `<section class="panel rc-waiting">
          <h2 class="rc-h2">${T('Still on the job', 'ما زالوا على العمل')}</h2>
          <p class="rc-note-line">${ui.icon('info')}${T('You can rate someone once they have wrapped, or once the production is delivered.', 'تقدر تقيّم أي شخص بعد ما ينتهي عمله، أو بعد تسليم الإنتاج.')}</p>
          <ul class="rc-wait-list">${waiting.map((r) => `<li><b>${esc(r.name)}</b><span class="rc-role">${esc((MPH.state.lang === 'ar' && r.role_ar) || r.role_en || r.role || '')}</span></li>`).join('')}</ul>
        </section>` : ''}
    </div>`;
  }

  MPH.view('rate-crew', {
    async load(ctx) {
      const { data, error } = await ctx.sb.rpc('rateable_crew', { p_production: ctx.production.id });
      if (error) throw new Error(error.message);
      return { crew: data || [] };
    },

    render: renderPage,

    mount(root, ctx, d) {
      // scores held per person until saved, so a half-filled row is never written
      const held = new Map();
      const scoreOf = (pid) => {
        if (!held.has(pid)) held.set(pid, { overall: 0 });
        return held.get(pid);
      };

      const paintStars = (row, name, val) => {
        row.querySelectorAll(`[data-rc-group="${name}"] .rc-star`).forEach((b) => {
          const n = Number(b.dataset.rcVal);
          b.classList.toggle('on', n <= val);
          b.setAttribute('aria-checked', String(n === val));
        });
      };

      root.addEventListener('click', async (e) => {
        const row = e.target.closest('[data-rc-person]');
        if (!row) return;
        const pid = row.dataset.rcPerson;

        const star = e.target.closest('[data-rc-set]');
        if (star) {
          const [field] = star.dataset.rcSet.split(':');
          const val = Number(star.dataset.rcVal);
          scoreOf(pid)[field] = val;
          paintStars(row, star.dataset.rcSet, val);
          const save = row.querySelector('[data-rc-save]');
          if (save) save.disabled = !scoreOf(pid).overall;   // overall is the only one that is required
          return;
        }

        if (e.target.closest('[data-rc-more]')) {
          const det = row.querySelector('.rc-detail');
          if (det) det.hidden = !det.hidden;
          return;
        }

        const again = e.target.closest('[data-rc-again]');
        if (again) {
          scoreOf(pid).hire_again = again.dataset.rcAgain === 'yes';
          row.querySelectorAll('[data-rc-again]').forEach((b) => b.classList.toggle('on', b === again));
          return;
        }

        if (e.target.closest('[data-rc-edit]')) { scoreOf(pid); ctx.reload(); return; }

        const save = e.target.closest('[data-rc-save]');
        if (save) {
          const s = scoreOf(pid);
          save.disabled = true;
          try {
            ctx.api.must(await ctx.sb.rpc('rate_talent', {
              p_person: pid,
              p_overall: s.overall,
              p_skill: s.skill || null,
              p_reliability: s.reliability || null,
              p_communication: s.communication || null,
              p_teamwork: s.teamwork || null,
              p_hire_again: typeof s.hire_again === 'boolean' ? s.hire_again : null,
              p_body: (row.querySelector('[data-rc-body]') || {}).value || null,
            }));
            ctx.toast(T('Saved. It shows on their profile now.', 'تم الحفظ. يظهر الآن في ملفه.'), 'ok');
            ctx.reload();
          } catch (ex) { save.disabled = false; ctx.toastError(ex); }
        }
      });
    },
  });
})();
