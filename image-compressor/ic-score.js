/* Ruvixsa — tail-pooled quality score + damage map. Needs ic-util.js. */
(function () {
'use strict';
var U = window.__icUtil, $ = function (id) { return document.getElementById(id); };
var box = $('qsBox');
if (!box || !U) return;
var origEl = $('icOrigImg'), compEl = $('icCompImg');
var num = $('qsNum'), lab = $('qsLab'), tag = $('qsTag'), desc = $('qsDesc'), alertEl = $('qsAlert');
var bar = $('qsBar'), mark = $('qsMark'), histEl = $('qsHist'), chipsEl = $('qsChips'), note = $('qsNote');
var heat = $('qsHeat'), heatCv = $('qsHeatCv'), heatHint = $('qsHeatHint');
var prog = $('qsProg'), progBar = $('qsProgBar');
var pTail = $('qsPoolTail'), pMean = $('qsPoolMean'), pWorst = $('qsPoolWorst');
var depthIn = $('qsDepth'), depthV = $('qsDepthV'), thrIn = $('qsThr'), thrV = $('qsThrV');
var token = 0, last = null, pooling = 'tail', depth = 0.10, thr = 0.90, HB = 50;
function grade(v) {
  if (v >= 97) return ['g', 'Excellent', 'Even the most damaged slice is close to the original. Loss is very unlikely to be visible.'];
  if (v >= 93) return ['g', 'Very good', 'The worst regions hold up well. Safe for web and most documents.'];
  if (v >= 88) return ['m', 'Good', 'The damaged slice is softening. Acceptable on screen, check before printing.'];
  if (v >= 80) return ['m', 'Fair', 'Visible loss in the regions that carry detail. Raise quality if this file matters.'];
  if (v >= 68) return ['b', 'Poor', 'The worst regions are clearly broken up. Too aggressive for a photograph you care about.'];
  return ['b', 'Severe', 'Fine structure is gone across a large part of the picture. Thumbnail use only.'];
}
function heatColor(v, t) {
  var d = t - v;
  if (d <= 0.005) return null;
  if (d <= 0.03) return ['rgba(45,212,191,', 0.22];
  if (d <= 0.07) return ['rgba(251,191,36,', 0.36];
  if (d <= 0.14) return ['rgba(244,114,182,', 0.48];
  if (d <= 0.26) return ['rgba(248,113,113,', 0.60];
  return ['rgba(220,38,38,', 0.72];
}
function drawHeat() {
  if (!last) return;
  var r = last, m = r.map;
  var W = 260, H = Math.max(40, Math.round(W * r.h / r.w));
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  heatCv.width = Math.round(W * dpr); heatCv.height = Math.round(H * dpr);
  heatCv.style.height = H + 'px';
  var x = heatCv.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, W, H);
  x.imageSmoothingQuality = 'high';
  try { x.drawImage(r.thumb, 0, 0, W, H); } catch (e) { x.fillStyle = '#151a31'; x.fillRect(0, 0, W, H); }
  var cw = W / r.mapW, chh = H / r.mapH;
  for (var j = 0; j < r.mapH; j++) {
    for (var i = 0; i < r.mapW; i++) {
      var c = heatColor(m[j * r.mapW + i], thr);
      if (!c) continue;
      x.fillStyle = c[0] + c[1] + ')';
      x.fillRect(i * cw, j * chh, cw + 0.6, chh + 0.6);
    }
  }
  var mx = r.worstX * W, my = r.worstY * H;
  x.strokeStyle = 'rgba(7,9,20,.8)'; x.lineWidth = 3.5;
  x.beginPath(); x.arc(mx, my, 9, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = '#ffffff'; x.lineWidth = 2;
  x.beginPath(); x.arc(mx, my, 9, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.moveTo(mx - 15, my); x.lineTo(mx - 6, my); x.moveTo(mx + 6, my); x.lineTo(mx + 15, my);
  x.moveTo(mx, my - 15); x.lineTo(mx, my - 6); x.moveTo(mx, my + 6); x.lineTo(mx, my + 15);
  x.lineWidth = 1.6; x.stroke();
}
function drawHist() {
  if (!last) return;
  var h = last.hist, buckets = new Float64Array(HB), peak = 0;
  for (var i = 0; i <= 1000; i++) { if (!h[i]) continue; buckets[Math.min(HB - 1, Math.floor(i / 1000 * HB))] += h[i]; }
  for (var k = 0; k < HB; k++) if (buckets[k] > peak) peak = buckets[k];
  var html = '';
  for (var j = 0; j < HB; j++) {
    var pct = peak ? buckets[j] / peak : 0;
    html += '<i class="' + ((j / HB) < thr ? 'cut' : '') + '" style="height:' + Math.max(pct * 100, buckets[j] ? 3 : 0) + '%"></i>';
  }
  histEl.innerHTML = html;
}
function headline() {
  if (!last) return 0;
  if (pooling === 'mean') return last.mean;
  if (pooling === 'worst') return last.worst;
  return U.tailMean(last.hist, last.windows, depth);
}
function paint() {
  if (!last) return;
  var r = last, head = headline();
  var score = Math.round(head * 1000) / 10;
  var tail = Math.round(U.tailMean(r.hist, r.windows, depth) * 1000) / 10;
  var mean = Math.round(r.mean * 1000) / 10;
  var worst = Math.round(r.worst * 1000) / 10;
  var below = U.belowFromHist(r.hist, r.windows, thr);
  var p01 = Math.round(U.pctFromHist(r.hist, r.windows, 0.01) * 1000) / 10;
  var g = grade(score);
  box.className = 'qs on ' + g[0];
  num.innerHTML = score.toFixed(1) + '<small>/100</small>';
  lab.textContent = g[1];
  tag.textContent = pooling === 'tail' ? ('WORST ' + Math.round(depth * 100) + '%') : pooling === 'mean' ? 'PLAIN AVERAGE' : 'WORST REGION';
  desc.textContent = g[2];
  bar.style.width = Math.max(2, Math.min(100, score)) + '%';
  mark.style.left = (thr * 100) + '%';
  var gap = mean - worst;
  if (pooling !== 'worst' && (gap >= 12 || (below >= 3 && score >= 93))) {
    alertEl.className = 'qs-alert on' + (worst < 80 ? ' hot' : '');
    alertEl.innerHTML = '<b>The headline hides a local problem.</b> The worst region reads <b>' + worst.toFixed(1) + '</b> and <b>' + below.toFixed(1) + '%</b> of the picture is below your safe line. Open that spot before you trust this file.';
  } else alertEl.className = 'qs-alert';
  var belowCls = below > 20 ? 'hot' : below > 4 ? 'warm' : '';
  var worstCls = worst < 80 ? 'hot' : worst < 92 ? 'warm' : '';
  chipsEl.innerHTML =
    (pooling !== 'tail' ? '<span class="qs-chip">Worst ' + Math.round(depth * 100) + '% <b>' + tail.toFixed(1) + '</b></span>' : '') +
    (pooling !== 'mean' ? '<span class="qs-chip">Plain average <b>' + mean.toFixed(1) + '</b></span>' : '') +
    '<span class="qs-chip ' + worstCls + '">Worst region <b>' + worst.toFixed(1) + '</b></span>' +
    '<span class="qs-chip ' + belowCls + '">Below ' + Math.round(thr * 100) + ' <b>' + below.toFixed(1) + '%</b></span>' +
    '<span class="qs-chip">Worst 1% <b>' + p01.toFixed(1) + '</b></span>' +
    '<span class="qs-chip">Windows <b>' + r.windows.toLocaleString() + '</b></span>' +
    '<span class="qs-chip">Measured <b>' + r.w + '\u00d7' + r.h + '</b></span>';
  heatHint.textContent = 'worst ' + worst.toFixed(0);
  drawHist(); drawHeat();
  var bits = [];
  bits.push('Measured at <b>1:1 pixel scale</b> on ' + r.w + '\u00d7' + r.h + '. The headline averages the worst <b>' + Math.round(depth * 100) + '%</b> of ' + r.windows.toLocaleString() + ' windows, so easy sky cannot outvote a damaged face.');
  if (pooling === 'mean') bits.push('You are reading the unweighted average. It flatters pictures with large smooth areas — switch to Tail for the honest headline.');
  if (pooling === 'worst') bits.push('You are reading the single worst region. Useful for spotting a local failure, harsher than the picture as a whole.');
  if (r.scaled) bits.push('Output is ' + r.nativeW + '\u00d7' + r.nativeH + ', capped to ' + r.w + '\u00d7' + r.h + ' for the measurement.');
  note.innerHTML = bits.join(' ');
}
function reset() {
  token++; last = null;
  box.className = 'qs';
  num.innerHTML = '–<small>/100</small>'; lab.textContent = 'Measuring…';
  bar.style.width = '0'; chipsEl.innerHTML = ''; note.textContent = ''; histEl.innerHTML = '';
  alertEl.className = 'qs-alert'; prog.hidden = true;
}
function jump(x, y) { if (last) window.dispatchEvent(new CustomEvent('ic-focus', { detail: { x: x, y: y, zoom: 2 } })); }
heat.addEventListener('click', function (e) {
  if (!last) return;
  var r = heat.getBoundingClientRect();
  var nx = (e.clientX - r.left) / Math.max(1, r.width), ny = (e.clientY - r.top) / Math.max(1, r.height);
  if (!isFinite(nx) || !isFinite(ny)) { jump(last.worstX, last.worstY); return; }
  jump(Math.max(0, Math.min(1, nx)), Math.max(0, Math.min(1, ny)));
});
heat.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(last.worstX, last.worstY); } });
$('qsWorst').addEventListener('click', function () { if (last) jump(last.worstX, last.worstY); });
function setPool(p) {
  pooling = p;
  pTail.setAttribute('aria-pressed', String(p === 'tail'));
  pMean.setAttribute('aria-pressed', String(p === 'mean'));
  pWorst.setAttribute('aria-pressed', String(p === 'worst'));
  depthIn.disabled = p !== 'tail';
  paint();
}
pTail.addEventListener('click', function () { setPool('tail'); });
pMean.addEventListener('click', function () { setPool('mean'); });
pWorst.addEventListener('click', function () { setPool('worst'); });
depthIn.addEventListener('input', function () { depth = Number(this.value) / 100; depthV.textContent = this.value + '%'; paint(); });
thrIn.addEventListener('input', function () { thr = Number(this.value) / 100; thrV.textContent = this.value; paint(); });
$('qsDefaults').addEventListener('click', function () {
  depth = 0.10; thr = 0.90;
  depthIn.value = 10; depthV.textContent = '10%';
  thrIn.value = 90; thrV.textContent = '90';
  setPool('tail'); window.__toast('Score controls back to defaults.');
});
$('qsCopy').addEventListener('click', function () {
  if (!last) { window.__toast('Nothing measured yet.'); return; }
  var r = last;
  var txt = [
    'Ruvixsa image quality report',
    'Headline (' + (pooling === 'tail' ? 'worst ' + Math.round(depth * 100) + '%' : pooling === 'mean' ? 'plain average' : 'worst region') + '): ' + (headline() * 100).toFixed(1) + '/100',
    'Worst ' + Math.round(depth * 100) + '%: ' + (U.tailMean(r.hist, r.windows, depth) * 100).toFixed(1) + '/100',
    'Plain average: ' + (r.mean * 100).toFixed(1) + '/100',
    'Worst region: ' + (r.worst * 100).toFixed(1) + '/100',
    'Worst 1% of windows: ' + (U.pctFromHist(r.hist, r.windows, 0.01) * 100).toFixed(1) + '/100',
    'Below safe line (' + Math.round(thr * 100) + '): ' + U.belowFromHist(r.hist, r.windows, thr).toFixed(1) + '%',
    'Windows sampled: ' + r.windows,
    'Measured at: ' + r.w + 'x' + r.h + ' (output ' + r.nativeW + 'x' + r.nativeH + ')',
    'Original: ' + $('icOrigSize').textContent + ' — Compressed: ' + $('icCompSize').textContent
  ].join('\n');
  function ok() { window.__toast('Report copied to clipboard.'); }
  function fb() {
    var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); ok(); } catch (e) { window.__toast('Copy failed — select the numbers manually.'); }
    document.body.removeChild(ta);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, fb); else fb();
});
async function run() {
  var os = origEl.getAttribute('src'), cs = compEl.getAttribute('src');
  if (!os || !cs) { reset(); return; }
  var my = ++token;
  box.className = 'qs on';
  lab.textContent = 'Measuring at full size…';
  desc.textContent = 'Walking the picture in bands and keeping every window score.';
  num.innerHTML = '–<small>/100</small>'; bar.style.width = '0'; chipsEl.innerHTML = ''; note.textContent = '';
  histEl.innerHTML = ''; alertEl.className = 'qs-alert';
  prog.hidden = false; progBar.style.width = '0%';
  try {
    var pair = await Promise.all([U.loadImage(os), U.loadImage(cs)]);
    if (my !== token) return;
    var r = await U.ssim(pair[0], pair[1], function (p) { if (my === token) progBar.style.width = Math.round(p * 100) + '%'; });
    if (my !== token) return;
    prog.hidden = true;
    if (!r) {
      box.className = 'qs on'; lab.textContent = 'Score unavailable';
      desc.textContent = 'This browser blocked pixel readback for the image. The zoom comparison still works.';
      note.textContent = ''; return;
    }
    last = r; paint();
  } catch (e) {
    if (my !== token) return;
    prog.hidden = true; box.className = 'qs on';
    lab.textContent = 'Score unavailable';
    desc.textContent = 'The comparison could not be completed for this image. The zoom viewer still works.';
  }
}
if (window.MutationObserver) {
  new MutationObserver(run).observe(compEl, { attributes: true, attributeFilter: ['src'] });
  new MutationObserver(reset).observe(origEl, { attributes: true, attributeFilter: ['src'] });
}
var rz = null;
window.addEventListener('resize', function () { if (!last) return; clearTimeout(rz); rz = setTimeout(drawHeat, 140); });
depthV.textContent = depthIn.value + '%'; thrV.textContent = thrIn.value;
})();