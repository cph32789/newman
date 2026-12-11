/* Admin pages only: show procedures under the names the practice gave them in Admin > Procedures
   (renamed, re-categorised, or added by the practice). The public site does this in overrides.js;
   Admin pages load the original data, so without this they would still say "Botox" after it was
   renamed "Neuromodulators". Names and categories only: nothing is hidden or removed here. */
(function () {
  'use strict';
  var NPS = window.NPS; if (!NPS || !NPS.procedures) return;
  var ed; try { ed = JSON.parse(localStorage.getItem('nps.procEdits') || 'null') || {}; } catch (e) { ed = {}; }
  var P = NPS.procedures, byId = {}; P.forEach(function (p) { byId[p.id] = p; });
  Object.keys(ed).forEach(function (id) {
    var e = ed[id] || {}, p = byId[id];
    if (!p) { if (e.custom && !e.deleted) { p = { id: id, title: e.title || id, cat: e.cat || 'Face', kind: e.kind || 'non-surgical', img: e.img || 'f-glow', aka: [], concerns: [], blurb: '', detail: '', related: [], pri: 9 }; P.push(p); byId[id] = p; } return; }
    if (e.title) p.title = e.title;
    if (e.cat) p.cat = e.cat;
  });
})();
