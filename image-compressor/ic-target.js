/* Ruvixsa — Target size engine. Needs ic-util.js. */
(function () {
'use strict';
var box = document.getElementById('tkBox');
if (!box || !window.__icUtil) return;
var $ = function (id) { return document.getElementById(id); };
var modeQ = $('tkModeQ'), modeT = $('tkModeT'), valIn = $('tkVal'), unitSel = $('tkUnit'), fmtSel = $('tkFmt'), minSel = $('tkMinW'), goBtn = $('tkGo'), resChk = $('tkResize'), alphaChk = $('tkKeepAlpha'), qminIn = $('tkQmin'), qminV = $('tkQminV'), prog = $('tkProg'), bar = $('tkProgBar'), out = $('tkOut'), meta = $('tkMeta'), caps = $('tkCaps'), lock = $('tkLock'), origEl = $('icOrigImg'), compEl = $('icCompImg'), work = $('icWork');
var presets = Array.prototype.slice.call(document.querySelectorAll('.tk-p'));
var CAN_WEBP = !!window.__icCanWebp;
var active = false, job = 0, running = false, timer = null;
var srcImg = null, srcW = 0, srcH = 0, srcBytes = 0, srcAlpha = false;
var outUrl = null, applying = false, cache = new Map();
function fmtSize(b) { return window.__icUtil.fmtSize(b); }
function label(t) { return window.__icUtil.label(t); }
function say(h, k) { out.className = 'tk-out ' + (k || 'mid'); out.innerHTML = h; }
function hush() { out.className = 'tk-out'; out.innerHTML = ''; meta.innerHTML = ''; }
function chips(l) { meta.innerHTML = l.map(function (s) { return '<span class="tk-chip">' + s + '</span>'; }).join(''); }
function targetBytes() { var v = parseFloat(valIn.value); if (!isFinite(v) || v <= 0) return 0; return Math.round(v * (unitSel.value === 'MB' ? 1048576 : 1024)); }
function syncPresets() { var kb = Math.round(targetBytes() / 1024); presets.forEach(function (b) { b.disabled = !active; b.setAttribute('aria-pressed', String(active && Number(b.getAttribute('data-kb')) === kb)); }); }
caps.innerHTML = '<span>JPG <b class="tk-yes">supported</b></span><span>PNG <b class="tk-yes">supported</b></span><span>WEBP ' + (CAN_WEBP ? '<b class="tk-yes">supported</b>' : '<b class="tk-no">not in this browser</b>') + '</span>';
function scaled(w, h, type) {
  var key = w + 'x' + h + '|' + type; if (cache.has(key)) return cache.get(key);
  var c = window.__icUtil.fitCanvas(srcImg, w, h, 'pad', '#ffffff', type, false);
  if (cache.size > 14) cache.clear(); cache.set(key, c); return c;
}
function enc(w, h, type, q) { return window.__icUtil.enc(scaled(w, h, type), type, q); }
function widthLadder() {
  var custom = parseInt($('icCustomW').value, 10), base = srcW;
  if (custom && custom >= 16 && custom < srcW) base = custom;
  var sel = parseInt($('icMax').value, 10) || 0;
  if (!custom && sel && sel < base) base = sel;
  var minW = Math.min(base, parseInt(minSel.value, 10) || 800), list = [base];
  if (resChk.checked) { var w = base; for (var i = 0; i < 9; i++) { w = Math.round(w * 0.8); if (w <= minW) break; if (list.indexOf(w) < 0) list.push(w); } if (list.indexOf(minW) < 0) list.push(minW); }
  return list.filter(function (w) { return w >= 1 && w <= srcW; });
}
function formatLadder() {
  var pref = fmtSel.value, list;
  if (pref === 'auto') { var sel = document.querySelector('.ic-fmt[aria-pressed="true"]'); var cur = sel ? sel.getAttribute('data-format') : 'image/jpeg'; list = [cur]; if (CAN_WEBP) list.push('image/webp'); list.push('image/jpeg'); if (srcAlpha) list.push('image/png'); }
  else { list = [pref]; if (pref === 'image/webp' && !CAN_WEBP) list = ['image/jpeg']; }
  if (alphaChk.checked && srcAlpha) list = list.filter(function (t) { return t !== 'image/jpeg'; });
  if (!list.length) list = [srcAlpha ? 'image/png' : 'image/jpeg'];
  return list.filter(function (t, i) { return list.indexOf(t) === i; });
}
async function solve() {
  if (!active || !srcImg) return;
  var target = targetBytes();
  if (!target) { say('Enter a target size greater than zero.', 'no'); return; }
  if (target < 2048) { say('That target is below 2 KB, which no useful photograph can reach. Try 20 KB or more.', 'no'); return; }
  var my = ++job; running = true; goBtn.disabled = true; goBtn.textContent = 'Searching\u2026';
  var dlA = $('icDownload'); dlA.removeAttribute('href'); dlA.setAttribute('aria-disabled', 'true');
  prog.hidden = false; bar.style.width = '4%'; hush(); cache.clear();
  var widths = widthLadder(), formats = formatLadder(), qFloor = Number(qminIn.value) / 100;
  var maxTries = srcW > 2600 ? 34 : 46, tries = 0, best = null, smallest = null, iters = srcW > 2600 ? 5 : 7;
  for (var wi = 0; wi < widths.length && !best; wi++) {
    var w = widths[wi], h = Math.max(1, Math.round(srcH * w / srcW));
    for (var fi = 0; fi < formats.length && !best; fi++) {
      var type = formats[fi];
      if (type === 'image/png') {
        var pb = await enc(w, h, type, 1); tries++; if (my !== job) return;
        if (pb) { if (!smallest || pb.size < smallest.blob.size) smallest = { blob: pb, q: null, w: w, h: h, type: pb.type }; if (pb.size <= target) best = { blob: pb, q: null, w: w, h: h, type: pb.type }; }
      } else {
        var lo = qFloor, hi = 0.96, found = null;
        for (var it = 0; it < iters && tries < maxTries; it++) {
          var q = (lo + hi) / 2, b = await enc(w, h, type, q); tries++; if (my !== job) return;
          bar.style.width = Math.min(96, Math.round(tries / maxTries * 100)) + '%';
          if (b) { if (!smallest || b.size < smallest.blob.size) smallest = { blob: b, q: q, w: w, h: h, type: b.type }; if (b.size <= target) { found = { blob: b, q: q, w: w, h: h, type: b.type }; lo = q; } else hi = q; } else hi = q;
          if (hi - lo < 0.015) break;
        }
        if (found) best = found;
      }
      if (tries >= maxTries) { wi = widths.length; break; }
    }
  }
  if (my !== job) return;
  running = false; goBtn.disabled = false; goBtn.textContent = 'Find best quality';
  bar.style.width = '100%'; setTimeout(function () { if (my === job) prog.hidden = true; }, 320);
  var chosen = best || smallest;
  if (!chosen) { say('This browser could not encode the image. Try a smaller width or a different format.', 'no'); return; }
  apply(chosen);
  var usedQ = chosen.q == null ? 'lossless' : Math.round(chosen.q * 100) + '%';
  var list = ['Output <b>' + fmtSize(chosen.blob.size) + '</b>', 'Target <b>' + fmtSize(target) + '</b>', 'Format <b>' + label(chosen.type) + '</b>', 'Quality <b>' + usedQ + '</b>', 'Width <b>' + chosen.w + ' px</b>', 'Encodes tried <b>' + tries + '</b>'];
  if (best) { say('<b>Target met.</b> ' + fmtSize(best.blob.size) + ' fits under ' + fmtSize(target) + ', with ' + fmtSize(target - best.blob.size) + ' to spare. This is the highest quality that fitted at ' + best.w + ' px wide. Check the score and the damage map before you use it.', 'ok'); chips(list); }
  else {
    var why = [];
    if (!resChk.checked) why.push('reducing the width is switched off');
    if (Number(qminIn.value) > 20) why.push('minimum quality is set to ' + qminIn.value + '%');
    if (alphaChk.checked && srcAlpha) why.push('transparency is protected, which rules out JPG');
    say('<b>Could not reach ' + fmtSize(target) + '.</b> The smallest file these rules allowed was ' + fmtSize(chosen.blob.size) + ' at ' + chosen.w + ' px' + (chosen.q == null ? '' : ' and quality ' + Math.round(chosen.q * 100) + '%') + '. That file is shown so you can judge it. To go smaller: ' + (why.length ? why.join(', ') + '.' : 'allow a smaller width or a lower minimum quality.'), 'mid'); chips(list);
  }
}
function apply(r) {
  applying = true;
  if (outUrl) URL.revokeObjectURL(outUrl);
  outUrl = URL.createObjectURL(r.blob);
  compEl.src = outUrl;
  $('icCompSize').textContent = fmtSize(r.blob.size); $('icCompDim').textContent = r.w + ' x ' + r.h + ' px'; $('icCompFmt').textContent = label(r.type);
  var diff = srcBytes - r.blob.size, pct = srcBytes ? Math.abs(diff) / srcBytes * 100 : 0, big = $('icSavings'), sub = $('icSavingsSub');
  if (diff > 0) { big.textContent = pct.toFixed(1) + '% smaller'; big.className = 'big good'; sub.textContent = 'Saved ' + fmtSize(diff) + ' (' + fmtSize(srcBytes) + ' to ' + fmtSize(r.blob.size) + ')'; }
  else if (diff < 0) { big.textContent = pct.toFixed(1) + '% larger'; big.className = 'big warn'; sub.textContent = 'This target is larger than the original file.'; }
  else { big.textContent = 'Same size'; big.className = 'big'; sub.textContent = ''; }
  var ext = r.type === 'image/jpeg' ? 'jpg' : r.type.replace('image/', ''), st = window.__icState || {};
  var a = $('icDownload'); a.href = outUrl; a.setAttribute('download', (st.name || 'image') + '-' + Math.round(targetBytes() / 1024) + 'kb.' + ext); a.setAttribute('aria-disabled', 'false');
  var note = $('icNote'), msgs = ['Target size mode produced this file. The quality slider is locked until you switch back to By quality.'];
  if (r.type === 'image/jpeg' && srcAlpha) msgs.push('JPG cannot keep transparency, so transparent areas became white.');
  note.textContent = msgs.join(' '); note.hidden = false;
  setTimeout(function () { applying = false; }, 0);
}
function lockMain(on) {
  document.body.setAttribute('data-target-mode', on ? '1' : '0');
  var selBtn = document.querySelector('.ic-fmt[aria-pressed="true"]');
  $('icQuality').disabled = on || (selBtn && selBtn.getAttribute('data-format') === 'image/png');
  $('icMax').disabled = on; $('icCustomW').disabled = on;
  Array.prototype.forEach.call(document.querySelectorAll('.ic-fmt'), function (b) { b.disabled = on; });
  [valIn, unitSel, fmtSel, minSel, resChk, alphaChk, qminIn, goBtn].forEach(function (el) { el.disabled = !on; });
  lock.hidden = !on; box.classList.toggle('on', on); syncPresets();
}
function setMode(on) {
  active = on; modeT.setAttribute('aria-pressed', String(on)); modeQ.setAttribute('aria-pressed', String(!on)); lockMain(on);
  if (on) { if (srcImg) solve(); else say('Choose an image first, then set your limit.', 'mid'); }
  else { job++; running = false; prog.hidden = true; goBtn.disabled = false; goBtn.textContent = 'Find best quality'; hush(); if (outUrl) { URL.revokeObjectURL(outUrl); outUrl = null; } if (window.__icSetControls) window.__icSetControls(); if (window.__icCompress) window.__icCompress(); }
}
function queue() { clearTimeout(timer); timer = setTimeout(function () { if (active) solve(); }, 380); }
modeT.addEventListener('click', function () { if (!active) setMode(true); });
modeQ.addEventListener('click', function () { if (active) setMode(false); });
goBtn.addEventListener('click', function () { if (active && !running) solve(); });
valIn.addEventListener('input', function () { syncPresets(); queue(); });
unitSel.addEventListener('change', function () { syncPresets(); queue(); });
fmtSel.addEventListener('change', queue); minSel.addEventListener('change', queue);
resChk.addEventListener('change', queue); alphaChk.addEventListener('change', queue);
qminIn.addEventListener('input', function () { qminV.textContent = qminIn.value + '%'; queue(); });
presets.forEach(function (b) { b.addEventListener('click', function () { if (!active) return; var kb = Number(b.getAttribute('data-kb')); if (kb >= 1024) { unitSel.value = 'MB'; valIn.value = kb / 1024; } else { unitSel.value = 'KB'; valIn.value = kb; } syncPresets(); solve(); }); });
function pullSource() {
  var src = origEl.getAttribute('src');
  if (!src) { srcImg = null; srcW = srcH = srcBytes = 0; srcAlpha = false; cache.clear(); hush(); return; }
  fetch(src).then(function (r) { return r.blob(); }).then(function (blob) {
    srcBytes = blob.size;
    var im = new Image();
    im.onload = function () { srcImg = im; srcW = im.naturalWidth; srcH = im.naturalHeight; srcAlpha = !!(window.__icState && window.__icState.hasAlpha); cache.clear(); if (active) solve(); };
    im.src = src;
  }).catch(function () { srcImg = null; });
}
if (window.MutationObserver) {
  new MutationObserver(pullSource).observe(origEl, { attributes: true, attributeFilter: ['src'] });
  new MutationObserver(function () { if (!active || applying || !outUrl) return; if (compEl.getAttribute('src') !== outUrl) { applying = true; compEl.src = outUrl; setTimeout(function () { applying = false; }, 0); } }).observe(compEl, { attributes: true, attributeFilter: ['src'] });
  new MutationObserver(function () { if (work.hidden) { job++; running = false; prog.hidden = true; hush(); if (outUrl) { URL.revokeObjectURL(outUrl); outUrl = null; } } }).observe(work, { attributes: true, attributeFilter: ['hidden'] });
}
qminV.textContent = qminIn.value + '%'; lockMain(false);
})();