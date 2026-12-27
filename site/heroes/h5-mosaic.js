/* H5, the mosaic.
   Every tile is two faces. The near face is a drawn production still; the far
   face holds the same board drawing, sized to the whole grid and offset by the
   tile's own column and row, so turning the wall over assembles one board out of
   pieces that were never drawn as pieces.
   The grid is rebuilt when the breakpoint or the aspect changes, because the
   board's viewBox has to match the wall it is cut into. */
(function () {
  const ARROW = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function seeded(seed) {
    let s = seed;
    return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  }

  /* ---- the six stills, drawn ------------------------------------------
     Each fills its tile, so a crop of any of them still reads as itself. */
  const STILLS = {
    /* a strip of the board's own top bar */
    bar(rnd) {
      let s = '';
      for (let x = -60; x < 160; x += 26) {
        s += `<path class="hm-paper" d="M${x} 0 L${x + 13} 0 L${x + 13 - 100} 100 L${x - 100} 100 Z"/>`;
      }
      return `<rect class="hm-ink" width="100" height="100"/>${s}<rect class="hm-ink" width="100" height="100" opacity="${(0.1 + rnd() * 0.2).toFixed(2)}"/>`;
    },
    /* one row off a call sheet */
    sheet(rnd) {
      let s = `<rect class="hm-paper" width="100" height="100"/>`;
      for (let i = 0; i < 5; i++) {
        s += `<rect class="hm-rule" x="12" y="${16 + i * 16}" width="${(26 + rnd() * 50).toFixed(0)}" height="4" rx="2"/>`;
      }
      s += `<rect class="hm-teal" x="12" y="${16 + 2 * 16 - 4}" width="30" height="12" rx="6"/>`;
      return s;
    },
    /* a lit set: one head, one cone, one stand */
    set(rnd) {
      return `<rect class="hm-deep" width="100" height="100"/>
        <path class="hm-soft" d="M38 6 L96 100 L4 100 Z" opacity="${(0.12 + rnd() * 0.1).toFixed(2)}"/>
        <rect class="hm-ink" x="34" y="4" width="18" height="13" rx="3"/>
        <rect class="hm-ink" x="41" y="16" width="4" height="78"/>
        <rect class="hm-ink" x="26" y="92" width="34" height="4" rx="2"/>
        <circle class="hm-tint" cx="43" cy="10" r="3" opacity=".5"/>`;
    },
    /* a lens, straight down the barrel */
    lens() {
      return `<rect class="hm-ink" width="100" height="100"/>
        <circle class="hm-tealD" cx="50" cy="50" r="40"/>
        <circle class="hm-line" cx="50" cy="50" r="32" opacity=".7"/>
        <circle class="hm-line" cx="50" cy="50" r="22" opacity=".45"/>
        <circle class="hm-teal" cx="50" cy="50" r="14"/>
        <circle class="hm-tint" cx="42" cy="41" r="4" opacity=".6"/>`;
    },
    /* a page of script */
    script(rnd) {
      let s = `<rect class="hm-paper" width="100" height="100"/>`;
      for (let i = 0; i < 8; i++) {
        const indent = i % 3 === 1 ? 28 : 12;
        s += `<rect class="hm-rule" x="${indent}" y="${10 + i * 10}" width="${(22 + rnd() * (76 - indent)).toFixed(0)}" height="3" rx="1.5" opacity="${i % 3 === 0 ? 0.5 : 0.25}"/>`;
      }
      return s;
    },
    /* a length of tape through the gate */
    tape() {
      let s = `<rect class="hm-ink" width="100" height="100"/><rect class="hm-tealD" x="16" y="0" width="68" height="100"/>`;
      for (let y = 4; y < 100; y += 16) {
        s += `<rect class="hm-ink" x="5" y="${y}" width="7" height="9" rx="2"/><rect class="hm-ink" x="88" y="${y}" width="7" height="9" rx="2"/>`;
      }
      s += `<rect class="hm-teal" x="24" y="22" width="52" height="56" rx="2"/>`;
      return s;
    },
  };

  const ORDER = ['bar', 'sheet', 'set', 'lens', 'script', 'tape'];

  /* ---- the story wall (clap mode) ----------------------------------------
     Before it turns into the board, the wall argues the case: each of a
     production's usual troubles sits beside the part of Klaket that answers
     it, in the order of the journey in POSITIONING.md, brief first. Trouble is
     drawn on paper and ink and sits a little askew; answers are teal and
     square. The headline waits for the turn, so every tile is free to talk.
     Every tile is a 100 unit square cropped to cover its cell. A wide cell
     loses the top and bottom sixth, so everything that has to be read sits
     between y 18 and y 82. */
  const tx = (x, y, s, size, cls, more = '') =>
    `<text class="hm-mono ${cls}" x="${x}" y="${y}" font-size="${size}"${more}>${s}</text>`;
  const disp = (x, y, s, size, cls, more = '') =>
    `<text class="hm-disp ${cls}" x="${x}" y="${y}" font-size="${size}"${more}>${s}</text>`;
  const askew = (deg, body) => `<g transform="rotate(${deg} 50 50)">${body}</g>`;
  const bar = (x, y, w, cls = 'hm-rule', h = 3) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>`;
  const head = (s) => tx(10, 25, s, 4.4, 'hm-paper', ' opacity=".8"');
  const lock = (x, y, cls) =>
    `<rect class="${cls}" x="${x}" y="${y + 3}" width="7" height="5.5" rx="1"/>` +
    `<path class="${cls === 'hm-paper' ? 'hm-stroke-p' : 'hm-stroke-i'}" d="M${x + 1.6} ${y + 3.2} V${y + 1.8} a1.9 1.9 0 0 1 3.8 0 V${y + 3.2}" stroke-width="1.1"/>`;

  const TROUBLE = {
    /* 1. the brief is a group chat */
    thread() {
      return `<rect class="hm-ink" width="100" height="100"/>` + askew(-2,
        tx(10, 25, 'Client group', 4.6, 'hm-paper', ' opacity=".6"') +
        `<circle class="hm-paper" cx="86" cy="23" r="7"/>` +
        tx(86, 25.2, '47', 5.6, 'hm-ink', ' text-anchor="middle"') +
        `<rect class="hm-paper" x="10" y="32" width="62" height="12" rx="4" opacity=".14"/>` +
        tx(14, 39.8, 'can we do 3 cuts?', 4.6, 'hm-paper') +
        `<rect class="hm-paper" x="40" y="48" width="50" height="12" rx="4" opacity=".26"/>` +
        tx(44, 55.8, 'budget TBC', 4.6, 'hm-paper') +
        `<rect class="hm-paper" x="10" y="64" width="50" height="12" rx="4" opacity=".14"/>` +
        tx(14, 71.8, 'voice note 1:12', 4.6, 'hm-paper'));
    },
    /* 2. the blank page at midnight */
    blank() {
      return `<rect class="hm-paper" width="100" height="100"/>` +
        `<rect class="hm-ink" x="8" y="18" width="84" height="9"/>` +
        tx(11, 24.4, 'Untitled concept.docx', 4.4, 'hm-paper') +
        `<rect class="hm-ink" x="12" y="35" width="1.3" height="9"/>` +
        tx(12, 78, '0 words · 23:58', 4.2, 'hm-ink', ' opacity=".5"');
    },
    /* 3. three finals */
    versions() {
      const card = (deg, y, name, top) => askew(deg,
        `<rect class="hm-paper" x="10" y="${y}" width="80" height="16" rx="2"${top ? '' : ' opacity=".75"'}/>` +
        `<rect class="hm-ink" x="14" y="${y + 3.5}" width="9" height="9" rx="1"/>` +
        tx(27, y + 10, name, 4.4, 'hm-ink'));
      return `<rect class="hm-deep" width="100" height="100"/>` +
        card(-9, 24, 'script_v6.docx') + card(5, 41, 'script_v7_FINAL.docx') + card(-2, 58, 'v7_FINAL-2.docx', true);
    },
    /* 4. the treatment, due in six hours */
    lateNight() {
      return `<rect class="hm-ink" width="100" height="100"/>` + askew(-2,
        disp(10, 46, '03:12', 20, 'hm-paper') +
        tx(10, 57, 'Treatment due 09:00', 4.6, 'hm-paper', ' opacity=".7"') +
        `<circle class="hm-stroke-p" cx="78" cy="71" r="8" opacity=".3" stroke-width="1.6"/>` +
        `<circle class="hm-stroke-p" cx="80" cy="72" r="8" opacity=".15"/>`);
    },
    /* 5. the day that ran over. The one signal on the wall. */
    overBudget() {
      return `<rect class="hm-ink" width="100" height="100"/>` +
        tx(10, 25, 'BUDGET · DAY 2', 4.6, 'hm-paper', ' opacity=".6"') +
        `<path class="hm-stroke-p" d="M70 30 V76" stroke-dasharray="2 2" opacity=".55"/>` +
        tx(70, 81, 'PLAN', 4, 'hm-paper', ' text-anchor="middle" opacity=".55"') +
        `<rect class="hm-paper" x="10" y="33" width="46" height="8" rx="1.5" opacity=".32"/>` +
        `<rect class="hm-paper" x="10" y="46" width="55" height="8" rx="1.5" opacity=".32"/>` +
        `<rect class="hm-signal" x="10" y="59" width="80" height="8" rx="1.5"/>` +
        tx(90, 74, '+18%', 6, 'hm-paper', ' text-anchor="end"');
    },
    /* 6. one DOP, two shoots */
    clash() {
      return `<rect class="hm-deep" width="100" height="100"/>` +
        tx(10, 25, 'DAY 2', 4.6, 'hm-paper', ' opacity=".6"') +
        tx(10, 38, '06', 4, 'hm-paper', ' opacity=".4"') + tx(10, 54, '08', 4, 'hm-paper', ' opacity=".4"') + tx(10, 70, '10', 4, 'hm-paper', ' opacity=".4"') +
        askew(-1.5,
          `<rect class="hm-paper" x="22" y="31" width="48" height="26" rx="3" opacity=".2"/>` +
          `<rect class="hm-stroke-p" x="22" y="31" width="48" height="26" rx="3" opacity=".5"/>` +
          tx(26, 39, 'DOP · Shoot A', 4.6, 'hm-paper') +
          `<rect class="hm-paper" x="40" y="46" width="50" height="28" rx="3" opacity=".34"/>` +
          tx(44, 55, 'DOP · Shoot B', 4.6, 'hm-paper') +
          tx(44, 68, 'same hours', 4.2, 'hm-paper', ' opacity=".7"'));
    },
    /* 7. the schedule nobody trusts */
    sheetCalc() {
      let g = '';
      for (let y = 36; y <= 81; y += 9) g += `<path class="hm-stroke-i" d="M8 ${y} H92" opacity=".22"/>`;
      [30, 55, 75].forEach((x) => { g += `<path class="hm-stroke-i" d="M${x} 27 V82" opacity=".22"/>`; });
      return `<rect class="hm-paper" width="100" height="100"/>` +
        `<rect class="hm-ink" x="8" y="18" width="84" height="9"/>` +
        tx(11, 24.4, 'schedule_v11.xlsx', 4.6, 'hm-paper') + g +
        tx(11, 33.6, 'D1', 4.2, 'hm-ink', ' opacity=".55"') + tx(11, 42.6, 'D2', 4.2, 'hm-ink', ' opacity=".55"') +
        tx(11, 51.6, 'D2', 4.2, 'hm-ink', ' opacity=".55"') + tx(11, 60.6, 'D3', 4.2, 'hm-ink', ' opacity=".55"') +
        tx(58, 42.6, '06:00', 4.6, 'hm-ink', ' opacity=".6"') +
        `<path class="hm-stroke-i" d="M57 41 H72" stroke-width="1"/>` +
        tx(58, 51.6, '05:30?', 4.8, 'hm-ink') +
        `<ellipse class="hm-stroke-i" cx="65" cy="50" rx="13" ry="6.5" stroke-width="1.1" transform="rotate(-7 65 50)"/>` +
        bar(33, 38.5, 16) + bar(33, 47.5, 12) + bar(33, 56.5, 18) + bar(58, 56.5, 10);
    },
    /* 8. the approval somewhere in a thread */
    inbox() {
      const row = (y, a, b) =>
        `<circle class="hm-ink" cx="12" cy="${y + 4.5}" r="2"/>` +
        tx(18, y + 6, a, 5, 'hm-ink') + tx(18, y + 12.4, b, 4.2, 'hm-ink', ' opacity=".5"');
      return `<rect class="hm-paper" width="100" height="100"/>` + askew(-1.5,
        row(20, 'Re: Re: Fwd: deck', 'Client · 08:02') +
        `<path class="hm-stroke-i" d="M8 37 H92" opacity=".2"/>` +
        row(40, 'Re: approved?', 'Agency · 08:40') +
        `<path class="hm-stroke-i" d="M8 57 H92" opacity=".2"/>` +
        row(60, 'Fwd: scene 4 out', 'Client · 09:15'));
    },
    /* 9. the rates, sent to everyone */
    leak() {
      return `<rect class="hm-deep" width="100" height="100"/>` + askew(3,
        `<rect class="hm-paper" x="10" y="24" width="80" height="44" rx="3"/>` +
        tx(15, 34, 'Fwd: rates_ALL_CREW.xlsx', 4.2, 'hm-ink') +
        tx(15, 43, 'To: everyone@', 4.2, 'hm-ink', ' opacity=".6"') +
        `<path class="hm-stroke-i" d="M15 48 H85" opacity=".2"/>` +
        bar(15, 53, 50) + bar(15, 59, 34)) +
        tx(10, 80, 'Sent to 62 people', 4.4, 'hm-paper', ' opacity=".7"');
    },
    /* 10. the note on the monitor */
    sticky() {
      return `<rect class="hm-deep" width="100" height="100"/>` + askew(-6,
        `<rect class="hm-paper" x="20" y="20" width="60" height="60" rx="1"/>` +
        `<rect class="hm-paper" x="40" y="15" width="22" height="8" opacity=".4"/>` +
        disp(26, 40, 'DID WE', 10, 'hm-ink') +
        disp(26, 52, 'GET 1C??', 10, 'hm-ink') +
        `<path class="hm-stroke-i" d="M26 55.5 C40 54 52 57 72 54.5" stroke-width="1.3"/>` +
        tx(26, 67, 'ask script sup', 5, 'hm-ink', ' opacity=".7"'));
    },
    /* 11. the storyboard on a napkin */
    napkin() {
      return `<rect class="hm-paper" width="100" height="100"/>` + askew(4,
        `<path class="hm-stroke-i" d="M14 24 L86 22 L87 66 L13 68 Z" stroke-width="1.3" opacity=".8"/>` +
        `<path class="hm-stroke-i" d="M14 52 C30 50 50 54 87 50" opacity=".5"/>` +
        `<circle class="hm-stroke-i" cx="42" cy="36" r="4" stroke-width="1.2"/>` +
        `<path class="hm-stroke-i" d="M42 40 V52 M42 44 L36 49 M42 44 L48 48 M42 52 L38 60 M42 52 L46 60" stroke-width="1.2"/>` +
        `<path class="hm-stroke-i" d="M60 34 L74 34 M70 30 L74 34 L70 38" stroke-width="1.2"/>` +
        tx(14, 78, 'shot 3? wide??', 5, 'hm-ink', ' opacity=".75"'));
    },
    /* 12. the calls nobody picked up */
    missed() {
      const row = (y, a, b) =>
        `<rect class="hm-paper" x="8" y="${y}" width="84" height="20" rx="5" opacity=".1"/>` +
        `<circle class="hm-paper" cx="18" cy="${y + 10}" r="5" opacity=".28"/>` +
        tx(27, y + 8.6, a, 5, 'hm-paper') + tx(27, y + 15.4, b, 4.2, 'hm-paper', ' opacity=".55"');
      return `<rect class="hm-ink" width="100" height="100"/>` + askew(1.5,
        row(24, 'Missed call (2)', 'Director · 23:58') + row(50, 'Voice note 0:47', 'Client · not played'));
    },
  };

  const ANSWER = {
    /* 1. the brief, written back */
    brief() {
      const row = (y, k, v) =>
        tx(16, y, k, 4.4, 'hm-tint') + tx(84, y, v, 5, 'hm-paper', ' text-anchor="end"') +
        `<path class="hm-stroke-p" d="M16 ${y + 4} H84" opacity=".15"/>`;
      return `<rect class="hm-teal" width="100" height="100"/>` +
        `<rect class="hm-tealD" x="10" y="19" width="80" height="62" rx="4"/>` +
        `<path class="hm-paper" d="M19 25.5 L20.3 28.7 L23.5 30 L20.3 31.3 L19 34.5 L17.7 31.3 L14.5 30 L17.7 28.7 Z"/>` +
        tx(27, 31.6, 'BRIEF · AI DRAFT', 4.4, 'hm-paper') +
        row(45, 'Cuts', '3') + row(57, 'Deliverables', '6') + row(69, 'Budget band', 'B');
    },
    /* 2. three concepts, one picked */
    concepts() {
      const card = (x, l, picked) =>
        `<rect class="hm-tealD" x="${x}" y="28" width="25" height="40" rx="3"/>` +
        (picked ? `<rect class="hm-stroke-p" x="${x - 1.5}" y="26.5" width="28" height="43" rx="4" stroke-width="1.4"/>` : '') +
        disp(x + 12.5, 42, l, 11, 'hm-paper', ' text-anchor="middle"') +
        bar(x + 4, 50, 17, 'hm-paper', 2.4) + bar(x + 4, 55, 12, 'hm-paper', 2.4);
      return `<rect class="hm-teal" width="100" height="100"/>` + head('3 CONCEPTS') +
        `<g opacity=".95">${card(9, 'A')}${card(37.5, 'B', true)}${card(66, 'C')}</g>` +
        tx(10, 79, 'Client picked B', 4.4, 'hm-paper');
    },
    /* 3. the script, drafted */
    script() {
      return `<rect class="hm-tealD" width="100" height="100"/>` +
        `<rect class="hm-paper" x="12" y="16" width="76" height="68" rx="2"/>` +
        tx(17, 26, '1  EXT. ROOFTOP · DUSK', 4.2, 'hm-ink') +
        bar(17, 31, 62) + bar(17, 36, 48) +
        tx(50, 46, 'NOOR', 4.2, 'hm-ink', ' text-anchor="middle"') +
        bar(30, 49, 40) + bar(34, 54, 32) +
        tx(17, 66, '2  INT. STUDIO · DAY', 4.2, 'hm-ink') + bar(17, 71, 54) +
        `<path class="hm-teal" d="M81 20 L82.1 22.9 L85 24 L82.1 25.1 L81 28 L79.9 25.1 L77 24 L79.9 22.9 Z"/>`;
    },
    /* 4. the director's treatment */
    treatment() {
      return `<rect class="hm-teal" width="100" height="100"/>` +
        `<rect class="hm-paper" x="10" y="19" width="80" height="48" rx="2"/>` +
        `<rect class="hm-tealD" x="14" y="23" width="44" height="40" rx="1"/>` +
        `<circle class="hm-tint" cx="44" cy="34" r="5" opacity=".7"/>` +
        `<path class="hm-teal" d="M14 63 L30 44 L42 56 L50 48 L58 57 V63 Z"/>` +
        bar(63, 27, 22, 'hm-ink', 3.4) + bar(63, 35, 18) + bar(63, 40, 21) + bar(63, 45, 14) +
        tx(10, 77, "DIRECTOR'S TREATMENT", 4.2, 'hm-paper');
    },
    /* 5. resources and budget, broken down */
    budget() {
      const row = (y, k, v) =>
        tx(10, y, k, 4.4, 'hm-tint') + tx(90, y, v, 4.8, 'hm-paper', ' text-anchor="end"');
      return `<rect class="hm-tealD" width="100" height="100"/>` + head('BREAKDOWN') +
        row(36, 'Crew', '14') + row(46, 'Kit', '22') + row(56, 'Locations', '3') +
        `<rect class="hm-paper" x="10" y="63" width="36" height="5" rx="1"/>` +
        `<rect class="hm-tint" x="47" y="63" width="26" height="5" rx="1"/>` +
        `<rect class="hm-teal" x="74" y="63" width="16" height="5" rx="1"/>` +
        tx(90, 79, 'SAR 480k · on plan', 4.4, 'hm-paper', ' text-anchor="end"');
    },
    /* 6. crew and locations, allocated and shared */
    crew() {
      const row = (y, role, op) =>
        `<circle class="hm-paper" cx="14" cy="${y - 1.5}" r="3.6" opacity="${op}"/>` + tx(21, y, role, 4.6, 'hm-paper');
      return `<rect class="hm-teal" width="100" height="100"/>` + head('DAY 2 · CREW') +
        row(37, 'DOP', 0.95) + row(47, 'Gaffer', 0.8) + row(57, 'Sound', 0.65) +
        `<path class="hm-paper" d="M76 30 a7 7 0 0 1 7 7 c0 5 -7 12 -7 12 s-7 -7 -7 -12 a7 7 0 0 1 7 -7 Z"/>` +
        `<circle class="hm-teal" cx="76" cy="37" r="2.6"/>` +
        tx(76, 57, 'North gate', 4, 'hm-paper', ' text-anchor="middle"') +
        `<path class="hm-stroke-p" d="M10 66 H90" opacity=".2"/>` +
        tx(10, 76, 'Shared with 14', 4.4, 'hm-paper', ' opacity=".8"');
    },
    /* 7. the call sheet everyone has read */
    callsheet() {
      let crew = '';
      for (let i = 0; i < 6; i++) crew += `<circle class="hm-paper" cx="${13 + i * 6.6}" cy="70" r="3.6" opacity="${i < 5 ? 0.9 : 0.6}"/>`;
      return `<rect class="hm-tealD" width="100" height="100"/>` + head('CALL SHEET · DAY 2') +
        disp(9, 47, '05:30', 20, 'hm-paper') +
        tx(10, 57, 'North gate', 5, 'hm-paper') +
        `<path class="hm-stroke-p" d="M10 62 H90" opacity=".2"/>` + crew +
        tx(90, 71.6, '14/14 read', 4.6, 'hm-paper', ' text-anchor="end"');
    },
    /* 8. approved, on the version it was for */
    approved() {
      return `<rect class="hm-teal" width="100" height="100"/>` +
        `<rect class="hm-paper" x="14" y="19" width="54" height="36" rx="2"/>` +
        `<rect class="hm-tealD" x="18" y="23" width="46" height="21" rx="1"/>` +
        bar(18, 48, 28) +
        `<g transform="rotate(-8 64 64)">` +
          `<rect class="hm-stroke-p" x="38" y="57" width="52" height="15" rx="3" stroke-width="1.6"/>` +
          tx(64, 67, 'APPROVED', 6, 'hm-paper', ' text-anchor="middle"') +
        `</g>` +
        tx(14, 81, 'v3 · client · 09:12', 4, 'hm-paper', ' opacity=".8"');
    },
    /* 9. labels: who sees what */
    labels() {
      return `<rect class="hm-tealD" width="100" height="100"/>` +
        `<rect class="hm-paper" x="12" y="19" width="76" height="40" rx="2"/>` +
        tx(17, 28, 'Crew rates', 4.4, 'hm-ink') + lock(76, 22.5, 'hm-ink') +
        bar(17, 34, 54) + bar(17, 40, 42) + bar(17, 46, 50) + bar(17, 52, 30) +
        `<rect class="hm-teal" x="12" y="66" width="56" height="12" rx="6"/>` +
        lock(16, 67.6, 'hm-paper') +
        tx(26, 73.8, 'PRODUCERS ONLY', 4.2, 'hm-paper');
    },
    /* 10. shots, ticked off on the day */
    shotsDone() {
      return `<rect class="hm-teal" width="100" height="100"/>` + head('SHOTS · DAY 2') +
        disp(9, 49, '18/24', 19, 'hm-paper') +
        `<rect class="hm-paper" x="10" y="57" width="80" height="5" rx="2.5" opacity=".25"/>` +
        `<rect class="hm-paper" x="10" y="57" width="60" height="5" rx="2.5"/>` +
        tx(10, 74, '1C  CU  85mm  in the can', 4.2, 'hm-paper', ' opacity=".8"');
    },
    /* 11. storyboard frames with shot sizes */
    storyboard() {
      const frame = (x, y, label, art) =>
        `<rect class="hm-paper" x="${x}" y="${y}" width="37" height="25" rx="1.5"/>` + art(x, y) +
        tx(x + 2.5, y + 6, label, 3.8, 'hm-ink');
      const wide = (x, y) => `<path class="hm-stroke-i" d="M${x} ${y + 17} H${x + 37}" opacity=".5"/><circle class="hm-ink" cx="${x + 22}" cy="${y + 14}" r="2"/><rect class="hm-ink" x="${x + 21}" y="${y + 16}" width="2" height="5"/>`;
      const mid = (x, y) => `<circle class="hm-ink" cx="${x + 20}" cy="${y + 12}" r="4.5"/><path class="hm-ink" d="M${x + 11} ${y + 25} Q${x + 20} ${y + 14} ${x + 29} ${y + 25} Z"/>`;
      const close = (x, y) => `<circle class="hm-ink" cx="${x + 19}" cy="${y + 15}" r="9"/>`;
      const prod = (x, y) => `<rect class="hm-teal" x="${x + 12}" y="${y + 8}" width="12" height="14" rx="1.5"/>`;
      return `<rect class="hm-tealD" width="100" height="100"/>` +
        frame(9, 22, 'WS', wide) + frame(54, 22, 'MCU', mid) + frame(9, 53, 'CU', close) + frame(54, 53, 'INSERT', prod);
    },
    /* 12. the note, pinned to the frame it is about */
    comments() {
      return `<rect class="hm-teal" width="100" height="100"/>` +
        `<rect class="hm-tealD" x="10" y="19" width="80" height="34" rx="2"/>` +
        `<rect class="hm-paper" x="14" y="47" width="72" height="2" rx="1" opacity=".3"/>` +
        `<rect class="hm-paper" x="14" y="47" width="30" height="2" rx="1"/>` +
        `<circle class="hm-paper" cx="44" cy="48" r="2.6"/>` +
        `<rect class="hm-paper" x="18" y="56" width="72" height="22" rx="4"/>` +
        `<path class="hm-paper" d="M40 56 L44 51 L48 56 Z"/>` +
        tx(23, 65, 'Logo smaller here', 4.4, 'hm-ink') +
        tx(23, 73, '0:42 · resolved', 3.8, 'hm-ink', ' opacity=".6"') +
        `<circle class="hm-teal" cx="82" cy="67" r="4"/>` +
        `<path class="hm-stroke-p" d="M80.2 67 L81.6 68.4 L84 65.8" stroke-width="1.1"/>`;
    },
  };

  /* The pairs in journey order. A smaller wall has fewer cells and stops
     early, so the order is also the priority. */
  const PAIRS = [
    ['thread', 'brief'], ['blank', 'concepts'], ['versions', 'script'], ['lateNight', 'treatment'],
    ['overBudget', 'budget'], ['clash', 'crew'], ['sheetCalc', 'callsheet'], ['inbox', 'approved'],
    ['leak', 'labels'], ['sticky', 'shotsDone'], ['napkin', 'storyboard'], ['missed', 'comments'],
  ];
  const QUIET = ['set', 'lens', 'tape'];

  /* Fill in reading order, trouble then answer. On a wall with an even number
     of columns every row would start with trouble and the colours would stand
     in stripes, so odd rows turn each pair round into a checkerboard. */
  function storyLayout(cols, rows) {
    const seq = PAIRS.flatMap(([t, a]) => [TROUBLE[t], ANSWER[a]]);
    const at = new Map();
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let k = i + c;
        if (cols % 2 === 0 && r % 2 === 1) k = i + (c % 2 === 0 ? c + 1 : c - 1);
        if (k < seq.length) at.set(r + ',' + c, seq[k]);
      }
      i += cols;
    }
    return at;
  }

  /* How far the arm stands open before it claps. It swings about the left end
     of the bar, so the far end rises by most of the width of the board: an
     angle that looks right on a tall window puts the arm clean through the top
     of a short one. So it is not a constant. Twenty degrees is what reads as
     open, and the arm takes as much of that as the room above the bar allows.
     The arm is a rectangle bw by barH turning about its bottom left corner, so
     its highest point is bw*sin0 + barH*cos0 above the pivot, which is
     hypot(bw, barH) * sin(0 + atan(barH / bw)): invert that for the angle that
     just fits the room, and never open wider than looks right. */
  const OPEN_MAX = 20;
  function openAngle(G) {
    const room = G.y + G.barH - G.AH * 0.05;
    const R = Math.hypot(G.bw, G.barH);
    const deg = (Math.asin(Math.min(1, Math.max(0, room / R))) - Math.atan2(G.barH, G.bw)) * 180 / Math.PI;
    /* The arm turns about the bottom left of the bar, so its top left corner
       swings out past that corner by barH * sin0. On a wide screen that is a
       few pixels into a wide margin; on a phone, where the bar is deep and the
       margin is thin, it is the arm hanging off the edge of the screen. Hold it
       to most of the room there actually is on the left, so the corner stops
       short of the edge rather than landing on it. */
    const left = Math.asin(Math.min(1, (G.x * 0.7) / Math.max(1, G.barH))) * 180 / Math.PI;
    return -Math.max(0, Math.min(OPEN_MAX, deg, left));
  }

  /* ---- the board the wall turns into ----------------------------------
     The board is cut to the words, not to a fixed rectangle: its body is the
     headline block plus a margin, so the type always lands on teal and never on
     the stripes, at any viewport. */
  /* The board's measurements, in the wall's own 1000-wide space. Shared, because
     the stick that claps onto the bar has to land on the same pixels the bar is
     drawn at, and two copies of this arithmetic would drift apart. */
  function boardGeom(aspect, plate) {
    const AW = 1000;
    const AH = Math.round(AW / aspect);
    const k = AW / plate.gridW;
    const padX = AW * 0.035;

    const x = Math.max(AW * 0.03, plate.x * k - padX);
    const right = Math.min(AW * 0.97, (plate.x + plate.w) * k + padX);
    const bw = right - x;
    /* A strip under the words carries the fields, so this reads as a board. */
    const bodyBottom = Math.min(AH * 0.96, (plate.y + plate.h) * k + AH * 0.1);
    const wanted = Math.max(AH * 0.04, plate.y * k - AH * 0.035);
    /* The bar is a share of the board, not a fixed rule: a slate whose stripes are
       a thin line on a tall body stops reading as a slate. */
    const barH = Math.min(AH * 0.16, Math.max(AW * 0.03, (bodyBottom - wanted) * 0.2));
    const bodyTop = Math.max(barH + AH * 0.025, wanted);
    const y = bodyTop - barH;
    const bh = bodyBottom - y;
    return { AW, AH, k, x, bw, y, bh, barH, bodyBottom };
  }

  function boardSvg(cols, rows, aspect, plate, uid) {
    const G = boardGeom(aspect, plate);
    const AW = G.AW, AH = G.AH, x = G.x, bw = G.bw, y = G.y, bh = G.bh;
    const barH = G.barH, bodyBottom = G.bodyBottom;

    /* The 45 degree stripes, clipped to the bar. The period is capped against the
       board's width as well as the bar's height, or a tall narrow board gets
       three enormous bands instead of a slate's comb. */
    const step = Math.min(barH * 0.62, bw * 0.055);
    let stripes = '';
    for (let sx = x - barH; sx < x + bw + barH; sx += step * 2) {
      stripes += `<path class="b-stripe-a" d="M${sx} ${y} L${sx + step} ${y} L${sx + step - barH} ${y + barH} L${sx - barH} ${y + barH} Z"/>`;
    }

    /* Three fields along the foot of the board, under the words. */
    const fpad = bw * 0.06;
    const colW = (bw - fpad * 2) / 3;
    const fy = bodyBottom - AH * 0.062;
    const lh = Math.max(3, AH * 0.009);
    let fields = '';
    [0.46, 0.3, 0.38].forEach((fill, i) => {
      const fx = x + fpad + i * colW;
      const fw = colW - bw * 0.035;
      fields += `<rect class="b-label" x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" width="${(fw * 0.3).toFixed(1)}" height="${lh.toFixed(1)}" rx="1.5"/>`;
      fields += `<rect class="b-value" x="${fx.toFixed(1)}" y="${(fy + lh * 2.4).toFixed(1)}" width="${(fw * fill).toFixed(1)}" height="${(lh * 1.9).toFixed(1)}" rx="1.5"/>`;
      fields += `<path class="b-rule" d="M${fx.toFixed(1)} ${(fy + lh * 6).toFixed(1)} H${(fx + fw).toFixed(1)}"/>`;
    });

    return `<svg class="hm__board" viewBox="0 0 ${AW} ${AH}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="hmBar${uid}"><rect x="${x}" y="${y}" width="${bw}" height="${barH}"/></clipPath>
        <linearGradient id="hmLight${uid}" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" style="stop-color: var(--paper); stop-opacity: .14"/>
          <stop offset=".45" style="stop-color: var(--paper); stop-opacity: 0"/>
          <stop offset="1" style="stop-color: var(--ink); stop-opacity: .34"/>
        </linearGradient>
      </defs>
      <rect class="b-edge" x="${x - 6}" y="${y - 6}" width="${bw + 12}" height="${bh + 12}" rx="6"/>
      <rect class="b-stripe-b" x="${x}" y="${y}" width="${bw}" height="${barH}"/>
      <g clip-path="url(#hmBar${uid})">${stripes}</g>
      <rect class="b-body" x="${x}" y="${y + barH}" width="${bw}" height="${bh - barH}"/>
      <rect x="${x}" y="${y + barH}" width="${bw}" height="${bh - barH}" fill="url(#hmLight${uid})"/>
      <rect class="b-shade" x="${x}" y="${y + barH}" width="${bw}" height="${Math.max(4, barH * 0.14)}"/>
      ${fields}
    </svg>`;
  }

  function build() {
    const root = document.querySelector('.hero-mosaic');
    const D = window.KLDATA;
    if (!root || !D) return;
    const H = D.hero;

    /* data-clap="scroll" turns the wall into a board that claps as you leave it.
       Without it the hero behaves exactly as it always has. */
    const CLAP = root.dataset.clap === 'scroll';
    const PHONE = window.matchMedia('(max-width: 860px)').matches;
    /* data-cta="primary" keeps the one button the page is actually asking for.
       The second CTA is sign in, which belongs to the app rather than to the
       page selling it, so a page can drop it without the copy changing. */
    const SECOND = root.dataset.cta !== 'primary' && H.secondary
      ? `<a class="btn btn--ghost" href="${H.secondary.href}">${H.secondary.label}</a>` : '';

    /* The invitation to scroll. It points at whatever section actually comes
       next, read off the document rather than named here: on a phone the mess
       is removed from the page before this file runs, so the hero's next
       sibling is the journey, and a hard-coded '#value' would send a thumb to
       a section that is not there. It stays a plain in-page anchor so boot's
       one click handler smooth-scrolls it like every other link on the site.

       It is a sibling of the plate, never a child of it: in clap mode the
       plate is printed onto the backs of the tiles, and a child would be
       printed on the board along with the headline. */
    const AFTER = root.nextElementSibling;
    const CUE = H.scroll ? `
      <a class="hm__cue" href="#${AFTER && AFTER.id ? AFTER.id : 'journey'}">
        <span class="hm__cue__t">${H.scroll}</span>
        <span class="hm__cue__a" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round" focusable="false">
            <path d="M12 5v13M5.5 11.5 12 18l6.5-6.5"/>
          </svg>
        </span>
      </a>` : '';

    root.innerHTML = `
      <div class="hm__grid" aria-hidden="true"></div>
      ${CLAP ? '<div class="hm__stick" aria-hidden="true"></div><div class="hm__flash" aria-hidden="true"></div>' : ''}
      <div class="hm__veil" aria-hidden="true"></div>
      <div class="hm__plate hm__plate--live">
        <h1 class="hm__title">${H.slogan}</h1>
        <p class="hm__ar" lang="ar" dir="rtl">${H.sloganAr}</p>
        <p class="hm__lede">${H.lede}</p>
        <div class="hm__ctas">
          <a class="btn" data-cta="hero" href="${H.primary.href}">${H.primary.label}${ARROW}</a>
          ${SECOND}
        </div>
      </div>
      ${CUE}`;

    /* In clap mode the words are printed on the tiles themselves: every back
       face carries the whole plate, laid out exactly like the live one and
       shifted by the tile's own column and row, so the board and its caption
       are one surface, cut by the same grid. The live plate keeps the real
       heading for anyone reading the page and the real links for anyone
       clicking, and only shows its links. */
    const PRINT = CLAP ? `<span class="hm__print" aria-hidden="true"><span class="hm__plate hm__plate--print">
        <span class="hm__title">${H.slogan}</span>
        <span class="hm__ar" lang="ar" dir="rtl">${H.sloganAr}</span>
        <span class="hm__lede">${H.lede}</span>
        <span class="hm__ctas"><span class="btn">${H.primary.label}${ARROW}</span>${SECOND ? `<span class="btn btn--ghost">${H.secondary.label}</span>` : ''}</span>
      </span></span>` : '';
    if (CLAP) root.classList.add('has-print');

    /* The cue waits for the wall to finish turning over before it speaks -
       arriving during the clap it reads as one more thing moving - and it
       goes the moment the page is scrolled, which is the instant it has been
       answered. It comes back at the top, because someone who scrolled up is
       looking for where to go again. A guarded class toggle on a passive
       listener: no layout read, nothing per frame. */
    const cue = root.querySelector('.hm__cue');
    if (cue) {
      const atTop = () => window.scrollY < 60;
      const sync = () => root.classList.toggle('has-cue', atTop());
      setTimeout(() => {
        sync();
        window.addEventListener('scroll', sync, { passive: true });
      }, window.KL && KL.reduced ? 300 : 1500);
    }

    const grid = root.querySelector('.hm__grid');
    const plate = root.querySelector('.hm__plate');
    const stick = root.querySelector('.hm__stick');
    const flash = root.querySelector('.hm__flash');
    const veil = root.querySelector('.hm__veil');
    let intro = null;
    const g = window.KL && KL.gsap;
    const still = !g || (window.KL && KL.reduced);

    let tiles = [];
    let open = -OPEN_MAX;
    let shape = '';
    let tl = null;
    let uid = 0;

    /* Printed across the tiles, a line of type that lands on a seam loses the
       middle of its letters, and Arabic loses its ascenders. So the words are
       nudged up or down, a few pixels at most, to where no seam crosses the
       body of any line. Both plates move together, by `top`, which leaves
       their transforms to the animation. */
    const lift = () => (window.KL && KL.gsap ? parseFloat(KL.gsap.getProperty(plate, 'y')) || 0 : 0);

    function settle(rows, gr) {
      root.style.setProperty('--plate-dy', '0px');
      /* The live plate may be mid fade-in, carried down by the animation;
         measure where it will rest, not where it is. */
      const ty = lift();
      const lines = [];
      plate.querySelectorAll('.hm__title, .hm__ar, .hm__lede').forEach((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        /* A seam through the headline costs more than one through the lede:
           on a phone something has to give, and it should be the small type. */
        const weight = el.classList.contains('hm__lede') ? 1 : 4;
        for (const q of range.getClientRects()) {
          if (q.height < 2) continue;
          /* The body of the line: the part a seam must not cross. */
          const pad = q.height * 0.12;
          lines.push([q.top - gr.top - ty + pad, q.bottom - gr.top - ty - pad, weight]);
        }
      });
      const seams = [];
      for (let i = 1; i < rows; i++) seams.push((gr.height / rows) * i);
      const cost = (dy) => {
        let c = 0;
        for (const [a, b, w] of lines) {
          for (const s of seams) c += w * Math.max(0, Math.min(b + dy, s + 3) - Math.max(a + dy, s - 3));
        }
        return c;
      };
      let best = 0;
      let bestCost = cost(0);
      for (let d = 1; d <= 80 && bestCost > 0; d += 1) {
        for (const dy of [d, -d]) {
          const c = cost(dy);
          if (c < bestCost) { best = dy; bestCost = c; }
        }
      }
      root.style.setProperty('--plate-dy', best + 'px');
    }

    function wall() {
      const cs = getComputedStyle(root);
      const cols = parseInt(cs.getPropertyValue('--cols'), 10) || 6;
      const rows = parseInt(cs.getPropertyValue('--rows'), 10) || 4;
      const r = grid.getBoundingClientRect();
      const aspect = r.height > 0 ? r.width / r.height : 1.6;
      if (CLAP) settle(rows, r);
      const p = plate.getBoundingClientRect();
      /* The words, in the grid's own coordinates: the board is cut to fit them. */
      const box = { gridW: r.width, x: p.left - r.left, y: p.top - r.top - lift(), w: p.width, h: p.height };
      /* Only redraw when the wall is actually a different wall. */
      const key = `${cols}x${rows}x${aspect.toFixed(2)}x${Math.round(box.x)}x${Math.round(box.y)}x${Math.round(box.w)}x${Math.round(box.h)}`;
      if (key === shape) return false;
      shape = key;
      uid++;

      const rnd = seeded(7731);
      const story = CLAP ? storyLayout(cols, rows) : null;
      let signalUsed = false;
      let html = '';
      let n = 0;
      for (let r2 = 0; r2 < rows; r2++) {
        for (let c = 0; c < cols; c++) {
          /* Every copy needs its own clip id: a document with two of the same id
             sends both references to whichever came first. */
          const board = boardSvg(cols, rows, aspect, box, `${uid}-${n++}`);
          let face;
          if (story) {
            /* The story wall carries its one signal on the budget tile. */
            const draw = story.get(r2 + ',' + c);
            face = draw ? draw() : STILLS[QUIET[(r2 + c) % QUIET.length]](rnd);
          } else {
            const kind = ORDER[(r2 * 3 + c * 2 + Math.floor(rnd() * 2)) % ORDER.length];
            /* One tally light on the whole wall, and only one. */
            const tally = !signalUsed && kind === 'set' && r2 > 0;
            if (tally) signalUsed = true;
            face = STILLS[kind](rnd) + (tally ? '<circle class="hm-signal" cx="82" cy="18" r="5"/>' : '');
          }
          html += `<div class="hm__tile" style="--c:${c};--r:${r2}" data-c="${c}" data-r="${r2}">
            <span class="hm__face"><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${face}</svg></span>
            <span class="hm__back">${board}${PRINT}</span>
          </div>`;
        }
      }
      root.style.setProperty('--gw', r.width + 'px');
      root.style.setProperty('--gh', r.height + 'px');
      grid.innerHTML = html;
      tiles = [...grid.children];

      /* Lay the stick along the bar it has to shut onto, in grid pixels. */
      if (stick) {
        const G = boardGeom(aspect, box);
        open = openAngle(G);
        const px = (v) => (v / G.k) + 'px';
        stick.style.left = px(G.x);
        stick.style.width = px(G.bw);
        stick.style.top = px(G.y);
        stick.style.height = px(G.barH);
        stick.style.setProperty('--stripe-w', px(Math.min(G.barH * 0.62, G.bw * 0.055)));
      }
      return true;
    }

    wall();

    if (still) {
      root.classList.add('is-still');
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => wall());
      return;
    }

    function animate(replay) {
      if (tl) { tl.scrollTrigger && tl.scrollTrigger.kill(); tl.kill(); tl = null; }
      const cols = parseInt(getComputedStyle(root).getPropertyValue('--cols'), 10) || 6;
      const rows = parseInt(getComputedStyle(root).getPropertyValue('--rows'), 10) || 4;

      if (replay) {
        if (intro) intro.kill();
        g.set(tiles, { rotationY: 0, x: 0, y: 0, opacity: 1 });
        g.set(plate, { opacity: 0, y: 18 });
        /* The story wall speaks first and alone: no words over it and no veil
           dimming it, held long enough to read a row or two. The words arrive
           with the board, as its caption, once the wall has made the case. */
        /* The wall speaks first and is held while it is read. Three seconds of
           that is a beat on a laptop and a wait on a phone, where the same
           wall is three tiles wide and read in a glance. */
        const HOLD = CLAP ? (PHONE ? 1.15 : 3.2) : 0;
        if (CLAP) g.set(veil, { opacity: 0 });
        intro = g.timeline({ delay: 0.12 });
        intro.to(tiles, {
          rotationY: 180,
          duration: 0.9,
          ease: 'power3.inOut',
          stagger: { grid: [rows, cols], from: 'center', amount: CLAP ? 1.1 : 0.85 },
        }, HOLD);
        if (CLAP) {
          /* Depth on the turn: each tile lifts towards the viewer as it goes
             over and settles back into the wall, on the same stagger. */
          intro.to(tiles, {
            z: 110,
            duration: 0.45,
            ease: 'power2.out',
            yoyo: true,
            repeat: 1,
            stagger: { grid: [rows, cols], from: 'center', amount: 1.1 },
          }, HOLD);
          /* The words are written on once the board has settled, left to
             right a column at a time, the way a slate is chalked. */
          const prints = grid.querySelectorAll('.hm__plate--print');
          g.set(prints, { opacity: 0, y: 10 });
          intro.to(prints, {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: 'power3.out',
            stagger: (i, el) => +el.closest('.hm__tile').dataset.c * 0.07,
          }, HOLD + 1.5)
            .to(plate, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, HOLD + 1.9)
            .to(stick, { opacity: 1, duration: 0.4, ease: 'power2.out' }, HOLD + 1.6);
          /* Anyone who reaches for the page before the wall turns has seen
             enough of it: skip to the turn rather than make them wait. */
          const EVENTS = ['wheel', 'touchstart', 'keydown'];
          const off = () => EVENTS.forEach((e) => window.removeEventListener(e, hurry));
          function hurry() {
            off();
            if (intro && intro.time() < HOLD) intro.seek(HOLD);
          }
          EVENTS.forEach((e) => window.addEventListener(e, hurry, { passive: true }));
          intro.eventCallback('onComplete', off);
        } else {
          intro.to(plate, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, 0.75);
        }
      } else {
        g.set(tiles, { rotationY: 180, x: 0, y: 0, z: 0, opacity: 1 });
        g.set(plate, { opacity: 1, y: 0 });
        g.set(grid.querySelectorAll('.hm__plate--print'), { opacity: 1, y: 0 });
      }

      /* Scrolling takes the wall apart again, outward from the middle. In clap
         mode the stick shuts first and the wall only lets go on the impact, so
         leaving the hero reads as the take starting rather than as a transition. */
      /* The clap has to be watched, so in clap mode the hero is held while the
         stick comes down. Without the pin the board is already leaving the
         screen by the time it shuts and the whole point is missed. */
      /* A phone does not scrub the clap, and is not pinned for it.

         Scrubbing means the board moves only while the thumb does, so every
         frame of the clap is a frame the page owes the scroller, and the pin
         holds the screen still while that debt is paid. On a laptop that is a
         held beat. On a phone it is the page refusing to scroll, which is
         what three recordings in a row have been showing.

         So the clap plays itself, once, a third of a second after the hero
         lands - about the length of the thing it is a picture of - and after
         that the hero is an ordinary screen that scrolls away like any other.
         One rotation on one element, no pin, nothing owed to the scroller. */
      if (CLAP && PHONE) {
        g.set(stick, { rotation: open });
        if (!replay) g.set(stick, { opacity: 1 });
        g.set(flash, { opacity: 0 });
        /* After the board has assembled and taken its words, not during. The
           clap is the last beat of the intro here, so it rides the same
           timeline rather than racing it from a standing start. */
        const line = intro || g.timeline({ delay: 0.3 });
        const at = intro ? Math.max(0, intro.duration() - 0.1) : 0;
        line.to(stick, { rotation: 0, duration: 0.5, ease: 'power3.in' }, at)
            .to(flash, { opacity: 0.62, duration: 0.02, ease: 'none' }, at + 0.5)
            .to(flash, { opacity: 0, duration: 0.16, ease: 'power2.out' }, at + 0.52);
        if (!intro) tl = line;
        return;
      }

      tl = g.timeline({
        scrollTrigger: CLAP
          /* The clap is a held beat, and the pin is what lets it be watched. */
          ? { trigger: root, start: 'top top',
              end: () => '+=' + window.innerHeight * 1.5,
              pin: true, scrub: 0.6,
              invalidateOnRefresh: true, anticipatePin: 1,
              /* This pin is rebuilt once the display face lands, which is after
                 the sections below have already measured themselves. Without a
                 priority they keep starts that ignore this pin's spacer and the
                 hero ends up drawn on top of the screen after it. Higher means
                 measured first, and this is the first thing on the page. */
              refreshPriority: 10 }
          : { trigger: root, start: 'top top', end: 'bottom top', scrub: 0.6 },
      });

      const SHUT = CLAP ? 0.42 : 0;
      if (CLAP) {
        /* On a replay the stick waits for the board it belongs to. */
        g.set(stick, { rotation: open, opacity: replay ? 0 : 1 });
        g.set(flash, { opacity: 0 });
        tl.to(stick, { rotation: 0, duration: SHUT, ease: 'power3.in' }, 0)
          .to(flash, { opacity: 0.62, duration: 0.012, ease: 'none' }, SHUT)
          .to(flash, { opacity: 0, duration: 0.09, ease: 'power2.out' }, SHUT + 0.012);
      }

      if (CLAP) {
        /* Once the board has shut there is nothing left to say here, so the
           hero just goes dark and scrolls away. Flinging the wall apart on the
           way out fights the screen underneath, which is already waiting. */
        /* Gone, not faint. The screen underneath is already there, and a hero
           left at eight percent reads as two pages printed on top of each other.

           Except on a phone, where the screen underneath is NOT already there.
           The runway is shorter but the hero still owns its own screen after
           it, so fading to nothing at two thirds of the clap left the board
           gone and the next section not yet arrived: a full screen of black
           between the two, which is most of what made this read as broken.
           There the board simply scrolls away, the way the thing it is a
           picture of would. */
        const OUT = (1 - SHUT) * 0.62;
        tl.to([grid, plate, stick], { opacity: 0, ease: 'power2.in', duration: OUT }, SHUT);
      } else {
        tl.to(tiles, {
          x: (i, el) => ((+el.dataset.c) - (cols - 1) / 2) / cols * 420,
          y: (i, el) => ((+el.dataset.r) - (rows - 1) / 2) / rows * 460,
          opacity: 0.05,
          ease: 'none',
          duration: 1,
        }, 0);
        tl.to(plate, { y: -60, opacity: 0, ease: 'none', duration: 0.7 }, 0);
      }
    }

    animate(true);

    /* A pin added here lengthens the page, and every trigger further down was
       measured against the page as it was a moment ago. Without this they keep
       their old numbers and the sections below end up with dead gaps in them. */
    function remeasure() {
      if (CLAP) requestAnimationFrame(() => KL.ScrollTrigger.refresh());
    }
    remeasure();

    /* The display face changes how wide the words are, and the board is cut to
       the words, so the wall is cut again once the face has landed. */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (wall()) animate(true); remeasure(); });
    }

    /* A rebuild has to replace the tiles the timelines were holding. */
    let pending = null;
    function onResize() {
      if (pending) clearTimeout(pending);
      pending = setTimeout(() => {
        pending = null;
        if (wall()) animate(false);
        KL.ScrollTrigger.refresh();
      }, 180);
    }
    window.addEventListener('resize', onResize);

    window.addEventListener('pagehide', () => {
      window.removeEventListener('resize', onResize);
      if (pending) clearTimeout(pending);
      if (tl) { tl.scrollTrigger && tl.scrollTrigger.kill(); tl.kill(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
