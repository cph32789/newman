#!/usr/bin/env node
/**
 * Builds the old-site -> new-site redirect map.
 *
 *   node redesign-v1/tools/build-redirects.js
 *
 * Reads : original/PAGES.md   (every page of the old WordPress site: 328 from its sitemap + 55 found by crawling)
 * Writes: redesign-v1/data/redirects.json   (used by server/preview-server.js to send 301 redirects)
 *         docs/REDIRECT-MAP.csv             (for review, ad final URLs and Analytics comparison)
 *
 * Match quality, per old page:
 *   exact   the new site has a page about the same thing
 *   close   no dedicated page; sent to the nearest related page (decide if a page should be built)
 *   hub     a listing or gallery index; sent to the matching hub on the new site
 *   gap     nothing suitable exists yet; sent to the home page (needs a decision before launch)
 */
'use strict';
const fs = require('fs'), path = require('path');
const REPO = path.resolve(__dirname, '..', '..');
const procIds = fs.readdirSync(path.join(REPO, 'redesign-v1', 'procedures')).filter(d => fs.existsSync(path.join(REPO, 'redesign-v1', 'procedures', d, 'index.html')));
const P = id => { if (!procIds.includes(id)) throw new Error('unknown procedure page: ' + id); return '/procedures/' + id + '/'; };
const R = id => P(id) + '#results';

/* ---- 1. every old URL ---------------------------------------------------- */
const md = fs.readFileSync(path.join(REPO, 'original', 'PAGES.md'), 'utf8');
const old = new Set();
for (const m of md.matchAll(/^\| https:\/\/newmanplasticsurgery\.com([^ |]*)/gm)) old.add(m[1] || '/');
for (const m of md.matchAll(/^- \[([^\]]+)\]\(/gm)) {                       // crawl extras are file paths
  let p = '/' + m[1].replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
  old.add(p === '/' ? '/' : p.replace(/\/$/, ''));
}
const clean = p => p.replace(/\/+$/, '') || '/';

