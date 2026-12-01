/* Ruvixsa — shared imaging engine + safety fallbacks. Loads second. */
window.__icUtil = (function () {
'use strict';
if (!window.__toast) window.__toast = function () {};
if (!window.__preview) window.__preview = { open: function () {}, close: function () {} };
var CAN_WEBP = !!window.__icCanWebp;
function fmtSize(b) { if (!b) return '0 Bytes'; var u = ['Bytes', 'KB', 'MB', 'GB'], i = Math.min(3, Math.floor(Math.log(b) / Math.log(1024))); return Math.round(b / Math.pow(1024, i) * 100) / 100 + ' ' + u[i]; }
function label(t) { return ({'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WEBP'})[t] || String(t).replace('image/', '').toUpperCase(); }
function enc(cv, type, q) { return new Promise(function (res) { try { cv.toBlob(function (b) { res(b); }, type, q); } catch (e) { res(null); } }); }
function loadImage(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = src; }); }
function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }

function fitCanvas(img, w, h, mode, bg, type, keepAlpha) {
  var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  var sx = 0, sy = 0, sw = iw, sh = ih;
  if (mode === 'crop') {
    var ar = w / h, sar = iw / ih;
    if (sar > ar) { sw = Math.max(1, Math.round(ih * ar)); sx = Math.round((iw - sw) / 2); }
    else { sh = Math.max(1, Math.round(iw / ar)); sy = Math.round((ih - sh) / 2); }
  }
  var fill = (type === 'image/jpeg') || !keepAlpha;
  var cw = sw, ch = sh;
  var cur = document.createElement('canvas'); cur.width = cw; cur.height = ch;
  var cx = cur.getContext('2d');
  if (fill) { cx.fillStyle = bg; cx.fillRect(0, 0, cw, ch); }
  cx.imageSmoothingQuality = 'high';
  cx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
  var limit = mode === 'crop' ? w : Math.max(1, Math.round(Math.min(w / iw, h / ih) * iw));
  while (cw * 0.5 > limit) {
    cw = Math.max(limit, Math.round(cw * 0.5)); ch = Math.max(1, Math.round(ch * 0.5));
    var n = document.createElement('canvas'); n.width = cw; n.height = ch;
    var nx = n.getContext('2d');
    if (fill) { nx.fillStyle = bg; nx.fillRect(0, 0, cw, ch); }
    nx.imageSmoothingQuality = 'high'; nx.drawImage(cur, 0, 0, cw, ch);
    cur = n;
  }
  var out = document.createElement('canvas'); out.width = w; out.height = h;
  var ox = out.getContext('2d');
  if (fill) { ox.fillStyle = bg; ox.fillRect(0, 0, w, h); }
  ox.imageSmoothingQuality = 'high';
  if (mode === 'pad') {
    var s = Math.min(w / iw, h / ih), dw = Math.max(1, Math.round(iw * s)), dh = Math.max(1, Math.round(ih * s));
    ox.drawImage(cur, 0, 0, cw, ch, Math.round((w - dw) / 2), Math.round((h - dh) / 2), dw, dh);
  } else {
    ox.drawImage(cur, 0, 0, cw, ch, 0, 0, w, h);
  }
  return out;
}

