/* Ruvixsa — single image compressor. Loads first. */
(function () {
'use strict';
function $(id) { return document.getElementById(id); }
if (!$('icDrop')) return;
var MAX_BYTES = 10 * 1024 * 1024, MAX_PIXELS = 40000000, TYPES = {jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp'};
var ALIAS = {'image/jpg': 'image/jpeg', 'image/pjpeg': 'image/jpeg', 'image/x-png': 'image/png', 'image/x-citrix-jpeg': 'image/jpeg'};
var st = {file: null, img: null, srcUrl: null, outUrl: null, format: 'image/jpeg', token: 0, timer: null, name: 'image', type: '', w: 0, h: 0, hasAlpha: false};
var CAN_WEBP = (function () { try { return document.createElement('canvas').toDataURL('image/webp').indexOf('data:image/webp') === 0; } catch (e) { return false; } })();
window.__icCanWebp = CAN_WEBP;
function fmtSize(b) { if (!b) return '0 Bytes'; var u = ['Bytes', 'KB', 'MB', 'GB'], i = Math.min(3, Math.floor(Math.log(b) / Math.log(1024))); return Math.round(b / Math.pow(1024, i) * 100) / 100 + ' ' + u[i]; }
function label(t) { return ({'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WEBP'})[t] || String(t).replace('image/', '').toUpperCase(); }
function showErr(m) { var e = $('icError'); e.textContent = m; e.hidden = false; }
function hideErr() { var e = $('icError'); e.textContent = ''; e.hidden = true; }
function showNote(m) { var n = $('icNote'); if (m) { n.textContent = m; n.hidden = false; } else { n.textContent = ''; n.hidden = true; } }
function kind(file) {
  var t = (file.type || '').toLowerCase();
  if (ALIAS[t]) t = ALIAS[t];
  if (t === 'image/jpeg' || t === 'image/png' || t === 'image/webp') return t;
  if (t && t.indexOf('image/') !== 0 && t !== 'application/octet-stream') return '';
  var m = /\.([a-z0-9]+)$/i.exec(file.name || '');
  return (m && TYPES[m[1].toLowerCase()]) || '';
}
function detectAlpha(img, w, h) {
  try {
    var s = Math.min(1, 420 / Math.max(w, h)), cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, cw, ch);
    var d = cx.getImageData(0, 0, cw, ch).data;
    for (var i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  } catch (e) { return true; }
  return false;
}
function revoke() { if (st.srcUrl) { URL.revokeObjectURL(st.srcUrl); st.srcUrl = null; } if (st.outUrl) { URL.revokeObjectURL(st.outUrl); st.outUrl = null; } }
function load(file) {
  hideErr(); showNote('');
  var type = kind(file);
  if (!type) { showErr('Please choose a JPG, PNG or WEBP image.'); return; }
  if (file.size > MAX_BYTES) { showErr('This image is larger than 10 MB. Please choose a smaller one.'); return; }
  var url = URL.createObjectURL(file);
  var im = new Image();
  im.onload = function () {
    var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
    if (!w || !h) { URL.revokeObjectURL(url); showErr('This image could not be read. Please choose another one.'); return; }
    if (w * h > MAX_PIXELS) { URL.revokeObjectURL(url); showErr('This image is too large to process in the browser (' + w + ' x ' + h + ' px). Please resize it first.'); return; }
    st.token++; revoke();
    st.file = file; st.type = type; st.img = im; st.w = w; st.h = h; st.srcUrl = url;
    st.name = (file.name || 'image').replace(/\.[^.]+$/, '').replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
    st.hasAlpha = (type === 'image/jpeg') ? false : detectAlpha(im, w, h);
    st.format = type;
    var swapped = '';
    if (st.format === 'image/webp' && !CAN_WEBP) { st.format = st.hasAlpha ? 'image/png' : 'image/jpeg'; swapped = 'This browser cannot create WEBP files, so the output starts as ' + label(st.format) + '.'; }
    $('icOrigImg').src = st.srcUrl; $('icOrigSize').textContent = fmtSize(file.size);
    $('icOrigDim').textContent = w + ' x ' + h + ' px'; $('icOrigFmt').textContent = label(type);
    $('icDrop').hidden = true; $('icNext').hidden = true; $('icWork').hidden = false;
    setControls(); if (swapped) showNote(swapped); compress();
  };
  im.onerror = function () { URL.revokeObjectURL(url); showErr('This image could not be read. Please choose another one.'); };
  im.src = url;
}
function targetMode() { return document.body.getAttribute('data-target-mode') === '1'; }
function setControls() {
  var png = st.format === 'image/png', q = $('icQuality');
  q.disabled = png || targetMode();
  Array.prototype.forEach.call(document.querySelectorAll('.ic-fmt'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-format') === st.format ? 'true' : 'false'); });
  $('icQv').textContent = png ? 'not used' : q.value + '%';
}
function later() { clearTimeout(st.timer); st.timer = setTimeout(compress, 200); }
function chosenMax() {
  var custom = parseInt($('icCustomW').value, 10);
  if (custom && custom >= 16) return Math.min(12000, custom);
  return parseInt($('icMax').value, 10) || 0;
}
function publish(blob, real, w, h, notes) {
  hideErr();
  if (st.outUrl) URL.revokeObjectURL(st.outUrl);
  st.outUrl = URL.createObjectURL(blob);
  var ext = real === 'image/jpeg' ? 'jpg' : real.replace('image/', '');
  $('icCompImg').src = st.outUrl; $('icCompSize').textContent = fmtSize(blob.size);
  $('icCompDim').textContent = w + ' x ' + h + ' px'; $('icCompFmt').textContent = label(real);
  showNote(notes.join(' '));
  var diff = st.file.size - blob.size, pct = st.file.size ? Math.abs(diff) / st.file.size * 100 : 0, big = $('icSavings'), sub = $('icSavingsSub');
  if (diff > 0) { big.textContent = pct.toFixed(1) + '% smaller'; big.className = 'big good'; sub.textContent = 'Saved ' + fmtSize(diff) + ' (' + fmtSize(st.file.size) + ' to ' + fmtSize(blob.size) + ')'; }
  else if (diff < 0) { big.textContent = pct.toFixed(1) + '% larger'; big.className = 'big warn'; sub.textContent = 'Try JPG or WEBP, a lower quality or a smaller width.'; }
  else { big.textContent = 'Same size'; big.className = 'big'; sub.textContent = 'Try a lower quality or a smaller width.'; }
  var a = $('icDownload'); a.href = st.outUrl; a.setAttribute('download', st.name + '-compressed.' + ext); a.setAttribute('aria-disabled', 'false');
}
function compress() {
  if (!st.img || targetMode()) return;
  var my = ++st.token, maxW = chosenMax(), w = st.w, h = st.h;
  if (maxW && w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  var cx = c.getContext('2d');
  if (st.format === 'image/jpeg') { cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, w, h); }
  cx.imageSmoothingQuality = 'high'; cx.drawImage(st.img, 0, 0, w, h);
  var q = Number($('icQuality').value) / 100, requested = st.format;
  function baseNotes(real) {
    var parts = [];
    if (real !== requested) parts.push('This browser cannot create ' + label(requested) + ' files, so a ' + label(real) + ' file was made instead.');
    if (real === 'image/jpeg' && st.hasAlpha) parts.push('This image has transparent areas and JPG cannot keep them, so they became white. Choose PNG or WEBP to keep transparency.');
    if (requested === 'image/png') parts.push('PNG is lossless, so the quality slider is not used. Choose JPG or WEBP, or Target size, for a smaller file.');
    return parts;
  }
  try {
    c.toBlob(function (blob) {
      if (my !== st.token) return;
      if (!blob) { showErr('Compression failed. The image may be too large for this browser. Try a smaller width.'); return; }
      var real = blob.type || requested;
      if (real !== requested && requested === 'image/webp') {
        c.toBlob(function (b2) {
          if (my !== st.token) return;
          if (b2 && b2.type === 'image/jpeg' && b2.size < blob.size) {
            var n = baseNotes('image/jpeg');
            n.unshift('This browser cannot create WEBP, and its PNG fallback was larger than a JPG, so a JPG was made instead.');
            publish(b2, 'image/jpeg', w, h, n);
          } else publish(blob, real, w, h, baseNotes(real));
        }, 'image/jpeg', q);
        return;
      }
      publish(blob, real, w, h, baseNotes(real));
    }, requested, q);
  } catch (e) { showErr('Something went wrong while compressing. Please try again.'); }
}
function reset() {
  clearTimeout(st.timer); st.token++; revoke(); st.file = null; st.img = null; st.hasAlpha = false;
  $('icFile').value = ''; $('icOrigImg').removeAttribute('src'); $('icCompImg').removeAttribute('src');
  $('icDownload').removeAttribute('href'); $('icDownload').setAttribute('aria-disabled', 'true');
  $('icWork').hidden = true; $('icDrop').hidden = false; $('icNext').hidden = false; hideErr(); showNote('');
}
var drop = $('icDrop');
$('icFile').addEventListener('change', function (e) { if (e.target.files && e.target.files[0]) load(e.target.files[0]); });
drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) load(e.dataTransfer.files[0]); });
$('icQuality').addEventListener('input', function () { setControls(); later(); });
$('icMax').addEventListener('change', later);
$('icCustomW').addEventListener('input', later);
Array.prototype.forEach.call(document.querySelectorAll('.ic-fmt'), function (b) {
  b.addEventListener('click', function () { if (targetMode()) return; st.format = b.getAttribute('data-format'); setControls(); later(); });
});
$('icReset').addEventListener('click', reset);
setControls();
window.__icCompress = compress; window.__icSetControls = setControls; window.__icState = st;
})();