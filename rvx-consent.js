/*! Ruvixsa consent + Google Analytics v1 — GA loads only after Accept. */
(function () {
'use strict';

var GA_ID = 'G-8GVV82VD43';          // <-- apna Google Analytics Measurement ID
var KEY = 'rvx-consent';
var loaded = false, bar = null;

function ready(id) { return typeof id === 'string' && /^G-[A-Z0-9]{6,}$/.test(id) && id.indexOf('XXXX') < 0; }
function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
function put(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

function loadGA() {
  if (loaded || !ready(GA_ID)) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
  document.head.appendChild(s);
}

var CSS =
'#rvxC{position:fixed;left:12px;right:12px;bottom:12px;z-index:60;max-width:660px;margin:0 auto;box-sizing:border-box;' +
'background:var(--card,#0e1120);color:var(--text,#f4f6fb);border:1px solid var(--line,#222741);border-radius:14px;' +
'padding:14px 16px;box-shadow:0 18px 50px rgba(0,0,0,.35);font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;' +
'font-size:13.5px;line-height:1.6}' +
'#rvxC p{margin:0 0 10px;color:var(--muted,#b3bad0)}' +
'#rvxC b{color:var(--text,#f4f6fb)}' +
'#rvxC a{color:var(--teal,#2dd4bf)}' +
'#rvxC .rvxCb{display:flex;gap:8px;flex-wrap:wrap}' +
'#rvxC button{padding:9px 16px;border-radius:10px;font:inherit;font-size:13px;font-weight:800;cursor:pointer;' +
'border:1px solid var(--line,#222741);background:var(--soft,#151a31);color:var(--text,#f4f6fb)}' +
'#rvxC button:hover{border-color:var(--teal,#2dd4bf)}' +
'#rvxC button.ok{border:0;background:var(--btn-grad,linear-gradient(135deg,#8b7cf6,#2dd4bf));color:var(--btn-text,#071018)}' +
'#rvxC button:focus-visible{outline:2px solid var(--teal,#2dd4bf);outline-offset:2px}';

function close() { if (bar) { bar.remove(); bar = null; } }

function choose(v) {
  put(v);
  close();
  if (v === 'granted') loadGA();
}

function open() {
  if (bar) return;
  if (!document.getElementById('rvxCss')) {
    var st = document.createElement('style');
    st.id = 'rvxCss'; st.textContent = CSS;
    document.head.appendChild(st);
  }
  bar = document.createElement('div');
  bar.id = 'rvxC';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Analytics consent');
  bar.innerHTML =
    '<p><b>Optional analytics.</b> We use Google Analytics to see which tools are useful. ' +
    'It sets cookies and sends page visits to Google. Nothing loads unless you accept. ' +
    '<a href="/privacy.html">Privacy policy</a></p>' +
    '<div class="rvxCb">' +
    '<button type="button" class="ok" id="rvxA">Accept</button>' +
    '<button type="button" id="rvxD">Decline</button>' +
    '</div>';
  document.body.appendChild(bar);
  document.getElementById('rvxA').onclick = function () { choose('granted'); };
  document.getElementById('rvxD').onclick = function () { choose('denied'); };
}

function boot() {
  var c = get();
  if (c === 'granted') { loadGA(); return; }
  if (c === 'denied') return;
  if (ready(GA_ID)) open();
}

document.addEventListener('click', function (e) {
  var t = e.target && e.target.closest ? e.target.closest('[data-rvx-consent]') : null;
  if (!t) return;
  e.preventDefault();
  open();
});

window.rvxConsent = {
  open: open,
  reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} open(); },
  state: get
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
})();