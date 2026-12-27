/* Account: name, phone, password, talent profile, appearance (Light / Dark / System), sign out. */
MPH.view('account', {
  render(ctx) {
    const { ui, esc } = ctx;
    const p = ctx.session.profile;
    const ar = MPH.state.lang === 'ar';
    return `
      <div class="page" style="max-width:720px">
        ${ui.pageHead({ title: 'Account', sub: esc(ctx.session.user.email) })}
        ${ui.panel({ title: 'Profile', icon: 'user', body: `<form id="acc-form" class="stack">
          <div class="field"><label for="acc-name">Full name</label><input id="acc-name" class="input" value="${esc(p.full_name || '')}"></div>
          <div class="field"><label for="acc-phone">Mobile (for WhatsApp)</label><input id="acc-phone" class="input" value="${esc(p.phone || '')}" placeholder="+966 5…"></div>
          <div><button class="btn btn-primary" type="submit">Save profile</button></div>
        </form>` })}
        ${ui.panel({ title: 'Password', icon: 'key-round', body: `<form id="pw-form" class="stack">
          <div class="field"><label for="acc-pw">New password</label><input id="acc-pw" class="input" type="password" minlength="8" autocomplete="new-password"></div>
          <div><button class="btn btn-outline" type="submit">Change password</button></div>
        </form>` })}
        ${ui.panel({ title: 'Workspaces', icon: 'building-2', body: `<div class="stack">
          ${ctx.session.orgs.map((o) => `<div class="row between"><span class="strong small">${esc(o.name)}</span>${ui.pill(o.role)}</div>`).join('') || '<p class="small muted">You’re not a member of a workspace yet.</p>'}
          <a class="btn btn-sm btn-ghost" href="#setup" style="align-self:flex-start">${ui.icon('plus')}Create another workspace</a>
        </div>` })}
        ${ui.panel({ title: ar ? 'ملف الموهبة' : 'Talent profile', icon: 'user-plus', body: `<div class="stack">
          <p class="small muted">${ar
            ? 'اعرض نفسك كطاقم أو ممثل حتى تجدك بيوت الإنتاج وتحجزك عبر كلاكيت — وإذا كان لديك ملف فعلاً، هذا يفتحه.'
            : 'List yourself as crew or cast so production houses can find and book you through Klaket — if you already have a profile, this opens it.'}</p>
          <a class="btn btn-sm btn-outline" href="#me" style="align-self:flex-start">${ui.icon('user-plus')}${ar ? 'ملفي كموهبة' : 'Join as crew or cast'}</a>
        </div>` })}
        ${ui.panel({ title: 'Appearance', icon: 'sun-moon', body: `<div class="stack">
          <div class="row between wrap"><span class="small">Theme</span>
            <div class="seg" role="radiogroup" aria-label="Theme">${[['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'System', 'monitor']].map(([v, l, i]) =>
              `<button type="button" role="radio" aria-checked="${MPH.theme.choice === v}" class="${MPH.theme.choice === v ? 'on' : ''}" data-theme-set="${v}">${ui.icon(i)}${ctx.t(l)}</button>`).join('')}</div></div>
          <p class="tiny muted" style="margin:0">System follows your device. Saved for your account on this device.</p>
        </div>` })}
        <div><button class="btn btn-danger" data-act="signout">${ui.icon('log-out')}${ctx.t('Sign out')}</button></div>
      </div>`;
  },
  mount(root, ctx) {
    root.querySelectorAll('[data-theme-set]').forEach((b) => b.addEventListener('click', () => { MPH.theme.set(b.dataset.themeSet); ctx.refreshAll ? ctx.refreshAll() : ctx.reload(); }));
    root.querySelector('#acc-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        ctx.api.must(await ctx.sb.from('profiles').upsert({ id: ctx.session.user.id, email: ctx.session.user.email, full_name: root.querySelector('#acc-name').value.trim(), phone: root.querySelector('#acc-phone').value.trim() || null }));
        await ctx.api.loadSession(); ctx.toast('Profile saved'); ctx.refreshAll();
      } catch (ex) { ctx.toastError(ex); }
    });
    root.querySelector('#pw-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = root.querySelector('#acc-pw').value;
      if (pw.length < 8) return ctx.toast('Use at least 8 characters.', 'triangle-alert', 'error');
      const { error } = await ctx.sb.auth.updateUser({ password: pw });
      if (error) ctx.toastError(error); else { ctx.toast('Password changed'); root.querySelector('#acc-pw').value = ''; }
    });
  },
});
