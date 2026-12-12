/* Run: node redesign-v1/tools/test-case-import.js   (tests the pure checks in assets/js/case-import.js) */
'use strict';
const assert = require('assert'), CI = require('../assets/js/case-import.js');
const G = [{ id: 'facelift', name: 'Facelift', title: 'Facelift' }, { id: 'breast-augmentation', name: 'Breast Augmentation', title: 'Breast Augmentation (Implants)' }];
const ok = { w: 1200, h: 1500 };
const F = { 'a.jpg': ok, 'b.jpg': ok, 'c.jpg': ok, 'd.jpg': ok };
const v = (b, a, l) => ({ label: l, before: b, after: a });
const run = (cases, files, ex) => CI.validate({ format: 'nps-cases', version: 1, cases }, files || F, G, ex || {});
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

t('valid case, no problems', () => { const r = run([{ ref: 'x1', gallery: 'facelift', title: 'Facelift', age: 54, views: [v('a.jpg', 'b.jpg', 'Front')] }]); assert.deepEqual(r.cases[0].errors, []); assert.deepEqual(r.cases[0].warnings, []); assert.equal(r.cases[0].galleryId, 'facelift'); assert.strictEqual(r.cases[0].fields.age, 54); });
t('gallery by name, id-slug and procedure title (case/paren-insensitive)', () => { ['Facelift', 'FACELIFT', 'breast-augmentation', 'breast augmentation', 'Breast Augmentation (Implants)'].forEach((g, i) => { const r = run([{ ref: 'r' + i, gallery: g, views: [v('a.jpg', 'b.jpg')] }]); assert.ok(r.cases[0].galleryId, g); }); });
t('unknown gallery becomes a new gallery, listed once', () => { const r = run([{ ref: '1', gallery: 'Skin Tightening', views: [v('a.jpg', 'b.jpg')] }, { ref: '2', gallery: 'skin tightening', views: [v('c.jpg', 'd.jpg')] }]); assert.equal(r.newGalleries.length, 1); assert.equal(r.cases[0].newGallery, 'Skin Tightening'); assert.deepEqual(r.cases[0].errors, []); });
t('missing gallery and missing views are errors', () => { const r = run([{ ref: '1' }]); assert.equal(r.cases[0].errors.length, 2); });
t('missing photo file is an error', () => { const r = run([{ ref: '1', gallery: 'facelift', views: [v('a.jpg', 'nope.jpg')] }]); assert.match(r.cases[0].errors[0], /not found/); });
t('file names ignore case and folders', () => { const r = run([{ ref: '1', gallery: 'facelift', views: [v('photos/A.JPG', 'B.jpg')] }]); assert.deepEqual(r.cases[0].errors, []); });
t('HEIC / non-photo rejected with a hint', () => { const r = run([{ ref: '1', gallery: 'facelift', views: [v('a.heic', 'b.jpg')] }]); assert.match(r.cases[0].errors[0], /HEIC/); });
t('ambiguous and unreadable files are errors', () => { const r = run([{ ref: '1', gallery: 'facelift', views: [v('a.jpg', 'b.jpg')] }], { 'a.jpg': { ambiguous: true }, 'b.jpg': { w: 0, h: 0 } }); assert.equal(r.cases[0].errors.length, 2); });
t('non-4:5 and small photos only WARN (never block)', () => { const r = run([{ ref: '1', gallery: 'facelift', views: [v('a.jpg', 'b.jpg')] }], { 'a.jpg': { w: 1600, h: 1200 }, 'b.jpg': { w: 600, h: 750 } }); assert.deepEqual(r.cases[0].errors, []); assert.equal(r.cases[0].warnings.length, 2); });
t('4:5 within tolerance has no warning', () => { const r = run([{ ref: '1', gallery: 'facelift', views: [v('a.jpg', 'b.jpg')] }], { 'a.jpg': { w: 1000, h: 1240 }, 'b.jpg': { w: 1200, h: 1500 } }); assert.deepEqual(r.cases[0].warnings, []); });
t('duplicate ref inside the file is an error; existing ref flags duplicate', () => { const r = run([{ ref: 'd', gallery: 'facelift', views: [v('a.jpg', 'b.jpg')] }, { ref: 'd', gallery: 'facelift', views: [v('c.jpg', 'd.jpg')] }], F, { d: true }); assert.equal(r.cases[0].duplicate, true); assert.match(r.cases[1].errors[0], /already uses ref/); });
t('missing ref is generated with a warning', () => { const r = run([{ gallery: 'facelift', patient: 'P1', views: [v('a.jpg', 'b.jpg')] }]); assert.ok(r.cases[0].ref); assert.ok(r.cases[0].refGenerated); assert.equal(r.cases[0].warnings.length, 1); });
t('unknown fields warn, long text is shortened, junk types ignored', () => { const r = run([{ ref: '1', gallery: 'facelift', crop: 1, title: 'x'.repeat(300), height: { a: 1 }, views: [v('a.jpg', 'b.jpg')] }]); assert.equal(r.cases[0].fields.title.length, 120); assert.ok(!('height' in r.cases[0].fields)); assert.equal(r.cases[0].warnings.length, 3); });
t('wrong format / version / empty are fatal', () => { assert.ok(CI.validate({ format: 'x', version: 1, cases: [{}] }, {}, G, {}).fatal.length); assert.ok(CI.validate({ format: 'nps-cases', version: 2, cases: [{}] }, {}, G, {}).fatal.length); assert.ok(CI.validate({ format: 'nps-cases', version: 1, cases: [] }, {}, G, {}).fatal.length); assert.ok(CI.validate([], {}, G, {}).fatal.length); });
t('a bad case does not stop the good ones', () => { const r = run([{ ref: '1', gallery: 'facelift', views: [v('a.jpg', 'zzz.jpg')] }, { ref: '2', gallery: 'facelift', views: [v('c.jpg', 'd.jpg')] }]); assert.equal(r.cases[0].errors.length, 1); assert.equal(r.cases[1].errors.length, 0); });
t('views capped at 6; label defaults', () => { const r = run([{ ref: '1', gallery: 'facelift', views: Array.from({ length: 8 }, () => v('a.jpg', 'b.jpg')) }]); assert.equal(r.cases[0].views.length, 6); assert.equal(r.cases[0].views[0].label, 'Front'); assert.equal(r.cases[0].views[1].label, 'View 2'); });
t('the AI prompt contains the format and the photo rules', () => { ['nps-cases', '4:5', '1200', '800', 'same way', 'EXIF'].forEach(s => assert.ok(CI.PROMPT.includes(s), s)); });
console.log('\n' + n + ' tests passed');
