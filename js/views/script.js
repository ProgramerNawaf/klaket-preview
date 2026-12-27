/* Script: the production's script versions (pasted text, PDF or Word, or written by the Script Agent from the idea the
   client chose), a scene-by-scene reading view once the AI breakdown has run, and the way into the breakdown.
   Each version is approved by the client (by email, or recorded on their behalf by an owner or producer through
   MPH.approve); an approved version is locked and the Treatment Agent writes the treatment deck from it.
   Clients get a read-only view of the latest version shared with them.
   Also defines MPH.scriptKit (text helpers shared with the breakdown view, which loads after this file). */
(function () {
  const { esc } = MPH;

  /* ------------------------------------------------------------ shared text helpers */
  const AR_CHAR = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
  const LATIN_CHAR = /[A-Za-zÀ-ɏ]/;
  const LANG = { ar: 'Arabic', en: 'English', 'ar+en': 'Arabic + English' };
  const norm = (t) => String(t ?? '').replace(/\r\n?/g, '\n');
  const words = (t) => (String(t || '').match(/\S+/g) || []).length;
  const firstStrong = (s) => {
    for (const ch of s) { if (AR_CHAR.test(ch)) return 'ar'; if (LATIN_CHAR.test(ch)) return 'lat'; }
    return null;
  };
  const langGuess = (t) => {
    let a = 0, l = 0;
    for (const ch of String(t || '').slice(0, 40000)) { if (AR_CHAR.test(ch)) a++; else if (LATIN_CHAR.test(ch)) l++; }
    if (!a && !l) return null;
    const r = a / (a + l);
    return r > 0.85 ? 'ar' : r < 0.03 ? 'en' : 'ar+en';
  };

  /* one display line: Arabic-first lines read right to left, everything else follows its own first strong letter */
  const lineDiv = (raw, html) => {
    const ar = firstStrong(raw) === 'ar';
    return `<div class="sc-ln${ar ? ' ar' : ''}" dir="${ar ? 'rtl' : 'auto'}">${html || '<br>'}</div>`;
  };

  /* ------------------------------------------------------------ screenplay elements
     What kind of line is this? Every screenplay line is one of eight elements, and knowing which one lets the
     editor indent it, the preview format it and the navigator find the scenes. The rules read Arabic and English,
     because a Klaket script is usually both — often in the same scene.

     Only two elements can be told apart by what came before them rather than by what they say: a line under a
     character cue is dialogue, not action, and a line under a parenthetical is dialogue too. So the classifier
     takes the previous element, and parse() walks the script in order. */
  const EL = ['scene', 'action', 'character', 'dialogue', 'parenthetical', 'transition', 'shot', 'montage'];

  const AR_IE = '(?:داخلي|خارجي|د\\.|خ\\.)';
  /* Arabic scripts number their scenes with Arabic-Indic digits (٠١٢…), and Persian-style ones with ۰۱۲.
     \\d matches neither, so a scene numbered ١. read as plain action. */
  const DIGIT = '[0-9\\u0660-\\u0669\\u06F0-\\u06F9]';
  const RE = {
    /* "INT. KITCHEN - NIGHT", "EXT/INT", "د. المطبخ - ليل", and the scene number a numbered script carries in
       front of it — written "#3", "3." or "3)" depending on who typed it. Missing that number was enough to make
       a heading read as a character cue, because a short line in capitals is exactly what a cue looks like. */
    scene: new RegExp('^\\s*(?:#?\\s*' + DIGIT + '+\\s*[.)\\-]?\\s+)?(?:(?:INT|EXT|I\\s*/\\s*E|INT\\s*/\\s*EXT|EXT\\s*/\\s*INT)\\.?\\s|' + AR_IE + '\\s*[.\\s])', 'i'),
    // "CUT TO:", "FADE IN:", "DISSOLVE TO:", "قطع إلى:", "مزج إلى"
    transition: /^\s*(?:CUT\s+TO|FADE\s+(?:IN|OUT|TO)|DISSOLVE\s+TO|SMASH\s+CUT|MATCH\s+CUT|قطع(?:\s+إلى)?|مزج(?:\s+إلى)?|اختفاء\s+تدريجي)\s*:?\s*$/i,
    // "CLOSE ON — her hands", "POV", "لقطة قريبة"
    shot: /^\s*(?:CLOSE\s+ON|CLOSE\s+UP|WIDE\s+ON|ANGLE\s+ON|INSERT|POV|TRACKING|AERIAL|لقطة\s|مشهد\s+قريب)\b/i,
    montage: /^\s*(?:END\s+)?(?:MONTAGE|SERIES\s+OF\s+SHOTS|مونتاج)\b/i,
    parenthetical: /^\s*[(（].*[)）]\s*$/,
    // a cue may carry (V.O.), (O.S.), (CONT'D) — in either language
    cueTail: /\s*[(（]\s*(?:V\.?O\.?|O\.?S\.?|O\.?C\.?|CONT'?D|صوت|خارج\s*الإطار|تكملة)\s*[)）]\s*$/i,
  };
  const isArabic = (t) => /[؀-ۿ]/.test(t);

  /* A character cue is the one element with no keyword of its own, so it is recognised by shape. In English it is
     the ALL-CAPS line above dialogue. Arabic has no capitals at all, so that test cannot work: there a cue is a
     short line that ends in a colon, which is how Arabic scripts mark who is speaking. Getting this wrong turns a
     speaker into an action line, so both tests are deliberately narrow and anything unsure falls through to action. */
  function isCharacter(line) {
    const t = line.replace(RE.cueTail, '').trim();
    if (!t || t.length > 40) return false;
    if (RE.scene.test(line) || RE.transition.test(line) || RE.shot.test(line) || RE.montage.test(line)) return false;
    if (/[.!?،؛]$/.test(t)) return false;                       // a sentence is not a cue
    if (isArabic(t)) return /[:：]\s*$/.test(line.trim());       // Arabic marks the speaker with a colon
    const letters = t.replace(/[^A-Za-z]/g, '');
    return letters.length > 0 && t === t.toUpperCase() && /^[A-Z0-9 .'’\-#&]+:?$/.test(t);
  }

  /* One line's element, given what the line before it was. */
  function classify(line, prev) {
    const t = String(line ?? '');
    if (!t.trim()) return 'blank';
    if (RE.scene.test(t)) return 'scene';
    if (RE.montage.test(t)) return 'montage';
    if (RE.transition.test(t)) return 'transition';
    if (RE.shot.test(t)) return 'shot';
    if (RE.parenthetical.test(t)) return (prev === 'character' || prev === 'dialogue') ? 'parenthetical' : 'action';
    if (prev === 'character' || prev === 'parenthetical') return 'dialogue';
    if (prev === 'dialogue') return isCharacter(t) ? 'character' : 'dialogue';
    return isCharacter(t) ? 'character' : 'action';
  }

  /* The whole script as elements, with scenes numbered the way the industry numbers them: in order, from one. */
  function parse(text) {
    const lines = norm(text).split('\n');
    const out = [];
    let prev = 'blank', scene = 0;
    for (const line of lines) {
      const type = classify(line, prev);
      if (type === 'scene') scene++;
      out.push({ type, text: line, scene: scene || null });
      // a blank line ends dialogue but does not change what came before it for the rest
      prev = type === 'blank' ? 'blank' : type;
    }
    return out;
  }

  /* The scenes, for the navigator: number, heading, where it is in the text, and who speaks in it. */
  function scenesOf(text) {
    const els = parse(text);
    const out = [];
    els.forEach((el, i) => {
      if (el.type === 'scene') {
        const h = splitHeading(el.text.replace(/^\s*#?\s*[0-9\u0660-\u0669\u06F0-\u06F9]+\s*[.)\-]?\s+/, ''));
        out.push({ n: el.scene, line: i, heading: el.text.trim(), ie: h.ie, set: h.set, time: h.time, tc: h.tc, cast: [] });
      } else if (el.type === 'character' && out.length) {
        const who = el.text.replace(RE.cueTail, '').replace(/[:：]\s*$/, '').trim();
        if (who && !out[out.length - 1].cast.includes(who)) out[out.length - 1].cast.push(who);
      }
    });
    return out;
  }

  /* ------------------------------------------------------------ checks
     What a script supervisor would circle on a read-through. Every check points at a line, because a note you
     cannot jump to is a note nobody acts on. Nothing here rewrites the script: these are opinions, and the writer
     decides. Severity is honest — "stop" is something that will mislead the crew, "look" is worth a glance. */
  const near = (a, b) => {
    // one typo apart: ABU FAHAD vs ABU FAHD. Cheap Levenshtein, capped, because cue names are short.
    if (a === b) return false;
    if (Math.abs(a.length - b.length) > 2) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
  };

  function checks(text) {
    const els = parse(text);
    const out = [];
    const add = (line, level, title, detail) => out.push({ line, level, title, detail });
    const body = els.filter((e) => e.type !== 'blank');
    if (!body.length) return out;

    // anything before the first scene heading has no place on a schedule
    const firstScene = els.findIndex((e) => e.type === 'scene');
    const firstReal = els.findIndex((e) => e.type !== 'blank');
    if (firstScene < 0) add(firstReal, 'stop', 'No scene headings', 'Nothing can be scheduled or broken down until the script has at least one heading like INT. KITCHEN - NIGHT.');
    else if (firstReal >= 0 && firstReal < firstScene) add(firstReal, 'look', 'Text before the first scene', 'These lines sit outside every scene, so the breakdown will not see them.');

    const cues = new Map();
    els.forEach((el, i) => {
      const nextReal = els.slice(i + 1).find((e) => e.type !== 'blank');
      if (el.type === 'character') {
        const who = el.text.replace(RE.cueTail, '').replace(/[:：]\s*$/, '').trim().toUpperCase();
        if (who) cues.set(who, (cues.get(who) || 0) + 1);
        if (!nextReal || !['dialogue', 'parenthetical'].includes(nextReal.type)) {
          add(i, 'stop', `${who || 'A character'} says nothing`, 'A character cue with no dialogue under it reads as an action line to everyone downstream.');
        }
      }
      if (el.type === 'scene') {
        const h = splitHeading(el.text.replace(/^\s*#?\s*[0-9٠-٩۰-۹]+\s*[.)\-]?\s+/, ''));
        if (!h.time) add(i, 'look', 'Scene has no time of day', 'Without DAY, NIGHT, DAWN or DUSK the stripboard cannot colour this scene or work out the shooting order.');
        if (!nextReal || nextReal.type === 'scene') add(i, 'stop', 'Empty scene', 'This heading has nothing under it.');
      }
      if (el.type === 'parenthetical' && !['character', 'parenthetical'].includes((els.slice(0, i).reverse().find((e) => e.type !== 'blank') || {}).type)) {
        add(i, 'look', 'Parenthetical on its own', 'A parenthetical belongs under a character cue; on its own it will read as action.');
      }
    });

    // two spellings of one name is the classic continuity bug: casting, the shot list and the call sheet all split
    const names = [...cues.keys()];
    const paired = new Set();
    names.forEach((a2) => names.forEach((b2) => {
      if (a2 >= b2 || paired.has(a2 + '|' + b2) || !near(a2, b2)) return;
      paired.add(a2 + '|' + b2);
      const at = els.findIndex((e) => e.type === 'character' && e.text.toUpperCase().includes(b2));
      add(at < 0 ? 0 : at, 'stop', `“${a2}” and “${b2}” look like one person`, 'Two spellings of a name split the cast list, the shot list and the call sheet. Pick one.');
    }));

    // a scene that runs very long is usually two scenes
    let sceneStart = -1, sceneLines = 0, sceneNo = 0;
    els.forEach((el, i) => {
      if (el.type === 'scene') {
        if (sceneStart >= 0 && sceneLines > 165) add(sceneStart, 'look', `Scene ${sceneNo} runs about ${Math.round(sceneLines / 55)} pages`, 'Long scenes are hard to schedule and usually hide a second scene inside them.');
        sceneStart = i; sceneLines = 0; sceneNo = el.scene;
      } else if (sceneStart >= 0) sceneLines++;
    });
    if (sceneStart >= 0 && sceneLines > 165) add(sceneStart, 'look', `Scene ${sceneNo} runs about ${Math.round(sceneLines / 55)} pages`, 'Long scenes are hard to schedule and usually hide a second scene inside them.');

    return out.sort((x, y) => x.line - y.line);
  }

  /* ------------------------------------------------------------ find and replace */
  function findAllIn(text, needle, { caseSensitive = false, whole = false } = {}) {
    const hits = [];
    if (!needle) return hits;
    const esc2 = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(whole ? `(?<![\\p{L}\\p{N}])${esc2}(?![\\p{L}\\p{N}])` : esc2, caseSensitive ? 'gu' : 'giu');
    let m;
    while ((m = re.exec(text))) { hits.push({ s: m.index, e: m.index + m[0].length }); if (m.index === re.lastIndex) re.lastIndex++; }
    return hits;
  }

  /* A page of screenplay is about 55 lines; producers price and schedule by the page, so the count is shown. */
  const pagesOf = (text) => Math.max(1, Math.ceil(norm(text).split('\n').length / 55));

  /* Render script text line by line, whitespace preserved. `marks` are non-overlapping highlight ranges
     [{ s, e, cls, ids, title }] on norm(text), sorted by s. Every slice of text is escaped. */
  function renderBody(text, marks = []) {
    const src = norm(text);
    const lines = src.split('\n');
    let off = 0, mi = 0, out = '';
    for (const line of lines) {
      const ls = off, le = off + line.length;
      let html = '', pos = ls;
      while (mi < marks.length && marks[mi].e <= ls) mi++;
      for (let k = mi; k < marks.length && marks[k].s < le; k++) {
        const m = marks[k];
        const s = Math.max(m.s, ls, pos), e = Math.min(m.e, le);
        if (e <= s) continue;
        if (s > pos) html += esc(src.slice(pos, s));
        html += `<span class="${m.cls}" data-ids="${esc(m.ids)}" title="${esc(m.title)}">${esc(src.slice(s, e))}</span>`;
        pos = e;
      }
      html += esc(src.slice(pos, le));
      out += lineDiv(line, html);
      off = le + 1;
    }
    return out;
  }

  /* where a quote occurs in the text: exact matches first, then ignoring case and whitespace differences */
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  function findAll(text, quote) {
    const q = norm(quote).trim();
    const hits = [];
    if (q.length < 2 || !text) return hits;
    let at = text.indexOf(q), guard = 0;
    while (at !== -1 && guard++ < 200) { hits.push([at, at + q.length]); at = text.indexOf(q, at + q.length); }
    if (hits.length) return hits;
    let re;
    try { re = new RegExp(q.split(/\s+/).map(escRe).join('\\s+'), 'gi'); } catch (e) { return hits; }
    let m;
    while ((m = re.exec(text)) && guard++ < 200) {
      if (!m[0].length) { re.lastIndex++; continue; }
      hits.push([m.index, m.index + m[0].length]);
    }
    return hits;
  }

  /* A scene heading sometimes trails a shot's timecode in parens, e.g. "(14–22s)" or "(0-9s)" — the Script
     Agent writes these. The timecode carries its own dash, so if it is left in place it gets mistaken for the
     " - time of day" separator below and the whole remainder (location AND time-of-day AND the timecode)
     collapses into one field. Pulling it off first, before any other split, fixes that for both languages. */
  const TC_RE = /\s*\(\s*[0-9.]+\s*[–—-]\s*[0-9.]+\s*s?\s*\)\s*$/i;
  const splitTimecode = (h) => {
    const t = String(h || '');
    const m = TC_RE.exec(t);
    return m ? { rest: t.slice(0, m.index), tc: m[0].trim() } : { rest: t, tc: '' };
  };

  /* "EXT. AT-TURAIF, DIRIYAH – GOLDEN HOUR" -> { ie: 'EXT', set: 'AT-TURAIF, DIRIYAH', time: 'GOLDEN HOUR' } */
  /* "INT. KITCHEN - NIGHT" and "خارجي. حافة العالم - غروب" both split into where we are, inside or out, and when.
     Arabic headings were falling through whole into `set`, so the navigator showed the entire line as the location
     and never knew the scene was an exterior. */
  const splitHeading = (h) => {
    const { rest, tc } = splitTimecode(h);
    const t = String(rest || '');
    const en = /^\s*(INT\.?\s*\/\s*EXT|EXT\.?\s*\/\s*INT|I\/E|INT|EXT)\.?\s*(.+?)(?:\s+[–—-]\s+([^–—-]+))?\s*$/i.exec(t);
    if (en) return { ie: en[1].toUpperCase(), set: en[2], time: en[3] || '', tc };
    const ar = /^\s*(داخلي\s*\/\s*خارجي|خارجي\s*\/\s*داخلي|داخلي|خارجي|د|خ)\s*[.\s]\s*(.+?)(?:\s*[–—-]\s*([^–—-]+))?\s*$/.exec(t);
    if (ar) {
      const word = ar[1].replace(/\s+/g, '');
      // reported in the same two letters the stripboard colours by, so Arabic and English scenes sort together
      const ie = /^(خارجي|خ)$/.test(word) ? 'EXT' : /^(داخلي|د)$/.test(word) ? 'INT' : 'INT/EXT';
      return { ie, set: ar[2], time: ar[3] || '', tc };
    }
    return { ie: '', set: t, time: '', tc };
  };
  const fileName = (path) => String(path || '').split('/').pop().replace(/^\d+_/, '');
  const size = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

  MPH.scriptKit = { norm, words, langGuess, renderBody, findAll, splitHeading, splitTimecode, fileName, LANG, EL, RE, classify, parse, scenesOf, pagesOf, isCharacter, checks, findAllIn };

  /* ------------------------------------------------------------ Word (.docx) conversion, loaded on demand */
  let mammothP = null;
  function loadMammoth() {
    if (window.mammoth) return Promise.resolve(window.mammoth);
    if (!mammothP) {
      mammothP = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/mammoth@1.12.3/mammoth.browser.min.js';
        s.async = true;
        s.onload = () => (window.mammoth ? resolve(window.mammoth) : reject(new Error('The Word converter didn’t load. Try again.')));
        s.onerror = () => { mammothP = null; s.remove(); reject(new Error('Couldn’t load the Word converter. Check your connection and try again.')); };
        document.head.appendChild(s);
      });
    }
    return mammothP;
  }

  /* ------------------------------------------------------------ add a script (first version or a new one) */
  const SRC = { text: 'Pasted text', pdf: 'PDF', docx: 'Word document' };
  const KINDS = { pdf: 'PDF', docx: 'Word document', txt: 'Text file', fountain: 'Fountain screenplay' };
  const PDF_MAX = 20 * 1048576;

  function formHtml(ctx, version, inModal = false) {
    const { ui } = ctx;
    return `
      <div class="sc-form stack" data-form>
        <div class="seg" role="tablist" aria-label="How to add the script">
          <button type="button" class="on" role="tab" aria-selected="true" data-src="paste">${ui.icon('clipboard-paste')}Paste text</button>
          <button type="button" role="tab" aria-selected="false" data-src="file">${ui.icon('upload')}Upload a file</button>
        </div>
        <div class="stack tight" data-pane="paste">
          <textarea class="textarea sc-paste" dir="auto" spellcheck="false" aria-label="Script text" placeholder="Paste the script here: Arabic, English or both. Screenplay format and two-column AV scripts (VIDEO | AUDIO) both work."></textarea>
          <span class="tiny faint" data-count>Nothing pasted yet</span>
        </div>
        <div class="stack tight" data-pane="file" hidden>
          <label class="dropzone" data-drop>
            ${ui.icon('file-up')}
            <span class="strong">Drop the script here, or click to choose a file</span>
            <span class="small">PDF, Word (.docx), .txt or .fountain</span>
            <input type="file" data-file-input hidden accept=".pdf,.docx,.txt,.fountain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain">
          </label>
          <div class="stack tight" data-chosen hidden></div>
        </div>
        <div class="field"><label for="sc-note-${version}">Version note (optional)</label>
          <input class="input" id="sc-note-${version}" data-note dir="auto" maxlength="160" placeholder="e.g. Client round 2: new end line"></div>
        <div data-err hidden></div>
        ${inModal ? '' : `<div class="row"><button type="button" class="btn btn-primary" data-save>${ui.icon('save')}Save as script v${version}</button></div>`}
      </div>`;
  }

  /* scope holds the form and its [data-save] button (the modal puts the button in its footer) */
  function bindForm(scope, ctx, onSaved) {
    const { ui, api, sb } = ctx;
    const pid = ctx.production.id;
    const form = scope.querySelector('[data-form]');
    const saveBtn = scope.querySelector('[data-save]');
    const errBox = form.querySelector('[data-err]');
    const ta = form.querySelector('.sc-paste');
    const count = form.querySelector('[data-count]');
    const drop = form.querySelector('[data-drop]');
    const input = form.querySelector('[data-file-input]');
    const chosenBox = form.querySelector('[data-chosen]');
    let src = 'paste', chosen = null, busy = false;

    const showErr = (m) => { errBox.hidden = !m; errBox.innerHTML = m ? ui.errorBox(m) : ''; MPH.icons(); };

    ta.addEventListener('input', () => {
      const n = words(ta.value);
      count.textContent = n ? `${n.toLocaleString('en-US')} words · ${LANG[langGuess(ta.value)] || 'no letters found'}` : 'Nothing pasted yet';
    });
    form.addEventListener('click', (e) => {
      const b = e.target.closest('[data-src]');
      if (b) {
        src = b.dataset.src;
        form.querySelectorAll('[data-src]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
        form.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== src; });
        showErr('');
        if (src === 'paste') ta.focus();
        return;
      }
      if (e.target.closest('[data-clear]')) { chosen = null; renderChosen(); }
    });

    input.addEventListener('change', () => { const f = input.files && input.files[0]; input.value = ''; if (f) take(f); });
    ['dragenter', 'dragover'].forEach((t) => form.addEventListener(t, (e) => { e.preventDefault(); if (drop.contains(e.target)) drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((t) => form.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    form.addEventListener('drop', (e) => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && src === 'file') take(f);
    });

    async function take(file) {
      showErr('');
      const ext = ((/\.([a-z0-9]+)$/i.exec(file.name) || [])[1] || '').toLowerCase();
      if (!KINDS[ext]) {
        chosen = null; renderChosen();
        return showErr(ext === 'doc' ? 'Older .doc files can’t be read. Open it in Word and save it as .docx, or export a PDF.'
          : ext === 'fdx' ? 'Final Draft files aren’t supported yet. Export the script from Final Draft as a PDF and upload that.'
          : 'That file type isn’t supported. Upload a PDF, Word (.docx), .txt or .fountain file.');
      }
      if (ext === 'pdf' && file.size > PDF_MAX) { chosen = null; renderChosen(); return showErr(`This PDF is ${size(file.size)}. The AI can read PDFs up to 20 MB: export a lighter PDF (no embedded images) and try again.`); }
      if (file.size > 50 * 1048576) { chosen = null; renderChosen(); return showErr('That file is over 50 MB. Upload a smaller file.'); }
      chosen = { file, ext, text: null, reading: ext !== 'pdf' };
      renderChosen();
      if (ext === 'pdf') return;
      try {
        let text;
        if (ext === 'docx') {
          const m = await loadMammoth();
          const res = await m.extractRawText({ arrayBuffer: await file.arrayBuffer() });
          // mammoth ends every paragraph with a blank line; keep one line per paragraph so spacing matches the document
          text = norm(res.value).replace(/\n\n/g, '\n');
        } else {
          text = norm(await file.text());
        }
        if (!chosen || chosen.file !== file) return;
        text = text.replace(/\n{4,}/g, '\n\n\n').trim();
        if (!text) { chosen = null; renderChosen(); return showErr('No text found in that file. If it’s a scan, upload it as a PDF instead.'); }
        chosen.text = text; chosen.reading = false;
        renderChosen();
      } catch (ex) {
        chosen = null; renderChosen();
        showErr(ext === 'docx' && !/converter/.test(ex.message || '')
          ? 'That Word file couldn’t be read. Open it in Word and save it again as .docx, or export a PDF and upload that.'
          : ex.message || 'That file couldn’t be read.');
      }
    }

    function renderChosen() {
      drop.hidden = !!chosen;
      chosenBox.hidden = !chosen;
      if (!chosen) { chosenBox.innerHTML = ''; return; }
      const { file, ext, text, reading } = chosen;
      chosenBox.innerHTML = `
        <div class="sc-file">
          <span class="sc-file-ic">${ui.icon(ext === 'pdf' ? 'file-text' : 'file-type')}</span>
          <div class="grow stack" style="gap:2px;min-width:0">
            <span class="strong truncate" dir="auto">${esc(file.name)}</span>
            <span class="tiny muted">${KINDS[ext]} · ${size(file.size)}${text ? ` · ${words(text).toLocaleString('en-US')} words · ${LANG[langGuess(text)] || ''}` : ''}</span>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-clear>${ui.icon('x')}Choose another</button>
        </div>
        ${reading ? `<div class="row small muted">${ui.spinner()}Reading the file…</div>` : ''}
        ${ext === 'pdf' ? `<p class="small muted">The AI reads the PDF directly, Arabic included. Once the breakdown has run you can read it here scene by scene. The original file stays in your private project storage.</p>` : ''}
        ${ext === 'docx' ? `<p class="small muted">The text below was taken from the Word file. The original is kept too, so you can download it later.</p>` : ''}
        ${text ? `<span class="eyebrow">Preview</span><div class="sc-preview">${renderBody(text.slice(0, 2000))}${text.length > 2000 ? '<div class="sc-ln faint">…</div>' : ''}</div>` : ''}`;
      MPH.icons();
    }

    saveBtn.addEventListener('click', async () => {
      if (busy) return;
      const note = form.querySelector('[data-note]').value.trim() || null;
      let row, file = null;
      if (src === 'paste') {
        const text = norm(ta.value).trim();
        if (!text) { ta.focus(); return showErr('Paste the script text first.'); }
        row = { source_type: 'text', raw_text: text, language: langGuess(text) || 'ar+en' };
      } else {
        if (!chosen) return showErr('Choose a file first.');
        if (chosen.reading) return showErr('Still reading the file. One moment.');
        const { ext, text } = chosen;
        if (ext === 'pdf') { row = { source_type: 'pdf' }; file = chosen.file; }
        else if (ext === 'docx') { row = { source_type: 'docx', raw_text: text, language: langGuess(text) || 'ar+en' }; file = chosen.file; }
        else row = { source_type: 'text', raw_text: text, language: langGuess(text) || 'ar+en' };
      }
      busy = true;
      const label = saveBtn.innerHTML;
      saveBtn.disabled = true;
      saveBtn.innerHTML = `${ui.spinner()}${file ? 'Uploading…' : 'Saving…'}`;
      showErr('');
      let path = null;
      try {
        if (file) row.file_path = path = await api.uploadScript(pid, file);
        const version = await api.nextVersion('scripts', pid);
        const created = api.must(await sb.from('scripts').insert({ ...row, production_id: pid, version, title: note, created_by: ctx.session.user.id }).select('id, version').single());
        onSaved(created);
      } catch (ex) {
        if (path) sb.storage.from('scripts').remove([path]).catch(() => {});
        showErr(/duplicate key/i.test(ex.message) ? 'Someone added a version at the same moment. Save again to add yours after it.' : ex.message);
        busy = false; saveBtn.disabled = false; saveBtn.innerHTML = label; MPH.icons();
      }
    });
  }

  /* ------------------------------------------------------------ pieces */
  const uiState = (ctx) => {
    const all = (ctx.state.scriptUI = ctx.state.scriptUI || {});
    return (all[ctx.production.id] = all[ctx.production.id] || { ver: null, mode: 'scenes', edit: null });
  };
  const canWrite = (ctx) => ctx.canEdit && !ctx.isClient;

  function bdPill(ui, s) {
    return {
      none: ui.pill('Not run yet'),
      running: ui.pill('Running', 'warn', 'loader'),
      done: ui.pill(`Done${s.breakdown_at ? ' · ' + MPH.date(s.breakdown_at) : ''}`, 'ok', 'check'),
      failed: ui.pill('Last run failed', 'danger', 'triangle-alert'),
    }[s.breakdown_status] || '';
  }

  function emptyPage(ctx) {
    const { ui, production: p } = ctx;
    if (!canWrite(ctx)) {
      return `<div class="page">
        ${ui.pageHead({ eyebrow: 'Pre-production · Script', title: esc(p.title) })}
        <div class="panel">${ctx.isClient
          ? ui.empty('file-text', 'The script hasn’t been shared yet', 'Your production team will share the script here.')
          : ui.empty('file-text', 'No script yet', 'A producer or head of department can add the script here.')}</div>
      </div>`;
    }
    return `<div class="page sc-page">
      ${ui.pageHead({ eyebrow: 'Pre-production · Script', title: 'Add the script', sub: `${esc(p.title)} · start with the latest draft. You can add new versions at any time.` })}
      <div class="sc-start">
        <section class="panel">
          <header class="panel-head">${ui.icon('file-plus')}<h3 class="h3">Script v1</h3></header>
          <div class="panel-body">${formHtml(ctx, 1)}</div>
        </section>
        <aside class="panel">
          <header class="panel-head">${ui.icon('route')}<h3 class="h3">What happens next</h3></header>
          <div class="panel-body">
            <ol class="sc-steps">
              <li><strong>Add the script.</strong> Paste it, or upload the PDF or Word file the agency sent.</li>
              <li><strong>Run the AI breakdown.</strong> It reads Arabic and English, splits the script into scenes and tags cast, extras, props, wardrobe, vehicles and locations against the exact words.</li>
              <li><strong>Review every suggestion.</strong> Accept, correct or remove each tag. Nothing counts until you say yes.</li>
              <li><strong>Plan from it.</strong> The shot list, stripboard, crew and budget work from the accepted breakdown.</li>
            </ol>
          </div>
        </aside>
      </div>
    </div>`;
  }

  /* the Script Agent is writing v1 from the chosen idea: a real, prominent state (not a thin callout above the
     paste form), so the paste/upload form it would otherwise sit on top of doesn't invite a second, redundant save */
  function writingPage(ctx, d) {
    const { ui, production: p } = ctx;
    return `<div class="page sc-page">
      ${ui.pageHead({ eyebrow: 'Pre-production · Script', title: esc(p.title) })}
      <section class="panel sc-run">
        <div class="sc-run-orb" aria-hidden="true"><span class="sc-run-ring"></span>${ui.icon('sparkles')}</div>
        <div class="grow stack" style="gap:6px;min-width:0">
          <span class="h2">The Script Agent is writing the script</span>
          <span class="sc-run-line">from “${esc(d.chosen || 'the chosen idea')}”. It arrives here as a new version in a few minutes.</span>
        </div>
      </section>
    </div>`;
  }

  function details(ctx, d) {
    const { ui } = ctx;
    const s = d.script;
    const text = s.raw_text && s.raw_text.trim();
    return `
      <div class="panel">
        <div class="panel-body stack tight">
          <span class="eyebrow">Version ${s.version}</span>
          ${s.title ? `<span class="small" dir="auto">${esc(s.title)}</span>` : ''}
          <dl class="kv sc-kv">
            <dt>Source</dt><dd>${esc(SRC[s.source_type] || s.source_type)}</dd>
            ${s.file_path && !ctx.isClient ? `<dt>File</dt><dd class="truncate" dir="auto" title="${esc(fileName(s.file_path))}">${esc(fileName(s.file_path))}</dd>` : ''}
            ${s.language ? `<dt>Language</dt><dd>${esc(LANG[s.language] || s.language)}</dd>` : ''}
            ${text ? `<dt>Length</dt><dd>${words(text).toLocaleString('en-US')} words</dd>` : ''}
            <dt>Added</dt><dd>${MPH.date(s.created_at, 'long')}</dd>
            ${ctx.isClient ? '' : `<dt>Breakdown</dt><dd>${bdPill(ui, s)}</dd>`}
            ${d.scenes.length ? `<dt>Scenes</dt><dd>${d.scenes.length}</dd>` : ''}
          </dl>
        </div>
      </div>`;
  }

  function breakdownCard(ctx, d) {
    const { ui, production: p } = ctx;
    const s = d.script;
    if (!canWrite(ctx) || s.id !== d.latest.id || d.scenes.length) return '';
    const running = s.breakdown_status === 'running';
    return `
      <div class="panel sc-bd-card">
        <div class="panel-body stack tight">
          <span class="row" style="gap:8px">${ui.aiBadge('AI breakdown')}</span>
          <p class="small">${running ? 'A breakdown of this version is running.' : 'Split this script into scenes and tag everything each department needs. It takes about a minute.'}</p>
          <a class="btn btn-primary btn-sm" href="#p.${p.id}.breakdown${running ? '' : '.run'}">${ui.icon(running ? 'loader' : 'sparkles')}${running ? 'See progress' : 'Run AI breakdown'}</a>
        </div>
      </div>`;
  }

  function scenesView(ctx, d) {
    const { ui } = ctx;
    const side = `
      <aside class="sc-side">
        <div class="panel flush">
          <header class="panel-head">${ui.icon('list')}<h3 class="h3">Scenes</h3><span class="tiny faint num">${d.scenes.length}</span></header>
          <nav class="sc-scenes" aria-label="Scenes">
            ${d.scenes.map((s, i) => {
              const h = splitHeading(s.heading);
              return `<button class="sc-scn ${i === 0 ? 'on' : ''}" data-a="jump" data-id="${s.id}">
                <span class="sc-scn-num">${esc(s.num)}</span>
                <span class="grow stack" style="gap:1px;min-width:0">
                  <span class="sc-scn-h truncate" dir="auto">${esc(h.set || s.location || s.heading || 'Scene ' + s.num)}</span>
                  <span class="tiny muted truncate">${[s.int_ext, s.day_night].filter(Boolean).map(esc).join(' · ')}</span>
                </span>
                <span class="tiny faint num sc-scn-pg" title="Length in pages">${MPH.eighths(s.pages_eighths)}</span>
              </button>`;
            }).join('')}
          </nav>
        </div>
        ${details(ctx, d)}
      </aside>`;
    const main = `
      <section class="panel flush sc-read">
        ${d.scenes.map((s) => `
          <article class="sc-scene" id="sc-s-${s.id}" data-scene="${s.id}">
            <header class="sc-scene-head">
              <span class="sc-num">${esc(s.num)}</span>
              <span class="sc-heading" dir="auto">${esc(s.heading || s.location || 'Scene ' + s.num)}</span>
              <span class="spacer"></span>
              ${s.location ? `<span class="tiny muted row nowrap sc-meta" dir="auto">${ui.icon('map-pin')}${esc(s.location)}</span>` : ''}
              <span class="tiny muted row nowrap sc-meta">${ui.icon('file-text')}${MPH.eighths(s.pages_eighths)} pg</span>
            </header>
            ${s.synopsis ? `<p class="sc-syn small muted" dir="auto">${esc(s.synopsis)}</p>` : ''}
            <div class="sc-body">${s.body && s.body.trim() ? renderBody(s.body) : '<div class="sc-ln faint">No text for this scene.</div>'}</div>
          </article>`).join('')}
      </section>`;
    return `<div class="sc-layout">${side}${main}</div>`;
  }

  function textView(ctx, d) {
    return `
      <div class="sc-layout">
        <aside class="sc-side">${details(ctx, d)}${breakdownCard(ctx, d)}</aside>
        <section class="panel flush sc-read"><div class="sc-body sc-raw">${renderBody(d.script.raw_text)}</div></section>
      </div>`;
  }

  function fileView(ctx, d) {
    const { ui, production: p } = ctx;
    const s = d.script;
    const latest = s.id === d.latest.id;
    const running = s.breakdown_status === 'running';
    const body = ctx.isClient
      ? ui.empty('file-text', `Version ${s.version} was shared as a PDF`, 'A readable version appears here once your production team has processed it.')
      : `<div class="sc-pdf">
          <span class="sc-pdf-ic">${ui.icon('file-text')}</span>
          <div class="stack tight" style="align-items:center">
            <span class="h3" dir="auto">${esc(fileName(s.file_path) || 'Script PDF')}</span>
            <span class="small muted">PDF · script v${s.version}</span>
          </div>
          <p class="small muted" style="max-width:52ch">The AI reads this PDF directly, Arabic included. Run the breakdown to split it into scenes you can read and review here.</p>
          <div class="row wrap" style="justify-content:center">
            ${canWrite(ctx) && latest ? `<a class="btn btn-primary" href="#p.${p.id}.breakdown${running ? '' : '.run'}">${ui.icon('sparkles')}${running ? 'See breakdown progress' : 'Run AI breakdown'}</a>` : ''}
            ${d.hasFile ? `<button class="btn btn-outline" data-sc-dl>${ui.icon('download')}Download original</button>` : ''}
          </div>
        </div>`;
    return `
      <div class="sc-layout">
        <aside class="sc-side">${details(ctx, d)}</aside>
        <section class="panel">${body}</section>
      </div>`;
  }

  function editorView(ctx, d) {
    const { ui } = ctx;
    const s = d.script;
    const nextV = d.latest.version + 1;
    return `
      <section class="panel flush sc-editor">
        <header class="panel-head">${ui.icon('pencil')}<h3 class="h3">Editing script v${s.version}</h3><span class="tiny faint num" data-ed-count>${words(s.raw_text).toLocaleString('en-US')} words</span></header>
        ${d.scenes.length ? `<div class="sc-warn">${ui.icon('triangle-alert')}<span class="small">This version already has a breakdown. Saving changes here doesn’t update its scenes or elements. To keep the two in step, save as v${nextV} and run the breakdown on it.</span></div>` : ''}
        <div class="panel-body"><textarea class="textarea sc-edit-ta" dir="auto" spellcheck="false" aria-label="Script text">${esc(s.raw_text)}</textarea></div>
        <footer class="sc-ed-foot">
          <span class="tiny muted">Saving as v${nextV} keeps v${s.version} exactly as it is.</span>
          <span class="spacer"></span>
          <button class="btn btn-ghost btn-sm" data-a="cancel-edit">Cancel</button>
          <button class="btn btn-outline btn-sm" data-a="save-new">${ui.icon('copy-plus')}Save as v${nextV}</button>
          <button class="btn btn-primary btn-sm" data-a="save-edit">${ui.icon('save')}Save changes</button>
        </footer>
      </section>`;
  }

  function openNewVersion(ctx, d) {
    const { ui } = ctx;
    const v = d.latest.version + 1;
    const el = ctx.modal(ctx.frame({
      title: `Add script v${v}`,
      sub: `v${d.latest.version} stays as it is${d.latest.locked ? ' (locked)' : ''}. Each version keeps its own breakdown.`,
      body: formHtml(ctx, v, true),
      foot: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" data-save>${ui.icon('save')}Save as script v${v}</button>`,
    }), { wide: true });
    bindForm(el, ctx, (created) => {
      const st = uiState(ctx);
      st.ver = created.version; st.edit = null;
      ctx.closeOverlay();
      ctx.toast(`Script v${created.version} saved`);
      ctx.reload();
    });
  }

  /* ------------------------------------------------------------ view */
  /* the Script Agent (team): its latest job, and the idea the client chose */
  const agentBusy = (d) => !!(d.scriptJob && ['queued', 'waiting', 'running'].includes(d.scriptJob.status));
  async function agentState(ctx) {
    if (ctx.isClient || !ctx.canSeeInternal) return {};
    const pid = ctx.production.id;
    const [job, set] = await Promise.all([
      ctx.sb.from('agent_jobs').select('id, status, last_error, created_at').eq('production_id', pid).eq('agent', 'script').order('created_at', { ascending: false }).limit(1).maybeSingle(),
      ctx.sb.from('concept_sets').select('selected_concept_id').eq('production_id', pid).eq('status', 'selected').order('version', { ascending: false }).limit(1).maybeSingle(),
    ]);
    const cid = set.data && set.data.selected_concept_id;
    const c = cid ? (await ctx.sb.from('concepts').select('data').eq('id', cid).maybeSingle()).data : null;
    return { scriptJob: job.data, chosen: c ? (c.data || {}).title_en : null, selected: !!cid };
  }
  function agentNote(ctx, d) {
    const { ui } = ctx;
    if (!canWrite(ctx) || !d.selected) return '';
    if (agentBusy(d)) return `<div class="callout info">${ui.spinner()}<span class="small grow"><span class="strong">The Script Agent is writing the script</span> from “${esc(d.chosen || 'the chosen idea')}”. It arrives here as a new version in a few minutes.</span></div>`;
    if (d.scriptJob && d.scriptJob.status === 'failed') return `<div class="callout danger">${ui.icon('triangle-alert')}<span class="small grow">The Script Agent failed: ${esc(d.scriptJob.last_error || '')}</span><button class="btn btn-sm btn-outline" data-ap-act="write">${ui.icon('rotate-ccw')}Try again</button></div>`;
    if (!d.list.length) return `<div class="callout">${ui.icon('sparkles')}<span class="small grow">The client chose “${esc(d.chosen || '')}”. The Script Agent can write the script from it, or add your own below.</span><button class="btn btn-sm btn-primary" data-ap-act="write">${ui.icon('sparkles')}Write with the Script Agent</button></div>`;
    return '';
  }
  /* the client's decision on the version shown: status, who decided, and (team, latest version) approve on behalf or email */
  const DECISION = { draft: ['Not sent to the client', '', 'pencil'], sent: ['Waiting for the client', 'warn', 'send'], approved: ['Approved by the client', 'ok', 'badge-check'], changes_requested: ['Changes requested', 'danger', 'message-square-warning'] };
  function approvalBar(ctx, d) {
    const { ui } = ctx;
    const s = d.script;
    const st = DECISION[s.status] || DECISION.draft;
    // there is no client decision to show or to act on until the production names a client
    const hasClient = MPH.hasClient(ctx.production);
    const open = hasClient && ['draft', 'sent'].includes(s.status) && s.id === d.latest.id && canWrite(ctx) && ctx.canSeeInternal;
    const who = MPH.approve.decidedLine(s);
    return `<div class="sc-approval row wrap" style="gap:10px;align-items:center;margin:2px 0 10px">
      ${hasClient ? (s.status === 'approved' ? ui.bubble('script', 'teal') : ui.pill(st[0], st[1], st[2])) : ''}${who ? `<span class="small muted">${who}</span>` : ''}${s.client_note ? `<span class="small" dir="auto">“${esc(s.client_note)}”</span>` : ''}
      <span class="spacer"></span>
      ${open ? `<button class="btn btn-sm btn-ghost" data-ap-act="email">${ui.icon('mail')}Email for approval</button><button class="btn btn-sm btn-primary" data-ap-act="behalf">${ui.icon('badge-check')}Approve on behalf of the client</button>` : ''}
    </div>`;
  }

  const SCRIPT_OPEN = new Set(); // producers who chose to start before the client's pick
  // the Script tab is the AI Breakdown screen (views/breakdown.js); this view is its "add the script" page and keeps the
  // version form it opens
  MPH.scriptKit.newVersion = (ctx, d) => openNewVersion(ctx, d);
  MPH.scriptKit.state = uiState;

  /* ================================================================ Write: the screenplay editor
     Until now a script could only arrive by paste or upload; there was nowhere to write one. This is that place.
     Three panes: the scenes on one side, the script in the middle, the paged read on the other.

     The middle pane is the script in its own formatting — the writer types ON the page, each line placed by what
     it is, rather than into a text box beside a preview of it. Every line is one block; typing only ever changes
     a block's CLASS, never its text, so a line can be reclassified under the caret without moving it.

     The text itself stays plain: scripts.raw_text, exactly as a pasted script is stored, so the AI breakdown,
     the treatment and every export keep working on the same field. The formatting lives in how the lines are
     displayed, not in markup saved around them — a screenplay is a plain-text format and keeping it that way is
     what lets a script leave Klaket intact. It is also why choosing an element rewrites the line into that
     element's shape: there is no attribute riding alongside the text to remember the choice, so the text has to
     carry it, and Tab offers only the elements a given line can actually express. */
  const WRITE = [
    ['scene', 'Scene heading', 'clapperboard', 'INT. '],
    ['action', 'Action', 'pilcrow', ''],
    ['character', 'Character', 'user', ''],
    ['dialogue', 'Dialogue', 'message-square', ''],
    ['parenthetical', 'Parenthetical', 'parentheses', '()'],
    ['transition', 'Transition', 'scissors', 'CUT TO:'],
    ['shot', 'Shot', 'camera', 'CLOSE ON - '],
    ['montage', 'Montage', 'layers', 'MONTAGE - '],
  ];
  const EL_LABEL = Object.fromEntries(WRITE.map(([id, label]) => [id, label]));

  /* Making a line BE the element the writer asked for.
     The script is stored as plain screenplay, so an element is whatever its text says it is — there is no
     attribute riding alongside to remember a choice. Setting a class alone would therefore last exactly until
     the next keystroke reclassified the line, and would not survive a reload at all. So choosing an element
     rewrites the line into the shape that element has, and the classifier then agrees of its own accord.
     Action and dialogue carry no marker of their own: what separates them is the line above, which is why
     those two only strip the markers off rather than adding one. */
  const UP = (t) => t.toLocaleUpperCase();
  /* The words under the formatting. Reshaping has to start from what the line SAYS, not from the shape it is
     wearing — otherwise each pass through Tab builds on the last one's marker and the line grows a stack of
     them: "CLOSE ON - MONTAGE - INT. ...". So every element's marker comes off first, and exactly one goes
     back on. */
  const MARKS = [
    new RegExp('^\\s*#?\\s*' + DIGIT + '+\\s*[.)\\-]?\\s+'),                       // a leading scene number
    /^\s*(?:INT|EXT|I\s*\/\s*E|INT\s*\/\s*EXT|EXT\s*\/\s*INT)\.?[\s-]+/i,
    /^\s*(?:داخلي|خارجي|د\.|خ\.)\s*[-\s]*/,
    /^\s*(?:CLOSE\s+ON|CLOSE\s+UP|WIDE\s+ON|ANGLE\s+ON|INSERT|POV|TRACKING|AERIAL|لقطة)\s*[-–—]?\s*/i,
    /^\s*(?:END\s+)?(?:MONTAGE|SERIES\s+OF\s+SHOTS|مونتاج)\s*[-–—]?\s*/i,
  ];
  function contentOf(raw) {
    const plain = String(raw).trim().replace(/^[(（](.*)[)）]$/s, '$1').replace(/:\s*$/, '').trim();
    let t = plain;
    for (let pass = 0; pass < 6; pass++) {
      const before = t;
      MARKS.forEach((re) => { t = t.replace(re, '').trim(); });
      if (t === before) break;
    }
    return t || plain;   // a line that is nothing BUT its marker ("MONTAGE") still has words to reshape
  }
  function shapeFor(type, raw) {
    const text = raw.trim();
    const bare = contentOf(text);
    if (!bare) return type === 'parenthetical' ? '()' : '';
    switch (type) {
      case 'scene':         return MPH.scriptKit.RE.scene.test(text) ? text : `INT. ${UP(bare)}`;
      case 'character':     return UP(bare);
      case 'parenthetical': return `(${bare})`;
      case 'transition':    return `${UP(bare)}:`;
      case 'shot':          return MPH.scriptKit.RE.shot.test(text) ? UP(text) : `CLOSE ON - ${UP(bare)}`;
      case 'montage':       return MPH.scriptKit.RE.montage.test(text) ? UP(text) : `MONTAGE - ${UP(bare)}`;
      default:              return bare;   // action and dialogue are told apart by what precedes them
    }
  }

  /* One block per line, classed by what the line is. Only the CLASS changes as the writer types — never the text
     — so reclassifying a line can never move the caret out from under them. */
  const lineHtml = (e) => (e.type === 'blank'
    ? '<div class="sw-l sw-blank"><br></div>'
    : `<div class="sw-l sw-${e.type}">${esc(e.text)}</div>`);
  function docHtml(text) {
    const els = MPH.scriptKit.parse(text);
    return (els.length ? els : [{ type: 'blank', text: '' }]).map(lineHtml).join('');
  }
  /* The blocks back to plain screenplay. textContent, never innerHTML: whatever a paste dragged in, what leaves
     here is the writer's words and nothing else. */
  const docText = (el) => [...el.children].map((c) => c.textContent.replace(/\u00a0/g, ' ')).join('\n');

  /* What pressing Enter should give you, and whether a blank line goes between. The gap is not decoration: a
     screenplay is plain text and the blank line is what SEPARATES one element from the next — without it, the
     line after a speech reads as more of that speech, which is exactly what it would mean in the file. So a cue
     is followed immediately by what they say, while ending a speech or a paragraph leaves a blank line behind. */
  const NEXT = {
    scene:         { type: 'action',   gap: true },
    action:        { type: 'action',   gap: true },
    character:     { type: 'dialogue', gap: false },
    dialogue:      { type: 'action',   gap: true },
    parenthetical: { type: 'dialogue', gap: false },
    transition:    { type: 'scene',    gap: true },
    shot:          { type: 'action',   gap: true },
    montage:       { type: 'action',   gap: true },
    blank:         { type: 'action',   gap: false },
  };

  /* The formatted page. Every line is placed by what it IS, so the writer sees the script as it will print. */
  function pageHtml(text) {
    const els = MPH.scriptKit.parse(text);
    if (!els.some((e) => e.type !== 'blank')) return '<p class="sw-empty">The page is empty. Start with a scene heading.</p>';
    return els.map((e) => {
      if (e.type === 'blank') return '<div class="sw-l sw-blank"></div>';
      const n = e.type === 'scene' ? `<span class="sw-n num">${e.scene}</span>` : '';
      // a scene heading is SHOUTED by CSS (text-transform: uppercase); a trailing timecode like "(0-9s)" is
      // not part of the shout, so it is split off and kept in its own span the uppercase rule skips — otherwise
      // the lowercase "s" that marks seconds prints as "(0-9S)".
      if (e.type === 'scene') {
        const { rest, tc } = MPH.scriptKit.splitTimecode(e.text);
        return `<div class="sw-l sw-${e.type}" dir="auto">${n}${esc(rest)}${tc ? `<span class="sw-tc">${esc(tc)}</span>` : ''}</div>`;
      }
      return `<div class="sw-l sw-${e.type}" dir="auto">${n}${esc(e.text)}</div>`;
    }).join('');
  }

  function navHtml(text) {
    const scenes = MPH.scriptKit.scenesOf(text);
    if (!scenes.length) return `<p class="tiny faint sw-nav-empty">No scenes yet. A line like <code>INT. KITCHEN - NIGHT</code> starts one.</p>`;
    return scenes.map((s) => `
      <button type="button" class="sw-nav-row" data-sw-go="${s.line}">
        <span class="sw-nav-n num">${s.n}</span>
        <span class="sw-nav-t">
          <span class="sw-nav-h" dir="auto" title="${esc(s.set || s.heading)}">${esc(s.set || s.heading)}</span>
          <span class="sw-nav-m">${s.ie ? `<b>${esc(s.ie)}</b>` : ''}${s.time ? esc(s.time) : ''}${s.tc ? esc(s.tc) : ''}${s.cast.length ? `<i>${esc(s.cast.slice(0, 3).join(', '))}</i>` : ''}</span>
        </span>
      </button>`).join('');
  }

  const countsOf = (text) => {
    const K = MPH.scriptKit;
    return `${K.scenesOf(text).length} scenes · ${K.words(text).toLocaleString('en-US')} words · ≈${K.pagesOf(text)} ${K.pagesOf(text) === 1 ? 'page' : 'pages'}`;
  };

  /* ================================================================ EN / AR / Both: a view toggle, not an
     edit tool (issue 57). The Script Agent already keeps the two languages apart wherever it wrote the script
     — scripts.structured.scenes[].action_ar/action_en, dialogue[].text_ar/text_en, vo.text_ar/text_en — so
     filtering to one language needs no AI call, just picking the other field. raw_text, read by Both, stays
     the single source of truth that saving writes back to; a filtered reconstruction has no honest way to
     round-trip into it (which half of an edited line was which language?), so EN/AR view is read-only here —
     Both is where the editor lives.
     Hand-written and older scripts have no structured payload at all. Guessing the split from raw_text alone
     is unreliable (a short line in capitals, picked here as a placeholder the way a real script picks a
     street name or a brand, reads as a character cue to the classifier regardless of language, not as the
     body text it is), so rather than risk silently dropping the wrong half, EN/AR falls back to showing
     everything, with a note saying why — never an empty pane. */
  const LANGS = [['both', 'Both'], ['en', 'EN'], ['ar', 'AR']];
  const scLang = (ctx) => (ctx.state.scLang || {})[ctx.production.id] || 'both';
  const setScLang = (ctx, v) => { (ctx.state.scLang = ctx.state.scLang || {})[ctx.production.id] = v; };

  /* One scene's structured text, built from only the chosen language's fields. */
  function structuredSceneText(scene, lang) {
    const pick = (ar, en) => ((lang === 'ar' ? ar : en) || '').trim();
    const num = scene.number || '';
    const ie = String(scene.int_ext || 'INT').toUpperCase();
    const loc = scene.location_id || scene.location || '';
    const tod = String(scene.time_of_day || '').toUpperCase();
    const lines = [`${num ? num + '. ' : ''}${ie}. ${[loc, tod].filter(Boolean).join(' - ')}`.trim()];
    const action = pick(scene.action_ar, scene.action_en);
    if (action) lines.push(action);
    (Array.isArray(scene.dialogue) ? scene.dialogue : []).forEach((ln) => {
      const who = (ln && (ln.character || ln.who)) || '';
      const t = pick(ln && ln.text_ar, ln && ln.text_en);
      if (!t) return;
      if (who) lines.push(who);
      lines.push(t);
    });
    if (scene.vo) {
      const t = pick(scene.vo.text_ar, scene.vo.text_en);
      if (t) { lines.push('VO'); lines.push(t); }
    }
    return lines.join('\n');
  }
  /* The whole script in one language, scene by scene, from the structured payload. */
  function structuredText(structured, lang) {
    const scenes = Array.isArray(structured && structured.scenes) ? structured.scenes : [];
    return scenes.map((s) => structuredSceneText(s, lang)).filter(Boolean).join('\n\n');
  }

  MPH.scriptWriter = {
    editable: (script) => !!script && script.status === 'draft' && !script.locked,
    html(ctx, d) {
      const { ui } = ctx;
      const s = d.script;
      const raw = MPH.scriptKit.norm(s.raw_text || '');
      const lang = scLang(ctx);
      const filtering = lang !== 'both';
      const hasStructured = !!(s.structured && Array.isArray(s.structured.scenes) && s.structured.scenes.length);
      const text = filtering ? (hasStructured ? structuredText(s.structured, lang) : raw) : raw;
      const can = MPH.scriptWriter.editable(s) && ctx.canEdit && !filtering;
      const langName = lang === 'en' ? 'English' : 'Arabic';
      return `
        <div class="sw-wrap">
          <div class="row wrap sw-langrow" style="gap:10px;align-items:center">
            <div class="seg sw-lang" role="tablist" aria-label="Script language">${LANGS.map(([id, label]) => `<button type="button" role="tab" aria-selected="${lang === id}" class="${lang === id ? 'on' : ''}" data-sw-lang="${id}">${label}</button>`).join('')}</div>
            ${filtering && !hasStructured ? `<span class="tiny muted">This version doesn’t have Arabic and English kept apart (no AI-written structure), so ${langName} view still shows everything.</span>` : ''}
            ${filtering ? `<span class="tiny muted">Read-only in ${langName} view — switch to Both to edit.</span>` : ''}
          </div>
          ${can || filtering ? '' : `<div class="callout">${ui.icon('lock')}<span class="small">v${esc(s.version)} is ${s.locked ? 'locked' : esc(s.status)}, so it reads here but can't be edited. Start a new version to write.</span></div>`}
          <div class="sw-layout">
            <aside class="sw-nav" aria-label="Scenes">
              <div class="sw-nav-head"><span class="eyebrow">Scenes</span><span class="tiny faint" data-sw-counts>${esc(countsOf(text))}</span></div>
              <div data-sw-nav>${navHtml(text)}</div>
            </aside>
            <div class="sw-main">
              ${can ? `<div class="sw-tools" role="toolbar" aria-label="Insert a screenplay element">
                ${WRITE.map(([id, label, icon]) => `<button type="button" class="sw-tool" data-sw-ins="${id}" title="${esc(label)}">${ui.icon(icon)}<span>${esc(label)}</span></button>`).join('')}
                <span class="spacer"></span>
                <span class="sw-now" data-sw-now title="What the line you're on is">${ui.icon('wand-sparkles')}<b>Action</b></span>
                <span class="sw-save" data-sw-save></span>
              </div>` : ''}
              <!-- The script is edited in its own formatting: each line is a block styled by what it is, and the
                   writer types straight into the page. The plain text is derived from these blocks on the way out,
                   so scripts.raw_text stays exactly the plain screenplay it always was. EN/AR view reads a
                   reconstruction that doesn't round-trip, so it is never contenteditable. -->
              <div class="sw-doc" data-sw-doc dir="auto" spellcheck="false" role="textbox" aria-multiline="true"
                   aria-label="Script" ${can ? 'contenteditable="plaintext-only"' : ''}>${docHtml(text)}</div>
            </div>
            <section class="sw-page" aria-label="The page as it prints"><div data-sw-page>${pageHtml(text)}</div></section>
          </div>
        </div>`;
    },

    mount(root, ctx, d) {
      root.addEventListener('click', (e) => {
        const lb = e.target.closest('[data-sw-lang]');
        if (!lb || lb.dataset.swLang === scLang(ctx)) return;
        setScLang(ctx, lb.dataset.swLang);
        ctx.reload();
      });
      const doc = root.querySelector('[data-sw-doc]');
      if (!doc) return;
      const s = d.script;
      const can = MPH.scriptWriter.editable(s) && ctx.canEdit && scLang(ctx) === 'both';
      const pageEl = root.querySelector('[data-sw-page]');
      const navEl = root.querySelector('[data-sw-nav]');
      const countsEl = root.querySelector('[data-sw-counts]');
      const nowEl = root.querySelector('[data-sw-now]');
      const saveEl = root.querySelector('[data-sw-save]');
      const K = MPH.scriptKit;

      const blocks = () => [...doc.children];
      const blockOf = (node) => {
        let n = node;
        while (n && n.parentNode !== doc) n = n.parentNode;
        return n && n.nodeType === 1 ? n : null;
      };
      const caretBlock = () => {
        const sel = window.getSelection();
        return sel && sel.rangeCount ? blockOf(sel.getRangeAt(0).startContainer) : null;
      };
      const typeOf = (el) => (el ? ([...el.classList].find((c) => c.startsWith('sw-') && c !== 'sw-l') || 'sw-action').slice(3) : 'action');
      const putCaret = (el, atStart) => {
        const sel = window.getSelection(); const r = document.createRange();
        r.selectNodeContents(el); r.collapse(atStart);
        sel.removeAllRanges(); sel.addRange(r);
      };
      // an empty block still needs a <br>, or it collapses to no height and the writer cannot click into it
      const setText = (el, t) => {
        el.textContent = '';
        el.appendChild(t ? document.createTextNode(t) : document.createElement('br'));
      };
      /* The caret as one number: how many characters into the whole script it sits. Used only when a repair
         rebuilds blocks underneath it, where there is no node left to point at. */
      const caretOffset = () => {
        const sel = window.getSelection();
        if (!sel || !sel.rangeCount) return -1;
        const r = sel.getRangeAt(0);
        let n = 0;
        for (const el of doc.children) {
          if (el === r.startContainer || el.contains(r.startContainer)) {
            const pre = document.createRange();
            pre.selectNodeContents(el); pre.setEnd(r.startContainer, r.startOffset);
            return n + pre.toString().length;
          }
          n += el.textContent.length + 1;   // the newline that joins one block to the next
        }
        return -1;
      };
      const setCaretOffset = (off) => {
        if (off < 0) return;
        let n = 0;
        for (const el of doc.children) {
          const len = el.textContent.length;
          if (off <= n + len) {
            const tn = [...el.childNodes].find((c) => c.nodeType === 3);
            const sel = window.getSelection(); const r = document.createRange();
            if (tn) { r.setStart(tn, Math.min(off - n, tn.length)); r.collapse(true); } else { r.selectNodeContents(el); r.collapse(true); }
            sel.removeAllRanges(); sel.addRange(r);
            return;
          }
          n += len + 1;
        }
      };
      /* A block holds exactly one line. contenteditable will happily drop a newline INSIDE one — on Enter, on a
         drag, on some input methods — and the page would then format a whole paragraph as a single element. This
         splits any such block back out, and is the repair pass behind every edit. */
      const splitStrays = () => {
        const strays = [...doc.children].filter((el) => el.textContent.includes('\n'));
        if (!strays.length) return false;
        const off = caretOffset();
        strays.forEach((el) => {
          const parts = el.textContent.split('\n');
          setText(el, parts[0]);
          let cur = el;
          parts.slice(1).forEach((part) => {
            const div = document.createElement('div');
            div.className = 'sw-l sw-action';         // reclass settles what it really is a moment later
            setText(div, part);
            cur.after(div); cur = div;
          });
        });
        setCaretOffset(off);
        return true;
      };
      const setType = (el, t) => { el.className = `sw-l sw-${t}${el.classList.contains('is-at') ? ' is-at' : ''}`; };

      /* Reclassify every line from the text it now holds. Only className is touched — the nodes and their text
         are left exactly as they are — so this can run on every keystroke without ever moving the caret. */
      const reclass = () => {
        const els = blocks();
        let prev = 'blank';
        els.forEach((el) => {
          const raw = el.textContent.replace(/\u00a0/g, ' ');
          const t = K.classify(raw, prev);
          const want = t === 'blank' ? 'blank' : t;
          if (typeOf(el) !== want) setType(el, want);
          prev = want;
        });
      };

      let drawT = null;
      const draw = () => {
        const text = docText(doc);
        if (pageEl) pageEl.innerHTML = pageHtml(text);
        if (navEl) navEl.innerHTML = navHtml(text);
        if (countsEl) countsEl.textContent = countsOf(text);
      };
      const drawSoon = () => { clearTimeout(drawT); drawT = setTimeout(draw, 200); };

      /* The Auto indicator, and the band on the line being written. The last-marked block is remembered so this
         is two class writes per keystroke rather than a sweep over every line of a feature-length script. */
      let atEl = null;
      const showNow = () => {
        const el = caretBlock();
        if (el !== atEl) {
          atEl?.classList.remove('is-at');
          if (el && doc.contains(el)) el.classList.add('is-at');
          atEl = el;
        }
        if (!nowEl) return;
        const t = el ? typeOf(el) : 'blank';
        nowEl.querySelector('b').textContent = t === 'blank' ? 'New line' : (EL_LABEL[t] || t);
      };
      doc.addEventListener('blur', () => { atEl?.classList.remove('is-at'); atEl = null; });

      /* Saving. The blocks are serialised back to plain screenplay, which is what scripts.raw_text has always
         held, so the breakdown, the treatment and every export keep reading the same field. */
      let saveT = null, dirty = false, saving = false;
      const mark = (st) => {
        if (!saveEl) return;
        saveEl.innerHTML = { dirty: 'Editing…', saving: `${MPH.ui.spinner()}Saving`, saved: `${MPH.ui.icon('check')}Saved`, error: `${MPH.ui.icon('triangle-alert')}Not saved` }[st] || '';
        if (MPH.icons) MPH.icons();
      };
      const save = async () => {
        if (!dirty || saving) return;
        saving = true; dirty = false; mark('saving');
        const text = K.norm(docText(doc));
        try {
          ctx.api.must(await ctx.sb.from('scripts').update({ raw_text: text }).eq('id', s.id));
          s.raw_text = text;
          mark(dirty ? 'dirty' : 'saved');
        } catch (ex) { mark('error'); ctx.toastError(ex); dirty = true; }
        saving = false;
        if (dirty) schedule();
      };
      const schedule = () => { clearTimeout(saveT); saveT = setTimeout(save, 1200); };
      const touch = () => { dirty = true; mark('dirty'); schedule(); };
      MPH.scriptWriter.flush = () => { clearTimeout(saveT); return save(); };

      if (can) {
        doc.addEventListener('input', () => { splitStrays(); reclass(); touch(); drawSoon(); showNow(); });

        /* Enter gives the element that follows, the way a screenwriting app does: a cue is followed by what they
           say, dialogue ends and the film carries on in action. The browser makes the new block; this classes it,
           and the first keystroke in it can still reclassify it to something else. */
        doc.addEventListener('keydown', (e) => {
          /* Enter makes the next line, and the next line is a block of its own — the browser would otherwise put
             a bare newline inside this one and the page would stop being formatted from there down. What follows
             is what a screenwriting app gives you: a cue is followed by what they say, dialogue ends and the film
             carries on in action. */
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            const sel = window.getSelection();
            if (!sel || !sel.rangeCount) return;
            const r = sel.getRangeAt(0);
            const el = blockOf(r.startContainer);
            if (!el) return;
            const pre = document.createRange();
            pre.selectNodeContents(el); pre.setEnd(r.startContainer, r.startOffset);
            const before = pre.toString();
            const post = document.createRange();
            post.selectNodeContents(el); post.setStart(r.endContainer, r.endOffset);
            const after = post.toString();     // anything selected between the two ends is replaced, as it should be
            const here = typeOf(el);
            const nx = NEXT[here] || { type: 'action', gap: true };
            const carry = !!after.trim();   // splitting mid-line carries the element on
            const div = document.createElement('div');
            div.className = `sw-l sw-${carry ? here : nx.type}`;
            setText(div, after);
            setText(el, before);
            el.after(div);
            if (!carry && nx.gap && before.trim()) {
              const gap = document.createElement('div');
              gap.className = 'sw-l sw-blank';
              gap.appendChild(document.createElement('br'));
              el.after(gap);                // between the line just finished and the one starting
            }
            putCaret(div, true);
            reclass(); touch(); drawSoon(); showNow();
            return;
          }
          /* Tab walks the element types, which is how a writer sets a line that the classifier cannot guess —
             a character called "Sam" in lower case, say, or an action line that looks like a cue. */
          /* Tab walks the elements a line can actually BE. Each candidate is reshaped and then read back by the
             same classifier that reads the saved file; the first one that survives the round trip is the one the
             line becomes. Candidates that cannot survive it are passed over rather than flickering — a sentence
             ending in a full stop is not a character cue, and no amount of capitals makes it one; dialogue needs
             a cue above it to be dialogue at all. What Tab offers is therefore exactly what the format can keep. */
          if (e.key === 'Tab') {
            e.preventDefault();
            const el = caretBlock();
            if (!el || !el.textContent.trim()) return;
            const order = ['scene', 'action', 'character', 'dialogue', 'parenthetical', 'transition', 'shot', 'montage'];
            const prev = el.previousElementSibling ? typeOf(el.previousElementSibling) : 'blank';
            const at = order.indexOf(typeOf(el));
            const text = el.textContent;
            let pick = null;
            for (let i = 1; i <= order.length && !pick; i++) {
              const want = order[(at + (e.shiftKey ? order.length - i : i) + order.length) % order.length];
              const shaped = shapeFor(want, text);
              if (shaped && K.classify(shaped, prev) === want) pick = { want, shaped };
            }
            if (!pick) return;                              // this line can only be what it already is
            setText(el, pick.shaped);
            setType(el, pick.want);
            putCaret(el, false);
            reclass(); touch(); drawSoon(); showNow();
          }
        });

        /* A pasted script arrives as many lines; each becomes its own block so the whole thing formats at once. */
        doc.addEventListener('paste', (e) => {
          const text = (e.clipboardData || window.clipboardData).getData('text/plain');
          if (!text || !/[\r\n]/.test(text)) return;          // a single line: let the browser handle it
          e.preventDefault();
          const sel = window.getSelection();
          if (!sel || !sel.rangeCount) return;
          const at = caretBlock();
          const frag = document.createDocumentFragment();
          K.norm(text).split('\n').forEach((line) => {
            const div = document.createElement('div');
            div.className = 'sw-l sw-action';
            if (line) div.textContent = line; else div.appendChild(document.createElement('br'));
            frag.appendChild(div);
          });
          const last = frag.lastChild;
          if (at) at.after(frag); else doc.appendChild(frag);
          reclass();
          if (last) { const r = document.createRange(); r.selectNodeContents(last); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
          touch(); draw(); showNow();
        });

        window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
      }
      ['keyup', 'click', 'focus'].forEach((ev) => doc.addEventListener(ev, showNow));
      reclass();
      showNow();

      /* Insert an element at the caret, already shaped and already classed, so the writer types the words only. */
      const insert = (kind) => {
        const seed = (WRITE.find((w) => w[0] === kind) || [])[3] || '';
        const at = caretBlock() || doc.lastElementChild;
        const div = document.createElement('div');
        div.className = `sw-l sw-${kind}`;
        if (seed) div.textContent = seed; else div.appendChild(document.createElement('br'));
        if (at && !at.textContent.trim()) at.replaceWith(div); else if (at) at.after(div); else doc.appendChild(div);
        const sel = window.getSelection();
        const r = document.createRange();
        r.selectNodeContents(div);
        // the caret lands inside a parenthetical's brackets, and after the seed everywhere else
        if (kind === 'parenthetical' && div.firstChild) r.setStart(div.firstChild, Math.max(0, seed.length - 1));
        r.collapse(kind !== 'parenthetical');
        sel.removeAllRanges(); sel.addRange(r);
        doc.focus();
        touch(); draw(); showNow();
      };

      root.addEventListener('click', (e) => {
        const ins = e.target.closest('[data-sw-ins]');
        if (ins && can) { insert(ins.dataset.swIns); return; }
        const go = e.target.closest('[data-sw-go]');
        if (go) {
          const el = blocks()[Number(go.dataset.swGo)];
          if (!el) return;
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          if (can) {
            const sel = window.getSelection(); const r = document.createRange();
            r.selectNodeContents(el); r.collapse(false);
            sel.removeAllRanges(); sel.addRange(r); doc.focus();
          }
          showNow();
        }
      });
    },
  };
  MPH.view('script-add', {
    async load(ctx) {
      const { sb, api } = ctx;
      const pid = ctx.production.id;
      const st = uiState(ctx);
      const want = ctx.isClient ? null : st.ver;
      // one round trip: the version list, and the chosen version with its scenes embedded
      const pickQuery = (ver) => {
        const q = sb.from('scripts').select('*, scenes(id, num, heading, int_ext, day_night, location, synopsis, body, pages_eighths, sort)').eq('production_id', pid);
        return (ver ? q.eq('version', ver) : q.order('version', { ascending: false })).limit(1);
      };
      const [listRes, pickRes, setsRes] = await Promise.all([
        sb.from('scripts').select('id, version, title, source_type, file_path, locked, breakdown_status, breakdown_at, created_at, source, status').eq('production_id', pid).order('version'),
        pickQuery(want),
        sb.from('concept_sets').select('status').eq('production_id', pid),
      ]);
      const list = api.must(listRes);
      // with creative ideas in play, Script waits for the client's pick (productions without concepts are unaffected)
      const sets = setsRes.error ? [] : setsRes.data;
      const gate = sets.length && !sets.some((x) => x.status === 'selected') ? 'waiting' : null;
      const extra = await agentState(ctx);
      if (!list.length) return { list, script: null, scenes: [], gate, ...extra };
      const latest = list[list.length - 1];
      let script = api.must(pickRes)[0];
      if (!script) script = api.must(await pickQuery(null))[0]; // the remembered version was deleted
      const scenes = (script.scenes || []).sort((a, b) => (a.sort || 0) - (b.sort || 0));
      delete script.scenes;
      return { list, latest, script, scenes, hasFile: !ctx.isClient && !!script.file_path, gate, ...extra };
    },

    render(ctx, d) {
      const { ui, production: p } = ctx;
      if (!d.script && d.gate && !SCRIPT_OPEN.has(p.id)) {
        return `<div class="page">${ui.empty('lock', 'Script unlocks when the client picks an idea', 'Send the concept set from the Concepts screen; the client’s choice opens the script.',
          `<a class="btn btn-primary" href="#p.${esc(p.id)}.concepts">${ui.icon('lightbulb')}Open Concepts</a>${canWrite(ctx) ? ` <button class="btn btn-ghost" data-sc-open>Start the script anyway</button>` : ''}`)}</div>`;
      }
      // while the Script Agent is writing v1, its progress replaces the paste/upload form rather than sitting above it
      if (!d.script) return canWrite(ctx) && d.selected && agentBusy(d) ? writingPage(ctx, d)
        : emptyPage(ctx).replace(/(<div class="page[^"]*">)/, `$1${agentNote(ctx, d)}`);
      const st = uiState(ctx);
      const edit = canWrite(ctx);
      const s = d.script;
      const isLatest = s.id === d.latest.id;
      const hasScenes = d.scenes.length > 0;
      const hasText = !!(s.raw_text && s.raw_text.trim());
      const editing = edit && st.edit === s.id && hasText && !s.locked;
      const mode = hasScenes && (st.mode !== 'text' || !hasText) ? 'scenes' : hasText ? 'text' : 'file';
      const running = d.latest.breakdown_status === 'running';
      const latestHasScenes = isLatest ? hasScenes : null;

      const cta = !edit ? '' : !isLatest
        ? `<button class="btn btn-outline" data-a="ver" data-v="${d.latest.version}">${ui.icon('arrow-up-right')}Go to v${d.latest.version}</button>`
        : latestHasScenes
          ? `<a class="btn btn-primary" href="#p.${p.id}.breakdown">${ui.icon('scan-text')}Open AI breakdown</a>`
          : `<a class="btn btn-primary" href="#p.${p.id}.breakdown${running ? '' : '.run'}">${ui.icon(running ? 'loader' : 'sparkles')}${running ? 'Breakdown running' : 'Run AI breakdown'}</a>`;

      const sub = ctx.isClient
        ? `Script v${s.version}${hasScenes ? ` · ${d.scenes.length} scenes` : ''} · read only`
        : `Version ${s.version}${s.title ? ` · <span dir="auto">${esc(s.title)}</span>` : ''} · ${esc(SRC[s.source_type] || s.source_type)} · added ${MPH.date(s.created_at)}`;

      const toolbar = ctx.isClient ? '' : `
        <div class="sc-toolbar">
          <div class="seg sc-vers" role="tablist" aria-label="Script version">
            ${d.list.map((v) => `<button class="${v.id === s.id ? 'on' : ''}" role="tab" aria-selected="${v.id === s.id}" data-a="ver" data-v="${v.version}" title="${esc(v.title || `Version ${v.version}`)}">${v.locked ? ui.icon('lock') : ''}v${v.version}</button>`).join('')}
          </div>
          ${s.locked ? ui.pill('Locked', 'ok', 'lock') : ui.pill('Draft', '', 'pencil')}
          ${edit ? `<button class="btn btn-ghost btn-sm sc-lock" data-a="lock" role="switch" aria-checked="${s.locked}" title="${s.locked ? 'Unlock to allow edits' : 'Lock this version so nobody can edit its text'}"><span class="toggle ${s.locked ? 'on' : ''}" aria-hidden="true"></span>Lock version</button>` : ''}
          ${hasScenes && hasText && !editing ? `<span class="sep"></span>
            <div class="seg" role="tablist" aria-label="Display">${[['scenes', 'Scenes'], ['text', 'Original text']].map(([id, l]) => `<button class="${mode === id ? 'on' : ''}" role="tab" aria-selected="${mode === id}" data-a="mode" data-m="${id}">${l}</button>`).join('')}</div>` : ''}
          <span class="spacer"></span>
          ${edit && hasText && !s.locked && !editing ? `<button class="btn btn-outline btn-sm" data-a="edit">${ui.icon('pencil')}Edit text</button>` : ''}
          ${d.hasFile && mode !== 'file' ? `<button class="btn btn-outline btn-sm" data-sc-dl>${ui.icon('download')}Download original</button>` : ''}
        </div>`;

      const older = !isLatest && !ctx.isClient ? `
        <div class="callout info">${ui.icon('history')}<div class="grow small">You’re viewing <strong>v${s.version}</strong> from ${MPH.date(s.created_at, 'long')}. The current version is <strong>v${d.latest.version}</strong>, and the AI breakdown works from it.</div>
          <button class="btn btn-sm btn-outline" data-a="ver" data-v="${d.latest.version}">Back to v${d.latest.version}</button></div>` : '';

      const body = editing ? editorView(ctx, d) : mode === 'scenes' ? scenesView(ctx, d) : mode === 'text' ? textView(ctx, d) : fileView(ctx, d);

      return `
        <div class="page sc-page">
          ${ui.pageHead({
            eyebrow: 'Pre-production · Script',
            title: esc(p.title),
            sub,
            actions: `${cta}${edit ? `<button class="btn btn-outline" data-a="new">${ui.icon('plus')}New version</button>` : ''}`,
          })}
          ${agentNote(ctx, d)}
          ${toolbar}
          ${approvalBar(ctx, d)}
          ${older}
          ${body}
        </div>`;
    },

    mount(root, ctx, d) {
      // the Script Agent is writing: look again in a few seconds
      if (agentBusy(d)) setTimeout(() => { if (location.hash.startsWith(`#p.${ctx.production.id}.script`) && document.body.contains(root)) ctx.reload(); }, 7000);
      root.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-ap-act]');
        if (!b || b.disabled) return;
        const act = b.dataset.apAct, s0 = d.script;
        if (act === 'write') {
          b.disabled = true;
          try { await ctx.api.fn('agents', 'generate_script', { production_id: ctx.production.id }); ctx.toast('The Script Agent is writing the script', 'sparkles'); ctx.reload(); }
          catch (ex) { b.disabled = false; ctx.toastError(ex); }
          return;
        }
        if (act === 'behalf') return MPH.approve.onBehalf(ctx, { type: 'script', id: s0.id, title: `Script v${s0.version}` });
        if (act === 'email') return MPH.approve.email(ctx, { type: 'script', id: s0.id, title: `Script v${s0.version}` });
      });
      const open = root.querySelector('[data-sc-open]');
      if (open) open.addEventListener('click', () => { SCRIPT_OPEN.add(ctx.production.id); MPH.render(); });
      if (!d.script) {
        if (root.querySelector('[data-form]')) {
          bindForm(root, ctx, (created) => { uiState(ctx).ver = created.version; ctx.toast(`Script v${created.version} saved`); ctx.reload(); });
        }
        return;
      }
      const { sb, api } = ctx;
      const st = uiState(ctx);
      const s = d.script;

      // the original file is signed only when someone asks for it, so the page doesn't wait on storage
      root.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sc-dl]');
        if (!b || b.disabled) return;
        b.disabled = true;
        try {
          const { data, error } = await sb.storage.from('scripts').createSignedUrl(s.file_path, 600, { download: fileName(s.file_path) });
          if (error || !data) throw new Error(error ? error.message : 'Couldn’t prepare the download.');
          location.href = data.signedUrl;
        } catch (ex) { ctx.toastError(ex); } finally { b.disabled = false; }
      });

      const setActive = (id) => root.querySelectorAll('.sc-scn').forEach((x) => x.classList.toggle('on', x.dataset.id === id));

      const afterPaint = () => {
        const ta = root.querySelector('.sc-edit-ta');
        if (ta) {
          const c = root.querySelector('[data-ed-count]');
          ta.addEventListener('input', () => { c.textContent = `${words(ta.value).toLocaleString('en-US')} words`; });
        }
        if (root._scIO) { root._scIO.disconnect(); root._scIO = null; }
        const arts = root.querySelectorAll('.sc-scene[data-scene]');
        const content = document.getElementById('content');
        if (arts.length > 1 && content && 'IntersectionObserver' in window) {
          const io = new IntersectionObserver((entries) => {
            if (!root.isConnected) { io.disconnect(); return; }
            const top = entries.filter((x) => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
            if (top) setActive(top.target.dataset.scene);
          }, { root: content, rootMargin: '0px 0px -65% 0px' });
          arts.forEach((a) => io.observe(a));
          root._scIO = io;
        }
      };
      const repaint = () => { root.innerHTML = MPH.views['script-add'].render(ctx, d); MPH.icons(); afterPaint(); };
      afterPaint();

      const busy = (b, on, text) => {
        if (on) { b.dataset.label = b.innerHTML; b.disabled = true; b.innerHTML = `${ctx.ui.spinner()}${text}`; }
        else { b.disabled = false; if (b.dataset.label) b.innerHTML = b.dataset.label; MPH.icons(); }
      };

      root.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-a]');
        if (!b || !root.contains(b)) return;
        const a = b.dataset.a;

        if (a === 'ver') { st.ver = Number(b.dataset.v); st.edit = null; ctx.reload(); }
        else if (a === 'mode') { st.mode = b.dataset.m; repaint(); }
        else if (a === 'jump') {
          const t = root.querySelector(`#sc-s-${b.dataset.id}`);
          if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setActive(b.dataset.id);
        }
        else if (a === 'new') openNewVersion(ctx, d);
        else if (a === 'lock') {
          const next = !s.locked;
          b.disabled = true;
          try {
            api.must(await sb.from('scripts').update({ locked: next }).eq('id', s.id));
            s.locked = next;
            const row = d.list.find((x) => x.id === s.id); if (row) row.locked = next;
            if (next && st.edit === s.id) st.edit = null;
            repaint();
            ctx.toast(next ? `Script v${s.version} locked. Unlock it to edit the text.` : `Script v${s.version} unlocked`, next ? 'lock' : 'lock-open');
          } catch (ex) { b.disabled = false; ctx.toastError(ex); }
        }
        else if (a === 'edit') {
          st.edit = s.id; repaint();
          const ta = root.querySelector('.sc-edit-ta'); if (ta) ta.focus({ preventScroll: true });
        }
        else if (a === 'cancel-edit') {
          const ta = root.querySelector('.sc-edit-ta');
          if (ta && norm(ta.value) !== norm(s.raw_text) && !window.confirm('Discard your changes to the script text?')) return;
          st.edit = null; repaint();
        }
        else if (a === 'save-edit' || a === 'save-new') {
          const ta = root.querySelector('.sc-edit-ta');
          const text = norm(ta.value).trim();
          if (!text) { ta.focus(); return ctx.toast('The script can’t be empty.', 'triangle-alert', 'error'); }
          root.querySelectorAll('.sc-ed-foot .btn').forEach((x) => { x.disabled = true; });
          busy(b, true, 'Saving…');
          try {
            if (a === 'save-edit') {
              if (text !== norm(s.raw_text).trim()) api.must(await sb.from('scripts').update({ raw_text: text, language: langGuess(text) || s.language }).eq('id', s.id));
              s.raw_text = text; st.edit = null;
              repaint();
              ctx.toast(`Script v${s.version} saved`);
            } else {
              const version = await api.nextVersion('scripts', ctx.production.id);
              const created = api.must(await sb.from('scripts').insert({
                production_id: ctx.production.id, version, source_type: 'text', raw_text: text, language: langGuess(text) || s.language,
                title: `Edited from v${s.version}`, created_by: ctx.session.user.id,
              }).select('id, version').single());
              st.ver = created.version; st.edit = null;
              ctx.toast(`Saved as script v${created.version}`);
              ctx.reload();
            }
          } catch (ex) {
            root.querySelectorAll('.sc-ed-foot .btn').forEach((x) => { x.disabled = false; });
            busy(b, false);
            ctx.toastError(ex);
          }
        }
      });
    },
  });
})();