async function solve(img, w, h, bytes, fmt, opts) {
  opts = opts || {};
  var qMin = (opts.qMin == null ? 35 : opts.qMin) / 100;
  var allowResize = !!opts.allowResize, minW = opts.minW || 160;
  var mode = opts.mode || 'crop', bg = opts.bg || '#ffffff', keepAlpha = !!opts.keepAlpha;
  var formats;
  if (fmt === 'auto') { formats = []; if (CAN_WEBP) formats.push('image/webp'); formats.push('image/jpeg'); }
  else if (fmt === 'keep') formats = [opts.origType || 'image/jpeg'];
  else formats = [fmt];
  if (fmt === 'image/webp' && !CAN_WEBP) formats = ['image/jpeg'];
  if (keepAlpha) { var f2 = formats.filter(function (t) { return t !== 'image/jpeg'; }); if (f2.length) formats = f2; }
  var widths = [w];
  if (allowResize) { var x = w; for (var i = 0; i < 6; i++) { x = Math.round(x * 0.82); if (x < minW) break; widths.push(x); } }
  var best = null, small = null, tries = 0, cap = opts.cap || 40;
  for (var wi = 0; wi < widths.length && !best; wi++) {
    var cw = widths[wi], ch = Math.max(1, Math.round(h * cw / w));
    for (var fi = 0; fi < formats.length && !best; fi++) {
      var t = formats[fi];
      var cv = fitCanvas(img, cw, ch, mode, bg, t, keepAlpha);
      if (t === 'image/png') {
        var pb = await enc(cv, t, 1); tries++;
        if (opts.onTry) opts.onTry(tries);
        if (pb) {
          if (!small || pb.size < small.blob.size) small = { blob: pb, w: cw, h: ch, q: null, type: pb.type, canvas: cv };
          if (!bytes || pb.size <= bytes) best = { blob: pb, w: cw, h: ch, q: null, type: pb.type, canvas: cv };
        }
      } else if (!bytes) {
        var q0 = Math.max(qMin, (opts.fixedQ == null ? 70 : opts.fixedQ) / 100);
        var b0 = await enc(cv, t, q0); tries++;
        if (opts.onTry) opts.onTry(tries);
        if (b0) { best = { blob: b0, w: cw, h: ch, q: q0, type: b0.type, canvas: cv }; small = best; }
      } else {
        var lo = qMin, hi = 0.96, found = null;
        for (var it = 0; it < 7 && tries < cap; it++) {
          var q = (lo + hi) / 2, bb = await enc(cv, t, q); tries++;
          if (opts.onTry) opts.onTry(tries);
          if (bb) {
            if (!small || bb.size < small.blob.size) small = { blob: bb, w: cw, h: ch, q: q, type: bb.type, canvas: cv };
            if (bb.size <= bytes) { found = { blob: bb, w: cw, h: ch, q: q, type: bb.type, canvas: cv }; lo = q; } else hi = q;
          } else hi = q;
          if (hi - lo < 0.015) break;
        }
        if (found) best = found;
      }
      if (tries >= cap) { wi = widths.length; break; }
    }
  }
  return { ok: !!best, result: best || small, tries: tries };
}

