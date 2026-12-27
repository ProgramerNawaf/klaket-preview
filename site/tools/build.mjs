/* Writes the 24 variant pages from tools/variants.json.
   This runs once, by hand, and emits plain static HTML: the site itself still
   has no build step. Keeping one template here is the only way 24 pages stay
   identical in everything except the four slots that are meant to differ. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const M = JSON.parse(fs.readFileSync(path.join(SITE, 'tools/variants.json'), 'utf8'));
const SLOTS = ['heroes', 'value', 'journey', 'features', 'footer'];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const exists = (p) => fs.existsSync(path.join(SITE, p));

/* A module script needs type="module"; a classic one must not have it, or the
   browser defers it past the DOM and half the page never builds. */
const isModule = (p) => exists(p) && /^\s*import\s/m.test(fs.readFileSync(path.join(SITE, p), 'utf8'));

function dirFor(part, key) {
  return part === 'heroes' ? 'heroes' : part === 'footer' && M.footer[key].core ? 'core' : 'sections';
}

function page(row, i, landing) {
  const [hero, value, journey, features, footer, title] = row;
  /* A seventh entry carries per-variant options. Only the ones that say so get
     the trust strip, because a direction can be about something else. */
  const opts = row[6] || {};
  const strip = opts.companies === false
    ? ''
    : '\n  <section class="companies" aria-label="Where the team has worked"></section>';
  const pick = Object.fromEntries(SLOTS.map((s, k) => [s, M[s][row[k]]]));
  const n = String(i + 1).padStart(2, '0');
  const missing = [];

  const css = [], js = [];
  SLOTS.forEach((slot, k) => {
    const key = row[k];
    const d = dirFor(slot, key);
    const base = `${d}/${M[slot][key].file}`;
    if (!exists(base + '.css')) missing.push(base + '.css');
    if (!exists(base + '.js')) missing.push(base + '.js');
    css.push(`../${base}.css`);
    js.push({ src: `../${base}.js`, mod: isModule(base + '.js') });
  });

  const heroPaper = pick.heroes.paper ? ' on-paper' : '';
  /* A hero can ask for a variation of itself rather than a whole second file. */
  const heroAttrs = pick.heroes.attrs ? ' ' + pick.heroes.attrs : '';
  /* So can a journey, but per variant rather than per module: several variants
     share one journey file and only one of them may want the variation. */
  const journeyAttrs = opts.journeyAttrs ? ' ' + opts.journeyAttrs : '';
  /* A variant can pull in a file none of its five slots name, for the case
     where one section borrows a drawing or a helper from another. Listed in
     load order and emitted before the slot scripts, which is what a section
     publishing something for a later one needs. */
  const extraJs = (opts.js || []).map((f) => ({ src: `../${f}`, mod: isModule(f) }));
  (opts.js || []).forEach((f) => { if (!exists(f)) missing.push(f); });
  const desc = 'Klaket is the media production platform for every project and everyone on the crew. Concepts, script, treatment, storyboards, budget, call sheets and approvals, from brief to approved deliverable.';
  /* A direction can carry a colour tone over the brand (tokens.css, data-tone). */
  const tone = opts.tone ? ` data-tone="${opts.tone}"` : '';

  /* The same direction is written twice: once as v25 among the previews, and
     once as the landing page itself at docs/landing-page/. That one sits a
     level up from the others, so every shared path gains a site/ hop and the
     favicon loses one, and it does not get theme.js — the brand switch and the
     walk through the directions are review tools, not part of the page. The
     root is published on <html> so boot.js can rebase the links in the data,
     which are written relative to a page inside site/. theme.css goes with
     theme.js: it is nothing but the dock's own styles. */
  const A = landing ? '../site/' : '../';
  const ICON = landing ? '../brand/favicon.svg' : '../../brand/favicon.svg';
  const root = landing ? ' data-root="../site/"' : '';
  const rebase = (h) => (landing ? h.replace(/^\.\.\//, A) : h);

  const html = `<!doctype html>
<html lang="en" dir="ltr"${tone}${root}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Klaket, the media production platform</title>
<meta name="description" content="${desc}">
<meta name="robots" content="noindex">
<link rel="icon" href="${ICON}" type="image/svg+xml">
<!-- The brand and the language are set before the first paint, or the page
     flashes the other brand and lays out the wrong way round before it jumps. -->
<script>try{var s=new URLSearchParams(location.search),e=document.documentElement;var b=s.get('brand')||localStorage.getItem('klaket.brand');if(b==='mono')e.setAttribute('data-brand','mono');var l=s.get('lang')||localStorage.getItem('klaket.lang');if(l==='ar'){e.lang='ar';e.dir='rtl'}}catch(e){}</script>
<meta property="og:title" content="Klaket, the media production platform">
<meta property="og:description" content="${desc}">
<meta property="og:type" content="website">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@700;900&family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@400;600&family=IBM+Plex+Sans+Arabic:wght@400;600&display=swap">

<link rel="stylesheet" href="${A}core/tokens.css">
<link rel="stylesheet" href="${A}core/base.css">
<link rel="stylesheet" href="${A}core/nav.css">
<link rel="stylesheet" href="${A}core/companies.css">
<link rel="stylesheet" href="${A}core/faq.css">
${landing ? '' : `<link rel="stylesheet" href="${A}core/theme.css">`}
${css.map((h) => `<link rel="stylesheet" href="${rebase(h)}">`).join('\n')}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<nav class="island" data-dock="top" aria-label="Main"></nav>

<main id="main">
  <section class="${pick.heroes.root}${heroPaper}" id="top"${heroAttrs}></section>${strip}
  <section class="${pick.value.root}" id="value"></section>
  <section class="${pick.journey.root}" id="journey"${journeyAttrs}></section>
  <section class="${pick.features.root} section" id="features"></section>
  <section class="faq section" id="faq"></section>${strip}
</main>

<footer class="${pick.footer.root}"></footer>

<script src="${A}vendor/gsap.min.js"></script>
<script src="${A}vendor/ScrollTrigger.min.js"></script>
<script src="${A}vendor/lenis.min.js"></script>
<script src="${A}core/data.js"></script>
<script src="${A}core/ar.js"></script>
<script src="${A}core/lang.js"></script>
<script src="${A}core/boot.js"></script>
<script src="${A}core/nav.js"></script>
<script src="${A}core/companies.js"></script>
<script src="${A}core/faq.js"></script>
${landing ? '' : `<script src="${A}core/theme.js"></script>`}
${[...extraJs, ...js].map((s) => `<script${s.mod ? ' type="module"' : ''} src="${rebase(s.src)}"></script>`).join('\n')}
</body>
</html>
`;

  if (landing) {
    const out = path.join(SITE, '..', 'landing-page');
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'index.html'), html);
    return { n, dir: 'landing-page', title, pick, missing: [...new Set(missing)] };
  }
  const dir = `v${n}-${slug(title)}`;
  fs.mkdirSync(path.join(SITE, dir), { recursive: true });
  fs.writeFileSync(path.join(SITE, dir, 'index.html'), html);
  return { n, dir, title, pick, missing: [...new Set(missing)] };
}

const built = M.variants.map((row, i) => page(row, i));
fs.writeFileSync(path.join(SITE, 'tools/built.json'), JSON.stringify(built, null, 2));

/* The direction that is the actual landing page, written a second time at
   docs/landing-page/ so it has a URL that is not a numbered preview. Named in
   variants.json rather than hard-coded, because which direction won is a
   decision about the site, not about the build. */
let landingOut = null;
if (M.landing) {
  const row = M.variants[M.landing - 1];
  if (!row) throw new Error(`landing: no variant ${M.landing}`);
  landingOut = page(row, M.landing - 1, true);
}

const gaps = new Set(built.flatMap((b) => b.missing));
console.log(`wrote ${built.length} variants` + (landingOut ? `, and ${landingOut.title} as landing-page` : ''));
if (gaps.size) {
  console.log(`\nnot on disk yet (${gaps.size}):`);
  [...gaps].sort().forEach((g) => console.log('  ' + g));
} else {
  console.log('every module is on disk');
}