/* ---- 2. page-by-page matches (old path -> [new path, quality, note]) ----- */
const EXACT = {
  '/': ['/', 'exact'],
  '/contact-us': ['/#consult', 'exact', 'consultation request form'],
  '/about-us': ['/meet-dr-newman/', 'close', 'old About hub'],
  '/about-us/meet-dr-newman': ['/meet-dr-newman/', 'exact'],
  '/about-us/our-staff': ['/our-team/', 'exact'],
  '/about-us/location': ['/location/', 'exact'],
  '/about-us/media': ['/media/', 'exact'],
  '/about-us/media/orlando-patient-procedure-video-library': ['/media/', 'close', 'video library lives inside Media'],
  '/insurance-financing': ['/insurance-financing/', 'exact'],
  '/special-offers': ['/special-offers/', 'exact'],
  '/special-offers/show-us-how-you-sun-protect': ['/special-offers/', 'close', 'promotion page'],
  '/nourish-your-skin': ['/skin-care/', 'close'],
  '/terms-of-use-privacy-policy': ['/', 'gap', 'NO privacy / terms page on the new site yet. Needed before launch (also required for Google Ads).'],
  '/internal-temp': ['/', 'gap', 'internal/test page'],
  '/testimonial': ['/reviews/', 'exact'],
  '/hyaluronic-acid-fillers': [P('fillers'), 'exact'],
  '/interactive-injectables': [P('fillers'), 'close'],
  '/neuromodulators': [P('botox'), 'close', 'covers Botox and Dysport'],
  '/rha-collection-2': [P('rha-collection'), 'exact'],
  '/spa-saltfacial-therapy-orlando': [P('saltfacial'), 'exact'],
  '/spa-treatments': [P('saltfacial'), 'close', 'spa hub'],
  '/spa-treatments/spa-treatment-microneedle': [P('microneedling'), 'exact'],
  '/skin-cancer-reconstruction': ['/#explore', 'gap', 'no skin-cancer reconstruction page on the new site'],

  '/procedures': ['/#explore', 'hub'], '/procedures/body': ['/#explore', 'hub'], '/procedures/breast': ['/#explore', 'hub'], '/procedures/face': ['/#explore', 'hub'],
  '/procedures/laser-treatments': ['/#explore', 'hub'], '/procedures/non-surgical': ['/#explore', 'hub'],
  '/procedures/body/arm-lift': [P('arm-lift'), 'exact'],
  '/procedures/body/liposuction': [P('liposuction'), 'exact'],
  '/procedures/body/post-gastric-bypass-contouring': [P('body-contouring'), 'exact'],
  '/procedures/body/thigh-lift': [P('thigh-lift'), 'exact'],
  '/procedures/body/tummy-tuck': [P('tummy-tuck'), 'exact'],
  '/procedures/breast/breast-lift': [P('breast-lift'), 'exact'],
  '/procedures/breast/breast-reconstruction': [P('breast-reconstruction'), 'exact'],
  '/procedures/breast/breast-reduction': [P('breast-reduction'), 'exact'],
  '/procedures/breast/male-breast-reduction': [P('male-breast-reduction'), 'exact'],
  '/procedures/breast/breast-augmentation': [P('breast-augmentation'), 'exact'],
  '/procedures/breast/orlando-breast-augmentation': [P('breast-augmentation'), 'exact'],
  '/procedures/face/brow-lift': [P('brow-lift'), 'exact'],
  '/procedures/face/ear-surgery': [P('ear-surgery'), 'exact'],
  '/procedures/face/eyelid-surgery': [P('eyelid-surgery'), 'exact'],
  '/procedures/face/face-lift': [P('facelift'), 'exact'],
  '/procedures/face/facial-implants': [P('facelift'), 'gap', 'no facial implants page; nearest is Facelift'],
  '/procedures/face/lip-augmentation': [P('lip-augmentation'), 'exact'],
  '/procedures/face/male-facial-rejuvenation': [P('male-facial-rejuvenation'), 'exact'],
  '/procedures/face/neck-lift': [P('neck-lift'), 'exact'],
  '/procedures/face/nose-surgery': [P('nose-surgery'), 'exact'],
  '/procedures/laser-treatments/acne-treatment': [P('laser-resurfacing'), 'gap', 'no acne treatment page; nearest is Laser resurfacing'],
  '/procedures/laser-treatments/bbl-treatments-for-pigmented-lesions': [P('bbl-pigment'), 'exact'],
  '/procedures/laser-treatments/forever-young-bbl-treatment': [P('bbl-forever-young'), 'exact'],
  '/procedures/laser-treatments/halo-hybrid-fractional-laser': [P('halo-laser'), 'exact'],
  '/procedures/laser-treatments/laser-peel-and-resurfacing': [P('laser-resurfacing'), 'exact'],
  '/procedures/non-surgical/chemical-peels-laser-resurfacing': [P('laser-resurfacing'), 'exact'],
  '/procedures/non-surgical/chemical-peels-laser-resurfacing/dermabrasion': [P('dermabrasion'), 'exact'],
  '/procedures/non-surgical/dermaplaning': [P('skin-care'), 'gap', 'no dermaplaning page; nearest is Skin care'],
  '/procedures/non-surgical/injectables': [P('fillers'), 'close', 'injectables hub'],
  '/procedures/non-surgical/injectables/botox': [P('botox'), 'exact'],
  '/procedures/non-surgical/injectables/dysport': [P('dysport'), 'exact'],
  '/procedures/non-surgical/injectables/juvederm': [P('juvederm'), 'exact'],
  '/procedures/non-surgical/injectables/kybella': [P('kybella'), 'exact'],
  '/procedures/non-surgical/injectables/restylane-orlando-fl': [P('restylane'), 'exact'],
  '/procedures/non-surgical/injectables/sculptra': [P('sculptra'), 'exact'],
  '/procedures/non-surgical/microneedling': [P('microneedling'), 'exact'],
  '/procedures/non-surgical/miradry-permanently-stop-underarm-sweat-now': [P('miradry'), 'exact']
};

