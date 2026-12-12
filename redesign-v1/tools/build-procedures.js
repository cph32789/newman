#!/usr/bin/env node
/**
 * Builds one real web page per procedure from ONE standard format.
 *
 *   node redesign-v1/tools/build-procedures.js
 *
 * Inputs : data/procedures.js, data/procedure-content.js, data/library.js, data/images.js
 *          and the header / footer / sheets of index.html (so every page matches)
 * Output : procedures/<id>/index.html  (one per procedure)
 *
 * Why static pages: each procedure gets its own address and its own social
 * preview (title, description, image) so posts and pages can link to each other.
 * Admin will run this same build when the team presses "Publish".
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.NPS_OUT ? path.resolve(process.env.NPS_OUT) : ROOT;   // the server builds into its own folder
const SITE_URL = process.env.SITE_URL || 'https://cph32789.github.io/newman/redesign-v1/';   // change when the real domain is connected
const VERSION = (fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/\?v=([0-9a-z]+)/) || [])[1] || '1';

/* ---- load the data files exactly as the browser does ---- */
const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
/* When the preview server rebuilds after "Publish", it passes the published Admin edits (the same
   localStorage keys the browser uses). assets/js/overrides.js applies them exactly as the browser does. */
const STATE = process.env.NPS_STATE ? JSON.parse(fs.readFileSync(process.env.NPS_STATE, 'utf8')) : {};
/* Category display names come from Admin (Procedures > Categories); procedures store the category key. */
const CAT_LIST = (() => { try { const c = JSON.parse(STATE['nps.categories'] || 'null'); return Array.isArray(c) && c.length ? c : []; } catch (e) { return []; } })();
const catName = key => { const c = CAT_LIST.find(x => x.key === key); return c ? (c.key === 'Skin & aesthetics' && c.name === 'Skin' ? 'Skin & aesthetics' : c.name) : key; };
ctx.localStorage = { getItem: k => (k in STATE ? STATE[k] : null), setItem() {}, removeItem() {} };
['data/site.js', 'data/procedures.js', 'data/images.js', 'data/library.js', 'data/feed.js', 'data/procedure-content.js', 'data/team.js', 'data/reviews.js', 'data/media.js', 'data/products.js', 'data/offers.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx));
const baseIds = ctx.NPS.procedures.map(p => p.id);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/overrides.js'), 'utf8'), ctx);
const NPS = ctx.NPS, P = NPS.procedures, byId = Object.fromEntries(P.map(p => [p.id, p]));

/* ---- shared chunks copied from the home page, so every page is identical in chrome ---- */
const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const grab = (re, name) => { const m = home.match(re); if (!m) throw new Error('home chunk not found: ' + name); return m[0]; };
const sprite = grab(/<svg width="0"[\s\S]*?<\/svg>/, 'sprite');
const header = grab(/<header class="hdr"[\s\S]*?<\/header>/, 'header');
const footer = grab(/<footer class="foot">[\s\S]*?<\/footer>/, 'footer');
const tabbar = grab(/<nav class="tabbar"[\s\S]*?<\/nav>/, 'tabbar');
const consult = grab(/<section class="consult section" id="consult"[\s\S]*?<\/section>/, 'consult');
const sheets = home.slice(home.indexOf('<dialog class="sheet full searchscreen"'), home.indexOf('<div class="toast"'));
const rebase = (h, up) => h
  .replace(/href="#top"/g, 'href="' + up + '"')
  .replace(/href="#visit"/g, 'href="' + up + 'your-visit/"')
  .replace(/href="#surgeon"/g, 'href="' + up + 'meet-dr-newman/"')
  .replace(/href="#results"/g, 'href="' + up + 'results/"')
  .replace(/href="(your-visit|meet-dr-newman|results|insurance-financing|location|our-team|reviews|media|skin-care|special-offers|privacy|accessibility)\//g, 'href="' + up + '$1/')
  .replace(/href="#discover"/g, 'href="' + up + '#discover"')
  .replace(/(src|href)="assets\//g, '$1="' + up + 'assets/');
const toBase = h => rebase(h, '../../');

const ageDialog = () => `<dialog class="sheet center" id="sheet-age" aria-labelledby="age-t">
  <span class="grab"></span>
  <div class="top"><h2>Age confirmation</h2><button class="close" data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div>
  <div class="scroll">
    <h3 id="age-t" class="dtitle" style="margin-top:6px">Are you 18 <em style="font-family:var(--serif);font-style:italic;color:var(--clay-ink)">or older?</em></h3>
    <p class="dtext">These photographs are intended for adults only. Please confirm you are at least 18 years of age to continue.</p>
    <div class="dacts" style="margin-top:26px"><button class="btn btn--ink" id="age-yes" type="button">Yes, I am 18 or older</button><button class="btn btn--line" id="age-no" type="button">No</button></div>
    <p class="note" id="age-msg" role="status" style="margin-top:14px;min-height:22px"></p>
  </div>
</dialog>`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const short = t => t.replace(/\s*\(.*\)/, '');
const ASSET = f => '../../assets/img/' + f;

function titleHtml(t) {                         // "Nose surgery (rhinoplasty)" -> serif-italic accent
  const m = t.match(/^(.*?)\s*\((.*)\)\s*$/);
  return m ? `${esc(m[1])} <em>(${esc(m[2])})</em>` : esc(t);
}
function img(slot, key, fx, fy, extra) {
  const im = NPS.images[key];
  return `<img class="fit" data-slot="${slot}" src="${ASSET(im.src.replace(/^.*assets\/img\//, ''))}" alt="${esc(im.alt)}" width="${im.w}" height="${im.h}" style="--fx:${fx}%;--fy:${fy}%;--zoom:1;--fit:cover"${extra || ''}>`;
}

function build(p) {
  const kind = p.kind === 'surgical' ? 'surgical' : 'non-surgical';
  const O = NPS.procOverrides[p.id] || {};
  const name = short(p.title);
  /* Only what is UNIQUE to this procedure is shown. Shared answers live once on /your-visit/. */
  const overview = O.overview || [p.detail];
  const aka = (p.aka || []).filter(a => a.toLowerCase() !== p.title.toLowerCase() && a.length < 26).slice(0, 3);
  const glance = O.glance || [['Type', kind === 'surgical' ? 'Surgical' : 'Non-surgical'], ['Area', catName(p.cat)]].concat(aka.length ? [['Also called', aka.join(', ')]] : []);
  const good = O.good || null, timeline = O.timeline || null, faq = O.faq || null;
  /* a case tagged to several procedures shows on each one's page */
  const own = (NPS.library.cases || []).filter(c => c.visible !== false && !c.deleted && NPS.library.tags(c).indexOf(p.id) > -1);
  const seeAlso = [], seeAlsoP = null;
  const tabs = [['overview', 'Overview']].concat(timeline ? [['recovery', 'Recovery']] : [], own.length ? [['results', 'Results']] : [], faq ? [['faq', 'Questions']] : []);
  const sameCat = P.filter(x => x.cat === p.cat), i = sameCat.findIndex(x => x.id === p.id);
  const prev = sameCat[(i - 1 + sameCat.length) % sameCat.length], next = sameCat[(i + 1) % sameCat.length];
  const related = (p.related || []).map(r => byId[r]).filter(Boolean).slice(0, 3);
  const url = SITE_URL + 'procedures/' + p.id + '/';
  const desc = (p.blurb + ' ' + p.detail).slice(0, 158).replace(/\s+\S*$/, '') + '…';
  const ogImg = SITE_URL + 'assets/share/procedures/' + p.id + '.jpg?v=' + VERSION;  // made by tools/share-cards.js
  const catHash = '../../#explore/' + encodeURIComponent(p.cat);

  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'MedicalWebPage', name: p.title + ' | Newman Plastic Surgery', url, description: desc, about: { '@type': 'MedicalProcedure', name }, isPartOf: { '@type': 'WebSite', name: 'Newman Plastic Surgery', url: SITE_URL } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Procedures', item: SITE_URL + '#explore' },
      { '@type': 'ListItem', position: 2, name: catName(p.cat), item: SITE_URL + '#explore/' + encodeURIComponent(p.cat) },
      { '@type': 'ListItem', position: 3, name: name, item: url } ] } ] };

  return `<!doctype html>
<html lang="en" class="pp">
<head>
<meta charset="utf-8">
<script>/* the live preview lives on Render; send GitHub Pages visitors there */if(/\\.github\\.io$/.test(location.hostname)){location.replace('https://newman-preview.onrender.com/'+location.pathname.replace(/^\\/newman\\/redesign-v1\\/?/,'')+location.search+location.hash);}</script>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(name)} in Orlando, Florida | Newman Plastic Surgery</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#0A2A2F">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Newman Plastic Surgery"><meta property="og:locale" content="en_US">
<meta property="og:title" content="${esc(p.title)} · Newman Plastic Surgery"><meta property="og:description" content="${esc(p.blurb)} ${esc(p.detail.split('. ')[0])}.">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ogImg}"><meta property="og:image:secure_url" content="${ogImg}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(p.title)} at Newman Plastic Surgery, Orlando">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(p.title)} · Newman Plastic Surgery"><meta name="twitter:description" content="${esc(p.blurb)}"><meta name="twitter:image" content="${ogImg}">
<link rel="icon" href="../../assets/img/favicon.png">
<link rel="preload" href="../../assets/fonts/DMSans-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../../assets/css/fonts.css?v=${VERSION}">
<link rel="stylesheet" href="../../assets/css/styles.css?v=${VERSION}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body id="top" data-proc="${p.id}">
${sprite}
<a class="skip" href="#main">Skip to content</a>
${toBase(header)}

<main id="main">

<!-- 1. HERO -->
<div class="wrap crumbs" aria-label="Breadcrumb">
  <a class="back" href="${catHash}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>${esc(p.cat)}</a>
  <span class="full"><a href="../../#explore">Procedures</a><span class="sep">/</span><a href="${catHash}">${esc(catName(p.cat))}</a><span class="sep">/</span><span aria-current="page">${esc(name)}</span></span>
</div>
<section class="phero wrap" aria-labelledby="h1">
  <div class="ptext">
    <p class="eyebrow">${esc(catName(p.cat))} · ${kind === 'surgical' ? 'Surgical' : 'Non-surgical'}</p>
    <h1 id="h1" class="display" style="margin-top:14px">${titleHtml(p.title)}</h1>
    <p class="dblurb">${esc(p.blurb)}</p>
    <div class="acts">
      <a class="btn btn--ink" href="#consult" data-toconsult="${p.id}">Request a consultation <svg><use href="#i-arrow"/></svg></a>
      <button class="btn btn--line" type="button" data-save="${p.id}" aria-pressed="false" aria-label="Save">${'<svg><use href="#i-heart"/></svg>'}<span class="sv">Save</span></button>
      <button class="btn btn--line" type="button" data-share="${p.id}" aria-label="Share">${'<svg><use href="#i-share"/></svg>'}<span>Share</span></button>
    </div>
    ${(p.aka || []).filter(a => a.toLowerCase() !== p.title.toLowerCase() && a.length < 26).length ? `<p class="aka">Also known as ${(p.aka || []).filter(a => a.toLowerCase() !== p.title.toLowerCase() && a.length < 26).slice(0, 4).map(esc).join(', ')}</p>` : ''}
  </div>
  <div class="pimg frame">${img('proc.' + p.id, p.img, 50, 38, ' fetchpriority="high"')}</div>
</section>

${tabs.length > 1 ? `<!-- Sticky section navigation (stays visible while you read) -->
<div class="ptabs" id="ptabs" style="--n:${tabs.length}">
  <div class="wrap">
    <nav aria-label="On this page">
      ${tabs.map(([k, l], n) => `<a href="#${k}" data-sec="${k}"${n === 0 ? ' aria-current="true"' : ''}>${l}</a>`).join('\n      ')}
    </nav>
    <a class="btn btn--ink btn--sm" href="#consult" data-toconsult="${p.id}">Request a consultation</a>
  </div>
