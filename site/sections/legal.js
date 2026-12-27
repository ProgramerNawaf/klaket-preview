/* Renders a legal document into <main data-legal="terms|privacy">.

   One renderer for both pages, because they are the same shape: a title, a
   version line, an introduction, then numbered sections of paragraphs, lists
   and the occasional table. The language is already decided by lang.js before
   this runs — KL.lang — and changing it reloads the page, so there is nothing
   to swap in place here.

   TODO(...) markers in the text render as a visible marked span rather than
   disappearing into the prose. An unfilled company name should look wrong on
   the page, not read as if it were deliberate. */
(function () {
  const root = document.querySelector('[data-legal]');
  if (!root || !window.KLLEGAL) return;

  const lang = (window.KL && KL.lang) === 'ar' ? 'ar' : 'en';
  const doc = (KLLEGAL[root.getAttribute('data-legal')] || {})[lang];
  if (!doc) return;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* TODO(SOMETHING — a note) becomes a marked span carrying the note as a
     tooltip. The note is for whoever fills it in, not for the reader. */
  function marks(s) {
    return esc(s).replace(/TODO\(([^)]+)\)/g, (_, body) => {
      const [name, ...rest] = String(body).split('—');
      const note = rest.join('—').trim();
      return `<mark class="lg__todo"${note ? ` title="${esc(note)}"` : ''}>${esc(name.trim())}</mark>`;
    });
  }

  const paras = (list) => (list || []).map((t) => `<p>${marks(t)}</p>`).join('');

  function table(t) {
    if (!t) return '';
    const head = t.head.map((h) => `<th scope="col">${marks(h)}</th>`).join('');
    const rows = t.rows.map((r) => `<tr>${r.map((c, i) =>
      i === 0 ? `<th scope="row">${marks(c)}</th>` : `<td>${marks(c)}</td>`).join('')}</tr>`).join('');
    return `<div class="lg__scroll"><table class="lg__table">
      <thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  const fields = (list) => !list ? '' : `<dl class="lg__fields">${list.map(([k, v]) =>
    `<dt>${marks(k)}</dt><dd>${marks(v)}</dd>`).join('')}</dl>`;

  /* The numbers are read aloud too, so they follow the page's language rather
     than staying Latin inside Arabic prose. */
  const n = (i) => lang === 'ar'
    ? String(i).replace(/[0-9]/g, (c) => '٠١٢٣٤٥٦٧٨٩'[+c])
    : String(i);

  const body = (doc.sections || []).map((s, i) => `
    <section class="lg__sec" id="s${i + 1}">
      <h2><span class="lg__n" aria-hidden="true">${n(i + 1)}</span>${marks(s.h)}</h2>
      ${paras(s.p)}
      ${fields(s.fields)}
      ${table(s.table)}
      ${paras(s.after)}
    </section>`).join('');

  root.innerHTML = `
    <article class="lg">
      <header class="lg__head">
        <h1>${marks(doc.title)}</h1>
        <p class="lg__ver">${marks(doc.updated)}</p>
        ${paras(doc.intro)}
      </header>
      ${body}
    </article>`;

  document.title = doc.title + ' · Klaket';

  /* If anything is still unfilled, say so in the console rather than only on
     the page — this is the check a deploy script or a reviewer can grep for. */
  const left = root.querySelectorAll('.lg__todo').length;
  if (left) console.warn('[klaket] ' + left + ' unfilled TODO(...) in this legal document');
})();
