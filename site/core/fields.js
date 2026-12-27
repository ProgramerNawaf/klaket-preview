/* The sign-up's field set.
   =========================================================================
   One set, used by every step of the join flow, because the review found two
   of nearly everything: the app's floating-label fields with icons beside the
   landing's labels-above, two role lists, two spellings of Google, a city and
   a phone that were both free text with English placeholders on the Arabic
   page.

   Everything here is a pair: `html(...)` returns markup, `wire(root)` gives it
   behaviour. That is the shape the rest of site/ already uses, so a step can
   compose fields by concatenating strings and call one wire() afterwards.

   Rules that hold for every field, from the review:
   - the label sits above, never inside: a floating label is unreadable the
     moment it is also the value;
   - 48px tall, 16px text, because anything under 16 zooms iOS on focus;
   - optional is marked on the field that is optional, rather than required
     being marked on the eight that are not;
   - the error belongs to the field (aria-describedby), not to a box at the
     top that leaves you hunting.
   ========================================================================= */
(function () {
  const F = {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ar = () => document.documentElement.lang === 'ar';
  const T = (en, a) => (ar() && a ? a : en);

  /* Arabic-Indic (٠-٩) and Eastern Arabic (۰-۹) digits, as typed by a Saudi
     keyboard. Every numeric field runs input through this before it validates,
     because a rate of ٣٢٠٠ is a rate of 3200 and refusing it is the product
     telling somebody their own numerals are wrong. */
  const AR_DIGITS = /[٠-٩۰-۹]/g;
  F.toLatinDigits = (s) => String(s == null ? '' : s).replace(AR_DIGITS, (d) => {
    const c = d.charCodeAt(0);
    return String(c >= 0x06F0 ? c - 0x06F0 : c - 0x0660);
  });
  /* The other direction, for anything shown back rather than stored. */
  F.toArabicDigits = (s) => String(s == null ? '' : s).replace(/[0-9]/g, (d) => String.fromCharCode(0x0660 + Number(d)));
  F.num = (s) => F.toLatinDigits(s).replace(/[^\d]/g, '');

  /* ---------------------------------------------------------------- errors
     One mechanism for every field: the message lives under its own input and
     is pointed at by aria-describedby, so a screen reader reaches it from the
     field rather than from a summary somewhere above. */
  F.setError = (root, name, message) => {
    const wrap = root.querySelector(`[data-field="${name}"]`);
    if (!wrap) return;
    const el = wrap.querySelector('[data-err]');
    const input = wrap.querySelector('input, select, textarea, [role="combobox"]');
    wrap.classList.toggle('fx--bad', !!message);
    if (el) { el.textContent = message || ''; el.hidden = !message; }
    if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
  };
  F.clearErrors = (root) => root.querySelectorAll('[data-field]').forEach((w) => {
    w.classList.remove('fx--bad');
    const e = w.querySelector('[data-err]'); if (e) { e.textContent = ''; e.hidden = true; }
    const i = w.querySelector('input, select, textarea, [role="combobox"]');
    if (i) i.setAttribute('aria-invalid', 'false');
  });
  /* The first bad field is where the cursor goes. A summary that lists four
     problems and leaves you to find them is a list, not help. */
  F.focusFirstError = (root) => {
    const bad = root.querySelector('.fx--bad input, .fx--bad select, .fx--bad textarea, .fx--bad [role="combobox"]');
    if (bad) { bad.focus({ preventScroll: false }); return true; }
    return false;
  };

  /* ------------------------------------------------------------- the shell
     Every field is this: a label, the control, a hint, an error. */
  function shell(name, label, control, opts) {
    const o = opts || {};
    const id = `f-${name}`;
    return `
      <div class="fx" data-field="${esc(name)}">
        <label class="fx__lab" for="${esc(id)}">${esc(label)}${o.optional ? `<span class="fx__opt">${esc(T('optional', 'اختياري'))}</span>` : ''}</label>
        ${control}
        ${o.hint ? `<p class="fx__hint" id="${esc(id)}-hint">${esc(o.hint)}</p>` : ''}
        <p class="fx__err" id="${esc(id)}-err" data-err role="alert" hidden></p>
      </div>`;
  }
  F.shell = shell;

  const described = (name, hint) => `aria-describedby="f-${name}-err${hint ? ` f-${name}-hint` : ''}"`;

  /* ---------------------------------------------------------------- text */
  F.text = (name, label, opts) => {
    const o = opts || {};
    return shell(name, label, `<input class="fx__in" id="f-${esc(name)}" type="${esc(o.type || 'text')}"
      ${o.autocomplete ? `autocomplete="${esc(o.autocomplete)}"` : ''}
      ${o.dir ? `dir="${esc(o.dir)}"` : 'dir="auto"'}
      ${o.lang ? `lang="${esc(o.lang)}"` : ''}
      ${o.maxlength ? `maxlength="${esc(o.maxlength)}"` : ''}
      ${o.placeholder ? `placeholder="${esc(o.placeholder)}"` : ''}
      value="${esc(o.value || '')}" ${described(name, o.hint)}>`, o);
  };

  /* --------------------------------------------------------------- email
     With the typo check the review asked for. It never blocks: a suggestion
     is offered as a button and the typed address still submits, because the
     list below will always be missing somebody's perfectly good domain. */
  const DOMAINS = ['gmail.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'yahoo.com', 'live.com', 'me.com', 'proton.me'];
  F.emailTypo = (value) => {
    const at = String(value || '').lastIndexOf('@');
    if (at < 1) return null;
    const dom = value.slice(at + 1).toLowerCase();
    if (!dom || DOMAINS.includes(dom)) return null;
    /* One edit away: a transposition, a missing letter, an extra one. Beyond
       that it is a different domain, not a typo. */
    const near = DOMAINS.find((d) => {
      if (Math.abs(d.length - dom.length) > 1) return false;
      let i = 0, j = 0, slips = 0;
      while (i < d.length && j < dom.length) {
        if (d[i] === dom[j]) { i++; j++; continue; }
        if (++slips > 1) return false;
        if (d.length > dom.length) i++;
        else if (d.length < dom.length) j++;
        else { i++; j++; }
      }
      return slips + (d.length - i) + (dom.length - j) <= 1;
    });
    return near ? value.slice(0, at + 1) + near : null;
  };
  F.email = (name, label, opts) => {
    const o = Object.assign({ type: 'email', dir: 'ltr', autocomplete: 'email', maxlength: 160 }, opts || {});
    return shell(name, label, `<input class="fx__in" id="f-${esc(name)}" type="email" inputmode="email"
      autocomplete="email" dir="ltr" maxlength="160" value="${esc(o.value || '')}" ${described(name, o.hint)}>
      <p class="fx__typo" data-typo hidden></p>`, o);
  };
  F.wireEmail = (root, name) => {
    const wrap = root.querySelector(`[data-field="${name}"]`);
    if (!wrap) return;
    const input = wrap.querySelector('input');
    const tip = wrap.querySelector('[data-typo]');
    const check = () => {
      const s = F.emailTypo(input.value.trim());
      tip.hidden = !s;
      if (s) tip.innerHTML = `${esc(T('Did you mean', 'تقصد'))} <button type="button" class="fx__typo-btn" data-use="${esc(s)}">${esc(s)}</button>?`;
    };
    input.addEventListener('blur', check);
    tip.addEventListener('click', (e) => {
      const b = e.target.closest('[data-use]');
      if (!b) return;
      input.value = b.dataset.use;
      tip.hidden = true;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };

  /* ----------------------------------------------------------------- OTP
     Six boxes, because that is how a code is read off a phone: in pairs, with
     your thumb. One field with maxlength 6 loses that, and loses the place
     you are at when you mistype the third digit.

     Paste fills all six — people paste the whole code, every time — and a
     full set submits itself, because there is nothing else to decide. */
  /* How many digits the code has.
     ----------------------------------------------------------------------
     Not a constant, because the box count is not this file's decision — the
     Supabase project's `otp_length` is, and the two disagreeing means either
     a code that will not fit or boxes that can never be filled. Everything
     sends six today — the local stack and klaket-staging both — but this stays
     read from config, and the copy stays written around the number rather than
     saying "6-digit" in both languages. That is what made the eight-digit
     period survivable without touching any copy, and the lesson is cheap to
     keep. */
  F.otpLength = () => {
    const n = Number((window.MPH_CONFIG || {}).otpLength);
    return Number.isInteger(n) && n >= 4 && n <= 10 ? n : 6;
  };

  F.otp = (name, label, opts) => {
    const o = opts || {};
    const n = F.otpLength();
    const boxes = Array.from({ length: n }, (_, i) =>
      `<input class="fx__otp" type="text" inputmode="numeric" maxlength="1" data-otp="${i}"
         aria-label="${esc(T('Digit', 'رقم'))} ${i + 1}" ${i === 0 ? 'autocomplete="one-time-code"' : ''}>`).join('');
    return shell(name, label, `<div class="fx__otps" id="f-${esc(name)}" dir="ltr" ${described(name, o.hint)}>${boxes}</div>`, o);
  };
  F.wireOtp = (root, name, onFull) => {
    const wrap = root.querySelector(`[data-field="${name}"]`);
    if (!wrap) return;
    const boxes = [...wrap.querySelectorAll('[data-otp]')];
    const read = () => boxes.map((b) => b.value).join('');
    const n = boxes.length;
    const fill = (digits) => {
      boxes.forEach((b, i) => { b.value = digits[i] || ''; });
      const next = boxes[Math.min(digits.length, n - 1)];
      if (next) next.focus();
      if (digits.length >= n && onFull) onFull(read());
    };
    boxes.forEach((b, i) => {
      b.addEventListener('input', () => {
        b.value = F.num(b.value).slice(0, 1);
        if (b.value && boxes[i + 1]) boxes[i + 1].focus();
        if (read().length === n && onFull) onFull(read());
      });
      /* Backspace in an empty box steps back and clears, which is what the
         finger expects: the alternative is a cursor stuck in a box that is
         already empty. */
      b.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !b.value && boxes[i - 1]) {
          e.preventDefault(); boxes[i - 1].value = ''; boxes[i - 1].focus();
        }
        if (e.key === 'ArrowLeft' && boxes[i - 1]) boxes[i - 1].focus();
        if (e.key === 'ArrowRight' && boxes[i + 1]) boxes[i + 1].focus();
      });
      b.addEventListener('paste', (e) => {
        const t = (e.clipboardData || window.clipboardData).getData('text');
        const d = F.num(t).slice(0, n);
        if (!d) return;
        e.preventDefault();
        fill(d);
      });
    });
    return { value: read, focus: () => boxes[0] && boxes[0].focus(), clear: () => fill('') };
  };

  /* -------------------------------------------------------------- mobile
     A fixed +966 chip rather than a country dropdown: Klaket serves Saudi
     production, the dropdown's first option was always going to be the
     answer, and a chip cannot be set wrong by a stray scroll.

     Stored E.164, shown 5X XXX XXXX. A leading zero is dropped on the way in
     because half of everybody writes 05, and that half is not mistaken. */
  F.mobile = (name, label, opts) => {
    const o = opts || {};
    return shell(name, label, `
      <div class="fx__phone">
        <span class="fx__cc" aria-hidden="true">+966</span>
        <input class="fx__in fx__in--cc" id="f-${esc(name)}" type="tel" inputmode="numeric"
               autocomplete="tel-national" dir="ltr" placeholder="5X XXX XXXX"
               value="${esc(F.phoneDisplay(o.value) || '')}" ${described(name, o.hint)}>
      </div>`, o);
  };
  /* 512345678 -> "51 234 5678"; anything unparseable comes back as typed. */
  F.phoneDisplay = (v) => {
    const d = F.num(String(v || '').replace(/^\+?966/, '')).replace(/^0+/, '').slice(0, 9);
    return d.replace(/^(\d{2})(\d{0,3})(\d{0,4}).*$/, (m, a, b, c) => [a, b, c].filter(Boolean).join(' '));
  };
  F.phoneE164 = (v) => {
    const d = F.num(String(v || '').replace(/^\+?966/, '')).replace(/^0+/, '').slice(0, 9);
    return /^5\d{8}$/.test(d) ? `+966${d}` : null;
  };
  F.wireMobile = (root, name) => {
    const input = root.querySelector(`[data-field="${name}"] input`);
    if (!input) return;
    input.addEventListener('input', () => {
      const start = input.selectionStart === input.value.length;
      input.value = F.phoneDisplay(input.value);
      if (start) input.setSelectionRange(input.value.length, input.value.length);
    });
  };

  window.KLFIELDS = F;
})();

/* ---------------------------------------------------------------------------
   Part two: the fields that carry a list behind them. Separate IIFE so the
   first half stays readable; same object, same contract.
   --------------------------------------------------------------------------- */
(function () {
  const F = window.KLFIELDS;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ar = () => document.documentElement.lang === 'ar';
  const T = (en, a) => (ar() && a ? a : en);

  /* ---------------------------------------------------------------- cities
     The review asked for a city id. There is no cities table: `city` is text
     on talent_profiles and on orgs, it carries an index, and three marketplace
     search functions return it. Introducing an id would mean migrating all of
     that on a live project, which is a bigger and riskier change than the
     problem — the problem is that the field was free text, so "Riyadh",
     "riyadh" and "الرياض" were three different cities to a search.

     So the picker is closed over a canonical list and stores the canonical
     English name, which is exactly what the column, the index and the search
     already hold. Same outcome for search, no migration. "Other" keeps the
     escape hatch, because this list will be missing somewhere. */
  F.CITIES = [
    ['Riyadh', 'الرياض'], ['Jeddah', 'جدة'], ['Makkah', 'مكة المكرمة'], ['Madinah', 'المدينة المنورة'],
    ['Dammam', 'الدمام'], ['Khobar', 'الخبر'], ['Dhahran', 'الظهران'], ['Al Ahsa', 'الأحساء'],
    ['Qatif', 'القطيف'], ['Jubail', 'الجبيل'], ['Yanbu', 'ينبع'], ['Taif', 'الطائف'],
    ['Abha', 'أبها'], ['Khamis Mushait', 'خميس مشيط'], ['Najran', 'نجران'], ['Jazan', 'جازان'],
    ['Tabuk', 'تبوك'], ['Hail', 'حائل'], ['Buraidah', 'بريدة'], ['Unaizah', 'عنيزة'],
    ['Sakaka', 'سكاكا'], ['Arar', 'عرعر'], ['AlUla', 'العلا'], ['NEOM', 'نيوم'],
    ['Diriyah', 'الدرعية'], ['Qiddiya', 'القدية'], ['Red Sea', 'البحر الأحمر'],
  ];
  const cityLabel = (en) => {
    const hit = F.CITIES.find((c) => c[0] === en);
    return hit ? (ar() ? hit[1] : hit[0]) : en;
  };
  F.cityLabel = cityLabel;

  /* A combobox rather than a <select>: twenty-seven cities is past the point
     where scrolling beats typing, and it has to match on both scripts — a
     crew member typing "جد" and one typing "jed" are looking for the same
     place. */
  F.city = (name, label, opts) => {
    const o = opts || {};
    return F.shell(name, label, `
      <div class="fx__combo" data-combo>
        <input class="fx__in" id="f-${esc(name)}" type="text" role="combobox" dir="auto"
               autocomplete="off" aria-expanded="false" aria-autocomplete="list"
               aria-controls="f-${esc(name)}-list" placeholder="${esc(T('Start typing…', 'ابدأ بالكتابة…'))}"
               value="${esc(o.value ? cityLabel(o.value) : '')}"
               aria-describedby="f-${esc(name)}-err${o.hint ? ` f-${esc(name)}-hint` : ''}">
        <input type="hidden" data-value value="${esc(o.value || '')}">
        <ul class="fx__list" id="f-${esc(name)}-list" role="listbox" hidden></ul>
      </div>`, o);
  };
  F.wireCity = (root, name) => {
    const wrap = root.querySelector(`[data-field="${name}"] [data-combo]`);
    if (!wrap) return;
    const input = wrap.querySelector('[role="combobox"]');
    const hidden = wrap.querySelector('[data-value]');
    const list = wrap.querySelector('[role="listbox"]');
    let open = false;

    const options = (q) => {
      const needle = String(q || '').trim().toLowerCase();
      const hits = F.CITIES.filter(([en, a]) => !needle || en.toLowerCase().includes(needle) || a.includes(needle));
      /* Other last and always, so somebody shooting in a town this list has
         never heard of is never stuck. */
      return hits.concat([['__other', T('Other', 'أخرى')]]);
    };
    const draw = (q) => {
      const items = options(q);
      list.innerHTML = items.map(([val, lab], i) =>
        `<li role="option" id="f-${esc(name)}-o${i}" data-val="${esc(val)}" ${val === hidden.value ? 'aria-selected="true"' : ''}>${esc(val === '__other' ? lab : cityLabel(val))}</li>`).join('');
      list.hidden = !items.length;
      input.setAttribute('aria-expanded', String(!!items.length));
      open = !!items.length;
    };
    const choose = (val, lab) => {
      if (val === '__other') {
        /* Other hands the typing back: the box becomes free text and the
           stored value follows whatever is in it. */
        hidden.value = input.value.trim();
        wrap.dataset.other = '1';
      } else {
        hidden.value = val;
        input.value = lab;
        delete wrap.dataset.other;
      }
      list.hidden = true; open = false;
      input.setAttribute('aria-expanded', 'false');
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    input.addEventListener('focus', () => draw(''));
    input.addEventListener('input', () => {
      if (wrap.dataset.other) { hidden.value = input.value.trim(); return; }
      hidden.value = '';
      draw(input.value);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { list.hidden = true; open = false; return; }
      if (!open) return;
      const opts = [...list.querySelectorAll('[role="option"]')];
      const at = opts.findIndex((o) => o.classList.contains('is-on'));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = e.key === 'ArrowDown' ? Math.min(at + 1, opts.length - 1) : Math.max(at - 1, 0);
        opts.forEach((o, i) => o.classList.toggle('is-on', i === next));
        if (opts[next]) input.setAttribute('aria-activedescendant', opts[next].id);
      }
      if (e.key === 'Enter' && opts[at]) { e.preventDefault(); choose(opts[at].dataset.val, opts[at].textContent); }
    });
    list.addEventListener('mousedown', (e) => {
      const li = e.target.closest('[role="option"]');
      if (!li) return;
      e.preventDefault();
      choose(li.dataset.val, li.textContent);
    });
    document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) { list.hidden = true; open = false; } });
  };
  F.cityValue = (root, name) => {
    const h = root.querySelector(`[data-field="${name}"] [data-value]`);
    return h ? h.value.trim() : '';
  };

  /* ------------------------------------------------------------- day rate
     The suffix sits inside the field because "2500" and "2500 a day" are
     different claims and the second one is the one being made. Blank is not
     an empty field to be nagged about: it means rate on request, which is a
     real answer and a common one. */
  F.rate = (name, label, opts) => {
    const o = opts || {};
    const unit = o.unit === 'hour' ? T('SAR / hour', 'ريال / ساعة') : T('SAR / day', 'ريال / يوم');
    return F.shell(name, label, `
      <div class="fx__rate">
        <input class="fx__in fx__in--rate" id="f-${esc(name)}" type="text" inputmode="numeric" dir="ltr"
               placeholder="${esc(T('Rate on request', 'السعر عند الطلب'))}"
               value="${esc(o.value ? F.group(o.value) : '')}"
               aria-describedby="f-${esc(name)}-err${o.hint ? ` f-${esc(name)}-hint` : ''}">
        <span class="fx__unit" aria-hidden="true">${esc(unit)}</span>
      </div>
      <label class="fx__check fx__check--inline">
        <input type="checkbox" data-show-rate ${o.show ? 'checked' : ''}>
        <span>${esc(T('Show it on my profile', 'اعرضه في ملفي'))}</span>
      </label>`, o);
  };
  F.group = (n) => String(F.num(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  F.wireRate = (root, name) => {
    const input = root.querySelector(`[data-field="${name}"] input[type="text"]`);
    if (!input) return;
    input.addEventListener('input', () => {
      const end = input.selectionStart === input.value.length;
      input.value = input.value.trim() ? F.group(input.value) : '';
      if (end) input.setSelectionRange(input.value.length, input.value.length);
    });
  };
  F.rateValue = (root, name) => {
    const input = root.querySelector(`[data-field="${name}"] input[type="text"]`);
    const n = input ? Number(F.num(input.value)) : 0;
    return Number.isFinite(n) && n > 0 ? n : null;      // blank = on request
  };
  F.rateShown = (root, name) => {
    const c = root.querySelector(`[data-field="${name}"] [data-show-rate]`);
    return !!(c && c.checked);
  };

  /* -------------------------------------------------------------- consent
     Required, and recorded. A passive line saying that carrying on means
     agreeing is not consent under the PDPL — it is a notice. The date and the
     version are stored with the profile so there is an answer to "what did
     they agree to, and when". */
  F.consent = (name, opts) => {
    const o = opts || {};
    return `
      <div class="fx" data-field="${esc(name)}">
        <label class="fx__check">
          <input type="checkbox" id="f-${esc(name)}" ${o.checked ? 'checked' : ''}
                 aria-describedby="f-${esc(name)}-err">
          <span>${o.labelHtml || esc(T('I agree to Klaket’s Terms and Privacy policy', 'أوافق على شروط كلاكيت وسياسة الخصوصية'))}</span>
        </label>
        <p class="fx__err" id="f-${esc(name)}-err" data-err role="alert" hidden></p>
      </div>`;
  };
  F.consentGiven = (root, name) => {
    const c = root.querySelector(`[data-field="${name}"] input[type="checkbox"]`);
    return !!(c && c.checked);
  };

  /* ------------------------------------------------------- step tracker
     The connected tracker from the approved prototype: dots on one track,
     filled up to where you are, done steps ticked and clickable, the current
     one ringed and named, later ones muted and inert. Under 620px the labels
     go and a line says "Step 2 of 4 · Your roles" instead, because five words
     under a dot is four words too many on a phone.

     Confirm is never a step you can click back to: the code it sent has been
     spent, and going back would ask for one that no longer works. */
  F.steps = (names, n, opts) => {
    const o = opts || {};
    const items = names.map((lab, i) => {
      const k = i + 1;
      const cls = k < n ? 'done' : k === n ? 'cur' : '';
      const dot = `<span class="stp__dot">${k < n ? '✓' : (ar() ? F.toArabicDigits(k) : k)}</span><span class="stp__lab">${esc(lab)}</span>`;
      const back = k < n && !(o.noBack || []).includes(i);
      return `<li class="${cls}" ${k === n ? 'aria-current="step"' : ''}>${
        back ? `<button type="button" class="stp__back" data-step-to="${i}" aria-label="${esc(T('Back to', 'الرجوع إلى'))} ${esc(lab)}">${dot}</button>` : dot
      }</li>`;
    }).join('');
    const of = ar()
      ? `الخطوة ${F.toArabicDigits(n)} من ${F.toArabicDigits(names.length)}`
      : `Step ${n} of ${names.length}`;
    return `<ol class="stp" aria-label="${esc(T('Sign-up progress', 'تقدّم التسجيل'))}">${items}</ol>
      <p class="stp__sm">${esc(of)} · <b>${esc(names[n - 1] || '')}</b></p>`;
  };

  /* ---------------------------------------------------------------- focus
     M1: a new step opened wherever the last one was scrolled to, which on the
     calendar step meant opening at the bottom of December. Each step now puts
     its own title at the top and takes focus, so a screen reader is told the
     step changed rather than left where it was. */
  F.enterStep = (root) => {
    const h = root.querySelector('h1, h2, [data-step-title]');
    if (!h) return;
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
    try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); }
    const top = h.getBoundingClientRect().top + window.scrollY - 96;
    const reduced = window.KL && window.KL.reduced;
    window.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' });
  };
})();

