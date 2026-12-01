/* Ruvixsa — zoom + draggable comparison divider. */
(function () {
'use strict';
var stage = document.getElementById('izStage');
if (!stage) return;
var cvA = document.getElementById('izA'), cvB = document.getElementById('izB'), divider = document.getElementById('izDiv'), warn = document.getElementById('izWarn'), empty = document.getElementById('izEmpty'), origEl = document.getElementById('icOrigImg'), compEl = document.getElementById('icCompImg'), zoomIn = document.getElementById('izZoom'), zoomVal = document.getElementById('izZv'), splitIn = document.getElementById('izSplit'), splitVal = document.getElementById('izSv'), splitWrap = document.getElementById('izSplitWrap'), bgSel = document.getElementById('izBg'), bSlider = document.getElementById('izModeSlider'), bSplit = document.getElementById('izModeSplit');
var oImg = null, cImg = null, zoom = 1, cx = 0.5, cy = 0.5, mode = 'slider', split = 50, GAP = 8, touched = false;
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function natW(i) { return i ? (i.naturalWidth || i.width || 0) : 0; }
function natH(i) { return i ? (i.naturalHeight || i.height || 0) : 0; }
function ready() { return !!(oImg && natW(oImg)) || !!(cImg && natW(cImg)); }
function surface() { var W = stage.clientWidth; if (mode === 'split') { var half = Math.max(1, (W - GAP) / 2); return [{ cv: cvA, left: 0, w: half }, { cv: cvB, left: half + GAP, w: half }]; } return [{ cv: cvA, left: 0, w: W }, { cv: cvB, left: 0, w: W }]; }
function drawOne(cv, left, width, src) {
  var H = stage.clientHeight; if (width <= 0 || H <= 0) return;
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.style.left = left + 'px'; cv.style.width = width + 'px'; cv.style.height = H + 'px';
  var pw = Math.max(1, Math.round(width * dpr)), ph = Math.max(1, Math.round(H * dpr));
  if (cv.width !== pw) cv.width = pw; if (cv.height !== ph) cv.height = ph;
  var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, width, H);
  if (!src || !natW(src) || !natH(src)) return;
  var iw = natW(src), ih = natH(src), sw = Math.min(width / zoom, iw), sh = Math.min(H / zoom, ih);
  if (sw <= 0 || sh <= 0) return;
  var sx = clamp(cx * iw - sw / 2, 0, Math.max(0, iw - sw)), sy = clamp(cy * ih - sh / 2, 0, Math.max(0, ih - sh));
  var dw = sw * zoom, dh = sh * zoom;
  ctx.imageSmoothingEnabled = zoom < 1; if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, sx, sy, sw, sh, (width - dw) / 2, (H - dh) / 2, dw, dh);
}
function render() {
  var has = ready(); empty.hidden = has;
  var p = surface(); drawOne(p[0].cv, p[0].left, p[0].w, oImg); drawOne(p[1].cv, p[1].left, p[1].w, cImg);
  if (mode === 'slider') { cvA.style.clipPath = 'inset(0 ' + (100 - split) + '% 0 0)'; divider.style.display = has ? 'block' : 'none'; divider.style.left = split + '%'; splitWrap.style.display = 'flex'; }
  else { cvA.style.clipPath = 'none'; divider.style.display = 'none'; splitWrap.style.display = 'none'; }
  zoomIn.value = Math.round(zoom * 100); zoomVal.textContent = Math.round(zoom * 100) + '%';
  splitIn.value = split; splitVal.textContent = Math.round(split) + '%';
  var ow = natW(oImg), oh = natH(oImg), cw = natW(cImg), ch = natH(cImg);
  if (ow && cw && (ow !== cw || oh !== ch)) { warn.hidden = false; warn.textContent = 'The two versions are different pixel sizes (' + ow + '\u00d7' + oh + ' and ' + cw + '\u00d7' + ch + '). The view is aligned proportionally, so at high zoom the softer side is the resized one, not necessarily the compressed one.'; }
  else { warn.hidden = true; warn.textContent = ''; }
}
function fitZoom() { var W = stage.clientWidth, H = stage.clientHeight; if (mode === 'split') W = Math.max(1, (W - GAP) / 2); var iw = natW(oImg) || natW(cImg), ih = natH(oImg) || natH(cImg); if (!iw || !ih || !W || !H) return 1; return clamp(Math.min(W / iw, H / ih), 0.02, 8); }
function doFit() { zoom = fitZoom(); cx = 0.5; cy = 0.5; render(); }
function setZoom(z, ax, ay) {
  var old = zoom; zoom = clamp(z, 0.02, 8);
  if (ax != null && oImg && natW(oImg)) {
    var W = mode === 'split' ? Math.max(1, (stage.clientWidth - GAP) / 2) : stage.clientWidth, H = stage.clientHeight, iw = natW(oImg), ih = natH(oImg);
    var swO = Math.min(W / old, iw), shO = Math.min(H / old, ih);
    var sxO = clamp(cx * iw - swO / 2, 0, Math.max(0, iw - swO)), syO = clamp(cy * ih - shO / 2, 0, Math.max(0, ih - shO));
    var px = sxO + ax * swO, py = syO + ay * shO, swN = Math.min(W / zoom, iw), shN = Math.min(H / zoom, ih);
    cx = clamp((px - (ax - 0.5) * swN) / iw, 0, 1); cy = clamp((py - (ay - 0.5) * shN) / ih, 0, 1);
  }
  render();
}
function stopPulse() { if (!touched) { touched = true; divider.classList.remove('pulse'); } }
function pull(el, which, resetView) {
  var src = el.getAttribute('src');
  if (!src) { if (which === 'o') oImg = null; else cImg = null; render(); return; }
  var im = new Image();
  im.onload = function () { if (which === 'o') oImg = im; else cImg = im; if (resetView) { touched = false; divider.classList.add('pulse'); doFit(); } else render(); };
  im.onerror = function () { if (which === 'o') oImg = null; else cImg = null; render(); };
  im.src = src;
}
if (window.MutationObserver) {
  new MutationObserver(function () { pull(origEl, 'o', true); }).observe(origEl, { attributes: true, attributeFilter: ['src'] });
  new MutationObserver(function () { pull(compEl, 'c', false); }).observe(compEl, { attributes: true, attributeFilter: ['src'] });
}
window.addEventListener('ic-focus', function (e) {
  var d = e.detail || {};
  if (!ready()) return;
  if (mode !== 'slider') { mode = 'slider'; bSlider.setAttribute('aria-pressed', 'true'); bSplit.setAttribute('aria-pressed', 'false'); }
  cx = clamp(typeof d.x === 'number' ? d.x : 0.5, 0, 1);
  cy = clamp(typeof d.y === 'number' ? d.y : 0.5, 0, 1);
  zoom = clamp(d.zoom || 2, 0.02, 8);
  split = 50; stopPulse(); render();
  var box = document.getElementById('izBox');
  if (box) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  if (window.__toast) window.__toast('Jumped to that spot at ' + Math.round(zoom * 100) + '%. Drag the divider.');
});
bSlider.addEventListener('click', function () { mode = 'slider'; bSlider.setAttribute('aria-pressed', 'true'); bSplit.setAttribute('aria-pressed', 'false'); render(); });
bSplit.addEventListener('click', function () { mode = 'split'; bSplit.setAttribute('aria-pressed', 'true'); bSlider.setAttribute('aria-pressed', 'false'); render(); });
document.getElementById('izFit').addEventListener('click', doFit);
document.getElementById('izZ100').addEventListener('click', function () { setZoom(1); });
document.getElementById('izZ200').addEventListener('click', function () { setZoom(2); });
document.getElementById('izZ400').addEventListener('click', function () { setZoom(4); });
zoomIn.addEventListener('input', function () { setZoom(Number(this.value) / 100); });
splitIn.addEventListener('input', function () { split = Number(this.value); stopPulse(); render(); });
bgSel.addEventListener('change', function () { stage.setAttribute('data-bg', this.value); });
document.getElementById('izCenter').addEventListener('click', function () { split = 50; stopPulse(); render(); });
document.getElementById('izReset').addEventListener('click', function () { split = 50; mode = 'slider'; bSlider.setAttribute('aria-pressed', 'true'); bSplit.setAttribute('aria-pressed', 'false'); bgSel.value = 'checker'; stage.setAttribute('data-bg', 'checker'); doFit(); });
var panning = false, dragDiv = false, last = null;
function point(e) { var t = (e.touches && e.touches[0]) ? e.touches[0] : e; return { x: t.clientX, y: t.clientY }; }
function moveDivider(clientX) { var r = stage.getBoundingClientRect(); split = clamp((clientX - r.left) / Math.max(1, r.width) * 100, 0, 100); stopPulse(); render(); }
function begin(e) { if (!ready()) return; var p = point(e); if (mode === 'slider' && (e.target === divider || divider.contains(e.target))) { dragDiv = true; moveDivider(p.x); e.preventDefault(); return; } panning = true; last = p; stage.classList.add('grabbing'); e.preventDefault(); }
function move(e) { if (dragDiv) { moveDivider(point(e).x); e.preventDefault(); return; } if (!panning) return; var p = point(e), dx = p.x - last.x, dy = p.y - last.y; last = p; var ref = oImg || cImg, iw = natW(ref), ih = natH(ref); if (!iw || !ih) return; cx = clamp(cx - (dx / zoom) / iw, 0, 1); cy = clamp(cy - (dy / zoom) / ih, 0, 1); render(); e.preventDefault(); }
function end() { panning = false; dragDiv = false; stage.classList.remove('grabbing'); }
stage.addEventListener('mousedown', begin);
stage.addEventListener('touchstart', begin, { passive: false });
window.addEventListener('mousemove', move);
window.addEventListener('touchmove', move, { passive: false });
window.addEventListener('mouseup', end); window.addEventListener('touchend', end); window.addEventListener('touchcancel', end);
stage.addEventListener('wheel', function (e) { if (!ready()) return; e.preventDefault(); var r = stage.getBoundingClientRect(); setZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1), clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1)); }, { passive: false });
stage.addEventListener('dblclick', function () { if (Math.abs(zoom - 1) < 0.01) doFit(); else setZoom(1); });
stage.addEventListener('keydown', function (e) { var ref = oImg || cImg, iw = natW(ref) || 1, ih = natH(ref) || 1, step = 40 / Math.max(1, zoom), k = e.key, used = true; if (k === 'ArrowLeft') cx = clamp(cx - step / iw, 0, 1); else if (k === 'ArrowRight') cx = clamp(cx + step / iw, 0, 1); else if (k === 'ArrowUp') cy = clamp(cy - step / ih, 0, 1); else if (k === 'ArrowDown') cy = clamp(cy + step / ih, 0, 1); else if (k === '+' || k === '=') setZoom(zoom * 1.25); else if (k === '-' || k === '_') setZoom(zoom / 1.25); else if (k === '0') doFit(); else if (k === '1') setZoom(1); else used = false; if (used) { e.preventDefault(); render(); } });
var rt = null; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(render, 90); });
render();
})();