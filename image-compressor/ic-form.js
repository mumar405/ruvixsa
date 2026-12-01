/* Ruvixsa — form photo + signature kit. Needs ic-util.js and ic-ui.js. */
(function () {
'use strict';
var U = window.__icUtil, $ = function (id) { return document.getElementById(id); };
if (!U || !$('fpPhotoDrop')) return;
var KITS = {
  exam:     { p: { w: 413, h: 531, kb: 50 }, s: { w: 300, h: 80, kb: 20 }, mm: [35, 45] },
  passport: { p: { w: 413, h: 531, kb: 100 }, s: { w: 320, h: 90, kb: 30 }, mm: [35, 45] },
  visa:     { p: { w: 413, h: 531, kb: 100 }, s: { w: 320, h: 90, kb: 30 }, mm: [35, 45] },
  tiny:     { p: { w: 300, h: 400, kb: 20 }, s: { w: 250, h: 70, kb: 10 }, mm: [25, 35] },
  web:      { p: { w: 800, h: 800, kb: 200 }, s: { w: 400, h: 120, kb: 50 }, mm: [68, 68] },
  custom:   null
};
function slot(key, ids) {
  return {
    key: key, img: null, url: null, outUrl: null, res: null, name: '',
    drop: $(ids.drop), file: $(ids.file), view: $(ids.view), pic: $(ids.pic), ph: $(ids.ph),
    zoom: $(ids.zoom), meta: $(ids.meta), w: $(ids.w), h: $(ids.h), kb: $(ids.kb), fmt: $(ids.fmt),
    out: $(ids.out), dl: $(ids.dl), re: $(ids.re), clr: $(ids.clr), tag: $(ids.tag)
  };
}
var slots = {
  photo: slot('photo', { drop: 'fpPhotoDrop', file: 'fpPhotoFile', view: 'fpPhotoView', pic: 'fpPhotoImg', ph: 'fpPhotoPh', zoom: 'fpPhotoZoom', meta: 'fpPhotoMeta', w: 'fpPW', h: 'fpPH', kb: 'fpPK', fmt: 'fpPF', out: 'fpPhotoRes', dl: 'fpPhotoDl', re: 'fpPhotoRe', clr: 'fpPhotoClr', tag: 'fpPhotoTag' }),
  sig:   slot('sig',   { drop: 'fpSigDrop',   file: 'fpSigFile',   view: 'fpSigView',   pic: 'fpSigImg',   ph: 'fpSigPh',   zoom: 'fpSigZoom',   meta: 'fpSigMeta',   w: 'fpSW', h: 'fpSH', kb: 'fpSK', fmt: 'fpSF', out: 'fpSigRes',   dl: 'fpSigDl',   re: 'fpSigRe',   clr: 'fpSigClr',   tag: 'fpSigTag' })
};
var kit = 'exam', running = false, pending = false, timer = null;
function num(el, d) { var v = parseInt(el.value, 10); return isFinite(v) && v > 0 ? v : d; }
function say(h, k) { var o = $('fpOut'); o.className = 'fp-out ' + (k || 'mid'); o.innerHTML = h; }
function hush() { $('fpOut').className = 'fp-out'; $('fpOut').innerHTML = ''; }
function prefix() { return ($('fpName').value || 'application').replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '') || 'application'; }
function tags() {
  slots.photo.tag.textContent = num(slots.photo.w, 413) + ' \u00d7 ' + num(slots.photo.h, 531) + ' px';
  slots.sig.tag.textContent = num(slots.sig.w, 300) + ' \u00d7 ' + num(slots.sig.h, 80) + ' px';
}
function showFrame(s, text) {
  s.view.classList.add('on');
  s.drop.style.display = 'none';
  if (text) { s.ph.textContent = text; s.ph.hidden = false; s.pic.hidden = true; s.pic.removeAttribute('src'); s.zoom.style.display = 'none'; }
}
function showPicture(s, url) {
  s.view.classList.add('on');
  s.drop.style.display = 'none';
  s.ph.hidden = true;
  s.pic.hidden = false;
  s.pic.src = url;
  s.zoom.style.display = 'block';
}
function clearSlot(s) {
  if (s.url) URL.revokeObjectURL(s.url);
  if (s.outUrl) URL.revokeObjectURL(s.outUrl);
  s.img = null; s.url = null; s.outUrl = null; s.res = null; s.file.value = '';
  s.view.classList.remove('on');
  s.pic.removeAttribute('src'); s.pic.hidden = false; s.ph.hidden = false;
  s.drop.style.display = '';
  s.out.className = 'fp-res';
  s.out.textContent = s.key === 'photo' ? 'No photo yet.' : 'No signature yet.';
  s.meta.textContent = '—';
  s.dl.disabled = true; s.re.disabled = true; s.clr.disabled = true;
  $('fpZip').disabled = true;
}
function applyKit(k) {
  kit = k;
  Array.prototype.forEach.call(document.querySelectorAll('.fp-kit'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-kit') === k)); });
  var d = KITS[k]; if (!d) { tags(); return; }
  slots.photo.w.value = d.p.w; slots.photo.h.value = d.p.h; slots.photo.kb.value = d.p.kb;
  slots.sig.w.value = d.s.w; slots.sig.h.value = d.s.h; slots.sig.kb.value = d.s.kb;
  $('fpMmW').value = d.mm[0]; $('fpMmH').value = d.mm[1];
  tags(); queue();
}
Array.prototype.forEach.call(document.querySelectorAll('.fp-kit'), function (b) { b.addEventListener('click', function () { applyKit(b.getAttribute('data-kit')); }); });
function mmToPx() {
  if (!$('fpMmSync').checked) return;
  var dpi = Number($('fpDpi').value) || 300;
  var w = Math.round((parseFloat($('fpMmW').value) || 35) / 25.4 * dpi);
  var h = Math.round((parseFloat($('fpMmH').value) || 45) / 25.4 * dpi);
  slots.photo.w.value = Math.max(16, Math.min(4000, w));
  slots.photo.h.value = Math.max(16, Math.min(4000, h));
  tags();
}
['fpDpi', 'fpMmW', 'fpMmH'].forEach(function (id) { $(id).addEventListener('input', function () { mmToPx(); queue(); }); $(id).addEventListener('change', function () { mmToPx(); queue(); }); });
$('fpMmSync').addEventListener('change', function () { mmToPx(); queue(); });
function markCustom() {
  var d = KITS[kit]; if (!d) return;
  var same = num(slots.photo.w, 0) === d.p.w && num(slots.photo.h, 0) === d.p.h && num(slots.photo.kb, 0) === d.p.kb && num(slots.sig.w, 0) === d.s.w && num(slots.sig.h, 0) === d.s.h && num(slots.sig.kb, 0) === d.s.kb;
  if (!same) { kit = 'custom'; Array.prototype.forEach.call(document.querySelectorAll('.fp-kit'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-kit') === 'custom')); }); }
}
function take(s, file) {
  if (!file.type || file.type.indexOf('image/') !== 0) { s.out.className = 'fp-res no'; s.out.textContent = 'Please choose an image file.'; return; }
  if (file.size > 10 * 1024 * 1024) { s.out.className = 'fp-res no'; s.out.textContent = 'That file is larger than 10 MB.'; return; }
  if (s.url) URL.revokeObjectURL(s.url);
  if (s.outUrl) { URL.revokeObjectURL(s.outUrl); s.outUrl = null; }
  s.res = null;
  s.url = URL.createObjectURL(file); s.name = file.name || s.key;
  showFrame(s, 'Reading the file…');
  s.meta.textContent = U.fmtSize(file.size) + ' uploaded';
  var im = new Image();
  im.onload = function () {
    s.img = im;
    s.clr.disabled = false; s.re.disabled = false;
    s.out.className = 'fp-res';
    s.out.textContent = 'Loaded ' + im.naturalWidth + '\u00d7' + im.naturalHeight + ' px. Preparing\u2026';
    showFrame(s, 'Preparing…');
    run();
  };
  im.onerror = function () {
    s.img = null;
    showFrame(s, 'This image could not be opened. Try a JPG or PNG.');
    s.out.className = 'fp-res no'; s.out.textContent = 'That image could not be opened.';
  };
  im.src = s.url;
}
function bind(s) {
  ['dragover', 'dragenter'].forEach(function (ev) { s.drop.addEventListener(ev, function (e) { e.preventDefault(); s.drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { s.drop.addEventListener(ev, function (e) { e.preventDefault(); s.drop.classList.remove('over'); }); });
  s.drop.addEventListener('drop', function (e) { if (e.dataTransfer.files && e.dataTransfer.files[0]) take(s, e.dataTransfer.files[0]); });
  s.file.addEventListener('change', function (e) { if (e.target.files && e.target.files[0]) take(s, e.target.files[0]); });
  s.clr.addEventListener('click', function () { clearSlot(s); hush(); });
  s.re.addEventListener('click', function () { if (s.img) run(); });
  s.dl.addEventListener('click', function () {
    if (!s.res) return;
    var ext = s.res.type === 'image/jpeg' ? 'jpg' : s.res.type.replace('image/', '');
    U.saveBlob(s.res.blob, prefix() + '-' + (s.key === 'photo' ? 'photo' : 'signature') + '.' + ext);
    window.__toast('Downloaded ' + (s.key === 'photo' ? 'photograph' : 'signature') + '.');
  });
  s.zoom.addEventListener('click', function () {
    if (!s.res) return;
    var ext = s.res.type === 'image/jpeg' ? 'jpg' : s.res.type.replace('image/', '');
    window.__preview.open({
      title: (s.key === 'photo' ? 'Photograph' : 'Signature') + ' — ' + s.name,
      beforeUrl: s.url, beforeMeta: s.img ? (s.img.naturalWidth + '\u00d7' + s.img.naturalHeight) : '—',
      afterUrl: s.outUrl, afterMeta: s.res.w + '\u00d7' + s.res.h + ' · ' + U.fmtSize(s.res.blob.size),
      blob: s.res.blob, filename: prefix() + '-' + (s.key === 'photo' ? 'photo' : 'signature') + '.' + ext
    });
  });
  [s.w, s.h, s.kb, s.fmt].forEach(function (el) {
    el.addEventListener('input', function () { tags(); markCustom(); queue(); });
    el.addEventListener('change', function () { tags(); markCustom(); queue(); });
  });
}
bind(slots.photo); bind(slots.sig);
['fpFit', 'fpBg', 'fpQmin', 'fpShrink'].forEach(function (id) { $(id).addEventListener('change', queue); $(id).addEventListener('input', queue); });
$('fpAuto').addEventListener('change', function () { if (this.checked) queue(); });
function queue() { if (!$('fpAuto').checked) return; clearTimeout(timer); timer = setTimeout(run, 400); }
async function runOne(s) {
  if (!s.img) return null;
  var w = Math.max(16, Math.min(4000, num(s.w, 413))), h = Math.max(16, Math.min(4000, num(s.h, 531)));
  var bytes = Math.max(2, num(s.kb, 50)) * 1024, fmt = s.fmt.value;
  if (fmt === 'image/webp' && !U.CAN_WEBP) fmt = 'image/jpeg';
  showFrame(s, 'Preparing…');
  var alpha = U.hasAlpha(s.img), r;
  try {
    r = await U.solve(s.img, w, h, bytes, fmt, {
      mode: $('fpFit').value, bg: $('fpBg').value, qMin: Number($('fpQmin').value),
      allowResize: $('fpShrink').value === 'shrink', minW: Math.max(16, Math.round(w * 0.5)),
      keepAlpha: alpha && fmt !== 'image/jpeg', cap: 34
    });
  } catch (e) { r = null; }
  if (!r || !r.result || !r.result.blob) {
    showFrame(s, 'This browser could not encode the image. Try JPG.');
    s.out.className = 'fp-res no'; s.out.textContent = 'Encoding failed. Switch this slot to JPG and press Re-apply.';
    s.meta.textContent = 'failed'; s.dl.disabled = true; s.res = null;
    if (s.outUrl) { URL.revokeObjectURL(s.outUrl); s.outUrl = null; }
    return null;
  }
  s.res = r.result;
  if (s.outUrl) URL.revokeObjectURL(s.outUrl);
  s.outUrl = URL.createObjectURL(r.result.blob);
  showPicture(s, s.outUrl);
  s.dl.disabled = false; s.re.disabled = false;
  var kb = (r.result.blob.size / 1024).toFixed(1), limit = (bytes / 1024).toFixed(0);
  s.meta.textContent = r.result.w + '\u00d7' + r.result.h + ' · ' + kb + ' KB · ' + U.label(r.result.type);
  if (r.ok) { s.out.className = 'fp-res ok'; s.out.innerHTML = '<b>' + kb + ' KB</b> / ' + limit + ' KB limit \u00b7 ' + r.result.w + '\u00d7' + r.result.h + ' px \u00b7 ' + U.label(r.result.type) + (r.result.q ? ' \u00b7 q' + Math.round(r.result.q * 100) : ''); }
  else { s.out.className = 'fp-res mid'; s.out.innerHTML = '<b>' + kb + ' KB</b> \u2014 over the ' + limit + ' KB limit at ' + r.result.w + '\u00d7' + r.result.h + ' px. Lower the minimum quality, or allow smaller pixels.'; }
  return r;
}
async function run() {
  if (running) { pending = true; return; }
  if (!slots.photo.img && !slots.sig.img) { hush(); return; }
  running = true; $('fpRun').disabled = true; $('fpRun').textContent = 'Preparing\u2026'; hush();
  var a = await runOne(slots.photo), b = await runOne(slots.sig);
  running = false; $('fpRun').disabled = false; $('fpRun').textContent = 'Prepare both files';
  var ready = (a && a.result) || (b && b.result);
  $('fpZip').disabled = !ready;
  if (ready) {
    var both = slots.photo.img && slots.sig.img;
    var allOk = (!slots.photo.img || (a && a.ok)) && (!slots.sig.img || (b && b.ok));
    if (allOk && both) say('<b>Both files are ready and shown above.</b> Each one is inside its own KB ceiling at the exact pixel size you set. Press View large to compare against your upload, then download separately or take the ZIP. Confirm the numbers against your form before uploading.', 'ok');
    else if (allOk) say('<b>Ready.</b> The file you loaded is inside its limit and shown above. Add the ' + (slots.photo.img ? 'signature' : 'photograph') + ' to complete the pair.', 'ok');
    else say('<b>At least one file is over its limit.</b> The exact dimensions were kept because that is what the form asks for. Lower the minimum quality, switch that slot to JPG or WEBP, or allow smaller pixels.', 'mid');
  }
  if (pending) { pending = false; run(); }
}
$('fpRun').addEventListener('click', run);
$('fpReset').addEventListener('click', function () {
  clearSlot(slots.photo); clearSlot(slots.sig);
  $('fpFit').value = 'crop'; $('fpDpi').value = '300'; $('fpBg').value = '#ffffff';
  $('fpQmin').value = '35'; $('fpShrink').value = 'keep'; $('fpName').value = 'application';
  $('fpMmSync').checked = true; $('fpAuto').checked = true;
  applyKit('exam'); hush(); window.__toast('Form kit reset.');
});
$('fpZip').addEventListener('click', async function () {
  var files = [], p = prefix(), keys = ['photo', 'sig'];
  for (var i = 0; i < keys.length; i++) {
    var s = slots[keys[i]];
    if (!s.res) continue;
    var buf = new Uint8Array(await s.res.blob.arrayBuffer());
    var ext = s.res.type === 'image/jpeg' ? 'jpg' : s.res.type.replace('image/', '');
    files.push({ name: p + '-' + (s.key === 'photo' ? 'photo' : 'signature') + '.' + ext, data: buf });
  }
  if (!files.length) return;
  U.saveBlob(U.zipBlob(files), p + '-form-files.zip');
  window.__toast('ZIP with ' + files.length + ' file' + (files.length > 1 ? 's' : '') + ' downloaded.');
});
tags();
})();