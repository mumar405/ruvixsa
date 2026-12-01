/*! Ruvixsa tabs.js v3 — one section at a time. Drop-in, tool code untouched. */
(function () {
'use strict';

var IDS = ['single', 'formkit', 'batch'];
var LABELS = { single: 'Single image', formkit: 'Form photo & signature', batch: 'Batch & ZIP' };
var KEY = 'rvx-ic-tab';

var wrap = document.querySelector('.tool-wrap');
var head = document.querySelector('.rx-h');
var nav = document.querySelector('.jump');
var panels = IDS.map(function (id) { return document.getElementById(id); }).filter(Boolean);
if (!wrap || panels.length < 2) return;

var bar = null, allBtn = null, btns = [], current = 'single', last = 'single', dead = false;

var CSS = [
'.rx-tabs{position:sticky;top:var(--rx-tab-top,62px);z-index:25;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px;margin:14px 0 12px;padding:8px;border:1px solid var(--line);border-radius:14px;background:var(--card);background:color-mix(in srgb,var(--card) 94%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 10px 28px rgba(0,0,0,.20);overflow-x:auto;scrollbar-width:thin;scrollbar-color:var(--violet) var(--track)}',
'.rx-tabs::-webkit-scrollbar{height:6px}',
'.rx-tabs::-webkit-scrollbar-track{background:var(--track);border-radius:99px}',
'.rx-tabs::-webkit-scrollbar-thumb{background:linear-gradient(90deg,var(--violet),var(--teal));border-radius:99px}',
'.rx-tabs::-webkit-scrollbar-thumb:hover{background:linear-gradient(90deg,var(--teal),var(--magenta))}',
'.rx-tabs button{display:inline-flex;align-items:center;gap:8px;padding:9px 15px;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--muted);font-family:inherit;font-size:13px;font-weight:800;white-space:nowrap;cursor:pointer;transition:color .2s,background .2s,border-color .2s,box-shadow .2s}',
'.rx-tabs button:hover{color:var(--text);background:var(--soft);border-color:var(--line)}',
'.rx-tabs button:focus-visible{outline:2px solid var(--teal);outline-offset:2px}',
'.rx-tabs button[aria-selected="true"]{background:var(--btn-grad);color:var(--btn-text);border-color:transparent;box-shadow:0 4px 16px rgba(139,124,246,.30)}',
'.rx-dot{width:7px;height:7px;border-radius:50%;background:var(--grad);display:block;flex:0 0 7px}',
'.rx-tabs button[aria-selected="true"] .rx-dot{background:var(--btn-text);opacity:.55}',
'.rx-badge{min-width:21px;height:20px;padding:0 6px;border-radius:999px;background:var(--soft);border:1px solid var(--line);color:var(--muted);font-size:10.5px;font-weight:900;display:inline-grid;place-items:center;font-variant-numeric:tabular-nums}',
'.rx-badge:empty{display:none}',
'.rx-tabs button[aria-selected="true"] .rx-badge{background:rgba(7,16,24,.24);border-color:transparent;color:var(--btn-text)}',
'.rx-tabs .rx-all{margin-left:0;border:1px solid var(--line);background:var(--soft);font-size:12px;padding:8px 12px}',
'.rx-tabs .rx-all[aria-pressed="true"]{border-color:var(--teal);color:var(--teal);background:rgba(45,212,191,.10);box-shadow:none}',
'@keyframes rxPanelIn{from{transform:translateY(10px)}to{transform:none}}',
'.rx-tabs-in>.ic-card{animation:rxPanelIn .26s cubic-bezier(.2,.8,.3,1) both}',
'@media(prefers-reduced-motion:reduce){.rx-tabs-in>.ic-card{animation:none}}',
'.ic,.ic-card{scroll-margin-top:calc(var(--rx-tab-top,62px) + 78px)}',
'@media(max-width:560px){.rx-tabs{padding:6px;gap:4px}.rx-tabs button{font-size:12.5px;padding:8px 11px;gap:6px}.rx-tabs .rx-all{font-size:11.5px;padding:7px 10px}}'
].join('');

function restoreAll() {
  panels.forEach(function (p) {
    p.style.display = '';
    p.removeAttribute('aria-hidden');
    p.classList.remove('rx-tabs-in');
  });
}
function fail() {
  if (dead) return;
  dead = true;
  restoreAll();
  if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
  if (nav) nav.style.display = '';
  var s = document.getElementById('rxTabsCSS');
  if (s && s.parentNode) s.parentNode.removeChild(s);
}

try {
  var old = document.getElementById('rxTabs');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  var oldCSS = document.getElementById('rxTabsCSS');
  if (oldCSS && oldCSS.parentNode) oldCSS.parentNode.removeChild(oldCSS);
  restoreAll();

  var style = document.createElement('style');
  style.id = 'rxTabsCSS';
  style.textContent = CSS;
  document.head.appendChild(style);

  if (nav) {
    Array.prototype.forEach.call(nav.querySelectorAll('a'), function (a) {
      var id = (a.getAttribute('href') || '').replace('#', '');
      if (LABELS[id]) LABELS[id] = (a.textContent || LABELS[id]).trim();
    });
  }

  function metrics() {
    var h = head ? head.offsetHeight : 62;
    document.documentElement.style.setProperty('--rx-tab-top', h + 'px');
  }
  metrics();

  bar = document.createElement('div');
  bar.id = 'rxTabs';
  bar.className = 'rx-tabs';
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', 'Tool sections');

  IDS.forEach(function (id) {
    var p = document.getElementById(id);
    if (!p) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'rxtab-' + id;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', id);
    b.setAttribute('aria-selected', 'false');
    b.setAttribute('data-tab', id);
    b.tabIndex = -1;
    b.innerHTML = '<span class="rx-dot"></span><span>' + LABELS[id] + '</span><span class="rx-badge" aria-hidden="true"></span>';
    p.setAttribute('role', 'tabpanel');
    p.setAttribute('aria-labelledby', b.id);
    b.addEventListener('click', function () { show(id, true); });
    b.addEventListener('keydown', function (e) {
      var i = btns.indexOf(b), n = btns.length, t = -1, k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowDown') t = (i + 1) % n;
      else if (k === 'ArrowLeft' || k === 'ArrowUp') t = (i - 1 + n) % n;
      else if (k === 'Home') t = 0;
      else if (k === 'End') t = n - 1;
      else return;
      e.preventDefault();
      btns[t].focus();
      btns[t].click();
    });
    bar.appendChild(b);
    btns.push(b);
  });

  allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = 'rx-all';
  allBtn.setAttribute('aria-pressed', 'false');
  allBtn.textContent = 'Show all';
  allBtn.title = 'Show every section at once';
  allBtn.addEventListener('click', function () { show(current === 'all' ? last : 'all', true); });
  bar.appendChild(allBtn);

  wrap.insertBefore(bar, panels[0]);
  if (nav) nav.style.display = 'none';

  function sync() {
    btns.forEach(function (b) {
      var on = b.getAttribute('data-tab') === current;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    allBtn.setAttribute('aria-pressed', String(current === 'all'));
    allBtn.textContent = current === 'all' ? 'One at a time' : 'Show all';
  }

  function emergency() {
    current = 'all';
    restoreAll();
    sync();
  }

  function verify() {
    if (dead) return;
    var set = current === 'all' ? panels : [document.getElementById(current)];
    set = set.filter(Boolean);
    if (!set.length) { emergency(); return; }
    var ok = set.some(function (p) { return p.getBoundingClientRect().height > 4; });
    if (ok) return;
    set.forEach(function (p) { p.style.display = 'block'; p.removeAttribute('aria-hidden'); });
    ok = set.some(function (p) { return p.getBoundingClientRect().height > 4; });
    if (!ok) emergency();
  }

  function repaint() {
    requestAnimationFrame(function () {
      window.dispatchEvent(new Event('resize'));
      setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 140);
    });
  }

  function show(id, scroll) {
    if (dead) return;
    try {
      if (id !== 'all' && IDS.indexOf(id) < 0) id = IDS[0];
      if (id !== 'all') last = id;
      current = id;
      panels.forEach(function (p) {
        var on = (id === 'all') || p.id === id;
        p.style.display = on ? '' : 'none';
        if (on) p.removeAttribute('aria-hidden'); else p.setAttribute('aria-hidden', 'true');
        p.classList.remove('rx-tabs-in');
        if (on && id !== 'all') { void p.offsetWidth; p.classList.add('rx-tabs-in'); }
      });
      sync();
      verify();
      try { localStorage.setItem(KEY, id); } catch (e) {}
      repaint();
      setTimeout(verify, 420);
      if (scroll) {
        var lim = bar.getBoundingClientRect().top + window.pageYOffset - (head ? head.offsetHeight : 62) - 10;
        if (window.pageYOffset > lim) window.scrollTo({ top: lim, behavior: 'smooth' });
      }
    } catch (e) { emergency(); }
  }

  function badge(id, txt) {
    var b = bar.querySelector('#rxtab-' + id + ' .rx-badge');
    if (b) b.textContent = txt || '';
  }
  function counts() {
    if (dead) return;
    try {
      var fk = document.getElementById('formkit');
      if (fk) { var n = fk.querySelectorAll('.fp-view.on').length; badge('formkit', n ? n + '/2' : ''); }
      var bl = document.getElementById('btList');
      if (bl) { var m = bl.querySelectorAll('.bt-item').length; badge('batch', m ? String(m) : ''); }
    } catch (e) {}
  }

  var start = 'single';
  try { var s = localStorage.getItem(KEY); if (s && (s === 'all' || IDS.indexOf(s) >= 0)) start = s; } catch (e) {}
  var hh = (location.hash || '').replace('#', '');
  if (IDS.indexOf(hh) >= 0) start = hh;
  show(start, false);
  counts();

  window.addEventListener('hashchange', function () {
    var id = (location.hash || '').replace('#', '');
    if (IDS.indexOf(id) >= 0 && id !== current) show(id, true);
  });

  if (window.MutationObserver) {
    var fk = document.getElementById('formkit');
    if (fk) new MutationObserver(counts).observe(fk, { subtree: true, attributes: true, attributeFilter: ['class'] });
    var bl = document.getElementById('btList');
    if (bl) new MutationObserver(counts).observe(bl, { childList: true });
  }

  var rt = null;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { metrics(); verify(); }, 120);
  });

  window.__rxTabs = { show: show, all: emergency, current: function () { return current; } };
} catch (e) {
  fail();
}
})();