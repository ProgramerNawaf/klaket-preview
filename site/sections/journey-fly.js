/* J1, the journey: one fixed canvas, scroll flies a camera through a 3D film set.

   The architecture is vectrfl.com's, verified live: there is no pinning of the
   3D. One `position: fixed` full-viewport canvas sits behind the content at a
   low z-index and an ordinary tall section scrolls over it. Scroll progress
   drives a camera along a Catmull-Rom path through the set, a glowing line
   traces the route ahead of it, and the step list rides over the top in a
   sticky column where the active step opens and the rest collapse to a line.

   The scenario, Nawaf's own: the camera flies in across a set, pushes in over
   the shoulder of the film camera, and at the lens the Klaket board comes into
   focus. We fly through the board and the six steps play out as six stations
   down a corridor. Wherever the AI does the work it is the same signature every
   time: a teal bar passes over the thing and leaves it organised. That
   repetition is the whole reason the scene is legible.

   Everything is driven straight off scroll progress in one frame function.
   There is no GSAP timeline for the 3D, no second Lenis and no private rAF:
   the loop is KL.paint, and it is released whenever the section is off screen.

   three is only ever reached through the kit, never imported from vendor here,
   so there is exactly one copy of it on the page. */
import * as K from '../core/three-kit.js';

(function () {
  let THREE;   // handed over by the kit's stage, below
  const root = document.querySelector('.jfly');
  const D = window.KLDATA;
  if (!root || !D || !D.journey) return;

  const J = D.journey;
  const KL = window.KL || {};
  const STEPS = J.steps;
  const small = () => window.matchMedia('(max-width: 860px)').matches;

  /* Which journey this is.

     The set, the corridor, the camera path, the route line and the step column
     are the same on both pages: it is one scene and one argument shape. What
     differs is who the reader is, and therefore which six things happen to
     them. The production page watches work being organised; the freelancer
     page watches a profile being found, booked and credited, which is a
     different story told with the same furniture.

     Stations 01 and 05 are shared in spirit and rebuilt here anyway (01 gains
     the one beat the crew story needs, the contact details locking away), and
     05 is reused verbatim: a clap is a clap whoever is holding the board. */
  const CREW = document.documentElement.dataset.audience === 'crew';
  /* The slots the crew build takes over. Anything in here is never constructed
     for the production page, and never constructed twice. */
  const CREW_TAKES = new Set([0, 1, 2, 3, 5]);

  /* The height this scene measures itself against, held still.

     window.innerHeight gains and loses the height of the address bar every
     time a phone decides to show or hide it, which on a fast scroll is
     several times a second. This scene turns scroll position into a position
     along a flight path, so every one of those is the camera jumping. The
     number only changes when the window really changes - a rotation, a
     desktop window being dragged - which is what the 120px threshold is. */
  let VH = window.innerHeight;
  window.addEventListener('resize', () => {
    if (Math.abs(window.innerHeight - VH) > 120) VH = window.innerHeight;
  }, { passive: true });

  /* Scroll budget: the fly-in across the set, then one window per step. */
  const INTRO_P = 0.13;
  const WIN = (1 - INTRO_P) / STEPS.length;

  const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const seg = (t, a, b) => cl((t - a) / (b - a));
  const outCubic = (t) => 1 - Math.pow(1 - t, 3);
  const inOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ================================================================ markup */

  function passBand(x, y, w) {
    /* The AI signature as a still: the bright edge plus its haze, drawn once
       and reused by every drawing so the six read as one idea. */
    let s = `<rect x="${x}" y="${y}" width="${w}" height="2.5" class="f-pass"/>`;
    [0.3, 0.17, 0.08].forEach((o, k) => {
      s += `<rect x="${x}" y="${(y + 2.5 + k * 9).toFixed(1)}" width="${w}" height="9" class="f-pass" opacity="${o}"/>`;
    });
    return s;
  }

  const bar = (x, y, w, h, cls, extra = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(2, h / 2)}" class="${cls}" ${extra}/>`;

  /* 01 a deck, a voice note and a paragraph resolve into one structured brief. */
  function draw1() {
    let scraps = '';
    /* deck slide */
    scraps += `<g transform="translate(16 26) rotate(-7)">${bar(0, 0, 84, 54, 'f-dark')}${bar(8, 8, 44, 7, 'f-tint')}${bar(8, 22, 66, 5, 'f-dim')}${bar(8, 32, 50, 5, 'f-dim')}${bar(8, 42, 60, 5, 'f-dim')}</g>`;
    /* voice note */
    scraps += `<g transform="translate(10 98) rotate(4)">${bar(0, 0, 96, 26, 'f-dark')}`;
    for (let i = 0; i < 11; i++) {
      const h = 4 + ((i * 7) % 13);
      scraps += bar(10 + i * 7, 13 - h / 2, 3, h, 'f-dim');
    }
    scraps += `</g>`;
    /* a paragraph off a phone */
    scraps += `<g transform="translate(22 142) rotate(-3)">${bar(0, 0, 80, 56, 'f-dark')}${bar(8, 10, 62, 5, 'f-dim')}${bar(8, 21, 48, 5, 'f-dim')}${bar(8, 32, 58, 5, 'f-dim')}${bar(8, 43, 34, 5, 'f-dim')}</g>`;

    let rows = '';
    for (let i = 0; i < 5; i++) {
      const y = 76 + i * 23;
      rows += `<g>${bar(206, y, 34, 6, 'f-tint')}${bar(248, y - 2, i === 4 ? 52 : 86, 10, 'f-dim')}</g>`;
    }

    return svg(`
      <g class="before">${scraps}</g>
      <path d="M150 110 L186 110" class="s-tint"/><path d="M180 104 L188 110 L180 116" class="s-tint"/>
      ${bar(196, 20, 150, 180, 'f-paper')}
      ${bar(196, 20, 150, 30, 'f-teal')}
      ${bar(206, 31, 56, 8, 'f-paper', 'opacity=".9"')}
      <g class="after">${rows}</g>
      <g class="pass">${passBand(196, 122, 150)}</g>`);
  }

  /* 02 three concepts come out, the client picks one, and the script and the
     treatment are written from it, with the earlier versions kept behind. */
  function draw2() {
    const concept = (x, k) => `<g transform="translate(${x} 72)">
      ${bar(0, 0, 40, 56, 'f-paper')}
      ${bar(4, 4, 32, 24, ['f-c1', 'f-c4', 'f-teal'][k])}
      <circle cx="${[26, 12, 20][k]}" cy="${[11, 13, 15][k]}" r="4.5" class="f-paper" opacity=".8"/>
      ${bar(4, 34, 26, 4, 'f-dim')}${bar(4, 42, 18, 4, 'f-dim')}
    </g>`;
    let lines = '';
    for (let i = 0; i < 9; i++) lines += bar(184, 54 + i * 13, 26 + ((i * 29) % 30), 5, 'f-dim');
    let frames = '';
    for (let i = 0; i < 3; i++) frames += bar(266 + i * 27, 94, 23, 16, 'f-paper', 'opacity=".85"');
    return svg(`
      <g class="before">${concept(10, 0)}${concept(110, 2)}</g>
      ${concept(60, 1)}
      <path d="M104 100 L166 100" class="s-tint"/><path d="M160 94 L168 100 L160 106" class="s-tint"/>
      ${bar(184, 34, 66, 150, 'f-dim')}${bar(180, 30, 66, 150, 'f-c4')}
      ${bar(176, 26, 66, 150, 'f-paper')}
      ${bar(184, 36, 30, 6, 'f-teal')}
      <g class="after">
        <g><circle cx="98" cy="72" r="9" class="f-tint"/><path d="M93.5 72.5 L97 76 L103 68.5" class="s-ink" stroke-width="2"/></g>
        <g>${lines}</g>
        <g>${bar(258, 72, 92, 62, 'f-teal')}${bar(266, 80, 36, 6, 'f-paper')}${frames}${bar(266, 118, 60, 4, 'f-tint')}</g>
      </g>
      <g class="pass">${passBand(176, 104, 66)}</g>`);
  }

  /* 03 the pass draws the storyboard frame by frame, the budget adds itself up
     beside it, and the crew rates take a label so only producers see them. */
  function draw3() {
    let frames = '';
    let shots = '';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const x = 20 + c * 70;
        const y = 26 + r * 60;
        const k = (r * 3 + c) % 3;
        frames += bar(x, y, 64, 38, 'f-ground');
        let s = '';
        if (k === 0) s = `${bar(x, y + 26, 64, 1.5, 'f-dim')}${bar(x + 40, y + 14, 4, 12, 'f-paper')}<circle cx="${x + 14}" cy="${y + 10}" r="4" class="f-tint"/>`;
        if (k === 1) s = `${bar(x + 26, y + 18, 14, 20, 'f-paper')}<circle cx="${x + 33}" cy="${y + 12}" r="6" class="f-paper"/>`;
        if (k === 2) s = `<circle cx="${x + 32}" cy="${y + 17}" r="12" class="f-paper"/>${bar(x + 14, y + 30, 36, 8, 'f-paper')}`;
        shots += `<g>${s}${bar(x, y + 42, 18, 5, 'f-tint')}</g>`;
      }
    }
    let rows = '';
    for (let i = 0; i < 6; i++) {
      const y = 82 + i * 18;
      rows += bar(252, y, 38, 5, 'f-dim') + (i === 3 ? '' : bar(312, y, 28, 5, 'f-teal'));
    }
    return svg(`
      ${bar(10, 16, 220, 188, 'f-dark')}
      ${frames}
      ${bar(244, 70, 106, 130, 'f-paper')}
      ${rows}
      <g class="after">
        ${shots}
        <g>${bar(248, 132, 98, 16, 'f-teal')}
          <path d="M327 139 v-3 a4 4 0 0 1 8 0 v3" class="s-paper" stroke-width="1.6"/>${bar(325, 139, 12, 7, 'f-paper')}</g>
      </g>
      <g class="pass">${passBand(10, 112, 220)}</g>
      <g transform="translate(246 56)">
        <text x="0" y="0" class="jnum jnum--is">48K</text>
        <text x="2" y="-42" class="junit">SAR</text>
      </g>`);
  }

  /* 04 one sheet multiplies out to the crew and the receipts light up. */
  function draw4() {
    let flying = '';
    [[128, 52, -12], [146, 96, 6], [126, 142, -5]].forEach(([x, y, r]) => {
      flying += `<g transform="translate(${x} ${y}) rotate(${r})">${bar(0, 0, 40, 52, 'f-dark')}${bar(0, 0, 40, 9, 'f-tint')}${bar(5, 16, 28, 4, 'f-dim')}${bar(5, 25, 22, 4, 'f-dim')}</g>`;
    });
    let crew = '';
    for (let i = 0; i < 9; i++) {
      const x = 236 + (i % 3) * 40;
      const y = 36 + Math.floor(i / 3) * 58;
      const read = i < 6;
      crew += `<g transform="translate(${x} ${y})" class="${read ? 'jread' : ''}">
        <circle cx="12" cy="12" r="11" class="${read ? 'f-teal' : 'f-dim'}"/>
        ${read ? '<path d="M7 12.5 L10.5 16 L17.5 8.5" fill="none" stroke="currentColor" stroke-width="2.2" class="s-paper"/>'
               : '<circle cx="12" cy="12" r="3.2" class="f-dark"/>'}
      </g>`;
    }
    return svg(`
      ${bar(16, 40, 92, 140, 'f-paper')}
      ${bar(16, 40, 92, 22, 'f-teal')}
      ${bar(24, 48, 40, 7, 'f-paper', 'opacity=".9"')}
      <g class="before">${[0, 1, 2, 3, 4].map((i) => bar(24, 76 + i * 18, i === 4 ? 40 : 70, 6, 'f-dim')).join('')}</g>
      <g class="before">${flying}</g>
      <path d="M112 110 C160 110 184 72 214 62" class="s-tint" opacity=".5"/>
      <path d="M112 110 L214 110" class="s-tint" opacity=".5"/>
      <path d="M112 110 C160 110 184 148 214 158" class="s-tint" opacity=".5"/>
      <g class="after">${crew}</g>
      <g class="pass">${passBand(16, 104, 92)}</g>`);
  }

  /* 05 the board claps, the flash, the shots tick off. The one use of signal. */
  function draw5() {
    let stripes = '';
    /* The bar carries the mark's 45 degree stripes, so they are skewed, not upright. */
    for (let i = -3; i < 16; i++) stripes += bar(i * 22, -16, 11, 64, 'f-paper');
    let ticks = '';
    for (let i = 0; i < 8; i++) {
      const done = i < 6;
      ticks += `<g transform="translate(286 ${34 + i * 21})">${bar(0, 0, 16, 16, done ? 'f-teal' : 'f-dark')}${done ? '<path d="M3.5 8.5 L6.5 11.5 L12.5 5" fill="none" stroke="currentColor" stroke-width="2" class="s-paper"/>' : ''}</g>`;
    }
    return svg(`
      <circle cx="140" cy="108" r="104" class="f-paper" opacity=".07"/>
      <circle cx="140" cy="108" r="66" class="f-paper" opacity=".07"/>
      ${bar(26, 56, 228, 126, 'f-teal')}
      <g class="after">
        <g>${[0, 1, 2].map((i) => `${bar(42, 78 + i * 34, 30, 5, 'f-paper', 'opacity=".55"')}${bar(42, 88 + i * 34, 54, 14, 'f-paper')}`).join('')}
           ${[0, 1, 2].map((i) => `${bar(124, 78 + i * 34, 30, 5, 'f-paper', 'opacity=".55"')}${bar(124, 88 + i * 34, 54, 14, 'f-paper')}`).join('')}</g>
        <g>${ticks}</g>
      </g>
      <g transform="translate(26 30)" clip-path="url(#jfly-clip5)">${bar(0, 0, 228, 30, 'f-dark')}<g transform="skewX(-38)">${stripes}</g></g>
      <circle cx="230" cy="74" r="7" class="f-sig"/>
      <g class="pass">${passBand(26, 120, 228)}</g>
      <defs><clipPath id="jfly-clip5"><rect x="0" y="0" width="228" height="30" rx="2"/></clipPath></defs>`);
  }

  /* 06 the strip winds onto the reel and the set goes dark and calm. */
  function draw6() {
    const tone = ['f-c1', 'f-c2', 'f-c3', 'f-c4'];
    let strip = '';
    for (let i = 0; i < 7; i++) {
      const x = 18 + i * 38;
      strip += bar(x, 90, 30, 36, tone[i % 4]);
      for (let k = 0; k < 2; k++) {
        strip += bar(x + 4, k ? 130 : 80, 7, 6, 'f-dark');
        strip += bar(x + 19, k ? 130 : 80, 7, 6, 'f-dark');
      }
    }
    return svg(`
      ${bar(10, 74, 268, 68, 'f-dark')}
      <g>${strip}</g>
      ${bar(10, 74, 118, 68, 'f-ground', 'opacity=".86"')}
      ${bar(128, 74, 46, 68, 'f-ground', 'opacity=".45"')}
      <g class="after">
        <circle cx="286" cy="108" r="52" class="f-dark"/>
        <circle cx="286" cy="108" r="50" fill="none" class="s-tint"/>
        <circle cx="286" cy="108" r="30" fill="none" class="s-tint" opacity=".5"/>
        <circle cx="286" cy="108" r="11" class="f-teal"/>
        <path d="M278 160 C300 150 316 128 318 108" fill="none" class="s-tint" opacity=".45"/>
        ${bar(70, 196, 200, 2, 'f-tint')}
      </g>
      <g class="pass">${passBand(10, 120, 268)}</g>`);
  }

  function svg(inner) {
    return `<svg viewBox="0 0 360 220" role="presentation" focusable="false">${inner}</svg>`;
  }


  /* ================================================== the freelancer's six
     The flat versions. These are what reduced motion, a dead GL context and
     an old phone actually get, so each one has to make its step on its own.
     Same vocabulary as the production six — .before is what it was, .after is
     what the step leaves behind, .pass is the band — so the two pages read as
     one piece of design even though they argue different things. */

  /* A person, drawn the way the marketplace card draws one: a face filling
     the frame with a craft line under it. The whole crew story is told in
     these, at four sizes, so it is one shape repeated rather than six. */
  function faceCard(x, y, w, h, cls, headCls) {
    const r = Math.min(w, h) * 0.17;
    return `<g transform="translate(${x} ${y})">
      ${bar(0, 0, w, h, cls)}
      <circle cx="${(w / 2).toFixed(1)}" cy="${(h * 0.38).toFixed(1)}" r="${r.toFixed(1)}" class="${headCls}"/>
      ${bar(w * 0.18, h * 0.62, w * 0.64, h * 0.075, headCls, 'opacity=".75"')}
      ${bar(w * 0.28, h * 0.78, w * 0.44, h * 0.06, headCls, 'opacity=".45"')}
    </g>`;
  }

  /* c01 an old CV, a reel link and dates in your head become one card — and
     the phone number and the email visibly do NOT go on it. */
  function cdraw1() {
    let scraps = '';
    scraps += `<g transform="translate(12 24) rotate(-6)">${bar(0, 0, 80, 50, 'f-dark')}${bar(8, 8, 38, 6, 'f-dim')}${bar(8, 20, 60, 4, 'f-dim')}${bar(8, 29, 44, 4, 'f-dim')}${bar(8, 38, 54, 4, 'f-dim')}</g>`;
    scraps += `<g transform="translate(8 92) rotate(5)">${bar(0, 0, 92, 24, 'f-dark')}<circle cx="16" cy="12" r="7" class="f-tint"/><path d="M13 8.5 L21 12 L13 15.5 Z" class="f-dark"/>${bar(30, 10, 52, 4, 'f-dim')}</g>`;
    scraps += `<g transform="translate(18 134) rotate(-3)">${bar(0, 0, 76, 46, 'f-dark')}`;
    for (let i = 0; i < 10; i++) scraps += bar(8 + (i % 5) * 14, 10 + Math.floor(i / 5) * 16, 10, 10, i === 3 || i === 7 ? 'f-tint' : 'f-dim');
    scraps += `</g>`;

    let rows = '';
    ['craft', 'city', 'years'].forEach((_, i) => {
      const y = 112 + i * 20;
      rows += `<g>${bar(214, y, 30, 6, 'f-tint')}${bar(252, y - 2, i === 2 ? 40 : 72, 9, 'f-dim')}</g>`;
    });

    return svg(`
      <g class="before">${scraps}</g>
      <path d="M118 110 L154 110" class="s-tint"/><path d="M148 104 L156 110 L148 116" class="s-tint"/>
      ${bar(200, 16, 146, 150, 'f-paper')}
      ${faceCard(212, 26, 56, 70, 'f-dim', 'f-paper')}
      ${bar(278, 34, 56, 8, 'f-teal')}${bar(278, 50, 40, 6, 'f-dim')}
      <g class="after">
        <g>${rows}</g>
        <g>
          ${bar(200, 178, 68, 26, 'f-dark')}${bar(208, 186, 40, 4, 'f-dim')}${bar(208, 194, 30, 4, 'f-dim')}
          ${bar(278, 178, 68, 26, 'f-dark')}${bar(286, 186, 44, 4, 'f-dim')}${bar(286, 194, 26, 4, 'f-dim')}
          <g transform="translate(262 176)">
            <path d="M6 10 v-4 a6 6 0 0 1 12 0 v4" class="s-tint" fill="none" stroke-width="2.5"/>
            ${bar(2, 9, 20, 15, 'f-tint')}
          </g>
        </g>
      </g>`);
  }

  /* c02 forty cards, the filter sweeps three times, one is left standing. */
  function cdraw2() {
    const COLS = 7, ROWS = 5, W = 34, H = 30, GX = 4, GY = 5;
    const MINE = 17;                       // middle of the field, so it is found, not first
    let grid = '', kept = '';
    for (let i = 0; i < COLS * ROWS; i++) {
      const x = 6 + (i % COLS) * (W + GX);
      const y = 16 + Math.floor(i / COLS) * (H + GY);
      if (i === MINE) continue;
      /* The ones a filter would drop are already faint here: the still has to
         say "most of these go" without being able to move. */
      grid += faceCard(x, y, W, H, 'f-dark', 'f-dim');
    }
    const mx = 6 + (MINE % COLS) * (W + GX), my = 16 + Math.floor(MINE / COLS) * (H + GY);
    kept += `<g transform="translate(${mx - 7} ${my - 7})">${faceCard(0, 0, W + 14, H + 14, 'f-paper', 'f-teal')}</g>`;
    kept += `<g transform="translate(${mx - 7} ${my + H + 11})">`;
    for (let k = 0; k < 5; k++) kept += `<path d="M${4 + k * 9} 4 l2.6 5.3 5.8.9 -4.2 4.1 1 5.8 -5.2-2.7 -5.2 2.7 1-5.8 -4.2-4.1 5.8-.9z" class="${k < 4 ? 'f-tint' : 'f-dim'}"/>`;
    kept += `${bar(50, 6, 34, 7, 'f-tint')}</g>`;
    return svg(`
      <g class="before">${grid}</g>
      <g class="after">${kept}</g>
      <g class="pass">${passBand(6, 70, 348)}</g>`);
  }

  /* c03 one request, and the money line completes itself. */
  function cdraw3() {
    const row = (y, label, val, w) => `<g>${bar(150, y, 26, 5, 'f-tint')}${bar(184, y - 2, w, 9, 'f-dim')}${val ? bar(184 + w + 6, y - 2, 18, 9, 'f-teal') : ''}</g>`;
    /* the days their calendar already had: struck, not coloured. Signal red is
       spent on the clap in 05 and the guide allows it once. */
    let clash = '';
    for (let i = 0; i < 6; i++) {
      const x = 150 + i * 26, hit = i === 2 || i === 3;
      clash += `${bar(x, 170, 20, 20, hit ? 'f-paper' : 'f-dark')}`;
      if (hit) clash += `<path d="M${x + 3} 173 L${x + 17} 187 M${x + 17} 173 L${x + 3} 187" class="s-ink" stroke-width="2.5"/>`;
    }
    return svg(`
      <g class="before">${faceCard(10, 40, 108, 130, 'f-dim', 'f-dark')}</g>
      ${bar(140, 14, 212, 142, 'f-dark')}
      ${bar(140, 14, 212, 22, 'f-teal')}${bar(150, 21, 58, 8, 'f-paper', 'opacity=".9"')}
      <g class="after">
        <g>${row(50, 'role', false, 92)}</g>
        <g>${row(72, 'when', false, 112)}</g>
        <g>${row(94, 'where', false, 74)}</g>
        <g>${bar(150, 116, 90, 3, 'f-dim')}</g>
        <g>${bar(150, 126, 44, 18, 'f-tint')}${bar(200, 126, 22, 18, 'f-dim')}${bar(228, 126, 70, 18, 'f-teal')}</g>
        <g>${clash}</g>
      </g>
      <g class="pass">${passBand(140, 100, 212)}</g>`);
  }

  /* c04 one yes, and four things move: the crew list, the calendar, the lock,
     the sheet. */
  function cdraw4() {
    let crew = '';
    for (let i = 0; i < 5; i++) {
      const y = 22 + i * 24, mine = i === 2;
      crew += `<g>${bar(206, y, 140, 19, mine ? 'f-paper' : 'f-dark')}<circle cx="217" cy="${y + 9.5}" r="6" class="${mine ? 'f-teal' : 'f-dim'}"/>${bar(230, y + 6, mine ? 66 : 50, 6, mine ? 'f-teal' : 'f-dim')}</g>`;
    }
    let cal = '';
    for (let i = 0; i < 12; i++) {
      const booked = i >= 4 && i <= 7;
      cal += bar(206 + i * 12, 150, 9, 16, booked ? 'f-teal' : 'f-dark');
    }
    return svg(`
      <g class="before">${bar(10, 20, 170, 36, 'f-dark')}${bar(20, 31, 70, 7, 'f-dim')}</g>
      <g class="after">
        <g><g transform="translate(22 24)"><circle cx="14" cy="14" r="14" class="f-tint"/><path d="M7.5 14.5 L12 19 L21 9" class="s-ink" stroke-width="3" fill="none"/></g>${bar(60, 32, 76, 9, 'f-tint')}</g>
        <g>${crew}</g>
        <g>${cal}${bar(206, 172, 48, 4, 'f-tint')}</g>
        <g transform="translate(16 78)">
          <path d="M22 14 v-4 a6 6 0 0 1 12 0 v4" class="s-tint" fill="none" stroke-width="2.5"/>
          ${bar(2, 13, 20, 15, 'f-tint')}
          ${bar(28, 36, 86, 9, 'f-dim')}${bar(28, 50, 64, 9, 'f-dim')}
        </g>
        <g>${bar(16, 128, 160, 62, 'f-paper')}${bar(16, 128, 160, 16, 'f-teal')}${bar(26, 154, 50, 7, 'f-tint')}${bar(84, 154, 80, 7, 'f-dim')}${bar(26, 168, 36, 7, 'f-dim')}${bar(70, 168, 94, 7, 'f-dim')}</g>
      </g>`);
  }

  /* c06 the credit stamps itself, the rating lands on the craft, and the same
     field from 02 comes back with you nearer the front. */
  function cdraw6() {
    let behind = '';
    for (let i = 0; i < 8; i++) behind += faceCard(188 + (i % 4) * 42, 24 + Math.floor(i / 4) * 44, 36, 38, 'f-dark', 'f-dim');
    let stars = '';
    for (let k = 0; k < 5; k++) stars += `<path d="M${20 + k * 20} 150 l3.4 6.9 7.6 1.1 -5.5 5.4 1.3 7.6 -6.8-3.6 -6.8 3.6 1.3-7.6 -5.5-5.4 7.6-1.1z" class="${k < 5 ? 'f-tint' : 'f-dim'}"/>`;
    return svg(`
      <g class="before">${behind}</g>
      ${faceCard(14, 16, 150, 116, 'f-paper', 'f-teal')}
      <g class="after">
        <g>${bar(14, 140, 150, 1.5, 'f-dim')}</g>
        <g>${bar(14, 150, 110, 11, 'f-dim')}${bar(14, 168, 86, 11, 'f-dim')}
           <g transform="translate(132 146)"><circle cx="10" cy="10" r="10" class="f-tint"/><path d="M5.5 10.5 L9 14 L15 6.5" class="s-ink" stroke-width="2.5" fill="none"/></g></g>
        <g>${stars}</g>
        <g><path d="M300 150 L300 112" class="s-tint"/><path d="M294 118 L300 110 L306 118" class="s-tint"/>
           ${faceCard(252, 60, 44, 46, 'f-paper', 'f-teal')}</g>
      </g>
      <g class="pass">${passBand(188, 96, 168)}</g>`);
  }

  /* 05 is the clap, and it belongs to both: reused verbatim rather than redrawn. */
  const DRAWS = CREW
    ? [cdraw1, cdraw2, cdraw3, cdraw4, draw5, cdraw6]
    : [draw1, draw2, draw3, draw4, draw5, draw6];

  root.innerHTML = `
    <div class="jfly__sky" aria-hidden="true">
      <canvas class="jfly__canvas"></canvas>
      <div class="jfly__flash"></div>
    </div>
    <div class="jfly__hold">
      <div class="jfly__panel">
        <h2 class="jfly__title" id="jfly-title">${J.title}</h2>
        <div class="jfly__col">
          <div class="jfly__list">
            <ol class="jfly__steps">
              ${STEPS.map((s, i) => `
                <li class="jfly__step${i === 0 ? ' is-on' : ''}" data-i="${i}"${i === 0 ? ' aria-current="step"' : ''}>
                  <h3><button class="jfly__btn" type="button" data-i="${i}">
                    <span class="jfly__n">${s.n}</span><span class="jfly__ttl">${s.title}</span>
                  </button></h3>
                  <div class="jfly__fold"><p class="jfly__body"><span>${s.body}</span></p></div>
                  <figure class="jfly__draw">${DRAWS[i]()}</figure>
                </li>`).join('')}
            </ol>
          </div>
        </div>
      </div>
    </div>`;

  const sky = root.querySelector('.jfly__sky');
  const canvas = root.querySelector('.jfly__canvas');
  const flash = root.querySelector('.jfly__flash');
  const list = root.querySelector('.jfly__list');
  const stepEls = [...root.querySelectorAll('.jfly__step')];

  /* null, not -1: flat mode clears the list with setActive(-1), and starting at
     -1 would make that a no-op and leave aria-current on the first step. */
  let active = null;
  function setActive(i) {
    if (i === active) return;
    active = i;
    stepEls.forEach((el, k) => {
      el.classList.toggle('is-on', k === i);
      if (k === i) el.setAttribute('aria-current', 'step');
      else el.removeAttribute('aria-current');
    });
  }

  /* A step title is a real button, so the list doubles as the section's own
     nav: keyboard or click puts you at that waypoint. */
  root.querySelectorAll('.jfly__btn').forEach((b) => {
    b.addEventListener('click', () => {
      const i = +b.dataset.i;
      if (root.classList.contains('jfly--flat')) {
        const li = stepEls[i];
        if (KL.lenis) KL.lenis.scrollTo(li, { offset: -80 });
        else li.scrollIntoView({ block: 'center' });
        return;
      }
      const span = root.offsetHeight - VH;
      const y = root.offsetTop + span * (INTRO_P + (i + 0.42) * WIN);
      if (KL.lenis) KL.lenis.scrollTo(y);
      else window.scrollTo({ top: y, behavior: 'smooth' });
    });
  });

  /* ================================================================== flat
     Built first and on purpose: it is what anyone on reduced motion, an old
     phone or a dead GL context actually gets, and it has to make the same
     argument on its own. */
  function flat() {
    root.classList.add('jfly--flat');
    root.classList.remove('jfly--3d');
    setActive(-1);
    if (!KL.ScrollTrigger || KL.reduced) return;
    stepEls.forEach((el) => {
      KL.ScrollTrigger.create({
        trigger: el,
        start: 'top 78%',
        end: 'bottom 20%',
        onToggle: (self) => el.classList.toggle('is-near', self.isActive),
      });
    });
  }

  if (!K.supported() || KL.reduced || !KL.paint) { flat(); return; }

  /* =================================================================== 3D */
  root.classList.add('jfly--3d');

  let stage;
  try {
    stage = K.makeStage(canvas, { fov: 42, fog: K.C.ink, fogNear: 10, fogFar: 70 });
  } catch (e) {
    flat();
    return;
  }
  THREE = stage.THREE;
  const { scene, camera, renderer } = stage;
  camera.far = 220;
  camera.updateProjectionMatrix();

  const C = K.C;
  /* The pass, the read receipts and the ticked shots are all the same idea: a
     thing is done. They take the brand's accent, which is the teal tint in the
     colour brand and the signal red in mono, where teal tint is plain white and
     would vanish against a paper card. */
  const ACCENT = (() => {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw);
    if (!m) return C.tealTint;
    const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
    return parseInt(h, 16);
  })();
  const lights = K.lightRig(scene);
  /* The rig is shared with the other 3D sections, so it is lifted here rather
     than in the kit. A phone is looked at in daylight, on a screen a fifth the
     size, with the set behind type instead of beside it - the same exposure
     that reads as a lit room on a laptop reads as a dark one there. */
  const ambient = scene.children.find((o) => o.isAmbientLight);
  /* The stations are flat faces pointed at the camera. The kit's rig is lit for
     a set seen in the round, so they need one light of their own or every paper
     card comes back brown. */
  const front = new THREE.DirectionalLight(C.paper, 0.5);
  front.position.set(0.4, 0.6, 3);
  scene.add(front);

  /* ---- shared geometry and materials.
     Three geometries and a dozen materials carry the whole world: a plate is
     the unit 1x1 plane scaled, so six stations cost almost nothing to build
     and nothing to keep. */
  const PLANE = new THREE.PlaneGeometry(1, 1);
  const DISC = new THREE.CircleGeometry(0.5, 18);
  const std = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  /* The greys of the set are mixed out of the brand's own ink and paper rather
     than typed, so the mono brand gets neutral greys and the colour brand gets
     the warm ones, from the same line. */
  const mix = (a, b, t) => {
    const ch = (sh) => Math.round((((a >> sh) & 255) * (1 - t)) + (((b >> sh) & 255) * t));
    return (ch(16) << 16) | (ch(8) << 8) | ch(0);
  };

  const M = {
    paper: std(C.paper, 0.9),
    teal: std(C.teal, 0.7),
    deep: std(C.tealDeep, 0.8),
    tint: std(C.tealTint, 0.6),
    dark: std(mix(C.ink, C.paper, 0.055), 0.95),
    dim: std(mix(C.ink, C.paper, 0.135), 0.95),
    accent: std(ACCENT, 0.7),
    midGrey: std(mix(C.ink, C.paper, 0.42), 0.85),
    ground: std(mix(C.ink, C.paper, 0.04), 1),
    floor: std(mix(C.ink, C.paper, 0.1), 1),
    lit: new THREE.MeshBasicMaterial({ color: C.tealTint }),
    done: new THREE.MeshBasicMaterial({ color: ACCENT }),
    sig: new THREE.MeshBasicMaterial({ color: C.signal }),
  };
  const TONES = [M.teal, M.accent, M.paper, M.midGrey];

  function plate(w, h, mat, x, y, z, parent) {
    const m = new THREE.Mesh(PLANE, mat);
    m.scale.set(w, h, 1);
    m.position.set(x, y, z);
    if (parent) parent.add(m);
    return m;
  }
  function disc(r, mat, x, y, z, parent) {
    const m = new THREE.Mesh(DISC, mat);
    m.scale.setScalar(r * 2);
    m.position.set(x, y, z);
    if (parent) parent.add(m);
    return m;
  }

  /* ---- the AI signature.
     The same bar, the same colour, the same direction, six times: it travels
     down the object and what it has crossed is organised. One object per
     station so they can be told to fade independently. */
  function makePass(w, h, y0 = 0) {
    const g = new THREE.Group();
    const edge = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true });
    const haze = new THREE.MeshBasicMaterial({
      color: ACCENT, transparent: true, opacity: 0.22, depthWrite: false,
    });
    const hz = Math.min(h * 0.16, 0.55);
    plate(w, 0.03, edge, 0, 0, 0.04, g);
    plate(w, hz, haze, 0, -hz / 2, 0.03, g);
    g.visible = false;
    g.y0 = y0;                       // the middle of the object it travels over
    g.at = (t) => {
      const on = t > 0.001 && t < 0.999;
      g.visible = on;
      if (!on) return;
      g.position.y = g.y0 + h / 2 - t * h;
      const k = Math.min(1, Math.min(t, 1 - t) * 7);
      edge.opacity = k;
      haze.opacity = k * 0.2;
    };
    return g;
  }

  /* ---- a readout, for the numbers a crew actually reads off the board. */
  function readout(w, h, px) {
    const el = document.createElement('canvas');
    el.width = 512; el.height = Math.round(512 * (h / w));
    const ctx = el.getContext('2d');
    const tex = new THREE.CanvasTexture(el);
    tex.anisotropy = 4;
    const mesh = plate(w, h, new THREE.MeshBasicMaterial({ map: tex, transparent: true }), 0, 0, 0);
    const hex = (n) => '#' + n.toString(16).padStart(6, '0');
    let last = null;
    mesh.say = (big, unit) => {
      const key = big + '|' + unit;
      if (key === last) return;
      last = key;
      ctx.clearRect(0, 0, el.width, el.height);
      ctx.fillStyle = hex(C.paper);
      ctx.font = `900 ${px}px Cairo, system-ui, sans-serif`;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(big, 0, px);
      ctx.fillStyle = hex(C.tealTint);
      ctx.font = `500 ${Math.round(px * 0.3)}px "IBM Plex Mono", monospace`;
      ctx.fillText(unit, px * big.length * 0.66, px);
      tex.needsUpdate = true;
    };
    return mesh;
  }

  /* ---- station 0: the set, and the board at the lens -------------------- */
  const set = new THREE.Group();
  scene.add(set);

  plate(70, 150, M.ground, 0, 0, -50, set).rotation.x = -Math.PI / 2;
  plate(23, 9.5, M.deep, 0, 4.2, -8.2, set);            // the cyc behind the set
  const pool = disc(5.4, M.floor, 0, 0.012, -1.2, set);  // the pool of light it stands on
  pool.rotation.x = -Math.PI / 2;

  const filmCam = K.makeSetPiece('camera');
  filmCam.position.set(1.55, 0, 0.7);
  filmCam.rotation.y = Math.atan2(-1.55, -3.3);   // its lens aimed at the board
  set.add(filmCam);
  [['light', -3.6, -1.4, 0], ['light', 3.8, -2.6, 0.3], ['flag', -2.4, 1.9, 0.2]].forEach(([k, x, z, ry]) => {
    const p = K.makeSetPiece(k);
    p.position.set(x, 0, z);
    p.rotation.y = ry;
    set.add(p);
  });
  const track = K.makeSetPiece('track');
  track.position.set(0.6, 0, 2.6);
  set.add(track);
  [[2.0, 1.7, 0.4], [-1.6, -1.6, -0.6], [3.1, 0.3, 0.9]].forEach(([x, z, ry]) => {
    const p = K.makeSetPiece('crew');
    p.position.set(x, 0, z);
    p.rotation.y = ry;
    set.add(p);
  });

  /* The board at the lens: it rises into the shot, takes the teal pass once to
     introduce the signature, and then we fly straight through it. */
  const hero = K.makeSlate({ fields: [['PRODUCTION', 'KLAKET'], ['SCENE', '01'], ['TAKE', '01'], ['ROLL', 'A'], ['DIRECTOR', 'YOU'], ['DAY', '1/1']] });
  hero.position.set(0, 1.56, -2.6);
  hero.clap(0.78);
  set.add(hero);
  const heroPass = makePass(2.05, 1.4);
  heroPass.position.set(0, 0, -2.52);
  set.add(heroPass);

  /* ---- the six stations ------------------------------------------------- */
  const SP = [];   // station anchors, laid out as a corridor with a lateral swing
  for (let i = 0; i < 6; i++) {
    const x = i < 4 ? (i % 2 ? 5.4 : -5.4) : 0;
    SP.push(new THREE.Vector3(x, 1.65, -16 - i * 15));
  }

  function mountStation(i, build) {
    const g = new THREE.Group();
    g.position.copy(SP[i]);
    scene.add(g);
    const api = build(g);
    api.group = g;
    return api;
  }
  /* The production builders call this one. On the crew page the slots it takes
     over return null without the builder ever running, so no geometry is made
     for a station that is about to be replaced. */
  function station(i, build) {
    if (CREW && CREW_TAKES.has(i)) return null;
    return mountStation(i, build);
  }

  const tiny = small();
  /* Every station is built to the same half width, so one fit factor frames
     all six the same way on any window. */
  const STATION_HALF = 3.6;

  /* 01 scraps drift in and resolve into one structured brief card. */
  const st1 = station(0, (g) => {
    const card = new THREE.Group();
    plate(3.7, 4.5, M.paper, 0, 0, 0, card);
    plate(3.7, 0.68, M.teal, 0, 1.91, 0.01, card);
    plate(1.4, 0.18, M.paper, -1.0, 1.91, 0.02, card);
    const rows = [];
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Group();
      plate(0.88, 0.12, M.teal, -1.2, 0, 0.02, r);
      plate(i === 4 ? 1.1 : 1.8, 0.24, M.dim, i === 4 ? 0.05 : 0.4, -0.02, 0.02, r);
      r.position.y = 1.2 - i * 0.66;
      r.scale.x = 0;
      card.add(r);
      rows.push(r);
    }
    g.add(card);

    const scraps = [];
    const deck = new THREE.Group();
    plate(1.7, 1.08, M.dark, 0, 0, 0, deck);
    plate(0.9, 0.12, M.tint, -0.3, 0.3, 0.01, deck);
    [0.06, -0.14, -0.34].forEach((y, k) => plate(1.2 - k * 0.3, 0.07, M.dim, -0.15 - k * 0.1, y, 0.01, deck));
    scraps.push([deck, new THREE.Vector3(-7.2, 2.6, 3.4), new THREE.Vector3(-1.2, 0.8, 0.6)]);

    const note = new THREE.Group();
    plate(1.9, 0.5, M.dark, 0, 0, 0, note);
    for (let i = 0; i < 13; i++) {
      const h = 0.07 + ((i * 7) % 11) * 0.025;
      plate(0.05, h, M.tint, -0.78 + i * 0.13, 0, 0.01, note);
    }
    scraps.push([note, new THREE.Vector3(7.4, -1.9, 3.0), new THREE.Vector3(1.1, -0.2, 0.7)]);

    const para = new THREE.Group();
    plate(1.5, 1.1, M.dark, 0, 0, 0, para);
    [0.34, 0.14, -0.06, -0.26].forEach((y, k) => plate(1.1 - (k % 2) * 0.35, 0.07, M.dim, -0.1 - (k % 2) * 0.17, y, 0.01, para));
    scraps.push([para, new THREE.Vector3(0.4, 5.2, 4.2), new THREE.Vector3(-0.3, -1.3, 0.8)]);

    scraps.forEach(([m, from]) => { m.position.copy(from); g.add(m); });

    const pass = makePass(3.9, 4.6);
    pass.position.z = 0.06;
    g.add(pass);

    return {
      update(t) {
        const fly = outCubic(seg(t, 0, 0.44));
        const p = seg(t, 0.32, 0.8);
        scraps.forEach(([m, from, to], k) => {
          m.position.lerpVectors(from, to, fly);
          m.rotation.z = lerp(0.5 - k * 0.4, 0.04, fly);
          /* The pass takes them as it crosses: scale, not opacity, so no
             station needs a transparent material. */
          const gone = cl((p - 0.12 - k * 0.14) * 4);
          m.scale.setScalar(Math.max(0.0001, 1 - gone));
          m.visible = gone < 0.99;
        });
        rows.forEach((r, k) => { r.scale.x = outCubic(cl((p - 0.1 - k * 0.13) * 4.5)); });
        pass.at(p);
        card.rotation.y = lerp(-0.22, 0, outCubic(seg(t, 0.1, 0.9)));
      },
    };
  });

  /* 02 three concepts come out of the pass, the client picks one, and the
     script and the treatment are written from it. The earlier versions stay
     stacked behind the page: nothing is overwritten. */
  const st2 = station(1, (g) => {
    const inkM = std(C.ink, 0.9);
    const concepts = [];
    [-2.35, 0, 2.35].forEach((x, i) => {
      const c = new THREE.Group();
      plate(1.9, 2.5, M.paper, 0, 0, 0, c);
      const art = new THREE.Group();
      plate(1.6, 1.05, [M.teal, M.midGrey, M.deep][i], 0, 0.55, 0.01, art);
      plate(1.6, 0.05, M.dim, 0, [0.22, 0.34, 0.28][i], 0.02, art);
      disc(0.15 + i * 0.03, i === 1 ? M.tint : M.paper, [0.42, -0.38, 0.12][i], [0.78, 0.62, 0.74][i], 0.02, art);
      plate(1.1, 0.1, M.dim, -0.25, -0.35, 0.01, art);
      plate(0.8, 0.1, M.dim, -0.4, -0.6, 0.01, art);
      plate(1.0, 0.1, M.dim, -0.3, -0.85, 0.01, art);
      art.scale.y = 0.0001;
      c.add(art);
      c.position.set(x, -0.2, 0);
      g.add(c);
      concepts.push({ c, art, x });
    });

    /* The client's pick: the accent disc with a check cut into it. */
    const tick = new THREE.Group();
    disc(0.27, M.done, 0, 0, 0, tick);
    const l1 = plate(0.15, 0.055, inkM, -0.07, -0.02, 0.01, tick);
    l1.rotation.z = -0.8;
    const l2 = plate(0.3, 0.055, inkM, 0.06, 0.04, 0.01, tick);
    l2.rotation.z = 0.95;
    tick.position.set(0.78, 1.12, 0.05);
    tick.scale.setScalar(0.0001);
    concepts[1].c.add(tick);

    /* The script page, with the two versions before it stacked behind. */
    const script = new THREE.Group();
    plate(2.3, 3.3, M.dim, 0.18, 0.16, -0.08, script);
    plate(2.3, 3.3, M.midGrey, 0.09, 0.08, -0.04, script);
    plate(2.3, 3.3, M.paper, 0, 0, 0, script);
    plate(0.8, 0.13, M.teal, -0.55, 1.38, 0.01, script);
    const lines = [];
    for (let i = 0; i < (tiny ? 8 : 11); i++) {
      const w = 0.7 + ((i * 37) % 70) / 60;
      const ln = plate(w, 0.09, i % 4 === 0 ? M.teal : M.dim, 0, 1.0 - i * 0.24, 0.01, script);
      ln.userData.w = w;
      ln.scale.x = 0.0001;
      lines.push(ln);
    }
    script.position.set(-0.2, 0.1, 0.1);
    script.scale.setScalar(0.0001);
    g.add(script);

    /* The director's treatment: a deck laid over the foot of the script, its
       frames filling in last. Kept inside the station's half width. */
    const deck = new THREE.Group();
    plate(2.0, 1.45, M.teal, 0, 0, 0, deck);
    plate(0.8, 0.1, M.paper, -0.45, 0.52, 0.01, deck);
    const frames = [];
    for (let k = 0; k < 3; k++) {
      const f = plate(0.54, 0.38, M.paper, -0.62 + k * 0.62, 0.06, 0.01, deck);
      f.scale.set(0.0001, 0.38, 1);
      frames.push(f);
    }
    plate(1.4, 0.06, M.tint, -0.2, -0.45, 0.01, deck);
    deck.position.set(1.7, -1.1, 0.45);
    deck.scale.setScalar(0.0001);
    g.add(deck);

    const passRow = makePass(7.2, 2.6, -0.2);
    passRow.position.z = 0.06;
    g.add(passRow);
    const passPage = makePass(2.4, 3.4, -0.1);
    passPage.position.set(-0.2, 0.2, 0.18);
    g.add(passPage);

    return {
      update(t) {
        const rise = outCubic(seg(t, 0, 0.24));
        const p1 = seg(t, 0.08, 0.38);
        const pick = inOut(seg(t, 0.4, 0.56));
        const move = inOut(seg(t, 0.5, 0.66));
        concepts.forEach(({ c, art, x }, i) => {
          art.scale.y = Math.max(0.0001, outCubic(cl((p1 - 0.15) * 2.2)));
          if (i === 1) {
            c.position.set(lerp(0, -2.62, move), lerp(-1.3, -0.2, rise) + 0.25 * move, 0.45 * pick * (1 - move) + 0.2 * move);
            c.scale.setScalar(Math.max(0.0001, rise * lerp(1, 0.72, move)));
          } else {
            c.position.set(x, lerp(-1.3, -0.2, rise) - 0.7 * pick, -0.2 * pick);
            c.scale.setScalar(Math.max(0.0001, rise * (1 - pick)));
            c.visible = pick < 0.99;
          }
        });
        tick.scale.setScalar(Math.max(0.0001, outCubic(seg(t, 0.44, 0.54))));
        passRow.at(p1);

        script.scale.setScalar(Math.max(0.0001, outCubic(seg(t, 0.58, 0.72))));
        const p2 = seg(t, 0.62, 0.9);
        lines.forEach((ln, i) => {
          ln.scale.x = Math.max(0.0001, ln.userData.w * outCubic(cl((p2 - (i / lines.length) * 0.8) * 5)));
          ln.position.x = -0.95 + ln.scale.x / 2;
        });
        passPage.at(p2);

        const d = outCubic(seg(t, 0.76, 0.92));
        deck.scale.setScalar(Math.max(0.0001, d));
        deck.position.x = lerp(3.4, 1.7, d);
        frames.forEach((f, k) => { f.scale.x = Math.max(0.0001, 0.54 * outCubic(cl((seg(t, 0.84, 1) - k * 0.15) * 3))); });
      },
    };
  });

  /* 03 the pass draws the storyboard frame by frame, the budget adds itself up
     beside it, and the crew rates take a label so only producers see them. */
  const st3 = station(2, (g) => {
    const board = new THREE.Group();
    plate(4.3, 3.8, M.dark, 0, 0, 0, board);
    board.position.set(-1.25, -0.2, 0);
    g.add(board);

    const ROWS = tiny ? 2 : 3;
    const shots = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < 3; c++) {
        const fr = new THREE.Group();
        const fw = 1.18, fh = 0.74;
        plate(fw + 0.04, fh + 0.04, M.dim, 0, 0, 0.005, fr);
        plate(fw, fh, M.ground, 0, 0, 0.01, fr);
        const art = new THREE.Group();
        const k = (r * 3 + c) % 3;
        if (k === 0) {
          plate(fw, 0.03, M.dim, 0, -0.12, 0.02, art);
          plate(0.07, 0.22, M.paper, 0.22, -0.02, 0.02, art);
          disc(0.08, M.tint, -0.36, 0.18, 0.02, art);
        } else if (k === 1) {
          plate(0.26, 0.4, M.paper, 0.06, -0.17, 0.02, art);
          disc(0.12, M.paper, 0.06, 0.13, 0.02, art);
        } else {
          disc(0.25, M.paper, 0, 0.02, 0.02, art);
          plate(0.62, 0.12, M.paper, 0, -0.3, 0.02, art);
        }
        art.scale.setScalar(0.0001);
        fr.add(art);
        /* The shot size, as a chip under the frame. */
        const chip = plate(0.34, 0.08, M.tint, -fw / 2 + 0.17, -fh / 2 - 0.12, 0.01, fr);
        chip.scale.set(0.0001, 0.08, 1);
        const ty = (ROWS === 3 ? 1.15 - r * 1.25 : 0.6 - r * 1.25) - 0.2;
        fr.position.set(-1.25 - 1.4 + c * 1.4, ty, 0.02);
        g.add(fr);
        shots.push({ art, chip, ty });
      }
    }

    const sheet = new THREE.Group();
    plate(2.0, 3.0, M.paper, 0, 0, 0, sheet);
    const values = [];
    let lockY = 0;
    for (let i = 0; i < 7; i++) {
      const y = 1.15 - i * 0.34;
      plate(0.8, 0.1, M.dim, -0.45, y, 0.01, sheet);
      const v = plate(0.42, 0.1, M.teal, 0.6, y, 0.01, sheet);
      v.scale.set(0.0001, 0.1, 1);
      values.push(v);
      if (i === 3) lockY = y;
    }
    plate(1.8, 0.03, M.dim, 0, -1.2, 0.01, sheet);
    /* Crew rates: a label slides over the row and locks it to producers. */
    const cover = plate(1.84, 0.26, M.teal, 0, lockY, 0.02, sheet);
    cover.scale.set(0.0001, 0.26, 1);
    const lock = new THREE.Group();
    disc(0.075, M.paper, 0, 0.05, 0, lock);
    disc(0.042, M.teal, 0, 0.05, 0.005, lock);
    plate(0.17, 0.11, M.paper, 0, -0.02, 0.01, lock);
    lock.position.set(0.72, lockY, 0.03);
    lock.scale.setScalar(0.0001);
    sheet.add(lock);
    sheet.position.set(2.35, -0.45, 0.05);
    g.add(sheet);

    const total = readout(1.4, 0.6, 170);
    total.position.set(2.35, 1.5, 0.1);
    total.say('0K', 'SAR');
    g.add(total);

    const pass = makePass(4.4, 3.9, -0.2);
    pass.position.set(-1.25, 0, 0.08);
    g.add(pass);

    return {
      update(t) {
        const p = seg(t, 0.06, 0.66);
        const yPass = -0.2 + 1.95 - p * 3.9;
        shots.forEach((s) => {
          const k = outCubic(cl((yPass < s.ty + 0.3 ? (s.ty + 0.3 - yPass) * 2.2 : 0)));
          s.art.scale.setScalar(Math.max(0.0001, k));
          s.chip.scale.x = Math.max(0.0001, 0.34 * k);
        });
        pass.at(p);

        const b = seg(t, 0.28, 0.82);
        values.forEach((v, i) => { v.scale.x = Math.max(0.0001, 0.42 * outCubic(cl((b - i * 0.09) * 3))); });
        total.say(Math.round(48 * outCubic(b)) + 'K', 'SAR');

        const lk = outCubic(seg(t, 0.8, 0.94));
        cover.scale.x = Math.max(0.0001, 1.84 * lk);
        cover.position.x = -0.92 + 0.92 * lk;
        lock.scale.setScalar(Math.max(0.0001, outCubic(seg(t, 0.88, 0.98))));
        sheet.rotation.y = lerp(-0.25, 0, outCubic(seg(t, 0.1, 0.6)));
      },
    };
  });

  /* 04 one call sheet multiplies out to the crew and the receipts light up. */
  const st4 = station(3, (g) => {
    const sheet = new THREE.Group();
    plate(2.1, 2.9, M.paper, 0, 0, 0, sheet);
    plate(2.1, 0.44, M.teal, 0, 1.22, 0.01, sheet);
    plate(0.85, 0.12, M.paper, -0.55, 1.22, 0.02, sheet);
    for (let i = 0; i < 6; i++) plate(i === 5 ? 0.8 : 1.5, 0.11, M.dim, i === 5 ? -0.68 : -0.33, 0.7 - i * 0.33, 0.02, sheet);
    sheet.position.set(-2.1, 0, 0);
    g.add(sheet);

    const N = tiny ? 8 : 12;
    const copies = [], marks = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 1.5 - Math.PI * 0.75;
      const rad = 3.3 + (i % 3) * 0.5;
      const at = new THREE.Vector3(1.75 + Math.cos(a) * 0.8, Math.sin(a) * 1.95, 0.3);

      const c = new THREE.Group();
      plate(0.62, 0.86, M.paper, 0, 0, 0, c);
      plate(0.62, 0.15, M.teal, 0, 0.35, 0.01, c);
      c.add(plate(0.4, 0.06, M.dim, -0.06, 0.05, 0.01));
      g.add(c);
      copies.push({ c, at, a, rad });

      const mk = disc(0.075, M.dim, at.x + 0.14, at.y - 0.2, 0.34, g);
      marks.push(mk);
    }

    const pass = makePass(2.3, 3.0, 0);
    pass.position.set(-2.1, 0, 0.06);
    g.add(pass);

    return {
      update(t) {
        const p = seg(t, 0.04, 0.46);
        pass.at(p);
        const go = seg(t, 0.38, 1);
        copies.forEach(({ c, at }, i) => {
          const k = outCubic(cl((go - (i / copies.length) * 0.45) * 2.2));
          c.visible = k > 0.001;
          c.position.set(lerp(-2.1, at.x, k), lerp(0, at.y, k), lerp(0.08, at.z, k));
          c.scale.setScalar(Math.max(0.0001, lerp(1.2, 0.7, k)));
          c.rotation.z = lerp(0, (i % 2 ? 0.3 : -0.3), k);
          /* The receipt lights the moment its sheet lands. */
          marks[i].visible = k > 0.5;
          marks[i].material = k > 0.92 ? M.done : M.dim;
          marks[i].scale.setScalar(k > 0.92 ? 0.18 : 0.15);
        });
      },
    };
  });

  /* 05 Action: the board claps, the flash, the shots tick off. */
  let flashAmt = 0;
  const st5 = station(4, (g) => {
    const slate = K.makeSlate({ fields: [['PRODUCTION', 'KLAKET'], ['SCENE', '14'], ['TAKE', '03'], ['ROLL', 'B'], ['DIRECTOR', 'YOU'], ['DAY', '6/9']] });
    slate.clap(0.5);
    slate.position.set(-0.45, 0.1, 0);
    g.add(slate);

    const N = 8;
    const ticks = [];
    plate(0.72, 2.5, M.dark, 1.45, 0, -0.01, g);
    for (let i = 0; i < N; i++) {
      const m = plate(0.26, 0.26, M.dim, 1.45, 1.05 - i * 0.3, 0, g);
      ticks.push(m);
    }
    /* The one use of signal in the whole scene: the camera is rolling. */
    const rec = disc(0.09, M.sig, 0.3, 0.4, 0.1, g);

    const pass = makePass(2.05, 1.4, 0.14);
    pass.position.set(-0.45, 0, 0.1);
    g.add(pass);

    return {
      update(t) {
        pass.at(seg(t, 0.03, 0.34));
        const shut = inOut(seg(t, 0.34, 0.46));
        slate.clap(lerp(0.5, 1, shut));
        const hit = seg(t, 0.44, 0.52) * (1 - seg(t, 0.46, 0.62));
        flashAmt = Math.max(flashAmt, hit * 1.6);
        rec.scale.setScalar(t > 0.44 ? 0.22 : 0.18);
        const done = seg(t, 0.5, 1) * N;
        ticks.forEach((m, i) => {
          const on = done > i + 0.4;
          m.material = on ? M.done : M.dim;
          m.scale.set(on ? 0.26 : 0.19, on ? 0.26 : 0.19, 1);
        });
      },
    };
  });

  /* 06 the strip winds onto the reel and the set goes dark and calm. */
  const st6 = station(5, (g) => {
    const strip = K.makeFilmStrip({ frames: tiny ? 5 : 7, w: 0.78, h: 0.5, gap: 0.05 });
    strip.position.set(-1.5, 0.3, 0);
    g.add(strip);

    const reel = new THREE.Group();
    disc(1.15, M.dark, 0, 0, 0, reel);
    disc(0.9, M.teal, 0, 0, 0.01, reel);
    disc(0.26, M.accent, 0, 0, 0.02, reel);
    for (let i = 0; i < 6; i++) {
      const s = plate(0.14, 0.62, M.dark, 0, 0, 0.03, reel);
      s.position.set(Math.cos(i / 6 * Math.PI * 2) * 0.58, Math.sin(i / 6 * Math.PI * 2) * 0.58, 0.03);
      s.rotation.z = i / 6 * Math.PI * 2 + Math.PI / 2;
    }
    reel.position.set(0.75, 0.3, 0.1);
    g.add(reel);

    const calm = plate(6.4, 0.035, M.lit, 0, -1.9, 0.2, g);
    calm.scale.x = 0.0001;

    const pass = makePass(strip.width + 0.3, 1.3, 0.34);
    pass.position.set(-1.5, 0, 0.14);
    g.add(pass);

    return {
      update(t) {
        pass.at(seg(t, 0.02, 0.3));
        const wind = outCubic(seg(t, 0.26, 0.86));
        /* A tail of film stays on the reel: wound to nothing it reads as a
           bug rather than as a wrap. */
        strip.scale.x = 1 - wind * 0.86;
        strip.position.x = lerp(-1.5, 0.75, wind);
        reel.rotation.z = -wind * 7.5;
        calm.scale.x = outCubic(seg(t, 0.72, 1)) * 6.4;
      },
    };
  });


  /* ================================================ the freelancer's six, in 3D
     Built only on the crew page, into the same five slots the production
     stations would have taken. Same kit throughout: a plate is the unit plane
     scaled, makePass is the band, and nothing here adds a geometry or a
     material of its own.

     The repeated gesture is different from the production page's, and that is
     the point of the rebuild. There, a teal bar passes over a thing and leaves
     it organised — the AI. Here the camera keeps returning to ONE card and it
     is heavier every time: a craft, then a calendar, then a booking, then a
     contact unlocked, then a credit, then a rating. That is not a metaphor
     chosen to be pretty; it is what the schema does, because talent_profiles
     is the row every other table hangs off. */

  /* The marketplace card, at any size. The product's own card leads with the
     face and demotes everything else, so this does too: a head, a craft line
     and a second line, and nothing that needs a texture. */
  /* A check mark, as two arms that meet. Drawn from the three points a tick
     actually has — down-right, then up-right — because two plates rotated
     about a shared centre make an arrow, which is what this was until it was
     looked at on screen. */
  function tickMark(k, mat, parent) {
    const t = new THREE.Group();
    const a = plate(0.106 * k, 0.042 * k, mat, -0.06 * k, -0.035 * k, 0.01, t);
    const b = plate(0.213 * k, 0.042 * k, mat, 0.05 * k, 0.012 * k, 0.01, t);
    a.rotation.z = -0.72;
    b.rotation.z = 0.85;
    if (parent) parent.add(t);
    return t;
  }

  function faceCardMesh(w, h, bg, ink, parent) {
    const c = new THREE.Group();
    plate(w, h, bg, 0, 0, 0, c);
    disc(Math.min(w, h) * 0.17, ink, 0, h * 0.11, 0.01, c);
    plate(w * 0.6, h * 0.055, ink, 0, -h * 0.16, 0.01, c);
    plate(w * 0.38, h * 0.042, M.midGrey, -w * 0.11, -h * 0.27, 0.01, c);
    if (parent) parent.add(c);
    return c;
  }

  /* A row of five pips that fill left to right. Used for the rating in 02 and
     again in 06, where it is the same five pips being earned rather than a
     second idea. */
  function pips(n, size, gap, parent) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const m = plate(size, size, M.dim, (i - (n - 1) / 2) * (size + gap), 0, 0.02, parent);
      out.push(m);
    }
    return { items: out, at(k) { out.forEach((m, i) => { const on = k > i + 0.35; m.material = on ? M.done : M.dim; m.scale.set(on ? size : size * 0.72, on ? size : size * 0.72, 1); }); } };
  }

  /* c01 the card assembles, and the two things that never go on it lock away. */
  const cst1 = () => mountStation(0, (g) => {
    const card = new THREE.Group();
    plate(3.5, 4.3, M.paper, 0, 0, 0, card);
    faceCardMesh(1.5, 1.85, M.dim, M.paper, card).position.set(-0.88, 1.05, 0.01);
    plate(1.5, 0.2, M.teal, 0.72, 1.5, 0.01, card);
    plate(1.1, 0.14, M.midGrey, 0.52, 1.12, 0.01, card);
    const rows = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Group();
      plate(0.72, 0.11, M.teal, -1.1, 0, 0.02, r);
      plate(i === 2 ? 0.9 : 1.6, 0.2, M.dim, i === 2 ? -0.1 : 0.25, -0.01, 0.02, r);
      r.position.y = -0.45 - i * 0.52;
      r.scale.x = 0;
      card.add(r);
      rows.push(r);
    }
    g.add(card);

    /* What a freelancer actually arrives with: a CV nobody can check, a reel
       on a link, and the dates in their head. */
    const scraps = [];
    const cv = new THREE.Group();
    plate(1.6, 1.0, M.dark, 0, 0, 0, cv);
    [0.3, 0.1, -0.1, -0.3].forEach((y, k) => plate(1.1 - (k % 2) * 0.4, 0.07, M.dim, -0.15 - (k % 2) * 0.2, y, 0.01, cv));
    scraps.push([cv, new THREE.Vector3(-7.0, 2.7, 3.4), new THREE.Vector3(-1.1, 0.9, 0.7)]);

    const reel = new THREE.Group();
    plate(1.8, 0.52, M.dark, 0, 0, 0, reel);
    disc(0.16, M.tint, -0.66, 0, 0.01, reel);
    plate(0.9, 0.07, M.dim, 0.24, 0, 0.01, reel);
    scraps.push([reel, new THREE.Vector3(7.2, -1.8, 3.0), new THREE.Vector3(1.0, -0.3, 0.7)]);

    const cal = new THREE.Group();
    plate(1.5, 1.0, M.dark, 0, 0, 0, cal);
    for (let i = 0; i < 10; i++) {
      plate(0.2, 0.2, (i === 3 || i === 7) ? M.tint : M.dim,
        -0.56 + (i % 5) * 0.28, 0.2 - Math.floor(i / 5) * 0.34, 0.01, cal);
    }
    scraps.push([cal, new THREE.Vector3(0.3, 5.0, 4.2), new THREE.Vector3(-0.25, -1.35, 0.8)]);
    scraps.forEach(([m, from]) => { m.position.copy(from); g.add(m); });

    /* The private half, locked. ON the card rather than beside it, for two
       reasons: beside it the group sat past the station's framed width and
       half of it was cropped on a laptop, and on it is the truer picture
       anyway — phone and email are columns on talent_profiles like every
       other field here. The promise is not that they are kept somewhere else,
       it is that claim_contact will not hand either one over until a booking
       has been accepted. */
    const vault = new THREE.Group();
    vault.position.set(0.75, -1.8, 0.02);
    vault.scale.setScalar(0.78);
    const slips = [plate(1.5, 0.42, M.dim, 0, 0.3, 0, vault), plate(1.5, 0.42, M.dim, 0, -0.28, 0, vault)];
    plate(0.8, 0.07, M.dark, -0.28, 0.3, 0.01, vault);
    plate(0.95, 0.07, M.dark, -0.2, -0.28, 0.01, vault);
    const shackle = new THREE.Group();
    plate(0.09, 0.34, M.tint, -0.24, 0.17, 0, shackle);
    plate(0.09, 0.34, M.tint, 0.24, 0.17, 0, shackle);
    plate(0.57, 0.09, M.tint, 0, 0.34, 0, shackle);
    const body = plate(0.72, 0.56, M.tint, 0, 0, 0.01, vault);
    shackle.position.y = 0.26;
    vault.add(shackle);
    g.add(vault);

    const pass = makePass(3.7, 4.4);
    pass.position.z = 0.06;
    g.add(pass);

    return {
      update(t) {
        const fly = outCubic(seg(t, 0, 0.42));
        const p = seg(t, 0.3, 0.74);
        scraps.forEach(([m, from, to], k) => {
          m.position.lerpVectors(from, to, fly);
          m.rotation.z = lerp(0.5 - k * 0.4, 0.04, fly);
          const gone = cl((p - 0.12 - k * 0.14) * 4);
          m.scale.setScalar(Math.max(0.0001, 1 - gone));
          m.visible = gone < 0.99;
        });
        rows.forEach((r, k) => { r.scale.x = outCubic(cl((p - 0.12 - k * 0.16) * 4.5)); });
        pass.at(p);
        card.rotation.y = lerp(-0.22, 0, outCubic(seg(t, 0.08, 0.86)));

        /* The lock is the last beat, after the card has finished: it reads as
           a decision about the card, not as part of building it. */
        const shut = outCubic(seg(t, 0.74, 0.96));
        vault.scale.setScalar(0.78 * lerp(0.0001, 1, cl(seg(t, 0.7, 0.84) * 1.2)));
        body.scale.set(0.72, 0.56 * shut, 1);
        shackle.position.y = lerp(0.52, 0.26, shut);
        slips.forEach((m) => { m.material = shut > 0.6 ? M.dark : M.dim; });
      },
    };
  });

  /* c02 the field, and the sweep that leaves you standing. */
  const cst2 = () => mountStation(1, (g) => {
    const COLS = tiny ? 5 : 7, ROWS = tiny ? 4 : 5;
    const CW = 0.74, CH = 0.66, GX = 0.16, GY = 0.18;
    const MINE = Math.floor(COLS * ROWS / 2);
    const field = [];
    const gridG = new THREE.Group();
    g.add(gridG);
    for (let i = 0; i < COLS * ROWS; i++) {
      if (i === MINE) continue;
      const c = faceCardMesh(CW, CH, M.dark, M.dim, gridG);
      c.position.set((i % COLS - (COLS - 1) / 2) * (CW + GX),
                     ((ROWS - 1) / 2 - Math.floor(i / COLS)) * (CH + GY), 0);
      /* Which sweep takes which card. Three passes, each cutting roughly a
         third of what is left, so the field thins in readable steps instead
         of emptying at once: craft, then city, then the dates. */
      field.push([c, 0.12 + ((i * 37) % 100) / 100 * 0.52]);
    }
    const mine = faceCardMesh(CW * 1.5, CH * 1.5, M.paper, M.teal, g);
    mine.position.set((MINE % COLS - (COLS - 1) / 2) * (CW + GX),
                      ((ROWS - 1) / 2 - Math.floor(MINE / COLS)) * (CH + GY), 0.02);

    /* The two numbers that decide the order it came back in. */
    const badge = new THREE.Group();
    badge.position.set(mine.position.x, mine.position.y - CH * 1.05, 0.06);
    const stars = pips(5, 0.15, 0.06, badge);
    const credits = plate(0.86, 0.14, M.dim, 0, -0.26, 0.02, badge);
    g.add(badge);

    const pass = makePass(COLS * (CW + GX) + 0.4, ROWS * (CH + GY) + 0.4);
    pass.position.z = 0.1;
    g.add(pass);

    return {
      update(t) {
        /* Three sweeps rather than one: the same band crossing three times is
           what makes it read as filters being added, not as one wipe. */
        const s1 = seg(t, 0.04, 0.26), s2 = seg(t, 0.26, 0.46), s3 = seg(t, 0.46, 0.66);
        pass.at(s1 > 0 && s1 < 1 ? s1 : s2 > 0 && s2 < 1 ? s2 : s3);
        const cut = cl(seg(t, 0.06, 0.68));
        field.forEach(([c, when]) => {
          const gone = cl((cut - when) * 7);
          c.scale.setScalar(Math.max(0.0001, 1 - gone));
          c.visible = gone < 0.99;
          c.position.z = -gone * 1.6;
        });
        /* It does not grow; the field goes and it is simply still there, then
           it comes toward the reader. Growing would read as the card winning a
           competition rather than as a search ending. */
        const lift = outCubic(seg(t, 0.6, 0.86));
        mine.position.z = 0.02 + lift * 1.15;
        badge.position.z = 0.06 + lift * 1.15;
        stars.at(seg(t, 0.78, 0.98) * 4.6);
        credits.material = t > 0.9 ? M.done : M.dim;
        credits.scale.x = outCubic(seg(t, 0.86, 1));
      },
    };
  });

  /* c03 one request, and the arithmetic that is already on it. */
  const cst3 = () => mountStation(2, (g) => {
    const profile = faceCardMesh(1.5, 2.0, M.dim, M.dark, g);
    profile.position.set(-2.35, 0.1, 0);

    const req = new THREE.Group();
    plate(4.0, 2.9, M.dark, 0, 0, 0, req);
    plate(4.0, 0.44, M.teal, 0, 1.23, 0.01, req);
    plate(1.3, 0.13, M.paper, -1.2, 1.23, 0.02, req);
    const rows = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Group();
      plate(0.5, 0.09, M.tint, -1.6, 0, 0.02, r);
      plate([1.7, 2.1, 1.3][i], 0.17, M.dim, [-0.3, -0.1, -0.6][i], 0, 0.02, r);
      r.position.y = 0.72 - i * 0.42;
      r.scale.x = 0;
      req.add(r);
      rows.push(r);
    }
    /* The money line: a rate, its unit, and the total completing beside them.
       The unit is drawn as its own plate because it is not cosmetic — it
       follows the ROLE, above the line a flat fee and below it a day rate. */
    const money = new THREE.Group();
    money.position.set(0, -0.72, 0.02);
    const rate = plate(0.86, 0.3, M.tint, -1.3, 0, 0, money);
    const unit = plate(0.44, 0.3, M.dim, -0.6, 0, 0, money);
    const total = plate(1.5, 0.3, M.teal, 0.72, 0, 0, money);
    total.scale.x = 0;
    req.add(money);
    req.position.set(1.0, 0.25, 0.3);
    g.add(req);

    /* Days their calendar already had. Struck through, not coloured: the one
       use of signal on this page is the clap in 05. */
    const days = [], strikes = [];
    const strip = new THREE.Group();
    strip.position.set(1.0, -1.42, 0.32);
    for (let i = 0; i < 6; i++) {
      const hit = i === 2 || i === 3;
      const d = plate(0.34, 0.34, hit ? M.paper : M.dark, (i - 2.5) * 0.44, 0, 0, strip);
      days.push(d);
      if (hit) {
        const x = new THREE.Group();
        plate(0.3, 0.05, M.dark, 0, 0, 0.01, x).rotation.z = 0.78;
        plate(0.3, 0.05, M.dark, 0, 0, 0.01, x).rotation.z = -0.78;
        x.position.set((i - 2.5) * 0.44, 0, 0.01);
        x.scale.setScalar(0);
        strip.add(x);
        strikes.push(x);
      }
    }
    g.add(strip);

    const pass = makePass(4.2, 3.0, 0.25);
    pass.position.set(1.0, 0, 0.36);
    g.add(pass);

    return {
      update(t) {
        const fly = outCubic(seg(t, 0, 0.3));
        req.position.x = lerp(6.4, 1.0, fly);
        req.rotation.z = lerp(-0.22, -0.035, fly);
        req.rotation.y = lerp(0.5, 0, fly);
        pass.at(seg(t, 0.3, 0.52));
        rows.forEach((r, k) => { r.scale.x = outCubic(cl((seg(t, 0.32, 0.66) - k * 0.16) * 3.4)); });
        /* The total completes last and on its own: the point of the step is
           that it is there before you answer, not that it can be worked out. */
        rate.scale.x = outCubic(seg(t, 0.56, 0.68)) * 0.86;
        unit.scale.x = outCubic(seg(t, 0.62, 0.74)) * 0.44;
        total.scale.x = outCubic(seg(t, 0.72, 0.86)) * 1.5;
        const show = outCubic(seg(t, 0.84, 1));
        strip.scale.setScalar(Math.max(0.0001, show));
        strikes.forEach((x, k) => x.scale.setScalar(outCubic(cl((seg(t, 0.88, 1) - k * 0.18) * 2.4))));
        profile.rotation.y = lerp(0.18, 0.04, fly);
      },
    };
  });

  /* c04 one yes, and four things move in the same beat. */
  const cst4 = () => mountStation(3, (g) => {
    /* the request, stamped */
    const req = new THREE.Group();
    plate(2.5, 1.5, M.dark, 0, 0, 0, req);
    plate(2.5, 0.3, M.teal, 0, 0.6, 0.01, req);
    plate(1.4, 0.1, M.dim, -0.4, 0.1, 0.01, req);
    const stamp = new THREE.Group();
    disc(0.3, M.tint, 0, 0, 0.03, stamp);
    tickMark(1.5, M.dark, stamp).position.z = 0.04;
    stamp.position.set(0.74, -0.3, 0.02);
    stamp.scale.setScalar(0);
    req.add(stamp);
    req.position.set(-2.1, 1.1, 0);
    g.add(req);

    /* the crew list it puts you on */
    const crew = [];
    const list = new THREE.Group();
    list.position.set(1.75, 0.95, 0);
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Group();
      const mine = i === 2;
      plate(2.6, 0.34, mine ? M.paper : M.dark, 0, 0, 0, r);
      disc(0.11, mine ? M.teal : M.dim, -1.1, 0, 0.01, r);
      plate(mine ? 1.2 : 0.9, 0.1, mine ? M.teal : M.dim, mine ? -0.25 : -0.4, 0, 0.01, r);
      r.position.set(0, 0.76 - i * 0.42, 0);
      r.scale.x = 0;
      list.add(r);
      crew.push([r, mine]);
    }
    g.add(list);

    /* the calendar, losing a run of days you can no longer free */
    const cal = new THREE.Group();
    cal.position.set(1.75, -1.15, 0);
    const cells = [];
    for (let i = 0; i < 12; i++) cells.push(plate(0.2, 0.3, M.dark, (i - 5.5) * 0.24, 0, 0, cal));
    /* The handle is the point, not decoration: a booked block is written by
       Klaket and row-level security will not let the talent delete it. */
    const handle = plate(1.0, 0.07, M.tint, -0.3, 0.26, 0.01, cal);
    g.add(cal);

    /* the lock from 01, opening — to one house */
    const vault = new THREE.Group();
    vault.position.set(-2.1, -0.75, 0);
    plate(1.4, 0.36, M.dim, 0, 0.24, 0, vault);
    plate(1.4, 0.36, M.dim, 0, -0.22, 0, vault);
    const sh = new THREE.Group();
    plate(0.08, 0.3, M.tint, -0.2, 0.15, 0, sh);
    plate(0.08, 0.3, M.tint, 0.2, 0.15, 0, sh);
    plate(0.48, 0.08, M.tint, 0, 0.3, 0, sh);
    sh.position.set(0, 0.52, 0.02);
    vault.add(sh);
    const lockBody = plate(0.6, 0.46, M.tint, 0, 0.3, 0.03, vault);
    g.add(vault);

    /* and then one sheet arrives, at you */
    const sheet = new THREE.Group();
    plate(2.2, 1.5, M.paper, 0, 0, 0, sheet);
    plate(2.2, 0.3, M.teal, 0, 0.6, 0.01, sheet);
    plate(0.7, 0.1, M.tint, -0.6, 0.18, 0.01, sheet);
    plate(1.1, 0.1, M.dim, 0.3, 0.18, 0.01, sheet);
    [[-0.5, -0.1], [0.4, -0.1], [-0.6, -0.38], [0.2, -0.38]].forEach(([x, y]) =>
      plate(0.8, 0.08, M.dim, x, y, 0.01, sheet));
    sheet.position.set(-2.1, -0.75, 0.4);
    sheet.scale.setScalar(0);
    g.add(sheet);

    return {
      update(t) {
        stamp.scale.setScalar(outCubic(seg(t, 0.06, 0.2)) * 1);
        req.rotation.z = lerp(0, -0.05, seg(t, 0.06, 0.2));
        /* All four read as one consequence, so they start within a breath of
           each other rather than in a queue. */
        crew.forEach(([r, mine], k) => { r.scale.x = outCubic(cl((seg(t, 0.16, 0.56) - k * 0.1) * 2.6)) * (mine ? 1 : 0.94); });
        const book = seg(t, 0.2, 0.52);
        cells.forEach((c, i) => {
          const booked = i >= 4 && i <= 7;
          c.material = booked && book > (i - 4) * 0.22 + 0.12 ? M.teal : M.dark;
        });
        handle.scale.x = 1 - outCubic(seg(t, 0.34, 0.56));
        const open = outCubic(seg(t, 0.24, 0.5));
        sh.position.y = lerp(0.52, 0.86, open);
        sh.rotation.z = open * 0.5;
        lockBody.scale.set(0.6 * (1 - open), 0.46 * (1 - open), 1);
        /* The sheet is last, and it arrives: nothing on this page may imply a
           notification, because there are none. */
        const land = outCubic(seg(t, 0.6, 0.92));
        sheet.scale.setScalar(Math.max(0.0001, land));
        sheet.position.y = lerp(1.9, -0.75, land);
        sheet.rotation.z = lerp(0.3, -0.02, land);
      },
    };
  });

  /* c06 the credit stamps, and the field from 02 comes back with you in it. */
  const cst6 = () => mountStation(5, (g) => {
    const card = new THREE.Group();
    plate(2.9, 3.4, M.paper, 0, 0, 0, card);
    faceCardMesh(1.3, 1.6, M.dim, M.paper, card).position.set(-0.68, 0.84, 0.01);
    plate(1.2, 0.17, M.teal, 0.62, 1.2, 0.01, card);
    plate(0.9, 0.11, M.midGrey, 0.47, 0.9, 0.01, card);
    card.position.set(-1.5, 0.1, 0.6);
    g.add(card);

    /* the credit writing itself, and taking its stamp */
    const credit = new THREE.Group();
    credit.position.set(0, -0.5, 0.02);
    plate(2.3, 0.22, M.dim, -0.2, 0.2, 0, credit);
    plate(1.7, 0.16, M.dim, -0.5, -0.12, 0, credit);
    credit.scale.x = 0;
    card.add(credit);
    const tick = new THREE.Group();
    disc(0.21, M.tint, 0, 0, 0.03, tick);
    tickMark(1.05, M.dark, tick).position.z = 0.04;
    tick.position.set(1.08, -0.3, 0.03);
    tick.scale.setScalar(0);
    card.add(tick);

    /* the rating, landing on the craft line and not on the person */
    const rate = new THREE.Group();
    rate.position.set(-0.35, -1.25, 0.02);
    const stars = pips(5, 0.19, 0.07, rate);
    plate(1.0, 0.1, M.teal, 0, 0.3, 0.01, rate);   // the craft it is about
    card.add(rate);

    /* and the same field, re-sorted */
    const COLS = tiny ? 4 : 5, ROWS = 3;
    const CW = 0.6, CH = 0.54;
    const grid = new THREE.Group();
    grid.position.set(1.95, 0.3, -0.9);
    for (let i = 0; i < COLS * ROWS; i++) {
      if (i === 0) continue;                       // the front slot is yours
      const c = faceCardMesh(CW, CH, M.dark, M.dim, grid);
      c.position.set((i % COLS) * (CW + 0.13), -Math.floor(i / COLS) * (CH + 0.14), 0);
    }
    grid.scale.setScalar(0.0001);
    g.add(grid);
    const slot = new THREE.Vector3(1.95, 0.3, -0.88);

    const pass = makePass(COLS * (CW + 0.13) + 0.3, ROWS * (CH + 0.14) + 0.3);
    pass.position.set(grid.position.x + 0.75, grid.position.y - 0.5, -0.8);
    g.add(pass);

    const home = card.position.clone();
    return {
      update(t) {
        credit.scale.x = outCubic(seg(t, 0.05, 0.26));
        tick.scale.setScalar(outCubic(seg(t, 0.24, 0.38)));
        stars.at(seg(t, 0.36, 0.56) * 5.4);
        /* The field returns, the sweep runs once more, and the card goes into
           it at the front. The loop is the product: the job you just did is
           the reason the next house finds you. */
        const back = outCubic(seg(t, 0.54, 0.72));
        grid.scale.setScalar(Math.max(0.0001, back));
        pass.at(seg(t, 0.68, 0.88));
        const join = outCubic(seg(t, 0.74, 1));
        card.position.lerpVectors(home, slot, join);
        card.scale.setScalar(lerp(1, 0.21, join));
      },
    };
  });

  /* 05 is reused as built: a clap is a clap whoever is holding the board, and
     it is the page's one use of signal either way. */
  const stations = CREW
    ? [cst1(), cst2(), cst3(), cst4(), st5, cst6()]
    : [st1, st2, st3, st4, st5, st6];
  stations.forEach((s) => { s.update(0); s.group.visible = false; });

  /* ---- the camera path.
     Keyframes carry their own scroll position, so pacing is explicit: the
     fly-in gets 13% of the section and each station holds for most of its own
     window while the camera creeps in, then travels. The two Catmull-Rom
     curves (where the camera is, where it is pointed) are sampled at a u
     remapped from p, which is what keeps the holds from easing oddly. */
  const KF = [
    { p: 0.000, c: [11.6, 4.5, 13.0], l: [0.2, 1.5, -1.4] },
    { p: 0.048, c: [5.8, 3.0, 7.2], l: [0.5, 1.5, -1.8] },
    { p: 0.090, c: [2.9, 2.15, 2.5], l: [0.2, 1.55, -2.4] },
    { p: 0.118, c: [0.88, 1.72, 0.05], l: [0.0, 1.56, -2.6] },
    { p: 0.132, c: [0.12, 1.62, -1.7], l: [0.0, 1.60, -6.5] },
  ];
  SP.forEach((s, i) => {
    const a = INTRO_P + i * WIN;
    KF.push({ p: a + WIN * 0.30, c: [s.x, s.y + 0.08, s.z + 7.4], l: [s.x, s.y, s.z] });
    KF.push({ p: a + WIN * 0.94, c: [s.x, s.y + 0.02, s.z + 5.7], l: [s.x, s.y, s.z] });
  });
  const lastS = SP[SP.length - 1];
  KF.push({ p: 1.0, c: [0, lastS.y + 1.5, lastS.z + 3.2], l: [lastS.x, lastS.y, lastS.z] });

  const PS = KF.map((k) => k.p);
  const curveC = new THREE.CatmullRomCurve3(KF.map((k) => new THREE.Vector3(...k.c)), false, 'centripetal', 0.5);
  const curveL = new THREE.CatmullRomCurve3(KF.map((k) => new THREE.Vector3(...k.l)), false, 'centripetal', 0.5);

  function uFromP(p) {
    const n = PS.length;
    if (p <= PS[0]) return 0;
    if (p >= PS[n - 1]) return 1;
    let i = 0;
    while (i < n - 2 && p > PS[i + 1]) i++;
    const f = (p - PS[i]) / (PS[i + 1] - PS[i]);
    return (i + f) / (n - 1);
  }

  /* ---- the route line.
     A thin tube on the camera's own path, dropped below eye level so the
     camera can see the road it is on, drawn only as far as it has travelled. */
  const routePts = curveC.getPoints(300).map((v) => new THREE.Vector3(v.x, v.y - 1.45, v.z));
  const routeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(routePts), 300, 0.028, 5, false);
  const route = new THREE.Mesh(routeGeo, new THREE.MeshBasicMaterial({
    color: C.tealTint, transparent: true, opacity: 0.85,
  }));
  scene.add(route);
  const TUBE_SEGS = 300;
  const PER_SEG = routeGeo.index.count / TUBE_SEGS;
  const head = disc(0.055, M.lit, 0, 0, 0, scene);
  const headGlow = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({
    color: C.tealTint, transparent: true, opacity: 0.3,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  headGlow.scale.setScalar(0.2);
  scene.add(headGlow);

  /* ---- the frame.
     One function, run only while the section is on screen. Progress comes
     straight off the section's rect, so nothing can go stale on a refresh,
     and it is eased once more on top of Lenis so the camera has a little drag. */
  const posV = new THREE.Vector3();
  const lookV = new THREE.Vector3();
  let cur = 0, target = 0, railP = -1;

  function progress() {
    const r = root.getBoundingClientRect();
    const span = r.height - VH;
    return span > 0 ? cl(-r.top / span) : 0;
  }

  const rtl = getComputedStyle(root).direction === 'rtl';
  /* Reused, like posV and lookV: this runs every frame of a scroll. */
  const aimV = new THREE.Vector3();

  function frame() {
    target = progress();
    cur += (target - cur) * 0.16;
    if (Math.abs(target - cur) < 0.0002) cur = target;
    const p = cur;

    /* camera */
    const u = uFromP(p);
    const phone = small();
    curveC.getPoint(u, posV);
    curveL.getPoint(u, lookV);

    /* The corridor swings 5.4 to one side and then the other, and the camera
       looks along it, so a station arrives from the edge of the frame and
       leaves by the other. A laptop is wide enough to hold that swing with
       the subject inside it. A phone, at an aspect of 0.46, is not: the step
       you are reading about was drifting out of the picture, half of it past
       the edge.

       So near a station the aim is blended toward the station itself. The
       swing still reads - the camera is still travelling the corridor and the
       walls still move past - but the thing the step is about stays framed.
       It falls off with distance, so between stations the camera is back to
       looking where it is going. */
    if (phone) {
      /* The aim runs along its own path through the six anchors rather than
         locking onto the nearest one: locking means the target jumps at the
         end of each window, and a jump in where the camera looks is the one
         thing a scrubbed camera cannot hide. Between two stations it is
         simply between their anchors, which is where the subject is. */
      const f = cl((p - INTRO_P) / WIN, 0, SP.length - 1);
      const i0 = Math.floor(f);
      const i1 = Math.min(SP.length - 1, i0 + 1);
      /* It holds on the station whose step is being read and only swings to
         the next one over the last part of the window. Interpolating straight
         across the window aims at the corridor between them, which is empty:
         halfway through step 01 the camera was pointed at nothing while the
         brief card it is about sat against the left edge, half off screen.
         Smoothstepped, so it leaves and arrives at rest and the swing cannot
         be felt as a start. */
      const frac = cl(((f - i0) - 0.55) / 0.45);
      aimV.copy(SP[i0]).lerp(SP[i1], frac * frac * (3 - 2 * frac));
      /* Eased in over the first half window so the intro, which is a wide
         shot of the whole set and not about any one station, keeps its own
         framing. */
      lookV.lerp(aimV, 0.86 * cl((p - INTRO_P) / (WIN * 0.5)));
    }

    camera.position.copy(posV);
    camera.lookAt(lookV);
    /* The step column owns one side of the screen, so the subject is pushed off
       centre by a fraction of the frame width rather than by moving it. Which
       side it owns is the document's direction: in Arabic the column is on the
       right, and a subject still pushed left lands underneath it. */
    const half = posV.distanceTo(lookV) * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    if (!phone) camera.translateX(half * 0.34 * (rtl ? 1 : -1));
    /* On a phone the column is the full width of the screen, so there is no
       side to push the subject to. It is pushed up instead, out from behind
       the steps, which sit at the foot of the frame there. Moving the camera
       down its own up-axis raises the subject in the picture. */
    else camera.translateY(-(half / camera.aspect) * 0.33);
    /* A station is built 3.2 wide either side of its anchor. On a narrow or a
       tall window there is not that much frame left once the column has taken
       its share, so the whole station is scaled to what is there. */
    /* A laptop frames the whole station at full size; a phone was fitting the
       same 7.2-wide station into a frame about 4 wide, which is why the set
       read as small and far off there while a laptop got it life size. The
       station is let run past the edges of a phone instead of being shrunk to
       fit between them - it is aimed at its own centre now, so what runs off
       the edge is the corridor around the subject rather than the subject.
       1.08 rather than 0.92: past that the taller props - the script page,
       the call sheet - were cropped by the top of the screen instead. */
    const fit = Math.min(1, (half * (phone ? 1.08 : 0.66)) / STATION_HALF);

    /* the route, and its head running just ahead of us */
    const onRoute = p > 0.145 && p < INTRO_P + 5.3 * WIN;
    route.visible = head.visible = headGlow.visible = onRoute;
    let a0 = Math.floor(u * TUBE_SEGS);
    for (let n = 0; n < 140 && a0 < TUBE_SEGS - 2; n++) {
      if (routePts[a0].distanceToSquared(camera.position) > 26) break;
      a0++;
    }
    const a1 = Math.min(TUBE_SEGS, a0 + 60);
    routeGeo.setDrawRange(a0 * PER_SEG, (a1 - a0) * PER_SEG);
    const hu = a1 / TUBE_SEGS;
    curveC.getPoint(hu, posV);
    head.position.set(posV.x, posV.y - 1.45, posV.z);
    headGlow.position.copy(head.position);
    head.lookAt(camera.position);
    headGlow.lookAt(camera.position);

    /* the overture: the board rises into the lens, takes the pass, and we fly
       through it */
    const rise = outCubic(seg(p, 0.03, 0.115));
    hero.position.y = lerp(0.85, 1.56, rise);
    hero.rotation.y = lerp(0.42, 0, rise);
    hero.rotation.z = lerp(0.1, 0, rise);
    heroPass.y0 = hero.position.y - 0.06;
    heroPass.at(seg(p, 0.075, 0.128));
    const toBoard = Math.abs(camera.position.z + 2.6);   // posV has moved on to the route head
    if (p > 0.1 && p < 0.22 && toBoard < 1.5) flashAmt = Math.max(flashAmt, (1 - toBoard / 1.5) * 1.9);
    set.visible = p < INTRO_P + WIN * 0.7;

    /* The fog opens for the wide shot and closes for the corridor. It is the
       colour of the ink, so closing it to 25 pulls everything past the near
       props down into the background: on a laptop that is depth, on a phone,
       where the subject fills more of a frame that is already mostly dark, it
       was the set going out. It stays further open there. */
    if (scene.fog) scene.fog.far = lerp(74, phone ? 48 : 25, seg(p, 0.04, 0.14));

    /* stations: only the one we are at and its neighbour are drawn */
    stations.forEach((s, i) => {
      const a = INTRO_P + i * WIN;
      const t = cl((p - a) / WIN);
      const near = p > a - WIN * 0.34 && p < a + WIN * 1.3;
      s.group.visible = near;
      if (near) { s.group.scale.setScalar(fit); s.update(t); }
    });

    /* The set goes dark over the last station: the rig comes down and the reel
       is the last thing lit. Driven off p, so scrolling back up brings it up. */
    const dark = seg(p, INTRO_P + 5.55 * WIN, 1);
    /* The rig comes down over the last station either way - the reel is meant
       to be the last thing lit - but a phone starts higher and does not go as
       far down, or the closing shot is a dark shape on a dark ground. */
    const LIFT = phone ? 1.38 : 1;
    if (ambient) ambient.intensity = phone ? 0.78 : 0.52;
    lights.key.intensity = lerp(1.5 * LIFT, phone ? 0.52 : 0.26, dark);
    lights.fill.intensity = lerp(0.6 * LIFT, phone ? 0.22 : 0.12, dark);
    lights.rim.intensity = lerp(0.9 * LIFT, 0.74 * LIFT, dark);

    /* the step list and its rail */
    setActive(Math.min(STEPS.length - 1, Math.floor(Math.max(0, p - INTRO_P) / WIN)));
    const rp = Math.round(cl((p - INTRO_P * 0.5) / (1 - INTRO_P * 0.5)) * 200) / 200;
    if (rp !== railP) { railP = rp; list.style.setProperty('--jfly-p', String(rp)); }

    if (flashAmt > 0.001) {
      flash.style.opacity = String(Math.min(0.92, flashAmt));
      flashAmt *= 0.82;
    } else if (flash.style.opacity !== '0') {
      flash.style.opacity = '0';
      flashAmt = 0;
    }

    renderer.render(scene, camera);
  }

  /* ---- play, pause, teardown.
     Rendering stops the instant the section leaves the viewport, the way
     core/companies.js parks its marquee. */
  let release = null;
  function play() {
    if (release) return;
    stage.resize();
    release = KL.paint(frame);
  }
  function pause() {
    if (!release) return;
    release();
    release = null;
  }

  if (KL.ScrollTrigger) {
    /* Rendering starts as soon as any part of the section could be seen, so
       the first frame is never a blank canvas. */
    KL.ScrollTrigger.create({
      trigger: root,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => (self.isActive ? play() : pause()),
    });

    /* The sky is a different question. It is position: fixed and covers the
       whole viewport, and because this section comes after them in the markup
       it paints OVER every section above it - so while it is lit, they are
       seen through it. That was survivable when another section sat between
       this one and the hero. With that section gone on a phone, the journey
       begins exactly one screen down, 'top bottom' is true at a scroll of
       zero, and the hero spent its whole life behind a 72 per cent scrim: the
       washed-out first screen with the set showing through it.

       So the sky is lit only while this section actually holds the screen,
       and it has a 700ms fade of its own to arrive on.

       18 per cent, not 30: the hero's own bottom gradient is 18svh tall, so
       at that point the only hero still on screen is the part it has already
       dissolved into the page colour. At 30 the set was lighting while a
       sixth of the board was still up, and now that the set is properly lit
       it washed the board instead of sitting behind it. */
    /* When the sky may light.

       It is position: fixed, full viewport, and later in the markup than
       everything above it, so while it is lit it is the page. The rule has to
       say "not while the hero is up" and "not after the journey has gone", and
       nothing else.

       On a laptop a percentage of the trigger's own height says that well
       enough, and the pile sits between the hero and this section to give it
       room. On a phone, on the production page, that pile is removed — the
       journey begins immediately under the audience fork, which is also where
       the audience switch lands you. There the percentage left a window where
       the set was unlit and the first thing after the switch was the fork,
       about 390px of black, then the step list at the foot of the screen. The
       set that belongs in that space was already built; it simply was not on.

       Retuning the percentage is the obvious fix and it is the wrong one: the
       number has to hold against a section whose height changes when the pile
       is removed, and getting it wrong in the other direction puts the set in
       front of the hero, which is worse than a gap. So on a phone the question
       is asked directly, of the two elements it is actually about, with an
       observer that needs no measurement of either. Light it while the hero is
       all but gone AND the journey is on screen. */
    const heroEl = document.querySelector('.hero-mosaic');
    if (small() && heroEl && 'IntersectionObserver' in window) {
      let heroOut = false, journeyIn = false;
      const settle = () => sky.classList.toggle('is-live', heroOut && journeyIn);
      /* 0.18, the same share of the hero its own bottom gradient covers: by
         the time only that much is left, what is on screen has already
         dissolved into the page colour and there is nothing to wash out. */
      new IntersectionObserver(([e]) => { heroOut = e.intersectionRatio < 0.18; settle(); },
        { threshold: [0, 0.1, 0.18, 0.3, 0.6, 1] }).observe(heroEl);
      new IntersectionObserver(([e]) => { journeyIn = e.isIntersecting; settle(); },
        { threshold: 0 }).observe(root);
    } else {
      KL.ScrollTrigger.create({
        trigger: root,
        start: 'top 18%',
        end: 'bottom 70%',
        onToggle: (self) => sky.classList.toggle('is-live', self.isActive),
      });
    }

    if (KL.ScrollTrigger.isInViewport(root)) play();
  } else {
    play();
    sky.classList.add('is-live');
  }

  /* A lost context must not leave a dead rectangle where the argument was. */
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    pause();
    flat();
  });

  window.addEventListener('pagehide', () => {
    pause();
    [PLANE, DISC].forEach((g) => g.dispose());
    stage.dispose();
  }, { once: true });
})();