/* ---------------------------------------------------------------------------
   Part three: the two that carry their own state — a password with something
   to say about it, and a calendar you can drag across.
   --------------------------------------------------------------------------- */
(function () {
  const F = window.KLFIELDS;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ar = () => document.documentElement.lang === 'ar';
  const T = (en, a) => (ar() && a ? a : en);

  /* ------------------------------------------------------------- password
     Optional, and said so on the field: the account already exists by this
     point — the code made it — so a password is a second way back in, not the
     way in. Somebody who skips it signs in with a code every time, which is
     a real choice and for a lot of people the better one.

     The bar measures length and variety and nothing else. A meter that
     refuses "correct horse battery staple" for having no punctuation is
     theatre, so this one only ever encourages. */
  F.password = (name, label, opts) => {
    const o = opts || {};
    return F.shell(name, label, `
      <div class="fx__pass">
        <input class="fx__in" id="f-${esc(name)}" type="password" dir="ltr"
               autocomplete="new-password" minlength="8"
               aria-describedby="f-${esc(name)}-err${o.hint ? ` f-${esc(name)}-hint` : ''}">
        <button type="button" class="fx__eye" data-eye aria-label="${esc(T('Show password', 'أظهر كلمة المرور'))}" aria-pressed="false">${esc(T('Show', 'أظهر'))}</button>
      </div>
      <div class="fx__bar" data-bar hidden><i></i><span data-bar-text></span></div>`, Object.assign({ optional: true }, o));
  };
  F.passwordStrength = (v) => {
    const s = String(v || '');
    if (!s) return 0;
    let score = Math.min(3, Math.floor(s.length / 6));          // 8, 12, 18+
    const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(s)).length;
    score += kinds >= 3 ? 1 : 0;
    return Math.max(1, Math.min(4, score));
  };
  F.wirePassword = (root, name) => {
    const wrap = root.querySelector(`[data-field="${name}"]`);
    if (!wrap) return;
    const input = wrap.querySelector('input');
    const eye = wrap.querySelector('[data-eye]');
    const bar = wrap.querySelector('[data-bar]');
    const fill = bar && bar.querySelector('i');
    const text = bar && bar.querySelector('[data-bar-text]');
    const WORDS = [
      ['', ''],
      [T('Too short', 'قصيرة'), 'is-1'],
      [T('Okay', 'مقبولة'), 'is-2'],
      [T('Good', 'جيدة'), 'is-3'],
      [T('Strong', 'قوية'), 'is-4'],
    ];
    input.addEventListener('input', () => {
      const n = F.passwordStrength(input.value);
      bar.hidden = !input.value;
      if (!input.value) return;
      bar.className = `fx__bar ${WORDS[n][1]}`;
      if (fill) fill.style.width = `${n * 25}%`;
      if (text) text.textContent = WORDS[n][0];
    });
    eye.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      eye.setAttribute('aria-pressed', String(show));
      eye.textContent = show ? T('Hide', 'إخفاء') : T('Show', 'أظهر');
      input.focus();
    });
  };

  /* -------------------------------------------------------------- calendar
     Two months, because a shoot booked three weeks out is invisible on one,
     and the old one showed December with no way to reach January.

     Sunday first: the Saudi working week starts on Sunday, and a grid that
     starts on Monday puts the weekend in the middle of the row.

     A range is a drag, or a shift-click on the far end — both, because one of
     them is a mouse habit and the other is how anybody does it on a phone
     after the drag turns into a scroll. */
  const DAY_MS = 86400000;
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  F.calendar = (name, opts) => {
    const o = opts || {};
    return `<div class="cal" data-cal="${esc(name)}" data-anchor="${esc(o.anchor || '')}"></div>`;
  };

  F.wireCalendar = (root, name, state) => {
    const box = root.querySelector(`[data-cal="${name}"]`);
    if (!box) return null;
    const busy = new Set(state && state.busy ? state.busy : []);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let first = new Date(today.getFullYear(), today.getMonth(), 1);
    let anchor = null;      // the other end of a shift-click range
    let dragging = false, dragFrom = null, dragAdd = true;

    const monthName = (d) => d.toLocaleDateString(ar() ? 'ar-SA' : 'en-GB', { month: 'long', year: 'numeric' });
    /* Sunday first. toLocaleDateString on a known Sunday gives the short name
       in whatever language is on, so there is no second list to keep in step. */
    const dayNames = () => Array.from({ length: 7 }, (_, i) =>
      new Date(2024, 0, 7 + i).toLocaleDateString(ar() ? 'ar-SA' : 'en-GB', { weekday: 'short' }));

    function month(d) {
      const y = d.getFullYear(), m = d.getMonth();
      const lead = new Date(y, m, 1).getDay();            // 0 = Sunday, already what we want
      const days = new Date(y, m + 1, 0).getDate();
      const cells = [];
      for (let i = 0; i < lead; i++) cells.push('<i class="cal__pad"></i>');
      for (let n = 1; n <= days; n++) {
        const date = new Date(y, m, n);
        const key = iso(date);
        const past = date < today;
        const on = busy.has(key);
        const label = `${date.toLocaleDateString(ar() ? 'ar-SA' : 'en-GB', { day: 'numeric', month: 'long' })}, ${on ? T('busy', 'مشغول') : T('free', 'فاضي')}`;
        cells.push(`<button type="button" class="cal__d${on ? ' is-on' : ''}${past ? ' is-past' : ''}"
          data-d="${key}" ${past ? 'disabled' : ''} aria-pressed="${on}" aria-label="${esc(label)}">${ar() ? F.toArabicDigits(n) : n}</button>`);
      }
      return `<div class="cal__m">
        <p class="cal__name">${esc(monthName(d))}</p>
        <div class="cal__dow">${dayNames().map((x) => `<span>${esc(x)}</span>`).join('')}</div>
        <div class="cal__grid">${cells.join('')}</div>
      </div>`;
    }

    function draw() {
      const second = new Date(first.getFullYear(), first.getMonth() + 1, 1);
      const canBack = first > new Date(today.getFullYear(), today.getMonth(), 1);
      box.innerHTML = `
        <div class="cal__head">
          <button type="button" class="cal__nav" data-cal-back ${canBack ? '' : 'disabled'}
                  aria-label="${esc(T('Previous month', 'الشهر السابق'))}">${ar() ? '›' : '‹'}</button>
          <button type="button" class="cal__nav" data-cal-next
                  aria-label="${esc(T('Next month', 'الشهر التالي'))}">${ar() ? '‹' : '›'}</button>
        </div>
        <div class="cal__ms">${month(first)}${month(second)}</div>
        <p class="cal__hint">${esc(T('Tap the days you are not free. Drag, or shift-click, for a run of days.', 'اضغط الأيام اللي أنت مشغول فيها. اسحب أو اضغط shift لمدى كامل.'))}</p>`;
    }

    const apply = (from, to, add) => {
      const a = new Date(from), b = new Date(to);
      const [s, e] = a <= b ? [a, b] : [b, a];
      for (let d = new Date(s); d <= e; d = new Date(d.getTime() + DAY_MS)) {
        if (d < today) continue;
        if (add) busy.add(iso(d)); else busy.delete(iso(d));
      }
    };
    const commit = () => {
      if (state) state.busy = [...busy].sort();
      box.dispatchEvent(new CustomEvent('cal:change', { bubbles: true, detail: { busy: [...busy].sort() } }));
    };

    box.addEventListener('click', (e) => {
      if (e.target.closest('[data-cal-back]')) { first = new Date(first.getFullYear(), first.getMonth() - 1, 1); return draw(); }
      if (e.target.closest('[data-cal-next]')) { first = new Date(first.getFullYear(), first.getMonth() + 1, 1); return draw(); }
      const d = e.target.closest('[data-d]');
      if (!d || d.disabled) return;
      const key = d.dataset.d;
      if (e.shiftKey && anchor) apply(anchor, key, !busy.has(anchor) ? false : true);
      else { busy.has(key) ? busy.delete(key) : busy.add(key); anchor = key; }
      commit(); draw();
    });
    /* Drag: pointer events so it works with a finger as well as a mouse. */
    box.addEventListener('pointerdown', (e) => {
      const d = e.target.closest('[data-d]');
      if (!d || d.disabled) return;
      dragging = true; dragFrom = d.dataset.d; dragAdd = !busy.has(dragFrom);
    });
    box.addEventListener('pointerover', (e) => {
      if (!dragging) return;
      const d = e.target.closest('[data-d]');
      if (!d || d.disabled) return;
      apply(dragFrom, d.dataset.d, dragAdd);
      commit(); draw();
    });
    addEventListener('pointerup', () => { if (dragging) { dragging = false; anchor = dragFrom; } });

    draw();
    return { value: () => [...busy].sort(), redraw: draw };
  };
})();
