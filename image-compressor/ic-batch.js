/* Ruvixsa — batch compress + ZIP. Needs ic-util.js and ic-ui.js. */
(function () {
'use strict';
var U = window.__icUtil, $ = function (id) { return document.getElementById(id); };
if (!U || !$('btDrop')) return;
var drop = $('btDrop'), fileIn = $('btFile'), listEl = $('btList'), emptyEl = $('btEmpty');
var items = [], seq = 0, running = false, stopFlag = false;
var MAXF = 30, MAXB = 10 * 1024 * 1024;
function say(h, k) { var o = $('btOut'); o.className = 'bt-out ' + (k || 'mid'); o.innerHTML = h; }
function hush() { $('btOut').className = 'bt-out'; $('btOut').innerHTML = ''; }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function baseName(n) { return (n || 'image').replace(/\.[^.]+$/, '').replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '') || 'image'; }
function extOf(t) { return t === 'image/jpeg' ? 'jpg' : String(t).replace('image/', ''); }
function addFiles(fl) {
  var arr = Array.prototype.slice.call(fl), added = 0, rejected = [];
  arr.forEach(function (f) {
    if (items.length >= MAXF) { rejected.push(f.name + ' (list full)'); return; }
    var t = (f.type || '').toLowerCase();
    if (t === 'image/jpg') t = 'image/jpeg';
    if (['image/jpeg', 'image/png', 'image/webp'].indexOf(t) < 0 && !/\.(jpe?g|png|webp)$/i.test(f.name || '')) { rejected.push(f.name + ' (not JPG/PNG/WEBP)'); return; }
    if (f.size > MAXB) { rejected.push(f.name + ' (over 10 MB)'); return; }
    items.push({ id: 'b' + (++seq), name: f.name || ('image-' + seq), url: URL.createObjectURL(f), origType: t || 'image/jpeg', size: f.size, state: 'wait', res: null, outUrl: null, msg: '', w: 0, h: 0 });
    added++;
  });
  render(); totals();
  if (added) window.__toast(added + ' file' + (added > 1 ? 's' : '') + ' queued.');
  if (rejected.length) say('<b>' + rejected.length + ' file' + (rejected.length > 1 ? 's' : '') + ' skipped:</b> ' + esc(rejected.slice(0, 4).join(', ')) + (rejected.length > 4 ? ' and ' + (rejected.length - 4) + ' more.' : '.'), 'mid');
  else hush();
}
['dragover', 'dragenter'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
drop.addEventListener('drop', function (e) { if (e.dataTransfer.files && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
fileIn.addEventListener('change', function (e) { var f = e.target.files; if (f && f.length) addFiles(f); e.target.value = ''; });
function view() {
  var q = $('btSearch').value.trim().toLowerCase(), f = $('btFilter').value, s = $('btSort').value;
  var arr = items.filter(function (it) {
    if (q && it.name.toLowerCase().indexOf(q) < 0) return false;
    if (f === 'done') return it.state === 'done';
    if (f === 'miss') return it.state === 'miss' || it.state === 'fail';
    if (f === 'wait') return it.state === 'wait' || it.state === 'busy';
    return true;
  });
  if (s === 'name') arr.sort(function (a, b) { return a.name.localeCompare(b.name); });
  else if (s === 'big') arr.sort(function (a, b) { var sa = a.res ? (a.size - a.res.blob.size) / a.size : -1, sb = b.res ? (b.size - b.res.blob.size) / b.size : -1; return sb - sa; });
  else if (s === 'miss') arr.sort(function (a, b) { var r = { miss: 0, fail: 0, busy: 1, wait: 2, done: 3 }; return r[a.state] - r[b.state]; });
  return arr;
}
function render() {
  var v = view();
  listEl.innerHTML = '';
  emptyEl.style.display = (items.length && v.length) ? 'none' : 'block';
  emptyEl.textContent = items.length ? 'No row matches that filter.' : 'Nothing queued yet. Drop a few images above and they will appear here with live before-and-after thumbnails.';
  v.forEach(function (it) {
    var li = document.createElement('li');
    li.className = 'bt-item ' + (it.state === 'done' ? 'done' : (it.state === 'miss' || it.state === 'fail') ? 'fail' : it.state === 'busy' ? 'busy' : '');
    var afterThumb = it.outUrl
      ? '<img class="bt-th" src="' + it.outUrl + '" alt="Compressed result">'
      : '<span class="bt-th pending">' + (it.state === 'busy' ? 'working' : it.state === 'fail' ? 'failed' : 'waiting') + '</span>';
    var right = '<div class="bt-sz">' + U.fmtSize(it.size) + '<span>original</span></div>';
    if (it.res) {
      var d = it.size - it.res.blob.size, p = it.size ? Math.abs(d) / it.size * 100 : 0;
      right = '<div class="bt-sz"><b>' + U.fmtSize(it.res.blob.size) + '</b><span class="' + (d >= 0 ? 'sv' : 'gr') + '">' + (d >= 0 ? '\u2212' : '+') + p.toFixed(0) + '%</span></div>';
    } else if (it.state === 'busy') right = '<div class="bt-sz"><b>working\u2026</b></div>';
    else if (it.state === 'fail') right = '<div class="bt-sz"><b>failed</b></div>';
    var status = it.state === 'done' ? (it.res.w + '\u00d7' + it.res.h + ' \u00b7 ' + U.label(it.res.type) + (it.res.q ? ' \u00b7 q' + Math.round(it.res.q * 100) : '')) : it.state === 'miss' ? ('over limit \u00b7 ' + (it.res ? U.fmtSize(it.res.blob.size) : '')) : it.state === 'fail' ? (it.msg || 'could not read') : it.state === 'busy' ? 'compressing' : (it.w ? it.w + '\u00d7' + it.h + ' px' : 'waiting');
    li.innerHTML =
      '<div class="bt-pair"><img class="bt-th" src="' + it.url + '" alt="Original"><span class="bt-arw">\u2192</span>' + afterThumb + '</div>' +
      '<div class="bt-nm"><b>' + esc(it.name) + '</b><span>' + esc(status) + '</span></div>' + right +
      '<div class="bt-ac">' +
        '<button type="button" class="bt-x vw" title="View before and after">&#9673;</button>' +
        (it.res ? '<a class="bt-x dl" href="' + it.outUrl + '" download="' + esc(baseName(it.name) + '-compressed.' + extOf(it.res.type)) + '" title="Download">&#8595;</a>' : '') +
        '<button type="button" class="bt-x re" title="Run again">&#8635;</button>' +
        '<button type="button" class="bt-x del" title="Remove">&#10005;</button>' +
      '</div>';
    listEl.appendChild(li);
    li.querySelector('.vw').addEventListener('click', function () {
      window.__preview.open({
        title: it.name,
        beforeUrl: it.url, beforeMeta: U.fmtSize(it.size) + (it.w ? ' · ' + it.w + '\u00d7' + it.h : ''),
        afterUrl: it.outUrl, afterMeta: it.res ? (it.res.w + '\u00d7' + it.res.h + ' · ' + U.fmtSize(it.res.blob.size)) : 'not ready',
        blob: it.res ? it.res.blob : null,
        filename: baseName(it.name) + '-compressed.' + (it.res ? extOf(it.res.type) : 'png')
      });
    });
    var dl = li.querySelector('.dl'); if (dl) dl.addEventListener('click', function () { window.__toast('Downloaded ' + it.name + '.'); });
    li.querySelector('.re').addEventListener('click', function () { if (!running) processOne(it).then(function () { render(); totals(); }); });
    li.querySelector('.del').addEventListener('click', function () {
      var idx = items.indexOf(it), copy = it;
      items.splice(idx, 1); render(); totals();
      window.__toast(it.name + ' removed.', function () { items.splice(Math.min(idx, items.length), 0, copy); render(); totals(); });
    });
  });
  var has = items.length > 0;
  $('btRun').disabled = !has || running;
  $('btClear').disabled = !has || running;
  $('btZip').disabled = !items.some(function (i) { return i.res; }) || running;
  $('btRetry').disabled = !items.some(function (i) { return i.state === 'miss' || i.state === 'fail'; }) || running;
  $('btStop').disabled = !running;
}
function totals() {
  var before = 0, after = 0;
  items.forEach(function (i) { before += i.size; after += i.res ? i.res.blob.size : i.size; });
  $('btTFiles').textContent = items.length;
  $('btTBefore').textContent = U.fmtSize(before);
  $('btTAfter').textContent = U.fmtSize(after);
  var pct = before ? (before - after) / before * 100 : 0;
  $('btTSaved').textContent = (pct >= 0 ? '' : '+') + Math.abs(pct).toFixed(0) + '%';
}
async function processOne(it) {
  it.state = 'busy'; render();
  try {
    var img = await U.loadImage(it.url);
    it.w = img.naturalWidth; it.h = img.naturalHeight;
    if (it.w * it.h > 40000000) { it.state = 'fail'; it.msg = 'too many pixels'; return; }
    var alpha = U.hasAlpha(img);
    var maxW = Math.max(16, parseInt($('btMaxW').value, 10) || 1600);
    var w = Math.min(it.w, maxW), h = Math.max(1, Math.round(it.h * w / it.w));
    var mode = $('btMode').value, fmt = $('btFmt').value;
    if (fmt === 'keep') fmt = it.origType;
    if (fmt === 'image/webp' && !U.CAN_WEBP) fmt = 'image/jpeg';
    var keepAlpha = $('btAlpha').checked && alpha;
    var bytes = mode === 'target' ? Math.max(2, parseInt($('btKb').value, 10) || 150) * 1024 : 0;
    if ($('btSkip').checked && bytes && it.size <= bytes && it.w <= maxW && (fmt === it.origType || $('btFmt').value === 'keep')) {
      var orig = await fetch(it.url).then(function (r) { return r.blob(); });
      if (it.outUrl) URL.revokeObjectURL(it.outUrl);
      it.res = { blob: orig, w: it.w, h: it.h, q: null, type: it.origType };
      it.outUrl = URL.createObjectURL(orig); it.state = 'done'; return;
    }
    var r = await U.solve(img, w, h, bytes, fmt, {
      mode: 'pad', bg: '#ffffff', qMin: Number($('btQ').value), fixedQ: Number($('btQ').value) + 35,
      allowResize: $('btResize').checked, minW: Math.max(160, Math.round(w * 0.4)), keepAlpha: keepAlpha,
      origType: it.origType, cap: 30
    });
    if (!r.result || !r.result.blob) { it.state = 'fail'; it.msg = 'encoder returned nothing'; return; }
    if (it.outUrl) URL.revokeObjectURL(it.outUrl);
    it.res = r.result; it.outUrl = URL.createObjectURL(r.result.blob);
    it.state = r.ok || !bytes ? 'done' : 'miss';
  } catch (e) { it.state = 'fail'; it.msg = 'could not read'; }
}
async function runAll(onlyMissed) {
  if (running) return;
  var queue = items.filter(function (i) { return onlyMissed ? (i.state === 'miss' || i.state === 'fail') : true; });
  if (!queue.length) return;
  running = true; stopFlag = false; hush(); render();
  $('btProg').hidden = false; $('btProgBar').style.width = '0%';
  $('btRun').textContent = 'Compressing\u2026';
  var n = 0;
  for (var i = 0; i < queue.length; i++) {
    if (stopFlag) break;
    await processOne(queue[i]); n++;
    $('btProgBar').style.width = Math.round(n / queue.length * 100) + '%';
    render(); totals();
  }
  running = false; $('btRun').textContent = 'Compress all'; $('btStop').disabled = true;
  setTimeout(function () { $('btProg').hidden = true; }, 400);
  var ok = items.filter(function (i) { return i.state === 'done'; }).length;
  var miss = items.filter(function (i) { return i.state === 'miss'; }).length;
  var fail = items.filter(function (i) { return i.state === 'fail'; }).length;
  render(); totals();
  if (stopFlag) say('<b>Stopped.</b> ' + n + ' of ' + queue.length + ' files were processed before you stopped. Everything finished is still downloadable.', 'mid');
  else if (miss || fail) say('<b>' + ok + ' fitted, ' + miss + ' over the limit' + (fail ? ', ' + fail + ' unreadable' : '') + '.</b> Rows that missed kept the best file the rules allowed. Lower the quality floor, allow more resizing, or raise the KB target, then press Retry missed.', 'mid');
  else say('<b>All ' + ok + ' files fitted.</b> Every row shows its result beside the original. Download the ZIP, or take single files from the arrows.', 'ok');
}
$('btRun').addEventListener('click', function () { runAll(false); });
$('btRetry').addEventListener('click', function () { runAll(true); });
$('btStop').addEventListener('click', function () { stopFlag = true; });
$('btClear').addEventListener('click', function () {
  var backup = items.slice();
  items = []; render(); totals(); hush();
  window.__toast('List cleared.', function () { items = backup; render(); totals(); });
});
$('btZip').addEventListener('click', async function () {
  var ready = items.filter(function (i) { return i.res; });
  if (!ready.length) return;
  $('btZip').disabled = true; $('btZip').textContent = 'Building ZIP\u2026';
  var files = [], used = {};
  for (var i = 0; i < ready.length; i++) {
    var it = ready[i], ext = extOf(it.res.type);
    var nm = baseName(it.name) + '-compressed.' + ext, k = 2;
    while (used[nm]) { nm = baseName(it.name) + '-compressed-' + k + '.' + ext; k++; }
    used[nm] = 1;
    files.push({ name: nm, data: new Uint8Array(await it.res.blob.arrayBuffer()) });
  }
  U.saveBlob(U.zipBlob(files), 'ruvixsa-compressed-' + files.length + '-files.zip');
  $('btZip').textContent = 'Download ZIP'; $('btZip').disabled = false;
  window.__toast('ZIP with ' + files.length + ' files downloaded.');
});
['btSearch', 'btSort', 'btFilter'].forEach(function (id) { $(id).addEventListener('input', render); $(id).addEventListener('change', render); });
$('btQ').addEventListener('input', function () { $('btQv').textContent = this.value + '%'; });
$('btMode').addEventListener('change', function () { $('btKb').disabled = this.value !== 'target'; });
$('btQv').textContent = $('btQ').value + '%';
render(); totals();
})();