</div>` : ''}

<!-- 2. OVERVIEW -->
<section class="section" id="overview" aria-labelledby="ovT">
  <div class="wrap pgrid">
    <div class="pmain">
      <p class="eyebrow">Overview</p>
      <h2 id="ovT" class="h2">About <em>${esc(name)}.</em></h2>
      ${overview.map(t => `<p>${esc(t)}</p>`).join('\n      ')}
      ${good ? `<h3>May be a good fit if</h3>
      <ul class="ticks">${good.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    </div>
    <aside class="glance" aria-label="At a glance">
      <h3>At a glance</h3>
      <dl>${glance.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    </aside>
  </div>
</section>

${timeline ? `<!-- 3. RECOVERY & TIMELINE (specific to this procedure) -->
<section class="section on-sand" id="recovery" aria-labelledby="prT">
  <div class="wrap">
    <div class="head head--split"><div><p class="eyebrow">Recovery &amp; timeline</p><h2 id="prT" class="h2" style="margin-top:14px">What to expect, <em>and when.</em></h2></div>
    <p class="lead" style="max-width:24em">A general guide. Dr. Newman will tailor it to you.</p></div>
    <ol class="tline">${timeline.map(([t, d]) => `<li><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`).join('')}</ol>
  </div>
</section>` : `<!-- 3. PATH (compact; the full journey lives once on Your visit) -->
<section class="pathstrip" aria-label="Your path">
  <div class="wrap">
    <ol>${NPS.visit.journey[kind === 'surgical' ? 'surgical' : 'nonsurgical'].map(([t]) => `<li>${esc(t)}</li>`).join('')}</ol>
    <a class="link" href="../../your-visit/">See what each step involves <svg><use href="#i-arrow"/></svg></a>
  </div>
</section>`}

${own.length ? `<!-- 4. RESULTS (this procedure's own Library cases) -->
<section class="section on-dark" id="results" aria-labelledby="reT">
  <div class="wrap">
    <div class="head head--split"><div><p class="eyebrow">Real results</p><h2 id="reT" class="h2" style="margin-top:14px">See the <em>difference.</em></h2></div>
    <p class="lead" style="max-width:26em">Photos of ${esc(name.toLowerCase())} patients, shared with permission. Every person and outcome is different.</p></div>
    <div class="cases" id="cases" data-proc="${p.id}"></div>
    <div class="rfoot" style="margin-top:34px">
      <p class="note">Individual results vary. Some photographs are available only during an office visit.${NPS.library.ageGate.procedures.indexOf(p.id) > -1 ? ' These photos require age confirmation (18+).' : ''}</p>
      <a class="btn btn--champagne" href="../../results/#show-${p.id}">View all ${esc(name.toLowerCase())} results <svg><use href="#i-arrow"/></svg></a>
    </div>
  </div>
</section>` : `<!-- 4. RESULTS (slim: none of its own cases) -->
<section class="rslim" aria-label="Results">
  <div class="wrap">
    <p>${seeAlsoP ? `Results for this treatment are shown with <b>${esc(short(seeAlsoP.title))}</b>.` : `<b>Photos are shared in the office.</b> Ask Dr. Newman to show you examples that match your goals.`}</p>
    ${seeAlsoP ? `<a class="btn btn--line btn--sm" href="../${seeAlsoP.id}/#results">See results for ${esc(short(seeAlsoP.title))} <svg><use href="#i-arrow"/></svg></a>` : `<button class="btn btn--line btn--sm" type="button" data-toconsult="${p.id}">Ask about examples</button>`}
  </div>
</section>`}

${faq ? `<!-- 5. QUESTIONS (specific to this procedure) -->
<section class="section" id="faq" aria-labelledby="faE faT">
  <div class="wrap pgrid" style="align-items:start">
    <div class="pmain"><p class="eyebrow" id="faE">Good questions</p><h2 id="faT" class="h2">About <em>${esc(name.toLowerCase())}.</em></h2>
      <p>Can’t find your question? <button class="link" data-toconsult="${p.id}" style="display:inline-flex">Ask us</button></p></div>
    <div class="faqs">${faq.map(([q, a], n) => `<details${n === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  </div>
</section>` : ''}

<!-- Shared next steps: the same answers for every procedure, written once -->
<section class="nextsteps" aria-label="Next steps">
  <div class="wrap">
    <a href="../../your-visit/"><small>Plan your visit</small><b>What happens at a consultation</b><svg><use href="#i-arrow"/></svg></a>
    <a href="../../your-visit/#questions"><small>Insurance, payment, risks</small><b>Common questions</b><svg><use href="#i-arrow"/></svg></a>
  </div>
</section>

<!-- 6. RELATED + PREVIOUS / NEXT -->
<section class="section on-sand" id="related" aria-labelledby="rlT">
  <div class="wrap">
    <div class="head"><p class="eyebrow">You may also like</p><h2 id="rlT" class="h2">Related <em>procedures.</em></h2></div>
    <div class="rel-grid">${related.map(r => `<a class="rcard" href="../${r.id}/"><span class="rimg frame">${img('procCard.' + r.id, r.img, 50, 40)}</span><span class="rbody"><span class="eyebrow">${esc(catName(r.cat))}</span><b>${esc(short(r.title))}</b><span class="muted">${esc(r.blurb)}</span></span></a>`).join('')}</div>
    <div class="pager" style="margin-top:34px">
      <a href="../${prev.id}/"><small>Previous in ${esc(catName(p.cat))}</small><b>${esc(short(prev.title))}</b></a>
      <a href="../${next.id}/" class="next"><small>Next in ${esc(catName(p.cat))}</small><b>${esc(short(next.title))}</b></a>
    </div>
    <p class="note" style="margin-top:26px">Sample content for the design review. Procedure details are general and need Dr. Newman’s review before launch.</p>
  </div>
</section>

${toBase(consult)}

</main>

${toBase(footer)}
${toBase(tabbar)}
${toBase(sheets)}
${ageDialog()}
<div class="toast" id="toast" role="status" aria-live="polite"></div>

<script>window.NPS_BASE='../../';</script>
<script src="../../data/site.js?v=${VERSION}"></script>
<script src="../../data/procedures.js?v=${VERSION}"></script>
<script src="../../data/feed.js?v=${VERSION}"></script>
<script src="../../data/images.js?v=${VERSION}"></script>
<script src="../../data/procedure-content.js?v=${VERSION}"></script>
<script src="../../data/library.js?v=${VERSION}"></script>
<script src="../../assets/js/search.js?v=${VERSION}"></script>
<script src="../../assets/js/app.js?v=${VERSION}"></script>
<script src="../../assets/js/gallery.js?v=${VERSION}"></script>
<script src="../../assets/js/procedure.js?v=${VERSION}"></script>
</body>
</html>
`;
}


/* ---------------- Shared "Your visit" page: written once, linked from every procedure ---------------- */
function buildVisit() {
  const up = '../', rb = h => rebase(h, up), V = NPS.visit, url = SITE_URL + 'your-visit/';
  const journey = (k, label) => `<div class="jcol"><h3>${label}</h3><div class="steps four">${V.journey[k].map(([t, d], n) => `<div class="step"><span class="n">${n + 1}</span><div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></div>`).join('')}</div></div>`;
  return `<!doctype html>
<html lang="en" class="pp">
<head>
<meta charset="utf-8">
<script>/* the live preview lives on Render; send GitHub Pages visitors there */if(/\\.github\\.io$/.test(location.hostname)){location.replace('https://newman-preview.onrender.com/'+location.pathname.replace(/^\\/newman\\/redesign-v1\\/?/,'')+location.search+location.hash);}</script>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Your visit and common questions | Newman Plastic Surgery</title>
<meta name="description" content="What happens at a consultation, what to bring, and answers about risks, insurance and payment at Newman Plastic Surgery in Orlando.">
<meta name="theme-color" content="#0A2A2F">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Newman Plastic Surgery"><meta property="og:title" content="Your visit and common questions · Newman Plastic Surgery"><meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}assets/share/your-visit.jpg?v=${VERSION}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../assets/img/favicon.png">
<link rel="preload" href="../assets/fonts/DMSans-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/css/fonts.css?v=${VERSION}">
<link rel="stylesheet" href="../assets/css/styles.css?v=${VERSION}">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: V.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })}</script>
</head>
<body id="top">
${sprite}
<a class="skip" href="#main">Skip to content</a>
${rb(header)}
<main id="main">
<section class="vhero wrap">
  <p class="eyebrow">Your visit</p>
  <h1 class="display" style="margin-top:14px">Nothing to prepare. <em>Just come as you are.</em></h1>
  <p class="dblurb">What happens at a consultation, what to bring, and straight answers to the questions people ask most.</p>
  <div class="acts"><a class="btn btn--ink" href="#consult">Request a consultation <svg><use href="#i-arrow"/></svg></a><a class="btn btn--line" href="#questions">Common questions</a></div>
</section>
<section class="section on-sand" id="journey">
  <div class="wrap">
    <div class="head"><p class="eyebrow">The journey</p><h2 class="h2" style="margin-top:14px">Step by <em>step.</em></h2></div>
    ${journey('surgical', 'If you are considering surgery')}${journey('nonsurgical', 'If you are considering a non-surgical treatment')}
  </div>
</section>
<section class="section" id="bring">
  <div class="wrap pgrid" style="align-items:start">
    <div class="pmain"><p class="eyebrow">At your consultation</p><h2 class="h2">Worth <em>talking through.</em></h2><p>Bring your questions, and your saved list if you made one. These are the things we will cover together.</p></div>
    <ul class="dotsl">${V.discuss.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
  </div>
</section>
<section class="section on-sand" id="questions" aria-labelledby="qT">
  <div class="wrap pgrid" style="align-items:start">
    <div class="pmain"><p class="eyebrow">Common questions</p><h2 id="qT" class="h2">Good questions, <em>plain answers.</em></h2><p>Questions about one procedure are answered on that procedure’s page.</p></div>
    <div class="faqs">${V.faq.map(([q, a], n) => `<details${n === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  </div>
</section>
${rb(consult)}
</main>
${rb(footer)}
${rb(tabbar)}
${rb(sheets)}
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script>window.NPS_BASE='../';</script>
${['site', 'procedures', 'feed', 'images', 'procedure-content', 'library'].map(f => `<script src="../data/${f}.js?v=${VERSION}"></script>`).join('\n')}
<script src="../assets/js/search.js?v=${VERSION}"></script>
<script src="../assets/js/app.js?v=${VERSION}"></script>
</body>
</html>
`;
}


/* ---------------- Generic page shell for the standalone pages (one level deep) ---------------- */
function shell({ title, desc, dir, body, ageGate, extraScripts, ld, img }) {
  const up = '../', rb = h => rebase(h, up), url = SITE_URL + dir + '/';
  return `<!doctype html>
<html lang="en" class="pp">
<head>
<meta charset="utf-8">
<script>/* the live preview lives on Render; send GitHub Pages visitors there */if(/\\.github\\.io$/.test(location.hostname)){location.replace('https://newman-preview.onrender.com/'+location.pathname.replace(/^\\/newman\\/redesign-v1\\/?/,'')+location.search+location.hash);}</script>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)} | Newman Plastic Surgery</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#0A2A2F">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Newman Plastic Surgery"><meta property="og:title" content="${esc(title)} · Newman Plastic Surgery"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}assets/share/${img || dir}.jpg?v=${VERSION}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${SITE_URL}assets/share/${img || dir}.jpg?v=${VERSION}">
<link rel="icon" href="../assets/img/favicon.png">
<link rel="preload" href="../assets/fonts/DMSans-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/css/fonts.css?v=${VERSION}">
<link rel="stylesheet" href="../assets/css/styles.css?v=${VERSION}">
${ld ? '<script type="application/ld+json">' + JSON.stringify(ld) + '</script>' : ''}
</head>
<body id="top">
${sprite}
<a class="skip" href="#main">Skip to content</a>
${rb(header)}
<main id="main">
${body}
${rb(consult)}
</main>
${rb(footer)}
${rb(tabbar)}
${rb(sheets)}
${ageGate ? ageDialog() : ''}
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script>window.NPS_BASE='../';</script>
${['site', 'procedures', 'feed', 'images', 'procedure-content', 'library'].map(f => `<script src="../data/${f}.js?v=${VERSION}"></script>`).join('\n')}
<script src="../assets/js/search.js?v=${VERSION}"></script>
<script src="../assets/js/app.js?v=${VERSION}"></script>
${(extraScripts || []).map(f => `<script src="../assets/js/${f}?v=${VERSION}"></script>`).join('\n')}
</body>
</html>
`;
}

/* ---------------- Meet Dr. Newman ---------------- */

/* ---------------- Team (data/team.js + Admin edits) ---------------- */
const teamSrc = p => (/^(\/|data:|https?:)/.test(p) ? p : '../' + p);
const teamInitials = n => n.replace(/\(.*?\)/g, '').split(/[\s,]+/).filter(w => /^[A-Za-z]/.test(w) && !/^(MD|PA-C|MPAS|Jr\.?)$/i.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('');
function teamPic(m) {
  return m.photo
    ? `<img class="fit" src="${esc(teamSrc(m.photo))}" alt="${esc(m.name)}" ${m.w && m.h ? `width="${+m.w}" height="${+m.h}" ` : ''}loading="lazy" style="--fx:${+m.fx || 50}%;--fy:${+m.fy || 30}%;--zoom:${+m.zoom || 1};--fit:cover">`
    : `<span class="mono" aria-hidden="true">${esc(teamInitials(m.name))}</span>`;
}
function teamCard(m) {
  return `<article class="tcard"><div class="tpic frame">${teamPic(m)}</div><h3>${esc(m.name)}</h3><p class="role">${esc(m.role || '')}</p>${m.bio ? `<p class="tbio">${esc(m.bio)}</p>` : ''}</article>`;
}
function principalCards(rel) {
  return NPS.team.principals.map(pr => `<a class="tcard tprin" href="${rel}${pr.href}"><div class="tpic frame">${teamPic(pr)}</div><h3>${esc(pr.name)}</h3><p class="role">${esc(pr.role)}</p><span class="tmore">Read more</span></a>`).join('');
}
function teamCards(withPrincipals) { return (withPrincipals ? principalCards('../') : '') + NPS.team.members.map(teamCard).join(''); }

function buildTeam() {
  const body = `
<section class="vhero wrap" aria-labelledby="tT">
  <p class="eyebrow">Our team</p>
  <h1 id="tT" class="display" style="margin-top:14px">The people who <em>look after you.</em></h1>
  <p class="dblurb">${esc(NPS.team.intro)}</p>
  <div class="acts"><a class="btn btn--ink" href="#consult">Request a consultation</a><a class="btn btn--line" href="tel:+14074819505"><svg><use href="#i-phone"/></svg>Call 407.481.9505</a></div>
</section>

<section class="section on-sand" aria-labelledby="pnT">
  <div class="wrap">
    <div class="head"><p class="eyebrow">Your providers</p><h2 id="pnT" class="h2" style="margin-top:14px">Dr. Newman <em>and Dzi.</em></h2></div>
    <div class="tgrid tgrid--two">${principalCards('../')}</div>
  </div>
</section>

<section class="section" aria-labelledby="stT">
  <div class="wrap">
    <div class="head"><p class="eyebrow">The staff</p><h2 id="stT" class="h2" style="margin-top:14px">A team with a heart for <em>patient care.</em></h2></div>
    <div class="tgrid">${NPS.team.members.map(teamCard).join('')}</div>
    <p class="note" style="margin-top:34px">We look forward to working with each of you on your journey to your best you.</p>
  </div>
</section>`;
  return shell({ title: 'Our team', desc: 'Meet the Newman Plastic Surgery team in Orlando, Florida: Dr. Newman, Dzi Newman, PA-C, and the staff who look after you.', dir: 'our-team', body,
    ld: { '@context': 'https://schema.org', '@type': 'MedicalBusiness', name: 'Newman Plastic Surgery', url: SITE_URL + 'our-team/', employee: NPS.team.members.map(m => ({ '@type': 'Person', name: m.name, jobTitle: m.role })) } });
}


/* ---------------- Reviews and Media (data/reviews.js, data/media.js + Admin edits) ---------------- */
const webPath = p => (/^(\/|data:|https?:)/.test(p) ? p : '../' + p);
function buildReviews() {
  const R = NPS.reviews, items = R.items;
  const cards = items.map(r => `<figure class="rvc"><div class="stars" role="img" aria-label="Five stars">${'<svg><use href="#i-star"/></svg>'.repeat(5)}</div>${r.title ? `<h3>${esc(r.title)}</h3>` : ''}<blockquote>${esc(r.text)}</blockquote><figcaption><b>${esc(r.who || 'Patient review')}</b>${[r.procedure, r.source].filter(Boolean).length ? `<span>${esc([r.procedure, r.source].filter(Boolean).join(' · '))}</span>` : ''}${r.link ? `<a class="link" href="${esc(r.link)}" target="_blank" rel="noopener">Read the original</a>` : ''}</figcaption></figure>`).join('');
  const body = `
<section class="vhero wrap" aria-labelledby="rT">
  <p class="eyebrow">Patient reviews</p>
  <h1 id="rT" class="display" style="margin-top:14px">In their <em>own words.</em></h1>
  <p class="dblurb">${esc(R.intro)}</p>
  <div class="acts"><a class="btn btn--ink" href="#consult">Request a consultation</a><a class="btn btn--line" href="../results/">See results</a></div>
</section>
<section class="section on-sand" aria-labelledby="rlT">
  <div class="wrap">
    <h2 id="rlT" class="h2" style="margin:0 0 6px">What patients <em>say.</em></h2>
    ${items.length ? `<div class="rvgrid">${cards}</div>` : '<p class="lead">Reviews are coming soon.</p>'}
    <p class="note" style="margin-top:30px">Reviews are shared with each patient’s permission. Individual results vary.</p>
  </div>
</section>
${NPS.pagesHidden && NPS.pagesHidden.media ? '' : `<section class="section" aria-labelledby="rvT">
  <div class="wrap pgrid" style="align-items:center">
    <div class="pmain"><p class="eyebrow">Hear it from them</p><h2 id="rvT" class="h2">Patient videos <em>and stories.</em></h2>
      <p>Watch patients and Dr. Newman talk about what to expect, in our video library.</p></div>
    <div><a class="btn btn--ink" href="../media/#videos">Watch the videos <svg><use href="#i-arrow"/></svg></a></div>
  </div>
</section>`}`;
  return shell({ title: 'Patient reviews', desc: 'Patient reviews and testimonials for Newman Plastic Surgery in Orlando, Florida, shared with permission.', dir: 'reviews', body,
    ld: { '@context': 'https://schema.org', '@type': 'MedicalBusiness', name: 'Newman Plastic Surgery', url: SITE_URL + 'reviews/' } });
}
function videoCard(v) {
  const poster = v.kind === 'youtube' ? `https://i.ytimg.com/vi/${esc(v.ref)}/hqdefault.jpg` : v.kind === 'file' ? (v.poster ? esc(webPath(v.poster)) : '') : '';
  const ref = v.kind === 'file' ? webPath(v.ref) : v.ref;
  return `<article class="vcard"><button class="vplay" type="button" data-kind="${esc(v.kind)}" data-ref="${esc(ref)}" data-title="${esc(v.title)}" aria-label="Play: ${esc(v.title)}">${poster ? `<img src="${poster}" alt="" loading="lazy">` : ''}<span class="pbtn" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span></button><h3>${esc(v.title)}</h3><p>${esc(v.text || '')}</p></article>`;
}
function buildMedia() {
  const M = NPS.media;
  const arts = M.articles.map((a, i) => `<article class="acard"><button class="acover" type="button" data-art="${i}" aria-label="Read: ${esc(a.title)}"><span class="frame"><img class="fit" src="${esc(webPath(a.image))}" alt="" ${a.w && a.h ? `width="${+a.w}" height="${+a.h}" ` : ''}loading="lazy" style="--fit:cover;--fy:0%"></span></button><h3>${esc(a.title)}</h3>${a.publication ? `<p class="pub">${esc(a.publication)}</p>` : ''}</article>`).join('');
  const data = JSON.stringify(M.articles.map(a => ({ t: a.title, p: a.publication || '', i: [a.image, a.image2].filter(Boolean).map(webPath), l: a.link || '' }))).replace(/</g, '\\u003c');
  const body = `
<section class="vhero wrap" aria-labelledby="mdT">
  <p class="eyebrow">Media</p>
  <h1 id="mdT" class="display" style="margin-top:14px">In the media <em>and on video.</em></h1>
  <p class="dblurb">${esc(M.intro)}</p>
  <div class="acts"><a class="btn btn--ink" href="#videos">Watch videos</a><a class="btn btn--line" href="#press">Read the features</a></div>
</section>
${M.articles.length ? `<section class="section on-sand" id="press" aria-labelledby="prsT">
  <div class="wrap">
    <div class="head"><p class="eyebrow">In print</p><h2 id="prsT" class="h2" style="margin-top:14px">Magazine <em>features.</em></h2></div>
    <div class="agrid">${arts}</div>
  </div>
</section>` : ''}
${M.videos.length ? `<section class="section" id="videos" aria-labelledby="vidT">
  <div class="wrap">
    <div class="head"><p class="eyebrow">Video library</p><h2 id="vidT" class="h2" style="margin-top:14px">See what to <em>expect.</em></h2></div>
    <div class="vgrid">${M.videos.map(videoCard).join('')}</div>
  </div>
</section>` : ''}
<dialog class="sheet full artview" id="artview" aria-labelledby="avT">
  <span class="grab"></span>
  <div class="top"><h2 id="avT">Feature</h2><button class="close" data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div>
  <div class="scroll"><div id="avBody"></div></div>
</dialog>
<script>window.NPS_ARTICLES=${data};</script>`;
  return shell({ title: 'Media and videos', desc: 'Magazine features about Dr. Newman and the practice, and the Newman Plastic Surgery video library.', dir: 'media', body, extraScripts: ['media.js'],
    ld: { '@context': 'https://schema.org', '@type': 'MedicalBusiness', name: 'Newman Plastic Surgery', url: SITE_URL + 'media/' } });
}

/* ---------------- Skin care and Special offers ---------------- */
const longDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const paras = t => String(t || '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('');
function buildSkinCare() {
  const PR = NPS.products, sh = PR.shop || {};
  const brands = PR.brands.map(b => `<article class="pbrand"><div class="pbimg">${b.image ? `<img src="${esc(webPath(b.image))}" alt="${esc(b.name)}" ${b.w && b.h ? `width="${+b.w}" height="${+b.h}" ` : ''}loading="lazy">` : `<span class="mono" aria-hidden="true">${esc(b.name[0] || '')}</span>`}</div><div class="btxt"><h3>${esc(b.name)}</h3>${paras(b.text)}${b.link ? `<p><a class="link" href="${esc(b.link)}" target="_blank" rel="noopener">Learn more</a></p>` : ''}</div></article>`).join('');
  const body = `
<section class="vhero wrap" aria-labelledby="skT">
  <p class="eyebrow">Skin care</p>
  <h1 id="skT" class="display" style="margin-top:14px">Skin care <em>products.</em></h1>
  <p class="dblurb">${esc(PR.intro)}</p>
  <div class="acts"><a class="btn btn--ink" href="#consult">Book a skin consultation</a>${sh.link ? `<a class="btn btn--line" href="${esc(sh.link)}" target="_blank" rel="noopener">${esc(sh.label || 'Shop online')}</a>` : ''}</div>
</section>
${sh.title || sh.text ? `<section class="section on-sand" aria-labelledby="shT"><div class="wrap pgrid" style="align-items:center">
  <div class="pmain"><p class="eyebrow">Online ordering</p><h2 id="shT" class="h2">${esc(sh.title || 'Order online')}</h2><p>${esc(sh.text || '')}</p>${sh.link ? `<p style="margin-top:20px"><a class="btn btn--ink" href="${esc(sh.link)}" target="_blank" rel="noopener">${esc(sh.label || 'Shop online')} <svg><use href="#i-arrow"/></svg></a></p>` : ''}</div>
  ${sh.image ? `<div class="shopimg"><img src="${esc(webPath(sh.image))}" alt="" ${sh.w && sh.h ? `width="${+sh.w}" height="${+sh.h}" ` : ''}loading="lazy"></div>` : ''}
</div></section>` : ''}
<section class="section" aria-labelledby="brT">
  <div class="wrap">
    <div class="head"><p class="eyebrow">Our brands</p><h2 id="brT" class="h2" style="margin-top:14px">Lines we <em>trust.</em></h2></div>
    <div class="brands">${brands || '<p class="lead">Products are coming soon.</p>'}</div>
    <p class="note" style="margin-top:30px">Skin care is personal. Our aesthetician will help you choose a regimen for your skin during a visit.</p>
  </div>
</section>`;
  return shell({ title: 'Skin care products', desc: 'Skin care products and services at Newman Plastic Surgery in Orlando, Florida, including SkinMedica and EltaMD, with a licensed aesthetician.', dir: 'skin-care', body,
    ld: { '@context': 'https://schema.org', '@type': 'MedicalBusiness', name: 'Newman Plastic Surgery', url: SITE_URL + 'skin-care/' } });
}
function buildOffers() {
  const O = NPS.offers;
  const cards = O.items.map(o => `<article class="ofc" data-start="${esc(o.start || '')}" data-end="${esc(o.end || '')}">${o.image ? `<div class="ofi frame"><img class="fit" src="${esc(webPath(o.image))}" alt="" ${o.w && o.h ? `width="${+o.w}" height="${+o.h}" ` : ''}loading="lazy" style="--fit:cover"></div>` : ''}<div class="oft"><h3>${esc(o.title)}</h3>${o.end ? `<p class="odate">Through ${esc(longDate(o.end))}</p>` : ''}${paras(o.text)}${o.fine ? `<p class="fine">${esc(o.fine)}</p>` : ''}<p><a class="btn btn--ink btn--sm" href="${esc(o.ctaLink || '#consult')}">${esc(o.ctaLabel || 'Request a consultation')}</a></p></div></article>`).join('');
  const body = `
<section class="vhero wrap" aria-labelledby="ofT">
  <p class="eyebrow">Special offers</p>
  <h1 id="ofT" class="display" style="margin-top:14px">Special offers <em>and events.</em></h1>
  <p class="dblurb">${esc(O.intro)}</p>
</section>
<section class="section on-sand" aria-labelledby="ofl">
  <div class="wrap">
    <h2 id="ofl" class="h2" style="margin:0 0 6px">What’s <em>happening.</em></h2>
    <div class="offers" id="offers">${cards}</div>
    <div class="ofempty" id="ofempty"${O.items.length ? ' hidden' : ''}><p>${esc(O.empty)}</p><p style="margin-top:14px"><a class="btn btn--ink" href="#consult">Request a consultation</a></p></div>
    <p class="note" style="margin-top:30px">Offers cannot be combined unless stated. Individual results vary.</p>
  </div>
</section>
<script src="../assets/js/offers.js?v=${VERSION}"></script>`;
  return shell({ title: 'Special offers', desc: 'Current specials and events at Newman Plastic Surgery in Orlando, Florida.', dir: 'special-offers', body,
    ld: { '@context': 'https://schema.org', '@type': 'MedicalBusiness', name: 'Newman Plastic Surgery', url: SITE_URL + 'special-offers/' } });
}

function buildMeet() {
  const body = `
<section class="surgeon section on-dark" id="newman" aria-labelledby="mT" style="padding-top:clamp(48px,7vw,110px)">
  <div class="wrap grid">
    <div class="portrait">
      <div class="arch frame"><img class="fit" data-slot="surgeon" src="../assets/img/dr-newman.png" alt="Charles E. Newman, Jr., MD" width="341" height="341"></div>
      <div class="cap"><span>Charles E. Newman, Jr., MD</span><span>Plastic &amp; reconstructive surgeon</span></div>
    </div>
    <div class="copy">
      <p class="eyebrow">Meet your surgeon</p>
      <h1 id="mT" class="display" style="margin-top:14px">Charles Newman, Jr., <em>M.D.</em></h1>
      <p>A native of Orlando who came home to join the medical community he grew up in. Dr. Newman is proud to be board certified by the American Board of Plastic Surgery.</p>
      <p>His goal is a professional, comfortable, informative and individualized experience, and he prides himself on being available, with open communication and the highest level of patient care.</p>
      <div class="creds">
        <div><strong>Board-certified</strong>American Board of Plastic Surgery</div>
        <div><strong>Trained at</strong>Wake Forest Baptist Medical Center</div>
        <div><strong>Cosmetic</strong>Face · Breast · Body</div>
        <div><strong>Reconstructive</strong>Including breast reconstruction</div>
      </div>
      <div class="actions"><a class="btn btn--champagne" href="#consult">Request a consultation <svg><use href="#i-arrow"/></svg></a><a class="link" href="#team">Meet the team</a></div>
    </div>
  </div>
</section>


<section class="section" id="path" aria-labelledby="pT">
  <div class="wrap pgrid" style="align-items:start">
    <div class="pmain"><p class="eyebrow">Training</p><h2 id="pT" class="h2">A path that <em>led home.</em></h2>
      <p>Dr. Newman trained broadly, in every area of plastic surgery, with leaders in the field.</p></div>
    <ol class="tline">
      <li><h3>Undergraduate</h3><p>Davidson College in Davidson, North Carolina, where he majored in Biology.</p></li>
      <li><h3>Medical school</h3><p>University of South Florida College of Medicine, back home in Florida.</p></li>
      <li><h3>Residency</h3><p>Wake Forest University Baptist Medical Center in Winston-Salem: general surgery and all aspects of plastic surgery, including reconstructive, cosmetic, pediatric reconstruction, hand surgery, microsurgery and endoscopic techniques.</p></li>
      <li><h3>Mentors</h3><p>Trained under prominent leaders in plastic surgery, including Dr. Malcolm Marks, Dr. Louis Argenta and Dr. Wayne Meredith.</p></li>
    </ol>
  </div>
</section>

<section class="surgeon section on-dark dzihero" id="dzi" aria-labelledby="dzT" style="padding-top:clamp(40px,6vw,90px)">
  <div class="wrap grid">
    <div class="portrait">
      <div class="arch frame"><img class="fit" data-slot="dzi" src="../assets/img/dzi-newman.png" alt="Dzi-Long Newman, MPAS, PA-C" width="341" height="341"></div>
      <div class="cap"><span>Dzi-Long Newman, MPAS, PA-C</span><span>Physician assistant</span></div>
    </div>
    <div class="copy">
      <p class="eyebrow">Meet your physician assistant</p>
      <h2 id="dzT" class="display" style="margin-top:14px">Dzi-Long Newman, <em>MPAS, PA-C.</em></h2>
      <p>Dzi is a board certified physician assistant and a central part of the practice. She earned her Bachelor of Science in Microbiology and Cell Science and her Master’s degree in Physician Assistant Sciences (2000) at the University of Florida.</p>
      <p>She began her career at Tampa General Hospital on the Hand and Microsurgery Team, training in hand injuries and disorders, microsurgery, flaps and wound repair. She later worked in a respected North Carolina dermatology practice focused on skin care, medical and surgical dermatology and skin cancer treatment.</p>
      <p>Dzi keeps current through continuing education in plastic and reconstructive surgery, dermatologic surgery and cosmetic medicine. She is enthusiastic about the options available to people of all ages and skin types, and helps you achieve and maintain the best outcomes for your skin and decide what is right for you.</p>
      <p>Her experience in hand surgery and dermatology complements the care offered in our practice. As a mother of four, she has particular insight into the modern woman’s balance of personal and professional life.</p>
      <div class="creds">
        <div><strong>Board certified</strong>Physician assistant</div>
        <div><strong>Education</strong>University of Florida (BS, MPAS)</div>
        <div><strong>Background</strong>Hand &amp; microsurgery · Dermatology</div>
        <div><strong>Focus</strong>Skin health and your best outcomes</div>
      </div>
      <div class="actions"><a class="btn btn--champagne" href="#consult">Request a consultation <svg><use href="#i-arrow"/></svg></a><a class="link" href="#team">Meet the team</a></div>
    </div>
  </div>
</section>

<section class="section on-sand" id="practice" aria-labelledby="prT">
  <div class="wrap">
    <div class="head"><p class="eyebrow">The practice</p><h2 id="prT" class="h2" style="margin-top:14px">The full breadth of <em>care.</em></h2></div>
    <div class="mcards">
      <a class="mcard" href="../#explore/Face"><b>Face</b><span>Facial, brow and eyelid rejuvenation.</span></a>
      <a class="mcard" href="../#explore/Breast"><b>Breast</b><span>Augmentation, reduction and lift, plus reconstruction.</span></a>
      <a class="mcard" href="../#explore/Body"><b>Body</b><span>Abdominoplasty, thigh lift, liposuction and massive weight loss reconstruction.</span></a>
      <a class="mcard" href="../#explore/Skin%20%26%20aesthetics"><b>Minimally invasive</b><span>Peels, lasers, fillers, Botox®, implants and fat injections.</span></a>
    </div>
    <div class="pgrid" style="margin-top:56px;align-items:start">
      <div class="pmain"><h3 style="margin-top:0">Reconstructive surgery</h3>
        <p>Although he maintains a successful cosmetic practice, Dr. Newman finds reconstructive surgery very rewarding. He uses tissue expanders and implants, TRAM and latissimus flap techniques for breast reconstruction.</p></div>
      <div class="pmain"><h3 style="margin-top:0">Skin cancer</h3>
        <p>Among his other major interests is skin cancer (melanoma, squamous cell and basal cell carcinoma). He often works with other physicians to reconstruct soft tissue defects.</p></div>
    </div>
    <p class="note" style="margin-top:34px">Dr. Newman attends national and regional meetings to stay abreast of the latest technologies in his field and applies them appropriately. He is a devoted husband and father of four with strong ties to the Orlando community.</p>
  </div>
</section>

<section class="section on-sand" id="team" aria-labelledby="tmT">
  <div class="wrap">
    <div class="head"><p class="eyebrow">Our team</p><h2 id="tmT" class="h2" style="margin-top:14px">The people you will <em>meet.</em></h2><p class="lead" style="margin-top:14px">${esc(NPS.team.intro)}</p></div>
    <div class="tgrid">${teamCards(false)}</div>
    ${NPS.pagesHidden && NPS.pagesHidden['our-team'] ? '' : `<p style="margin-top:30px"><a class="btn btn--ink" href="../our-team/">Meet everyone <svg><use href="#i-arrow"/></svg></a></p>`}
  </div>
</section>`;
  return shell({ title: 'Our providers', desc: 'Meet Charles Newman, Jr., M.D., a board certified Orlando plastic and reconstructive surgeon, his wife and partner Dzi Newman, PA-C, and the Newman Plastic Surgery team.', dir: 'meet-dr-newman', body,
    ld: { '@context': 'https://schema.org', '@type': 'Physician', name: 'Charles E. Newman, Jr., MD', medicalSpecialty: 'PlasticSurgery', url: SITE_URL + 'meet-dr-newman/', worksFor: { '@type': 'MedicalBusiness', name: 'Newman Plastic Surgery', address: { '@type': 'PostalAddress', streetAddress: '444 North Mills Avenue', addressLocality: 'Orlando', addressRegion: 'FL', postalCode: '32803' } } } });
}

/* ---------------- Results gallery (cases come from the Library, filtered in the browser) ---------------- */
function buildResults() {
  const body = `
<section class="vhero wrap" aria-labelledby="rT">
  <p class="eyebrow">Results</p>
  <h1 id="rT" class="display" style="margin-top:14px">Real people. <em>Individual possibilities.</em></h1>
  <p class="dblurb">Before-and-after photos shared with permission. Every person, procedure and outcome is different, and many photographs are available only in the office.</p>
</section>
<section class="gfilters" id="gallery" aria-label="Filter results">
  <div class="wrap">
    <div class="gchips" id="gChips" role="group" aria-label="Category"></div>
    <div class="gchips gprocs" id="gProcs" role="group" aria-label="Procedure" hidden></div>
  </div>
</section>
<section class="section on-dark" aria-labelledby="gT" style="padding-top:clamp(34px,4vw,56px)">
  <div class="wrap">
    <p class="eyebrow" id="gCount" role="status" aria-live="polite" style="margin-bottom:22px"></p>
    <h2 id="gT" class="sr">Cases</h2>
    <div class="cases" id="gList"></div>
    <div class="rfoot" style="margin-top:34px">
      <p class="note">Individual results vary. Photos show patients who gave permission. Some categories require age confirmation (18+).</p>
      <a class="btn btn--champagne" href="#consult">Request a consultation <svg><use href="#i-arrow"/></svg></a>
    </div>
  </div>
</section>`;
  return shell({ title: 'Before and after results', desc: 'Browse before-and-after photos from Newman Plastic Surgery by category and procedure. Shared with patient permission.', dir: 'results', body, ageGate: true, extraScripts: ['gallery.js'] });
}

/* ---------------- Insurance & financing ---------------- */
function buildInsurance() {
  const body = `
<section class="vhero wrap" aria-labelledby="iT">
  <p class="eyebrow">Your care</p>
  <h1 id="iT" class="display" style="margin-top:14px">Insurance <em>&amp; financing.</em></h1>
  <p class="dblurb">Clear answers about what insurance may cover, how to pay, and who to call. Nothing here is a surprise at your visit.</p>
  <div class="acts"><a class="btn btn--ink" href="tel:+14074819505"><svg><use href="#i-phone"/></svg>Call 407.481.9505</a><a class="btn btn--line" href="#consult">Request a consultation</a></div>
</section>

<section class="section on-sand" aria-labelledby="ccT">
  <div class="wrap">
    <div class="head"><p class="eyebrow">Two kinds of plastic surgery</p><h2 id="ccT" class="h2" style="margin-top:14px">Cosmetic <em>and reconstructive.</em></h2></div>
    <div class="mcards two">
      <div class="mcard static"><b>Cosmetic surgery</b><span>Reshapes normal structures of the body to improve appearance and self-esteem. Because it is elective, it is usually <b>not covered</b> by health insurance.</span></div>
      <div class="mcard static"><b>Reconstructive surgery</b><span>Treats abnormal structures caused by congenital defects, developmental abnormalities, trauma, infection, tumors or disease. It is generally performed to improve function, and may also approximate a normal appearance. It is generally <b>covered by most health insurance policies</b>, though coverage for specific procedures and levels of coverage can vary greatly.</span></div>
    </div>
  </div>
</section>

<section class="section" aria-labelledby="inT">
  <div class="wrap pgrid" style="align-items:start">
    <div class="pmain"><p class="eyebrow">If you are using insurance</p><h2 id="inT" class="h2">What to <em>know first.</em></h2>
      <p>Insurance is a contract between you and your plan, so the best first step is a quick check with your provider, or a call to our office.</p></div>
    <ul class="dotsl">
      <li><span><b>Your policy is your contract.</b> You are responsible for its terms and guidelines, including co-payments, deductibles, fees and services your plan does not cover.</span></li>
      <li><span><b>HMO plans.</b> If you have an HMO plan, or a primary care physician is listed on your card, a referral from that physician is required before you make your appointment.</span></li>
      <li><span><b>Marketplace plans.</b> Some plans offered through the Affordable Care Act Marketplace carry national company names but limit which providers you can use. We are contracted with only a select few of them.</span></li>
      <li><span><b>Please check first.</b> Ask your insurance provider whether Newman Plastic Surgery is contracted with your specific plan, or <a class="link" href="tel:+14074819505">call the office</a>.</span></li>
    </ul>
  </div>
</section>

<section class="section on-dark" aria-labelledby="fnT">
  <div class="wrap pgrid" style="align-items:start">
    <div class="pmain"><p class="eyebrow">Patient financing</p><h2 id="fnT" class="h2">Cosmetic care that is <em>within reach.</em></h2></div>
    <div>
      <p style="color:rgba(255,251,244,.86);max-width:36em">Cosmetic procedures are affordable at Newman Plastic Surgery. We accept all major credit cards and CareCredit (restrictions apply).</p>
      <p style="color:rgba(255,251,244,.86);max-width:36em;margin-top:14px">For billing and insurance questions, or for more information, please contact the office or email <a href="mailto:billing@newmanplasticsurgery.com" style="color:inherit;text-decoration:underline">billing@newmanplasticsurgery.com</a>.</p>
      <div class="acts" style="display:flex;flex-wrap:wrap;gap:12px;margin-top:24px"><a class="btn btn--champagne" href="tel:+14074819505"><svg><use href="#i-phone"/></svg>Call the office</a><a class="btn btn--line" style="color:var(--paper);border-color:rgba(255,251,244,.4)" href="../your-visit/#questions">Common questions</a></div>
    </div>
  </div>
</section>
<section class="nextsteps" aria-label="Next steps"><div class="wrap">
  <a href="../your-visit/"><small>Plan your visit</small><b>What happens at a consultation</b><svg><use href="#i-arrow"/></svg></a>
  <a href="../location/"><small>Find us</small><b>Location &amp; directions</b><svg><use href="#i-arrow"/></svg></a>
</div></section>
<p class="wrap note" style="padding-block:0 28px">Sample wording for the design review, taken from the current website. The office should confirm all insurance and payment details before launch.</p>`;
  return shell({ title: 'Insurance and financing', desc: 'Insurance and payment at Newman Plastic Surgery in Orlando: cosmetic versus reconstructive coverage, HMO referrals, and patient financing with CareCredit.', dir: 'insurance-financing', body });
}

/* ---------------- Location & directions ---------------- */
const MAPS = 'https://www.google.com/maps/search/?api=1&query=Newman+Plastic+Surgery+444+North+Mills+Avenue+Orlando+FL';
const ROUTES = [
  ['From I-4 (Daytona or Altamonte)', ['Take the Colonial (US 50) exit off I-4 West and turn left at the bottom of the exit.', 'Continue east to the Mills Ave (US 17-92) stoplight and turn right.', 'At the second stoplight (Amelia and Mills) we are immediately on your right.']],
  ['From Kissimmee or Tampa (I-4 East)', ['Take I-4 to Exit 83A and continue north to Colonial Drive.', 'Follow Colonial Drive to Mills Ave and turn right.', 'At the second stoplight, which is Amelia, we are on that corner, on your right.']],
  ['From Titusville or Cocoa', ['Take the Beachline (528) to FL 417 north toward Orlando, then FL 408 West.', 'Exit at Mills Avenue and turn right. Mills becomes a one-way street (SR 15) around a small lake; follow the SR 15 signs through a sharp left and a sharp right.', 'When you see two-way traffic again you are at Robinson St. Continue north on Mills through Livingston St. We are on your left just before Amelia, and the YMCA (a large blue and red building) is on your right.']],
  ['From south Orlando', ['Take Orange Avenue north through downtown. Just after Lake Eola, turn right on Robinson.', 'Follow Robinson to Mills (the second stoplight) and turn left.', 'Continue to the second stoplight. The YMCA (large blue and red building) is on your right, and we are on your left just before the light.']],
  ['From Windermere, Winter Garden or Ocoee', ['Take FL 408 East to the Mills Ave exit and turn left.', 'Mills becomes a one-way street (SR 15) around a small lake; follow the SR 15 signs through a sharp left and a sharp right.', 'At Robinson St, continue north on Mills through Livingston St. We are on your left just before Amelia, with the YMCA on your right.']],
  ['From Winter Park', ['Take US 17-92 south past Colonial (SR 50).', 'Continue through the second stoplight. We are at the first driveway on the right.']]
];
function buildLocation() {
  const body = `
<section class="vhero wrap" aria-labelledby="lT">
  <p class="eyebrow">Visit us</p>
  <h1 id="lT" class="display" style="margin-top:14px">Find us in <em>Orlando.</em></h1>
  <p class="dblurb">Our office is on North Mills Avenue, at the corner of Amelia.</p>
</section>
<section class="wrap" aria-label="Contact details">
  <div class="mcards">
    <div class="mcard static"><small class="eyebrow">Address</small><b style="font-size:24px">444 North Mills Avenue<br>Orlando, Florida 32803</b><a class="btn btn--ink btn--sm" style="align-self:flex-start;margin-top:auto" href="${MAPS}" target="_blank" rel="noopener">Get directions</a></div>
    <div class="mcard static"><small class="eyebrow">Call</small><b style="font-size:34px">407.481.9505</b><span>Fax 407.481.9506</span><a class="btn btn--line btn--sm" style="align-self:flex-start;margin-top:auto" href="tel:+14074819505"><svg><use href="#i-phone"/></svg>Call now</a></div>
    <div class="mcard static"><small class="eyebrow">Write to us</small><b style="font-size:24px">Send a message</b><span>Use the form below, or email us. Please do not include private medical details.</span><a class="link" style="align-self:flex-start;margin-bottom:14px" href="mailto:info@newmanplasticsurgery.com">info@newmanplasticsurgery.com</a><a class="btn btn--line btn--sm" style="align-self:flex-start;margin-top:auto" href="#consult">Request a consultation</a></div>
    <div class="mcard static"><small class="eyebrow">Billing &amp; insurance</small><b style="font-size:24px">Questions about paying?</b><span>Our team can help with billing and insurance inquiries.</span><a class="link" style="align-self:flex-start;margin-bottom:14px" href="mailto:billing@newmanplasticsurgery.com">billing@newmanplasticsurgery.com</a><a class="btn btn--line btn--sm" style="align-self:flex-start;margin-top:auto" href="../insurance-financing/">Insurance &amp; financing</a></div>
  </div>
</section>
<section class="section" aria-labelledby="drT">
  <div class="wrap pgrid" style="align-items:start">
    <div class="pmain"><p class="eyebrow">Directions</p><h2 id="drT" class="h2">Getting <em>here.</em></h2>
      <p>Choose where you are coming from. Look for the YMCA, a large blue and red building, across from our office.</p>
      <p class="note" style="margin-top:20px">Directions are taken from the current website and should be confirmed before launch.</p></div>
    <div class="faqs">${ROUTES.map(([t, st], n) => `<details${n === 0 ? ' open' : ''}><summary>${esc(t)}</summary><ol class="dirs">${st.map(x => `<li>${esc(x)}</li>`).join('')}</ol></details>`).join('')}</div>
  </div>
</section>`;
  return shell({ title: 'Location and directions', desc: 'Newman Plastic Surgery, 444 North Mills Avenue, Orlando, Florida 32803. Phone 407.481.9505. Directions from I-4, downtown, Winter Park and beyond.', dir: 'location', body,
    ld: { '@context': 'https://schema.org', '@type': 'MedicalBusiness', name: 'Newman Plastic Surgery', telephone: '+1-407-481-9505', url: SITE_URL, address: { '@type': 'PostalAddress', streetAddress: '444 North Mills Avenue', addressLocality: 'Orlando', addressRegion: 'FL', postalCode: '32803', addressCountry: 'US' } } });
}

/* ---------------- Privacy & terms ----------------
   The "Terms of service" and the privacy principles are the practice's own existing wording (from the old site's
   /terms-of-use-privacy-policy page). The "What this website collects" section describes what THIS site does. */
function buildPrivacy() {
  const li = t => `<li><span>${t}</span></li>`;
  const body = `
<section class="vhero wrap" aria-labelledby="pvT">
  <p class="eyebrow">Legal</p>
  <h1 id="pvT" class="display" style="margin-top:14px">Privacy <em>&amp; terms.</em></h1>
  <p class="dblurb">How we handle your information on this website, and the terms for using it. Last updated December 2026.</p>
  <div class="acts"><a class="btn btn--ink" href="tel:+14074819505"><svg><use href="#i-phone"/></svg>Call 407.481.9505</a><a class="btn btn--line" href="#terms">Jump to terms of service</a></div>
</section>

<section class="section on-sand" aria-labelledby="ppT">
  <div class="wrap" style="max-width:52rem">
    <p class="eyebrow">Privacy policy</p>
    <h2 id="ppT" class="h2" style="margin-top:14px">Your privacy <em>is important to us.</em></h2>
    <p style="margin-top:14px">It is Newman Plastic Surgery’s policy to respect your privacy regarding any information we may collect while operating our website. Accordingly, we have developed this privacy policy in order for you to understand how we collect, use, communicate, disclose and otherwise make use of personal information. We have outlined our privacy policy below.</p>
    <ul class="dotsl" style="margin-top:18px">
      ${li('We will collect personal information by lawful and fair means and, where appropriate, with the knowledge or consent of the individual concerned.')}
      ${li('Before or at the time of collecting personal information, we will identify the purposes for which information is being collected.')}
      ${li('We will collect and use personal information solely for fulfilling those purposes specified by us and for other ancillary purposes, unless we obtain the consent of the individual concerned or as required by law.')}
      ${li('Personal data should be relevant to the purposes for which it is to be used, and, to the extent necessary for those purposes, should be accurate, complete, and up-to-date.')}
      ${li('We will protect personal information by using reasonable security safeguards against loss or theft, as well as unauthorized access, disclosure, copying, use or modification.')}
      ${li('We will make readily available to customers information about our policies and practices relating to the management of personal information.')}
      ${li('We will only retain personal information for as long as necessary for the fulfillment of those purposes.')}
    </ul>
    <p style="margin-top:18px">We are committed to conducting our business in accordance with these principles in order to ensure that the confidentiality of personal information is protected and maintained. Newman Plastic Surgery may change this privacy policy from time to time at Newman Plastic Surgery’s sole discretion.</p>
  </div>
</section>

<section class="section" aria-labelledby="wcT">
  <div class="wrap" style="max-width:52rem">
    <p class="eyebrow">In plain language</p>
    <h2 id="wcT" class="h2" style="margin-top:14px">What this website <em>collects.</em></h2>
    <ul class="dotsl" style="margin-top:18px">
      ${li('<b>Consultation requests.</b> If you send the request form, we receive the details you enter: your name, email address, phone number (if you give one), the area you are interested in, anything you write in the goals box, and any procedures you saved to your list. We use them to reply to you. They go to the practice’s private inbox, and our office is notified by email.')}
      ${li('<b>Please do not send private medical information</b> through this form or by email. These are not secure channels for health information. Call us at <a class="link" href="tel:+14074819505">407.481.9505</a> or tell us at your visit.')}
      ${li('<b>Spam protection.</b> To block automated spam we check how the form is used (for example, how long it took and whether a person was typing), and we may use a human-check service such as Cloudflare Turnstile, which receives technical information such as your IP address.')}
      ${li('<b>Saved on your own device.</b> Your saved list, recent searches and the age confirmation for photo galleries are kept in your browser, on your device. We do not receive them unless you send a request that includes your saved list.')}
      ${li('<b>Analytics and advertising.</b> We may use services such as Google Analytics, Google Ads and the Meta (Facebook) pixel to understand how people use this site and to measure our advertising. These services use cookies and similar technologies and may collect information such as the pages you visit, your device and your approximate location. You can block or delete cookies in your browser settings, or use Google’s opt-out tools.')}
      ${li('<b>Server records.</b> Like most websites, our hosting provider records routine technical information (such as IP address and pages requested) for security and reliability.')}
      ${li('<b>We do not sell your personal information.</b>')}
      ${li('<b>Health information.</b> If you become a patient, our Notice of Privacy Practices explains how your health information is used and protected. Ask our office for a copy.')}
      ${li('<b>Children.</b> This website is intended for adults. We do not knowingly collect information from children under 13.')}
      ${li('<b>Your choices.</b> To ask what we have received from you, or to ask us to delete a consultation request, call or write to us below.')}
    </ul>
    <p style="margin-top:18px"><b>Contact us:</b> Newman Plastic Surgery, 444 North Mills Avenue, Orlando, Florida 32803 · <a class="link" href="tel:+14074819505">407.481.9505</a> · <a class="link" href="mailto:info@newmanplasticsurgery.com">info@newmanplasticsurgery.com</a></p>
  </div>
</section>

<section class="section on-sand" id="terms" aria-labelledby="tsT">
  <div class="wrap" style="max-width:52rem">
    <p class="eyebrow">Terms of service</p>
    <h2 id="tsT" class="h2" style="margin-top:14px">Using this <em>website.</em></h2>
    <h3 style="margin-top:22px">1. Terms</h3>
    <p style="margin-top:8px">By accessing the website at newmanplasticsurgery.com, you are agreeing to be bound by these terms of service, all applicable laws and regulations, and agree that you are responsible for compliance with any applicable local laws. If you do not agree with any of these terms, you are prohibited from using or accessing this site. The materials contained in this website are protected by applicable copyright and trademark law.</p>
    <h3 style="margin-top:22px">2. Use License</h3>
    <p style="margin-top:8px">Permission is granted to temporarily download one copy of the materials (information or software) on Newman Plastic Surgery’s website for personal, non-commercial transitory viewing only. This is the grant of a license, not a transfer of title, and under this license you may not:</p>
    <ul class="dotsl" style="margin-top:12px">
      ${li('modify or copy the materials;')}
      ${li('use the materials for any commercial purpose, or for any public display (commercial or non-commercial);')}
      ${li('attempt to decompile or reverse engineer any software contained on Newman Plastic Surgery’s website;')}
      ${li('remove any copyright or other proprietary notations from the materials; or')}
      ${li('transfer the materials to another person or “mirror” the materials on any other server.')}
    </ul>
    <p style="margin-top:12px">This license shall automatically terminate if you violate any of these restrictions and may be terminated by Newman Plastic Surgery at any time. Upon terminating your viewing of these materials or upon the termination of this license, you must destroy any downloaded materials in your possession whether in electronic or printed format.</p>
    <h3 style="margin-top:22px">3. Disclaimer</h3>
    <p style="margin-top:8px">The materials on Newman Plastic Surgery’s website are provided on an ‘as is’ basis. Newman Plastic Surgery makes no warranties, expressed or implied, and hereby disclaims and negates all other warranties including, without limitation, implied warranties or conditions of merchantability, fitness for a particular purpose, or non-infringement of intellectual property or other violation of rights.</p>
    <p style="margin-top:12px">Further, Newman Plastic Surgery does not warrant or make any representations concerning the accuracy, likely results, or reliability of the use of the materials on its website or otherwise relating to such materials or on any sites linked to this site.</p>
    <h3 style="margin-top:22px">4. Limitations</h3>
    <p style="margin-top:8px">In no event shall Newman Plastic Surgery or its suppliers be liable for any damages (including, without limitation, damages for loss of data or profit, or due to business interruption) arising out of the use or inability to use the materials on Newman Plastic Surgery’s website, even if Newman Plastic Surgery or a Newman Plastic Surgery authorized representative has been notified orally or in writing of the possibility of such damage. Because some jurisdictions do not allow limitations on implied warranties, or limitations of liability for consequential or incidental damages, these limitations may not apply to you.</p>
    <h3 style="margin-top:22px">5. Accuracy of materials</h3>
    <p style="margin-top:8px">The materials appearing on Newman Plastic Surgery’s website could include technical, typographical, or photographic errors. Newman Plastic Surgery does not warrant that any of the materials on its website are accurate, complete or current. Newman Plastic Surgery may make changes to the materials contained on its website at any time without notice. However Newman Plastic Surgery does not make any commitment to update the materials.</p>
    <h3 style="margin-top:22px">6. Links</h3>
    <p style="margin-top:8px">Newman Plastic Surgery has not reviewed all of the sites linked to its website and is not responsible for the contents of any such linked site. The inclusion of any link does not imply endorsement by Newman Plastic Surgery of the site. Use of any such linked website is at the user’s own risk.</p>
    <h3 style="margin-top:22px">7. Modifications</h3>
    <p style="margin-top:8px">Newman Plastic Surgery may revise these terms of service for its website at any time without notice. By using this website you are agreeing to be bound by the then current version of these terms of service.</p>
    <h3 style="margin-top:22px">8. Governing Law</h3>
    <p style="margin-top:8px">These terms and conditions are governed by and construed in accordance with the laws of Florida and you irrevocably submit to the exclusive jurisdiction of the courts in that State or location.</p>
  </div>
</section>`;
  return shell({ title: 'Privacy & terms', desc: 'How Newman Plastic Surgery handles your information on this website, and the terms of service for using it.', dir: 'privacy', img: 'home', body });
}

/* ---------------- Accessibility statement ----------------
   Linked from the footer next to Privacy & terms. Keep "Last reviewed" current after each accessibility check. */
function buildAccessibility() {
  const li = t => `<li><span>${t}</span></li>`;
  const body = `
<section class="vhero wrap" aria-labelledby="acT">
  <p class="eyebrow">Accessibility</p>
  <h1 id="acT" class="display" style="margin-top:14px">A website <em>for everyone.</em></h1>
  <p class="dblurb">Newman Plastic Surgery wants every visitor to be able to learn about our care and reach our team, including people who use assistive technology. Last reviewed December 2026.</p>
  <div class="acts"><a class="btn btn--ink" href="tel:+14074819505"><svg><use href="#i-phone"/></svg>Call 407.481.9505</a><a class="btn btn--line" href="#help">Get help or report a problem</a></div>
</section>

<section class="section on-sand" aria-labelledby="cmT">
  <div class="wrap" style="max-width:52rem">
    <p class="eyebrow">Our commitment</p>
    <h2 id="cmT" class="h2" style="margin-top:14px">The standard <em>we work to.</em></h2>
    <p style="margin-top:14px">We aim for this website to meet the <a class="link" href="https://www.w3.org/WAI/standards-guidelines/wcag/" target="_blank" rel="noopener">Web Content Accessibility Guidelines (WCAG) 2.1, Level AA</a>. These guidelines explain how to make web content easier to use for people with disabilities, including people who are blind or have low vision, are deaf or hard of hearing, or have limited movement, speech or cognitive abilities.</p>
    <p style="margin-top:14px">Accessibility is ongoing work. We check the site when we add new pages and features, and we fix problems as we find them.</p>
  </div>
</section>

<section class="section" aria-labelledby="fsT">
  <div class="wrap" style="max-width:52rem">
    <p class="eyebrow">What we have done</p>
    <h2 id="fsT" class="h2" style="margin-top:14px">How this site <em>is built.</em></h2>
    <ul class="dotsl" style="margin-top:18px">
      ${li('<b>Keyboard friendly.</b> Every link, button, menu and form can be used with a keyboard, with a clearly visible outline showing where you are. A “Skip to content” link is the first thing on every page.')}
      ${li('<b>Screen reader support.</b> Pages use clear headings and labelled regions, images have text descriptions, and form fields have labels.')}
      ${li('<b>Readable text.</b> Text and buttons meet WCAG color contrast levels, and pages work when you zoom in up to 200% or enlarge text on your phone.')}
      ${li('<b>Less motion.</b> If your device is set to reduce motion, animations on this site are turned down.')}
      ${li('<b>Before and after photos.</b> Photo galleries that need an age confirmation can be opened with a keyboard or screen reader.')}
      ${li('<b>Testing.</b> We test pages with automated accessibility checkers and by hand, using a keyboard on desktop and on phones.')}
    </ul>
  </div>
</section>

<section class="section on-sand" aria-labelledby="lmT">
  <div class="wrap" style="max-width:52rem">
    <p class="eyebrow">Known limits</p>
    <h2 id="lmT" class="h2" style="margin-top:14px">Content from <em>other services.</em></h2>
    <p style="margin-top:14px">Some parts of this site come from other companies, such as YouTube videos, Google Maps, and our social media and review pages. We choose accessible options where we can, but we do not control how those services work. If any of them is hard for you to use, contact us and we will give you the same information another way.</p>
  </div>
</section>

<section class="section" id="help" aria-labelledby="hpT">
  <div class="wrap" style="max-width:52rem">
    <p class="eyebrow">Need help?</p>
    <h2 id="hpT" class="h2" style="margin-top:14px">Tell us, and <em>we’ll make it right.</em></h2>
    <p style="margin-top:14px">If you have trouble using any part of this website, or you need information in a different format, please let us know. We can share anything on this site by phone or email, or help you book a consultation directly.</p>
    <ul class="dotsl" style="margin-top:18px">
      ${li('<b>Call:</b> <a class="link" href="tel:+14074819505">407.481.9505</a>, Monday to Friday during office hours')}
      ${li('<b>Email:</b> <a class="link" href="mailto:info@newmanplasticsurgery.com?subject=Website%20accessibility">info@newmanplasticsurgery.com</a>')}
      ${li('<b>Visit or write:</b> Newman Plastic Surgery, 444 North Mills Avenue, Orlando, Florida 32803')}
    </ul>
    <p style="margin-top:18px">When you contact us, it helps to tell us the page you were on and what went wrong. We aim to respond within two business days.</p>
    <p style="margin-top:14px">If you need an accommodation for your visit to our office, let us know when you book and we will be glad to help.</p>
  </div>
</section>`;
  return shell({ title: 'Accessibility statement', desc: 'Newman Plastic Surgery’s commitment to an accessible website, what we have done, and how to get help.', dir: 'accessibility', img: 'home', body });
}

let n = 0;
P.forEach(p => {
  const dir = path.join(OUT, 'procedures', p.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), build(p));
  n++;
});
fs.mkdirSync(path.join(OUT, 'your-visit'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'your-visit', 'index.html'), buildVisit());
[['meet-dr-newman', buildMeet], ['our-team', buildTeam], ['reviews', buildReviews], ['media', buildMedia], ['skin-care', buildSkinCare], ['special-offers', buildOffers], ['results', buildResults], ['insurance-financing', buildInsurance], ['location', buildLocation], ['privacy', buildPrivacy], ['accessibility', buildAccessibility]].forEach(([d, fn]) => { fs.mkdirSync(path.join(OUT, d), { recursive: true }); fs.writeFileSync(path.join(OUT, d, 'index.html'), fn()); });
console.log('built', n, 'procedure pages + your-visit + meet-dr-newman + results');
if (OUT !== ROOT) fs.writeFileSync(path.join(OUT, '_removed.json'), JSON.stringify(baseIds.filter(id => !byId[id])));