var MAXDIM = 4096;
async function ssim(imgA, imgB, onProgress) {
  var bw = imgB.naturalWidth || imgB.width, bh = imgB.naturalHeight || imgB.height;
  if (!bw || !bh) return null;
  var scale = Math.min(1, MAXDIM / Math.max(bw, bh));
  var w = Math.max(16, Math.round(bw * scale)), h = Math.max(16, Math.round(bh * scale));
  var ca = document.createElement('canvas'); ca.width = w; ca.height = h;
  var xa = ca.getContext('2d', { willReadFrequently: true });
  xa.fillStyle = '#ffffff'; xa.fillRect(0, 0, w, h);
  xa.imageSmoothingEnabled = true; xa.imageSmoothingQuality = 'high';
  xa.drawImage(imgA, 0, 0, w, h);
  var cb = document.createElement('canvas'); cb.width = w; cb.height = h;
  var xb = cb.getContext('2d', { willReadFrequently: true });
  xb.fillStyle = '#ffffff'; xb.fillRect(0, 0, w, h);
  xb.imageSmoothingEnabled = scale < 1; xb.imageSmoothingQuality = 'high';
  xb.drawImage(imgB, 0, 0, w, h);
  var win = 8, total = w * h;
  var step = total > 4000000 ? 8 : total > 1500000 ? 6 : 4;
  var bandH = 64;
  var mapW = 40, mapH = Math.max(1, Math.min(40, Math.round(40 * h / w)));
  var cS = new Float64Array(mapW * mapH), cN = new Float64Array(mapW * mapH);
  var hist = new Uint32Array(1001);
  var sum = 0, n = 0, C1 = 6.5025, C2 = 58.5225;
  var bands = Math.ceil(h / bandH), done = 0;
  for (var y0 = 0; y0 < h; y0 += bandH) {
    var hh = Math.min(bandH, h - y0);
    if (hh < win) break;
    var da, db;
    try {
      da = xa.getImageData(0, y0, w, hh).data;
      db = xb.getImageData(0, y0, w, hh).data;
    } catch (e) { return null; }
    var px = w * hh, la = new Float32Array(px), lb = new Float32Array(px);
    for (var i = 0, p = 0; i < px; i++, p += 4) {
      la[i] = 0.2126 * da[p] + 0.7152 * da[p + 1] + 0.0722 * da[p + 2];
      lb[i] = 0.2126 * db[p] + 0.7152 * db[p + 1] + 0.0722 * db[p + 2];
    }
    for (var yy = 0; yy + win <= hh; yy += step) {
      var rowIdx = Math.min(mapH - 1, Math.floor((y0 + yy + win / 2) / h * mapH)) * mapW;
      for (var xx = 0; xx + win <= w; xx += step) {
        var sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
        for (var j = 0; j < win; j++) {
          var row = (yy + j) * w + xx;
          for (var k = 0; k < win; k++) {
            var a = la[row + k], b = lb[row + k];
            sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b;
          }
        }
        var N = win * win, ma = sa / N, mb = sb / N;
        var va = saa / N - ma * ma, vb = sbb / N - mb * mb, cov = sab / N - ma * mb;
        if (va < 0) va = 0; if (vb < 0) vb = 0;
        var s = ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2));
        if (s > 1) s = 1; if (s < 0) s = 0;
        sum += s; n++;
        hist[Math.max(0, Math.min(1000, Math.round(s * 1000)))]++;
        var ci = rowIdx + Math.min(mapW - 1, Math.floor((xx + win / 2) / w * mapW));
        cS[ci] += s; cN[ci]++;
      }
    }
    done++;
    if (onProgress) onProgress(done / bands);
    if (done % 3 === 0) await tick();
  }
  if (!n) return null;
  var map = new Float32Array(mapW * mapH), worst = 1, wx = 0.5, wy = 0.5;
  for (var c = 0; c < map.length; c++) {
    if (cN[c]) {
      var v = cS[c] / cN[c];
      map[c] = v;
      if (v < worst) { worst = v; wx = ((c % mapW) + 0.5) / mapW; wy = (Math.floor(c / mapW) + 0.5) / mapH; }
    } else map[c] = 1;
  }
  return { mean: sum / n, worst: worst, worstX: wx, worstY: wy, windows: n, hist: hist, w: w, h: h, nativeW: bw, nativeH: bh, scaled: scale < 1, map: map, mapW: mapW, mapH: mapH, thumb: cb };
}
function tailMean(hist, n, depth) {
  var target = Math.max(1, n * depth), acc = 0, sum = 0;
  for (var i = 0; i <= 1000; i++) {
    var c = hist[i]; if (!c) continue;
    var take = Math.min(c, target - acc);
    sum += take * (i / 1000); acc += take;
    if (acc >= target) break;
  }
  return acc ? sum / acc : 1;
}
function belowFromHist(hist, n, thr) {
  var lim = Math.max(0, Math.min(1001, Math.round(thr * 1000))), acc = 0;
  for (var i = 0; i < lim; i++) acc += hist[i];
  return n ? acc / n * 100 : 0;
}
function pctFromHist(hist, n, p) {
  var target = n * p, acc = 0;
  for (var i = 0; i <= 1000; i++) { acc += hist[i]; if (acc >= target) return i / 1000; }
  return 1;
}
var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; } return t; })();
function crc32(buf) { var c = 0xFFFFFFFF; for (var i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipBlob(files) {
  var e2 = new TextEncoder(), now = new Date();
  var time = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF;
  var date = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;
  var parts = [], central = [], offset = 0;
  files.forEach(function (f) {
    var name = e2.encode(f.name), data = f.data, crc = crc32(data);
    var lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
    lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, data);
    var ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
    ch.setUint16(28, name.length, true); ch.setUint16(30, 0, true); ch.setUint16(32, 0, true);
    ch.setUint16(34, 0, true); ch.setUint16(36, 0, true); ch.setUint32(38, 0, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  });
  var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
  var eo = new DataView(new ArrayBuffer(22));
  eo.setUint32(0, 0x06054b50, true); eo.setUint16(4, 0, true); eo.setUint16(6, 0, true);
  eo.setUint16(8, files.length, true); eo.setUint16(10, files.length, true);
  eo.setUint32(12, cdSize, true); eo.setUint32(16, offset, true); eo.setUint16(20, 0, true);
  return new Blob(parts.concat(central, [new Uint8Array(eo.buffer)]), { type: 'application/zip' });
}
function saveBlob(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); }
function hasAlpha(img) {
  try {
    var iw = img.naturalWidth, ih = img.naturalHeight, s = Math.min(1, 300 / Math.max(iw, ih));
    var w = Math.max(1, Math.round(iw * s)), h = Math.max(1, Math.round(ih * s));
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h).data;
    for (var i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  } catch (e) { return false; }
  return false;
}
return { fmtSize: fmtSize, label: label, enc: enc, loadImage: loadImage, fitCanvas: fitCanvas, solve: solve, ssim: ssim, tailMean: tailMean, belowFromHist: belowFromHist, pctFromHist: pctFromHist, zipBlob: zipBlob, saveBlob: saveBlob, hasAlpha: hasAlpha, CAN_WEBP: CAN_WEBP };
})();