/* before/after galleries: old gallery slug -> new procedure page (patient pages land on that page's Results section) */
const GALLERIES = {
  'tummy-tuck-photos': 'tummy-tuck', 'breast-reduction-photos': 'breast-reduction', 'breast-augmentation-photos': 'breast-augmentation',
  'mommy-makeover-photos': 'mommy-makeover', 'laser-resurfacing-sciton-halo-erbium-hero': 'laser-resurfacing', 'blepharoplasty-eye-surgery-photos': 'eyelid-surgery',
  'eyelid-surgery': 'eyelid-surgery', 'face-lift-photos': 'facelift', 'breast-mastopexy-photos': 'breast-lift', 'male-facial-rejuvenation-photos': 'male-facial-rejuvenation',
  'male-procedures': 'male-facial-rejuvenation', 'breast-implant-exchange-photos': 'implant-exchange', 'implant-removal-photos': 'implant-exchange', 'implant-removal': 'implant-exchange',
  'liposuction-photos': 'liposuction', 'injectables-photos': 'fillers', 'injectables': 'fillers', 'massive-weight-loss-photos': 'body-contouring', 'rhinoplasty-photos': 'nose-surgery',
  'breast-reconstruction-photos': 'breast-reconstruction', 'otoplasty-photos': 'ear-surgery', 'male-breast-reduction-photos': 'male-breast-reduction',
  'laser-resurfacing': 'laser-resurfacing', 'skin-care': 'skin-care', 'spa-treatments': 'saltfacial'
};
const GALLERY_HUBS = ['before-after-photos', 'body-before-after', 'breast-before-after', 'face-before-after', 'non-surgical-before-after-photos'];

/* old WordPress sections with no one-to-one page: [prefix, new path, quality] */
const PREFIXES = [
  ['/media_category/', '/media/', 'hub'], ['/portfolio-items/', '/media/', 'close'], ['/portfolio_category/', '/media/', 'hub'], ['/portfolio-items', '/media/', 'hub'],
  ['/testimonial/', '/reviews/', 'exact'], ['/author/', '/', 'gap'], ['/category/', '/', 'gap'], ['/tag/', '/', 'gap'], ['/about-us/', '/meet-dr-newman/', 'close']
];

/** Resolve one old path to [target, quality, note]. Used here to build the table, and by the server for URLs not in the table. */
function resolve(raw) {
  let p = clean(raw.replace(/\/page\/\d+$/, '').replace(/\.html$/, '').replace(/%20|\s+/g, '-'));
  if (EXACT[p]) return EXACT[p];
  const segs = p.split('/').filter(Boolean);
  for (let i = segs.length - 1; i >= 0; i--) {                         // gallery pages, nested anywhere (last segment first)
    if (GALLERIES[segs[i]]) return [R(GALLERIES[segs[i]]), 'exact', 'gallery of the same procedure'];
  }
  if (segs.length && GALLERY_HUBS.includes(segs[segs.length - 1])) return ['/results/', 'hub'];
  for (const [pre, to, q] of PREFIXES) if (p === pre.replace(/\/$/, '') || p.startsWith(pre)) return [to, q, q === 'gap' ? 'old blog/author archive' : ''];
  return null;
}

/* ---- 3. build ------------------------------------------------------------- */
const rows = [], exact = {}, miss = [];
for (const o of [...old].sort()) {
  const r = resolve(o);
  if (!r) { miss.push(o); continue; }
  const key = clean(o);
  if (key === '/' ) continue;
  exact[key] = r[0];
  rows.push([key, r[0], r[1], r[2] || '']);
}
if (miss.length) { console.error('UNMATCHED old URLs (' + miss.length + '):\n  ' + miss.join('\n  ')); process.exit(1); }

fs.writeFileSync(path.join(REPO, 'redesign-v1', 'data', 'redirects.json'), JSON.stringify({
  note: 'Generated by redesign-v1/tools/build-redirects.js. Do not edit by hand; change the rules in that script and run it again.',
  exact, galleries: GALLERIES, hubs: GALLERY_HUBS, prefixes: PREFIXES
}, null, 1) + '\n');
const q = s => '"' + String(s).replace(/"/g, '""') + '"';
fs.writeFileSync(path.join(REPO, 'docs', 'REDIRECT-MAP.csv'), ['old_path,new_path,match,note'].concat(rows.map(r => r.map(q).join(','))).join('\n') + '\n');
const count = {}; rows.forEach(r => count[r[2]] = (count[r[2]] || 0) + 1);
console.log('old URLs:', old.size, ' redirects written:', rows.length, ' by match:', JSON.stringify(count));
