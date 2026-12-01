/* Ruvixsa — theme toggle, toast, preview drawer, quality presets. */
(function () {
'use strict';
var tg = document.getElementById('rxtg');
if (tg) tg.addEventListener('click', function () {
  var d = document.documentElement, n = d.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  d.setAttribute('data-theme', n);
  try { localStorage.setItem('rvt', n); } catch (e) {}
});
})();

window.__toast = (function () {
var el = document.getElementById('toast'), msg = document.getElementById('toastMsg'), undo = document.getElementById('toastUndo'), t = null;
if (!el || !msg) return function () {};
function hide() { el.classList.remove('show'); }
return function (text, fn) {
  msg.textContent = text;
  if (fn && undo) { undo.hidden = false; undo.onclick = function () { fn(); hide(); }; }
  else if (undo) { undo.hidden = true; undo.onclick = null; }
  el.classList.add('show'); clearTimeout(t); t = setTimeout(hide, fn ? 7000 : 2800);
};
})();

window.__preview = (function () {
var $ = function (id) { return document.getElementById(id); };
var modal = $('pvModal');
if (!modal) return { open: function () {}, close: function () {} };
var before = $('pvBefore'), after = $('pvAfter'), bPh = $('pvBeforePh'), aPh = $('pvAfterPh'), dl = $('pvDl');
var lastFocus = null;
function setImg(img, ph, url) {
  if (url) { img.src = url; img.hidden = false; ph.hidden = true; }
  else { img.removeAttribute('src'); img.hidden = true; ph.hidden = false; }
}
function open(o) {
  lastFocus = document.activeElement;
  $('pvTitle').textContent = o.title || 'Preview';
  $('pvBeforeMeta').textContent = o.beforeMeta || '—';
  $('pvAfterMeta').textContent = o.afterMeta || '—';
  setImg(before, bPh, o.beforeUrl);
  setImg(after, aPh, o.afterUrl);
  if (o.afterUrl && o.blob) {
    dl.href = o.afterUrl;
    dl.setAttribute('download', o.filename || 'result.png');
    dl.setAttribute('aria-disabled', 'false');
  } else { dl.removeAttribute('href'); dl.setAttribute('aria-disabled', 'true'); }
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  $('pvClose').focus();
}
function close() {
  modal.hidden = true;
  document.body.style.overflow = '';
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}
$('pvClose').addEventListener('click', close);
$('pvCloseB').addEventListener('click', close);
$('pvScrim').addEventListener('click', close);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) close(); });
dl.addEventListener('click', function () { if (dl.getAttribute('aria-disabled') === 'true') return; window.__toast('Download started.'); });
return { open: open, close: close };
})();

(function () {
'use strict';
var qEl = document.getElementById('icQuality');
if (!qEl) return;
var presets = Array.prototype.slice.call(document.querySelectorAll('.iq-p'));
function sync() { var v = Number(qEl.value), off = qEl.disabled; presets.forEach(function (b) { b.disabled = off; b.setAttribute('aria-pressed', String(!off && Number(b.getAttribute('data-q')) === v)); }); }
presets.forEach(function (b) { b.addEventListener('click', function () { if (qEl.disabled) return; qEl.value = b.getAttribute('data-q'); qEl.dispatchEvent(new Event('input', { bubbles: true })); sync(); }); });
qEl.addEventListener('input', sync);
if (window.MutationObserver) new MutationObserver(sync).observe(qEl, { attributes: true, attributeFilter: ['disabled'] });
sync();
})();