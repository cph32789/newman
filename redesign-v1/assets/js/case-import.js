/* =====================================================================
   CASE IMPORT (Admin > Gallery > "Import cases")
   Reads a folder containing cases.json plus the photos it names, shows a
   preview with warnings, then adds the cases to the Gallery as DRAFTS
   (nothing is public until Save + Publish).

   - Format and rules: docs/CASE-IMPORT.md   (format "nps-cases", version 1)
   - Photos are never cropped. Large ones are shrunk to 1200 px wide and
     uploaded with the existing /api/upload endpoint (Render disk).
   - The pure checks (validate) have no page dependencies so they can be
     tested in Node: see tools/test-case-import.js
   ===================================================================== */
(function (root) {
  'use strict';

  var FIELDS = ['title', 'addOn', 'patient', 'age', 'height', 'weight', 'implant', 'postop'];
  var MAXLEN = { title: 120, addOn: 160, patient: 80, age: 20, height: 20, weight: 20, implant: 160, postop: 80 };
  var KNOWN = FIELDS.concat(['ref', 'gallery', 'views']);
  var IMG_EXT = /\.(jpe?g|png|webp)$/i;
  var IDEAL = 0.8;            // 4:5 portrait (width / height)
  var MIN_W = 800, MAX_W = 1200, MAX_VIEWS = 6;

  function base(p) { return String(p || '').split(/[\\/]/).pop(); }
  function fkey(p) { return base(p).trim().toLowerCase(); }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function norm(s) { return String(s || '').toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function str(v) { return v == null ? '' : String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim(); }

  /* ---------------------------------------------------------------- pure checks */
  /* galleries: [{id, name, title}]   title = procedure title if any
     files:     { 'p01.jpg': {w, h, ambiguous} }   (keys lower-case, folder part removed)
     existing:  { ref: true }  refs that are already in the Gallery                      */
  function resolveGallery(input, galleries) {
    var n = norm(input), s = slug(input); if (!n) return null;
    for (var i = 0; i < galleries.length; i++) {
      var g = galleries[i];
      if (g.id === input || g.id === s || norm(g.name) === n || norm(g.title) === n || slug(g.id) === s) return g;
    }
    return null;
  }

  function validate(data, files, galleries, existing) {
    var out = { fatal: [], cases: [], newGalleries: [] };
    if (!data || typeof data !== 'object' || Array.isArray(data)) { out.fatal.push('cases.json must be a JSON object that starts with { "format": "nps-cases", "version": 1, "cases": [ ... ] }.'); return out; }
    if (data.format !== 'nps-cases') out.fatal.push('cases.json is missing "format": "nps-cases".');
    if (data.version !== 1) out.fatal.push('This importer reads version 1 only (cases.json has "version": ' + JSON.stringify(data.version) + ').');
    if (!Array.isArray(data.cases) || !data.cases.length) out.fatal.push('cases.json has no cases. It needs a "cases" list with at least one case.');
    if (out.fatal.length) return out;

    var seen = {}, newNames = {};
    data.cases.forEach(function (raw, idx) {
      var c = { index: idx + 1, errors: [], warnings: [], fields: {}, views: [], duplicate: false, galleryId: null, newGallery: null };
      out.cases.push(c);
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { c.errors.push('This entry is not a case object.'); c.ref = 'case-' + c.index; return; }

      /* ref */
      c.ref = str(raw.ref);
      if (!c.ref) { c.refGenerated = true; c.ref = 'auto-' + slug([raw.gallery, raw.patient, raw.title, (raw.views && raw.views[0] && raw.views[0].before) || idx].join(' ')).slice(0, 60); c.warnings.push('No "ref", so re-importing this case later cannot be recognised as the same case.'); }
      if (seen[c.ref]) c.errors.push('Another case in this file already uses ref "' + c.ref + '".'); else seen[c.ref] = true;
      if (existing && existing[c.ref]) c.duplicate = true;

      /* gallery */
      c.galleryInput = str(raw.gallery);
      if (!c.galleryInput) c.errors.push('Missing "gallery" (a procedure id like "facelift", or a gallery name).');
      else {
        var g = resolveGallery(c.galleryInput, galleries);
        if (g) { c.galleryId = g.id; c.galleryName = g.name; }
        else { c.newGallery = c.galleryInput; if (!newNames[norm(c.galleryInput)]) { newNames[norm(c.galleryInput)] = c.galleryInput; out.newGalleries.push(c.galleryInput); } }
      }

      /* text fields */
      FIELDS.forEach(function (f) {
        var v = raw[f]; if (v == null || v === '') return;
        if (typeof v !== 'string' && typeof v !== 'number') { c.warnings.push('"' + f + '" should be text or a number, so it was ignored.'); return; }
        v = str(v); if (v.length > MAXLEN[f]) { v = v.slice(0, MAXLEN[f]); c.warnings.push('"' + f + '" was longer than ' + MAXLEN[f] + ' characters and was shortened.'); }
        c.fields[f] = (f === 'age' && /^\d+$/.test(v)) ? +v : v;
      });
      Object.keys(raw).forEach(function (k) { if (KNOWN.indexOf(k) < 0) c.warnings.push('Unknown field "' + k + '" was ignored.'); });

      /* views */
      if (!Array.isArray(raw.views) || !raw.views.length) c.errors.push('Needs at least one view: "views": [ { "label": "Front", "before": "file.jpg", "after": "file.jpg" } ].');
      else {
        if (raw.views.length > MAX_VIEWS) { c.warnings.push('Only the first ' + MAX_VIEWS + ' views are imported.'); }
        raw.views.slice(0, MAX_VIEWS).forEach(function (v, vi) {
          var view = { label: str(v && v.label) || (vi === 0 ? 'Front' : 'View ' + (vi + 1)) }, where = 'View ' + (vi + 1) + (view.label ? ' (' + view.label + ')' : '') + ': ';
          ['before', 'after'].forEach(function (ba) {
            var name = str(v && v[ba]);
            if (!name) { c.errors.push(where + 'missing the "' + ba + '" photo.'); return; }
            view[ba] = name;
            if (!IMG_EXT.test(name)) { c.errors.push(where + '"' + name + '" is not a JPG, PNG or WebP photo' + (/\.hei[cf]$/i.test(name) ? ' (HEIC is not supported; export it as JPG)' : '') + '.'); return; }
            var f = files[fkey(name)];
            if (!f) { c.errors.push(where + 'photo "' + name + '" was not found in the folder.'); return; }
            if (f.ambiguous) { c.errors.push(where + 'more than one file in the folder is named "' + name + '".'); return; }
            if (!f.w || !f.h) { c.errors.push(where + '"' + name + '" could not be read as a photo.'); return; }
            if (Math.abs(f.w / f.h - IDEAL) > 0.03) c.warnings.push(where + ba + ' photo is ' + f.w + ' × ' + f.h + ', not 4:5 portrait. Its edges will be trimmed in the gallery.');
            if (f.w < MIN_W) c.warnings.push(where + ba + ' photo is only ' + f.w + ' px wide (about ' + MIN_W + '+ is best). It may look soft.');
          });
          c.views.push(view);
        });
      }
    });
    return out;
  }

  /* the prompt the client pastes into her AI together with the PowerPoint */
  var EXAMPLE = {
    format: 'nps-cases', version: 1,
    cases: [{
      ref: 'deck-2026-12-slide-03', gallery: 'facelift', title: 'Facelift', addOn: 'with Neck Lift', patient: 'Patient 3',
      age: 54, height: '5\'6"', weight: '140 lbs', implant: '', postop: '6 months post-op',
      views: [{ label: 'Front', before: 'p03-front-before.jpg', after: 'p03-front-after.jpg' }, { label: 'Side', before: 'p03-side-before.jpg', after: 'p03-side-after.jpg' }]
    }]
  };
  var PROMPT = [
    'I will give you a PowerPoint with one before-and-after case per slide. Turn it into an import folder for our website gallery.',
    '',
    'WHAT TO PRODUCE',
    'A folder that contains:',
    '1. cases.json  (exact format below)',
    '2. every photo that cases.json mentions, saved with exactly the file names used in cases.json',
    '',
    'cases.json FORMAT (one entry in "cases" per slide):',
    JSON.stringify(EXAMPLE, null, 2),
    '',
    'FIELD RULES',
    '- "format" must be "nps-cases" and "version" must be 1.',
    '- "ref": a short unique id for the case, such as the deck name plus slide number. Never reuse a ref.',
    '- "gallery": REQUIRED. The procedure, e.g. "facelift", "breast-augmentation", "rhinoplasty", or the procedure name in plain words. Use the same wording for every case of the same procedure.',
    '- "views": REQUIRED, 1 to 6 views per case. Each has a "label" (Front, Side, Three-quarter...) and a "before" and an "after" file name. Every view needs both photos.',
    '- Optional text: title, addOn ("also done with"), patient (e.g. "Patient 3", never a real name), age (a number), height, weight, implant, postop (time since surgery). Leave a field out, or "", if the slide does not say. Do not invent values.',
    '- Do not add any other fields.',
    '',
    'PHOTO RULES (important)',
    '- Take the before and after photos from the slide at the highest quality available. Do NOT screenshot the slide.',
    '- Crop every photo to 4:5 portrait (width : height = 4 : 5), for example 1200 x 1500 px. The gallery shows photos in a 4:5 frame, so this is how they will look. Never stretch or squash a photo to reach 4:5. Crop instead.',
    '- Size: about 1200 px wide (never under 800 px wide). Save as JPG, quality about 85, under about 500 KB each.',
    '- Within one view, crop the BEFORE and AFTER the same way: same region, same scale, same distance from the patient, so the comparison is fair.',
    '- Keep the treated area centred with some space around it. Do not cut off the treated area.',
    '- Make sure each photo is upright (rotation applied to the pixels, not just a rotation tag). Remove EXIF/metadata. Remove or crop out anything that identifies the patient other than what the slide intends to show (name tags, paperwork, text overlays).',
    '- File names: lower-case, no spaces, like p03-front-before.jpg and p03-front-after.jpg.',
    '',
    'WHEN YOU ARE DONE',
    'List every photo that could not meet the photo rules (and why), and every slide you skipped or were unsure about. Do not guess.'
  ].join('\n');

  var api = { validate: validate, resolveGallery: resolveGallery, PROMPT: PROMPT, EXAMPLE: EXAMPLE, fkey: fkey, slug: slug, MAX_W: MAX_W };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.NPSCaseImport = api;

  /* ================================================================ screen */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var CSS = '#dImp.ci-page{max-width:none;max-height:none;overflow:visible;padding:0;background:none}#dImp{max-width:780px;max-height:calc(100vh - 40px);overflow:auto}#dImp h3{font:500 18px/1.2 var(--sans);margin:18px 0 6px}#dImp .ci-drop{display:block;margin-top:14px;padding:22px;border:1.5px dashed var(--clay);border-radius:var(--r-lg);background:var(--paper);text-align:center;cursor:pointer;font:600 15px var(--sans)}#dImp .ci-drop small{display:block;font-weight:400;color:var(--muted);margin-top:4px}' +
    '#dImp details{margin-top:14px;border:1px solid var(--line);border-radius:var(--r);padding:10px 14px;background:var(--paper)}#dImp summary{cursor:pointer;font-weight:600}#dImp textarea{width:100%;height:150px;margin-top:10px;font:12px/1.4 ui-monospace,monospace;border:1px solid var(--line);border-radius:var(--r);padding:8px}' +
    '#dImp .ci-sum{margin:12px 0;padding:10px 14px;border-radius:var(--r);background:var(--paper);font-weight:600}#dImp .ci-opt{display:flex;flex-direction:column;gap:8px;margin:12px 0;padding:12px 14px;border:1px solid var(--line);border-radius:var(--r)}#dImp .ci-opt label{display:flex;gap:8px;align-items:flex-start}#dImp .ci-opt small{display:block;color:var(--muted);font-weight:400}' +
    '#dImp ul.ci-l{list-style:none;margin:10px 0;padding:0;display:grid;gap:10px}#dImp .ci-c{display:grid;grid-template-columns:auto 1fr;gap:12px;padding:12px;border:1px solid var(--line);border-radius:var(--r);background:#fff}#dImp .ci-c.bad{border-color:#a3321d;background:#fdf3f0}#dImp .ci-c.skip{opacity:.6}' +
    '#dImp .ci-ph{display:flex;gap:6px}#dImp .ci-ph span{display:block;width:62px;aspect-ratio:4/5;overflow:hidden;border-radius:6px;background:var(--sand-2,#eee)}#dImp .ci-ph img{width:100%;height:100%;object-fit:cover;display:block}' +
    '#dImp .ci-m b{display:block}#dImp .ci-m small{color:var(--muted)}#dImp .ci-e{color:#a3321d;font-size:13px;margin:4px 0 0;padding-left:16px}#dImp .ci-w{color:#8a5a00;font-size:13px;margin:4px 0 0;padding-left:16px}#dImp .ci-e li,#dImp .ci-w li{margin:2px 0}#dImp .ci-dup{margin-top:6px;font-size:13px}' +
    '#dImp .ci-bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden;margin:14px 0}#dImp .ci-bar i{display:block;height:100%;width:0;background:var(--clay);transition:width .2s}';

  function init(ctx) {
    if (!document.getElementById('ciCss')) { var s = document.createElement('style'); s.id = 'ciCss'; s.textContent = CSS; document.head.appendChild(s); }
    var page = !!ctx.mount, dlg = page ? ctx.mount : document.createElement('dialog');
    if (page) dlg.classList.add('ci-page'); else { dlg.className = 'dlg'; dlg.setAttribute('aria-labelledby', 'ciT'); document.body.appendChild(dlg); }
    dlg.id = 'dImp';
    var urls = [], st = null;

    function reset() { urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = []; st = null; }
    function close() { if (page) { stepPick(); return; } reset(); if (dlg.open) dlg.close(); }
    if (!page) {
      dlg.addEventListener('click', function (e) { if (e.target === dlg && !(st && st.busy)) close(); });
      dlg.addEventListener('cancel', function (e) { if (st && st.busy) e.preventDefault(); else reset(); });
    }

    function galleries() { var d = ctx.defs(); return d.ids.filter(function (i) { return !d.map[i].deleted; }).map(function (i) { var g = d.map[i], p = ctx.procs[i]; return { id: i, name: g.name, title: p ? p.title : '' }; }); }
    function existingRefs() { var o = {}; ctx.work().added.forEach(function (c) { if (c.importRef) o[c.importRef] = true; }); return o; }

    /* ------------------------------------------------ step 1: choose folder */
    function stepPick(msg) {
      reset();
      dlg.innerHTML = '<h2 id="ciT">Import cases</h2><p class="pv" style="margin:0">Add many before-and-after cases at once from a folder that contains <b>cases.json</b> and the photos it names. Nothing goes public until you press <b>Save changes</b> and then <b>Publish</b>.</p>' +
        (msg ? '<div class="ci-sum" style="color:#a3321d">' + esc(msg) + '</div>' : '') +
        '<label class="ci-drop">Choose the import folder<small>The whole folder: cases.json and all the photos</small><input type="file" id="ciDir" webkitdirectory multiple hidden></label>' +
        '<details><summary>How do I prepare the folder?</summary><p class="pv">Give this to your AI together with the PowerPoint. It explains the file format, how to crop the photos (4:5) and the ideal size.</p>' +
        '<textarea id="ciPrompt" readonly aria-label="Instructions for your AI">' + esc(PROMPT) + '</textarea><div class="pbtn"><button class="ib" type="button" id="ciCopy">Copy instructions</button><button class="ib" type="button" id="ciEx">Download an example cases.json</button><span class="pv" id="ciCopied" style="margin:0"></span></div></details>' +
        (page ? '' : '<div class="pbtn"><button class="btn btn--line btn--sm" id="ciClose" type="button">Close</button></div>');
      if (!page) $('#ciClose', dlg).onclick = close;
      $('#ciCopy', dlg).onclick = function () {
        var t = $('#ciPrompt', dlg), done = function () { $('#ciCopied', dlg).textContent = 'Copied.'; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(PROMPT).then(done, function () { t.select(); document.execCommand('copy'); done(); }); else { t.select(); document.execCommand('copy'); done(); }
      };
      $('#ciEx', dlg).onclick = function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(EXAMPLE, null, 2)], { type: 'application/json' })); a.download = 'cases.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 500); };
      $('#ciDir', dlg).onchange = function (e) { var f = Array.prototype.slice.call(e.target.files || []); if (f.length) load(f); };
    }

    function imgInfo(file) {
      return new Promise(function (res) {
        var u = URL.createObjectURL(file), im = new Image(); urls.push(u);
        im.onload = function () { res({ w: im.naturalWidth, h: im.naturalHeight, url: u, img: im, file: file }); };
        im.onerror = function () { res({ w: 0, h: 0, url: u, file: file }); }; im.src = u;
      });
    }

    function load(list) {
      var jsons = list.filter(function (f) { return fkey(f.webkitRelativePath || f.name) === 'cases.json'; });
      if (!jsons.length) return stepPick('There is no cases.json in that folder. Choose the folder that contains it.');
      jsons.sort(function (a, b) { return (a.webkitRelativePath || '').split('/').length - (b.webkitRelativePath || '').split('/').length; });
      jsons[0].text().then(function (txt) {
        var data; try { data = JSON.parse(txt); } catch (e) { return stepPick('cases.json is not valid JSON (' + e.message + '). Ask your AI to fix it.'); }
        var byKey = {}; list.forEach(function (f) { var k = fkey(f.name); if (k === 'cases.json') return; (byKey[k] = byKey[k] || []).push(f); });
        var need = {}; ((data && data.cases) || []).forEach(function (c) { ((c && c.views) || []).slice(0, MAX_VIEWS).forEach(function (v) { ['before', 'after'].forEach(function (ba) { var n = v && v[ba]; if (typeof n === 'string' && IMG_EXT.test(n)) need[fkey(n)] = 1; }); }); });
        var files = {}, keys = Object.keys(need);
        dlg.innerHTML = '<h2 id="ciT">Import cases</h2><div class="ci-sum">Checking photos…</div>';
        Promise.all(keys.map(function (k) { var arr = byKey[k]; if (!arr) return null; if (arr.length > 1) { files[k] = { ambiguous: true }; return null; } return imgInfo(arr[0]).then(function (i) { files[k] = i; }); })).then(function () {
          var result = validate(data, files, galleries(), existingRefs());
          st = { result: result, files: files, data: data, vis: false, newCats: {}, dupAct: {}, skip: {}, busy: false };
          stepPreview();
        });
      });
    }

    /* ------------------------------------------------ step 2: preview */
    function importable(c) { return !c.errors.length && !st.skip[c.index] && !(c.duplicate && st.dupAct[c.index] === 'skip') && !(c.newGallery && st.newCats[norm(c.newGallery)] === '__skip'); }
    function stepPreview() {
      var r = st.result;
      if (r.fatal.length) { return stepPick(r.fatal.join(' ')); }
      var cats = ctx.catList(), ok = 0, bad = 0, warn = 0;
      r.cases.forEach(function (c) { if (c.duplicate && !st.dupAct[c.index]) st.dupAct[c.index] = 'skip'; if (c.errors.length) bad++; else { if (importable(c)) ok++; if (c.warnings.length) warn++; } });
      var h = '<h2 id="ciT">Import cases: preview</h2><div class="ci-sum">' + r.cases.length + ' case' + (r.cases.length === 1 ? '' : 's') + ' found · <span style="color:#1d6b3a">' + ok + ' ready to import</span>' + (bad ? ' · <span style="color:#a3321d">' + bad + ' with problems (will be skipped)</span>' : '') + (warn ? ' · <span style="color:#8a5a00">' + warn + ' with warnings</span>' : '') + '</div>';
      if (r.newGalleries.length) {
        h += '<h3>New galleries</h3><p class="pv" style="margin:0 0 6px">These names did not match an existing gallery.</p>' + r.newGalleries.map(function (n) {
          var k = norm(n), cur = st.newCats[k] || cats[0].key;
          return '<div class="ci-opt" style="flex-direction:row;align-items:center;flex-wrap:wrap"><b style="flex:1;min-width:140px">“' + esc(n) + '”</b><select data-ng="' + esc(k) + '">' + cats.map(function (c) { return '<option value="' + esc(c.key) + '"' + (c.key === cur ? ' selected' : '') + '>Create in ' + esc(c.name) + '</option>'; }).join('') + '<option value="__skip"' + (cur === '__skip' ? ' selected' : '') + '>Don’t import these cases</option></select></div>';
        }).join('');
      }
      h += '<div class="ci-opt" role="radiogroup" aria-label="After importing"><b>After importing, the new cases are…</b>' +
        '<label><input type="radio" name="ciVis" value="0"' + (!st.vis ? ' checked' : '') + '> <span>Hidden, marked “To check” (recommended)<small>You review them in the gallery and switch each one on.</small></span></label>' +
        '<label><input type="radio" name="ciVis" value="1"' + (st.vis ? ' checked' : '') + '> <span>Visible and marked checked<small>They show in the gallery as soon as you press Save changes, then Publish.</small></span></label></div>';
      h += '<ul class="ci-l">' + r.cases.map(function (c) {
        var v0 = c.views[0], a = v0 && st.files[fkey(v0.before || '')], b = v0 && st.files[fkey(v0.after || '')], f = c.fields;
        var meta = [c.galleryName || (c.newGallery ? c.newGallery + ' (new)' : ''), f.age ? f.age + ' yrs' : '', f.postop || '', c.views.length + ' view' + (c.views.length === 1 ? '' : 's')].filter(Boolean).join(' · ');
        return '<li class="ci-c' + (c.errors.length ? ' bad' : '') + (!c.errors.length && !importable(c) ? ' skip' : '') + '"><div class="ci-ph">' +
          [a, b].map(function (x) { return '<span>' + (x && x.url ? '<img alt="" src="' + x.url + '">' : '') + '</span>'; }).join('') + '</div><div class="ci-m"><b>' + esc(f.patient || c.ref) + ' · ' + esc(f.title || c.galleryName || c.galleryInput || '') + '</b><small>' + esc(meta) + ' · ref: ' + esc(c.ref) + '</small>' +
          (c.errors.length ? '<ul class="ci-e">' + c.errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' : '') +
          (c.warnings.length ? '<ul class="ci-w">' + c.warnings.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' : '') +
          (c.duplicate && !c.errors.length ? '<div class="ci-dup">Already imported. <select data-dup="' + c.index + '"><option value="skip"' + (st.dupAct[c.index] === 'skip' ? ' selected' : '') + '>Skip it</option><option value="replace"' + (st.dupAct[c.index] === 'replace' ? ' selected' : '') + '>Replace it with this version</option></select></div>' : '') +
          '</div></li>';
      }).join('') + '</ul>';
      h += '<div class="pbtn"><button class="btn btn--ink btn--sm" id="ciGo" type="button"' + (ok ? '' : ' disabled') + '>Import ' + ok + ' case' + (ok === 1 ? '' : 's') + '</button><button class="btn btn--line btn--sm" id="ciBack" type="button">Choose another folder</button><button class="btn btn--line btn--sm" id="ciX" type="button">Cancel</button></div>';
      var y = dlg.scrollTop; dlg.innerHTML = h; dlg.scrollTop = y;
      $('#ciBack', dlg).onclick = function () { stepPick(); }; $('#ciX', dlg).onclick = close; $('#ciGo', dlg).onclick = run;
      Array.prototype.forEach.call(dlg.querySelectorAll('input[name=ciVis]'), function (i) { i.onchange = function () { st.vis = i.value === '1'; }; });
      Array.prototype.forEach.call(dlg.querySelectorAll('[data-ng]'), function (s) { s.onchange = function () { st.newCats[s.getAttribute('data-ng')] = s.value; stepPreview(); }; });
      Array.prototype.forEach.call(dlg.querySelectorAll('[data-dup]'), function (s) { s.onchange = function () { st.dupAct[s.getAttribute('data-dup')] = s.value; stepPreview(); }; });
    }

    /* ------------------------------------------------ step 3: import */
    function prepare(info) {   // shrink (never crop) and upload; resolves {src,w,h}
      return new Promise(function (resolve, reject) {
        var k = Math.min(1, MAX_W / info.w), w = Math.round(info.w * k), h = Math.round(info.h * k), cv = document.createElement('canvas');
        cv.width = w; cv.height = h; cv.getContext('2d').drawImage(info.img, 0, 0, w, h);
        cv.toBlob(function (bl) {
          if (!bl) return reject(new Error('Could not prepare ' + info.file.name));
          if (root.NPSSYNC) fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: bl }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'Upload failed'); resolve({ src: j.url, w: w, h: h }); }).catch(reject);
          else resolve({ src: cv.toDataURL('image/jpeg', .85), w: w, h: h });
        }, 'image/jpeg', .85);
      });
    }

    function run() {
      var cases = st.result.cases.filter(importable); if (!cases.length) return;
      st.busy = true;
      var total = 0, done = 0, cache = {}, work = ctx.work(), created = {}, made = [], replaced = 0, failed = [];
      cases.forEach(function (c) { c.views.forEach(function () { total += 2; }); });
      function progress() { var b = $('#ciBar', dlg); if (b) b.style.width = Math.round(done / total * 100) + '%'; var t = $('#ciPct', dlg); if (t) t.textContent = 'Uploading photo ' + Math.min(done + 1, total) + ' of ' + total + '…'; }
      dlg.innerHTML = '<h2 id="ciT">Importing…</h2><div class="ci-bar"><i id="ciBar"></i></div><p class="pv" id="ciPct" style="margin:0"></p><p class="pv">Please keep this window open.</p>';
      progress();
      function photo(name) {
        var k = fkey(name); if (cache[k]) return cache[k];
        return (cache[k] = prepare(st.files[k]).then(function (r) { done++; progress(); return r; }));
      }
      function galleryFor(c) {
        if (c.galleryId) return c.galleryId;
        var k = norm(c.newGallery); if (created[k]) return created[k];
        var id = 'g-' + slug(c.newGallery) + '-' + Date.now().toString(36); work.custom.push({ id: id, name: c.newGallery, cat: st.newCats[k] || ctx.catList()[0].key }); created[k] = id; return id;
      }
      var chain = Promise.resolve();
      cases.forEach(function (c) {
        chain = chain.then(function () {
          var gid = galleryFor(c), gname = c.galleryName || c.newGallery, oldIdx = -1;
          if (c.duplicate) work.added.forEach(function (x, i) { if (x.importRef === c.ref) oldIdx = i; });
          var id = oldIdx > -1 ? work.added[oldIdx].id : 'imp-' + (slug(c.ref).slice(0, 40) || 'case') + '-' + Date.now().toString(36);
          var views = [], vp = Promise.resolve();
          c.views.forEach(function (v, vi) {
            vp = vp.then(function () { return photo(v.before); }).then(function (b) { return photo(v.after).then(function (a) { return [b, a]; }); }).then(function (pair) {
              function ph(r, ba) { return { image: id + '-v' + vi + '-' + ba, src: r.src, w: r.w, h: r.h, alt: (ba === 'before' ? 'Before' : 'After') + ': ' + gname + (c.fields.patient ? ' ' + c.fields.patient : ' patient') + ', ' + v.label + ' view', fx: 50, fy: 50, zoom: 1 }; }
              views.push({ label: v.label, before: ph(pair[0], 'before'), after: ph(pair[1], 'after') });
            });
          });
          return vp.then(function () {
            var rec = { id: id, added: true, importRef: c.ref, procedures: [gid], primary: gid, title: c.fields.title || gname, patient: c.fields.patient || '', visible: st.vis, checked: st.vis, show: { age: true, height: true, weight: true, implant: true, postop: true }, views: views };
            ['addOn', 'age', 'height', 'weight', 'implant', 'postop'].forEach(function (f) { if (c.fields[f] != null && c.fields[f] !== '') rec[f] = c.fields[f]; });
            if (oldIdx > -1) { var o = work.added[oldIdx]; rec.order = o.order; if (o.gorder) rec.gorder = o.gorder; if (o.deleted) rec.deleted = false; work.added[oldIdx] = rec; replaced++; }
            else { rec.order = ctx.nextOrder(gid); work.added.push(rec); }
            ctx.recompute(); made.push({ c: c, gid: gid });
          });
        }).catch(function (e) { failed.push(c.ref + ': ' + (e && e.message || 'failed')); });
      });
      chain.then(function () {
        st.busy = false; ctx.mark(); ctx.done(made.length ? made[0].gid : null);
        var n = made.length;
        dlg.innerHTML = '<h2 id="ciT">' + (n ? 'Import finished' : 'Nothing was imported') + '</h2>' +
          (n ? '<div class="ci-sum" style="color:#1d6b3a">' + n + ' case' + (n === 1 ? '' : 's') + ' imported' + (replaced ? ' (' + replaced + ' replaced)' : '') + (st.vis ? ', visible.' : ', hidden and marked “To check”.') + '</div><p class="pv"><b>Next:</b> press <b>Save changes</b> at the bottom of the page' + (st.vis ? '' : ', review each case and switch it on') + ', then <b>Publish</b> when you are happy.</p>' : '') +
          (failed.length ? '<div class="ci-sum" style="color:#a3321d">Could not import: ' + esc(failed.join('; ')) + '</div>' : '') +
          '<div class="pbtn"><button class="btn btn--ink btn--sm" id="ciOk" type="button">Done</button></div>';
        $('#ciOk', dlg).onclick = close;
      });
    }

    return { open: function () { stepPick(); if (!page && !dlg.open) dlg.showModal(); } };
  }
  root.NPSCaseImport.init = init;
})(typeof window !== 'undefined' ? window : globalThis);
