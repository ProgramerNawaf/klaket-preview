/* Saud's face — a slate that looks back at you.
 * ---------------------------------------------------------------------------
 * This is SAUD'S mark, not Klaket's. Klaket's is the talking slate in
 * docs/brand/README.md and `MPH.logo()`; nothing here touches it or its files.
 * Saud is the assistant who works inside Klaket, so his mark is built from the
 * same clapperboard — but it has eyes, and the arm is a brow rather than a clap.
 *
 * It carries state, which is the whole reason it is drawn inline rather than
 * loaded as an <img>. Five moods, CSS only:
 *
 *   ready      resting, blinks about every five seconds
 *   listening  the arm lifts like a raised brow, eyes widen
 *   working    the arm claps on a 1.15s beat, the eyes track side to side
 *   done       the eyes become two smiles
 *   error      flat eyes, arm shut
 *
 * All of it stops under prefers-reduced-motion, where each mood still reads
 * from its resting pose — "working" with no clap is still a shut slate, which
 * is the point of giving the moods different shapes and not just different
 * speeds.
 *
 * NOT MIRRORED IN ARABIC. A face is a face in both directions; flipping it
 * would put the arm's hinge on the wrong side of a thing everyone recognises.
 * This is the one piece of Klaket chrome that is deliberately not logical.
 *
 * FIRST DRAWING, NO TRADEMARK CHECK. Easy to swap on purpose: the geometry
 * lives here and nowhere else on this side, and docs/brand/saud-face.svg is a
 * static export of the resting pose for anything outside the app. The panel
 * has its own copy because it is a separate origin and bundle — see
 * agent/app/components/chat/SlateFace.tsx, and the test that holds the two
 * copies to the same path data.
 */
(() => {
  const MPH = (window.MPH = window.MPH || {});

  /* viewBox 64. Ported from the approved mock-up
     (docs/ux/design/saud-slate-mockup.html, M.face). */
  const GEOMETRY = `
    <g class="sf-stick">
      <rect class="sf-body" x="10" y="12.5" width="44" height="8.5" rx="3"/>
      <path class="sf-accent" d="M20 12.5h7l-5 8.5h-7zM34 12.5h7l-5 8.5h-7zM48 12.5h3a3 3 0 0 1 3 3v2l-2 3.5h-9z"/>
    </g>
    <path class="sf-body" d="M10 26a2 2 0 0 1 2-2h40a2 2 0 0 1 2 2v21a8 8 0 0 1-8 8h-1l3 7-11-7H18a8 8 0 0 1-8-8z"/>
    <g class="sf-eyes">
      <rect class="sf-ink sf-eye" x="20.5" y="33" width="6.5" height="13" rx="3.25"/>
      <rect class="sf-ink sf-eye" x="37" y="33" width="6.5" height="13" rx="3.25"/>
    </g>
    <path class="sf-smile" d="M19 42q5-7 10 0M35 42q5-7 10 0"/>
    <path class="sf-flat" d="M20 40h7M37 40h7"/>`;

  const MOODS = new Set(['ready', 'listening', 'working', 'done', 'error']);

  /**
   * @param {object} [o]
   * @param {number} [o.size]        px, square. 36 in the panel header, 20 in the top bar.
   * @param {string} [o.mood]        ready | listening | working | done | error
   * @param {boolean} [o.decorative] true when something beside it already names Saud
   * @param {string} [o.label]       accessible name when it is not decorative
   */
  MPH.saudFace = (o) => {
    const opt = o || {};
    const size = Number(opt.size) > 0 ? Number(opt.size) : 32;
    /* An unknown mood resolves to ready rather than throwing or rendering
       nothing: a face is chrome, and chrome that disappears on a typo is worse
       than one showing the resting pose. */
    const mood = MOODS.has(opt.mood) ? opt.mood : 'ready';
    /* Decorative by default. Every place this is used — the button, the header,
       beside an answer — already has Saud's name next to it in text, so a second
       announcement is noise in a screen reader. */
    const a11y = opt.decorative === false && opt.label
      ? `role="img" aria-label="${MPH.esc(opt.label)}"`
      : 'aria-hidden="true"';
    return `<span class="sf" data-mood="${mood}" style="--sf-size:${size}px" ${a11y}>`
      + `<svg viewBox="0 0 64 64" focusable="false">${GEOMETRY}</svg></span>`;
  };

  /** Change a rendered face's mood in place, without rebuilding it. */
  MPH.saudFace.setMood = (el, mood) => {
    if (!el) return;
    const face = el.matches && el.matches('.sf') ? el : el.querySelector('.sf');
    if (face) face.dataset.mood = MOODS.has(mood) ? mood : 'ready';
  };

  MPH.saudFace.MOODS = MOODS;
})();
