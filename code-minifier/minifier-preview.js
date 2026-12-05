/*! Ruvixsa Preview Engine v1 — self-contained, reads only from the DOM. */
(function () {
'use strict';

var $ = function (id) { return document.getElementById(id); };
var frame = $('pvf'), out = $('out'), src = $('src'), panel = $('pv'),
    langSel = $('lang'), allow = $('oPS'), tO = $('tO'), tM = $('tM'), lbl = $('pvl');
if (!frame || !out || !src) return;

var view = 'o';

function detect(s) {
  var t = (s || '').trim();
  if (!t) return '';
  if (/^[\[{]/.test(t)) { try { JSON.parse(t); return 'json'; } catch (e) {} }
  if (/<!doctype html|<html|<head|<body|<div|<span|<p[\s>]|<table|<ul|<b:|<\?php/i.test(t)) return 'html';
  if (/\{[^}]*:[^}]*\}/.test(t) && /^[^<]*[#.:@\w\-\[\]="'*> ,]+\s*\{/.test(t)) return 'css';
  if (/\b(function|const|let|var|=>|console\.|import\s|require\()/.test(t)) return 'js';
  return 'html';
}

function lang() {
  var v = langSel ? langSel.value : 'auto';
  return (v && v !== 'auto') ? v : detect(out.value || src.value);
}

var PAGE_BG = '#f6f7fb', INK = '#12152a', MUTE = '#4a5474', LINE = '#e0e4f0', TEAL = '#0d9488';

function shell(inner, extra) {
  return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<style>html,body{margin:0}body{background:' + PAGE_BG + ';color:' + INK +
    ';font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;padding:18px;line-height:1.6}' +
    '::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track{background:#eceffa}' +
    '::-webkit-scrollbar-thumb{background:#c3c9e0;border-radius:8px;border:2px solid #eceffa}' +
    '::-webkit-scrollbar-thumb:hover{background:' + TEAL + '}' +
    (extra || '') + '</style></head><body>' + inner + '</body></html>';
}

function message(title, body) {
  return shell('<div style="max-width:520px;margin:8vh auto;background:#fff;border:1px solid ' + LINE +
    ';border-radius:14px;padding:22px;box-shadow:0 10px 30px rgba(31,41,55,.07)">' +
    '<div style="font-size:12px;font-weight:800;letter-spacing:.08em;color:' + TEAL + '">PREVIEW</div>' +
    '<h2 style="margin:8px 0 6px;font-size:19px">' + title + '</h2>' +
    '<p style="margin:0;color:' + MUTE + ';font-size:14px">' + body + '</p></div>');
}

var CSS_SAMPLE =
  '<h1>Heading one</h1><h2>Heading two</h2><h3>Heading three</h3>' +
  '<p>A paragraph with <a href="#">a link</a>, <b>bold</b>, <i>italic</i> and <code>inline code</code>.</p>' +
  '<div class="card"><div class="box"><h2>Card title</h2><p>Card body text sits here.</p>' +
  '<span class="tag">Free</span> <span class="tag">Tools</span></div></div>' +
  '<ul><li>First item</li><li>Second item</li></ul><ol><li>Step one</li><li>Step two</li></ol>' +
  '<button>Button</button> <a class="btn" href="#">Link button</a>' +
  '<p><input type="text" placeholder="Text field"> <input type="checkbox" checked> <select><option>Option</option></select></p>' +
  '<table><thead><tr><th>Name</th><th>Size</th></tr></thead><tbody><tr><td>index.html</td><td>12 KB</td></tr>' +
  '<tr><td>style.css</td><td>4 KB</td></tr></tbody></table>' +
  '<header class="header">Header</header><nav class="nav">Nav</nav>' +
  '<main class="main">Main</main><footer class="footer">Footer</footer>' +
  '<div class="container"><div class="row"><div class="col">Column</div></div></div>';

function stripScripts(h) {
  return h.replace(/<script[\s\S]*?<\/script>/gi, '')
          .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

function jsonView(text) {
  var pretty;
  try { pretty = JSON.stringify(JSON.parse(text), null, 2); }
  catch (e) { return message('JSON is not valid', 'The preview cannot format this JSON: ' + e.message); }
  var esc = pretty.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  esc = esc.replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
    function (m, str, colon, kw, num) {
      if (str) return '<span style="color:' + (colon ? '#6d5ef0' : '#0d9488') + '">' + str + '</span>' + (colon || '');
      if (kw) return '<span style="color:#b45309">' + kw + '</span>';
      if (num) return '<span style="color:#2b7fc0">' + num + '</span>';
      return m;
    });
  return shell('<pre style="margin:0;background:#fff;border:1px solid ' + LINE + ';border-radius:12px;' +
    'padding:16px;overflow:auto;font:13px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;' +
    'white-space:pre-wrap;word-break:break-word">' + esc + '</pre>');
}

function render() {
  var L = lang();
  var code = view === 'o' ? src.value : out.value;
  var name = view === 'o' ? 'Original' : 'Minified';

  if (tO) tO.className = 'cc-btn' + (view === 'o' ? ' primary' : '');
  if (tM) tM.className = 'cc-btn' + (view === 'm' ? ' primary' : '');

  if (L === 'js') {
    if (panel) panel.hidden = true;
    return;
  }
  if (panel) panel.hidden = false;

  if (!code.trim()) {
    frame.srcdoc = message('Nothing to show yet', 'Run Minify first, then come back to the preview. The ' + name.toLowerCase() + ' side is empty right now.');
    if (lbl) lbl.textContent = 'Showing: ' + name + ' — empty.';
    return;
  }

  var doc;
  if (L === 'json') {
    doc = jsonView(code);
    if (lbl) lbl.textContent = 'Showing: ' + name + ' JSON, formatted for reading. JSON has no visual layout.';
  } else if (L === 'css') {
    doc = shell(CSS_SAMPLE, code);
    if (lbl) lbl.textContent = 'Showing: ' + name + '. CSS is applied to a sample page, so only rules that match these elements will change anything.';
  } else {
    var scriptsOn = allow && allow.checked;
    var body = scriptsOn ? code : stripScripts(code);
    doc = /<html[\s>]/i.test(body) ? body : shell(body);
    if (lbl) lbl.textContent = 'Showing: ' + name + ' HTML.' + (scriptsOn ? ' Scripts are allowed.' : ' Scripts are removed for safety.');
  }
  frame.srcdoc = doc;
}

function schedule() { [120, 400, 1000, 2200].forEach(function (ms) { setTimeout(render, ms); }); }

['bGo', 'bBeau', 'bUse', 'bUndo'].forEach(function (id) {
  var b = $(id);
  if (!b) return;
  var orig = b.onclick;
  b.onclick = function () {
    var r = orig ? orig.apply(this, arguments) : undefined;
    Promise.resolve(r).then(schedule, schedule);
    return r;
  };
});

if (tO) tO.addEventListener('click', function () { view = 'o'; render(); });
if (tM) tM.addEventListener('click', function () { view = 'm'; render(); });
if (allow) allow.addEventListener('change', render);
if (langSel) langSel.addEventListener('change', render);

window.rvxPreview = render;
render();
})();