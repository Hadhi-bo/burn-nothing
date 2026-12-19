/* Burn Nothing - Burn Log. Plain JavaScript, no build step. Data stays on the device (localStorage). */
(function () {
  'use strict';

  /* ---------- constants (all assumptions are explained in the About page) ---------- */
  var CARBON_FRAC = 0.70, CO2_RATIO = 44 / 12, PERMANENCE = 0.74; // 1 kg biochar -> ~1.9 kg CO2 (estimate)
  var YIELD_LOW = 10, YIELD_HIGH = 35, TEMP_LOW = 450, TEMP_HIGH = 800, MAX_WASTE = 5000, MIN_WASTE = 5;
  var MIX_RATE = 2; // kg biochar per palm: planning assumption, to be confirmed by trials
  var KEY = 'burnnothing.app.v1';
  var SITE_URL = '../';

  /* ---------- tiny helpers ---------- */
  var $app = document.getElementById('app');
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'value') el.value = v;
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { add(el, x); });
    else if (c.nodeType) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs) {
    var el = document.createElementNS(SVGNS, tag);
    for (var k in attrs || {}) el.setAttribute(k, attrs[k]);
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function today() { var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function nf(n, d) { return Number(n).toLocaleString('en', { maximumFractionDigits: d === undefined ? 1 : d }); }
  function parseNum(v) {
    var x = String(v === undefined || v === null ? '' : v).trim()
      .replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 1632; })
      .replace(/[\u06F0-\u06F9]/g, function (c) { return c.charCodeAt(0) - 1776; })
      .replace(/[\u066B,]/g, '.');
    if (!/^(\d+\.?\d*|\.\d+)$/.test(x)) return NaN;
    return Number(x);
  }
  function sum(a, f) { return a.reduce(function (t, x) { return t + f(x); }, 0); }

  /* ---------- state ---------- */
  function blank() {
    return { v: 1, settings: { lang: 'ar', role: null, farmCode: '', operatorCode: '', includeSample: true, sync: { url: '', token: '', last: '' } }, farms: [], burns: [], sands: [] };
  }
  function load() {
    try { var j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 1) { var b = blank(); j.settings = Object.assign(b.settings, j.settings || {}); j.settings.sync = Object.assign(b.settings.sync, j.settings.sync || {}); return Object.assign(b, j); } } catch (e) { /* ignore */ }
    return blank();
  }
  var S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast(t('storageFull')); } }

  /* ---------- i18n ---------- */
  function T(L) { return window.I18N[L || S.settings.lang]; }
  function tt(L, key, vars) {
    var v = T(L)[key]; if (v === undefined) v = window.I18N.en[key]; if (v === undefined) return key;
    if (typeof v !== 'string') return v;
    return v.replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; });
  }
  function t(key, vars) { return tt(S.settings.lang, key, vars); }
  function applyLang() {
    var L = S.settings.lang;
    document.documentElement.lang = L; document.documentElement.dir = L === 'ar' ? 'rtl' : 'ltr';
    document.title = t('appName');
  }

  /* ---------- domain logic ---------- */
  function calc(b) {
    var y = b.wasteKg > 0 ? b.charKg / b.wasteKg * 100 : 0;
    return { yield: y, co2: b.charKg * CARBON_FRAC * CO2_RATIO * PERMANENCE };
  }
  function warningsFor(b) {
    var w = [], c = calc(b);
    if (b.wasteKg < MIN_WASTE) w.push({ k: 'wSmall', p: {} });
    if (c.yield < YIELD_LOW) w.push({ k: 'wYieldLow', p: { y: nf(c.yield) } });
    if (c.yield > YIELD_HIGH) w.push({ k: 'wYieldHigh', p: { y: nf(c.yield) } });
    if (b.tempC !== null && b.tempC !== undefined && b.tempC !== '') {
      if (b.tempC < TEMP_LOW) w.push({ k: 'wTempLow', p: { t: nf(b.tempC, 0) } });
      if (b.tempC > TEMP_HIGH) w.push({ k: 'wTempHigh', p: { t: nf(b.tempC, 0) } });
    }
    if (b.smoke === 'heavy') w.push({ k: 'wSmokeHeavy', p: {} });
    return w;
  }
  function validateWeights(waste, ch) {
    var e = {};
    if (!(waste > 0)) e.waste = 'errWasteReq'; else if (waste > MAX_WASTE) e.waste = 'errWasteMax';
    if (!(ch > 0)) e.char = 'errCharReq'; else if (waste > 0 && ch >= waste) e.char = 'errCharMore';
    return e;
  }
  function farmById(id) { return S.farms.filter(function (f) { return f.id === id; })[0]; }
  function visibleFarms() {
    if (S.settings.role === 'farmer') return S.farms.filter(function (f) { return f.code === S.settings.farmCode; });
    return S.farms;
  }
  function visibleBurns() {
    var ids = visibleFarms().map(function (f) { return f.id; });
    return S.burns.filter(function (b) { return ids.indexOf(b.farmId) >= 0; });
  }
  function visibleSands() {
    var ids = visibleFarms().map(function (f) { return f.id; });
    return S.sands.filter(function (b) { return !b.farmId || ids.indexOf(b.farmId) >= 0; });
  }
  function agg(bs) {
    var w = sum(bs, function (b) { return b.wasteKg; }), c = sum(bs, function (b) { return b.charKg; });
    return { n: bs.length, w: w, c: c, y: w ? c / w * 100 : 0, co2: sum(bs, function (b) { return calc(b).co2; }) };
  }
  function sandStats(rec) {
    var sets = rec.sets, hA = 0, hB = 0;
    sets.forEach(function (x) { hA += x.a1 - x.a0; hB += x.b1 - x.b0; });
    hA /= sets.length; hB /= sets.length;
    return { heldA: hA, heldB: hB, gain: hA > 0 ? (hB - hA) / hA * 100 : NaN };
  }

  /* ---------- reports ---------- */
  function reportData(b, L) {
    var f = farmById(b.farmId) || { code: '?' }, c = calc(b), lines = [], q = function (k, v) { return tt(L, k, v); };
    var title = q('reportTitle') + ' - ' + q('brand') + (b.sample ? ' ' + q('sampleReportTag') : '');
    lines.push('*' + title + '*');
    lines.push(q('farm') + ': ' + f.code + (f.label ? ' (' + f.label + ')' : ''));
    lines.push(q('date') + ': ' + b.date);
    if (b.operatorCode) lines.push(q('reportOperator') + ': ' + b.operatorCode);
    lines.push('');
    lines.push(q('waLabel') + ': ' + nf(b.wasteKg) + ' ' + q('kg'));
    lines.push(q('waChar') + ': ' + nf(b.charKg) + ' ' + q('kg'));
    lines.push(q('waYield') + ': ' + nf(c.yield) + '%');
    lines.push(q('reportBurnedNot') + ': ' + nf(b.wasteKg) + ' ' + q('kg'));
    lines.push(q('co2ReportLine', { c: nf(c.co2) }));
    var w = warningsFor(b);
    if (w.length) {
      lines.push(''); lines.push('*' + q('reportWarnings') + '*');
      w.forEach(function (x) { lines.push('- ' + q(x.k, x.p)); });
    }
    lines.push(''); lines.push('*' + q('mixTitle') + '*');
    if (f.palms) {
      lines.push(q('mixLine', { c: nf(b.charKg), p: nf(f.palms, 0), pp: nf(b.charKg / f.palms, 2) }));
    } else lines.push(q('mixLineNoPalms', { c: nf(b.charKg) }));
    lines.push(q('mixAdvice', { r: MIX_RATE, n: nf(b.charKg / MIX_RATE, 1) }));
    lines.push(''); lines.push('*' + q('farmerBenefit') + '*');
    lines.push('- ' + q('benefitWater'));
    var tests = S.sands.filter(function (x) { return x.farmId === b.farmId; }).sort(function (a, z) { return z.date < a.date ? -1 : 1; });
    if (tests.length) {
      var st = sandStats(tests[0]);
      if (isFinite(st.gain)) lines.push('- ' + q('benefitFarmTest', { g: nf(st.gain, 0), si: tests[0].standIn ? ' (' + q('standIn') + ')' : '' }));
    }
    lines.push('- ' + q('benefitSoil'));
    lines.push('- ' + q('benefitReward', { w: nf(b.wasteKg) }));
    lines.push(''); lines.push(q('reportFooter'));
    return lines.join('\n');
  }

  /* ---------- UI plumbing ---------- */
  var toastTimer;
  function toast(msg) {
    var old = document.querySelector('.toast'); if (old) old.remove();
    var el = h('div', { class: 'toast', role: 'status' }, msg); document.body.appendChild(el);
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.remove(); }, 3200);
  }
  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain' }), a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function csvCell(v) {
    var x = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(x)) x = "'" + x;
    return /[",\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x;
  }
  function toCsv(rows) { return '\ufeff' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n'); }
  function sampleBadge(r) { return r && r.sample ? h('span', { class: 'badge' }, t('sample')) : null; }
  function field(id, label, help, input, err, required) {
    return h('div', { class: 'field' },
      h('label', { for: id }, label, required ? h('span', { class: 'req', 'aria-hidden': 'true' }, '*') : null),
      help ? h('span', { class: 'help', id: id + '-h' }, help) : null,
      input,
      h('div', { class: 'err', id: id + '-e', role: 'alert' }, err ? t(err) : ''));
  }
  function setErr(id, key) {
    var e = document.getElementById(id + '-e'), i = document.getElementById(id);
    if (e) e.textContent = key ? t(key) : '';
    if (i) { if (key) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); }
  }
  function farmSelect(id, selected, optional) {
    var sel = h('select', { id: id, 'aria-describedby': id + '-e' },
      h('option', { value: '' }, optional ? '—' : t('chooseFarmPlaceholder')),
      visibleFarms().map(function (f) { return h('option', { value: f.id, selected: f.id === selected }, f.code + (f.label ? ' · ' + f.label : '') + (f.sample ? ' · ' + t('sample') : '')); }));
    return sel;
  }

  /* ---------- layout ---------- */
  var ICONS = {
    home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
    flame: 'M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9z',
    list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    farm: 'M3 21h18M5 21V10l7-5 7 5v11M10 21v-6h4v6',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    cup: 'M6 4h12l-1.6 14.4A2 2 0 0114.4 20H9.6a2 2 0 01-2-1.6L6 4zM6.6 9h10.8',
    report: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
    info: 'M12 8h.01M11 12h1v5h1M12 3a9 9 0 100 18 9 9 0 000-18z',
    arrow: 'M9 6l6 6-6 6'
  };
  function icon(n) { return s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: ICONS[n] })); }

  function shell(content, route) {
    var L = S.settings.lang, op = S.settings.role === 'operator';
    var hdr = h('header', { class: 'top' },
      h('a', { class: 'brandmark', href: '#/' }, h('img', { src: 'icons/logo.svg', alt: '', width: 32, height: 32 }), h('span', { class: 'name' }, t('brand'))),
      S.settings.role ? h('span', { class: 'pill' }, t(op ? 'roleOperatorShort' : 'roleFarmerShort')) : null,
      h('button', { type: 'button', class: 'langbtn', lang: L === 'ar' ? 'en' : 'ar', onclick: function () { S.settings.lang = L === 'ar' ? 'en' : 'ar'; save(); applyLang(); render(); } }, t('langSwitch')));
    var banner = h('div', { class: 'banner noprint' }, h('span', { class: 'chip' }, t('protoChip')), h('span', { class: 'btext' }, t('notBuiltBanner')));
    var nav = null;
    if (S.settings.role) {
      var items = op ? [['/', 'navHome', 'home'], ['/new', 'navNew', 'flame'], ['/burns', 'navBurns', 'list'], ['/farms', 'navFarms', 'farm'], ['/more', 'navMore', 'more']]
        : [['/', 'navHome', 'home'], ['/burns', 'navBurns', 'list'], ['/more', 'navMore', 'more']];
      nav = h('nav', { class: 'tabs', 'aria-label': t('brand') }, items.map(function (it) {
        var cur = route === it[0] || (it[0] === '/more' && ['/sand', '/checklist', '/settings', '/about', '/print'].indexOf(route) >= 0) || (it[0] === '/burns' && route === '/burn');
        return h('a', { href: '#' + it[0], 'aria-current': cur ? 'page' : null }, icon(it[2]), t(it[1]));
      }));
    }
    $app.textContent = '';
    $app.appendChild(hdr); $app.appendChild(banner);
    $app.appendChild(h('main', { id: 'main', tabindex: '-1' }, content));
    if (nav) $app.appendChild(nav);
  }

  /* ---------- router ---------- */
  var routes = {};
  function render() {
    applyLang();
    var hash = location.hash.replace(/^#/, '') || '/', parts = hash.split('/'), route = '/' + (parts[1] || ''), arg = parts[2];
    if (!S.settings.role) { shell(viewWelcome(), '/welcome'); return; }
    if (S.settings.role === 'farmer' && ['/new', '/farms'].indexOf(route) >= 0) route = '/';
    var fn = routes[route] || routes['/'];
    shell(fn(arg), route);
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', render);

  /* ---------- welcome / roles ---------- */
  function heroArt() {
    var g = s('svg', { viewBox: '0 0 200 160' });
    g.appendChild(s('circle', { cx: 150, cy: 42, r: 26, fill: '#F2C46D', opacity: '.9' }));
    g.appendChild(s('path', { d: 'M0 130 Q50 104 100 120 T200 112 V160 H0Z', fill: '#E9D9B0', opacity: '.55' }));
    g.appendChild(s('path', { d: 'M0 142 Q60 122 120 138 T200 132 V160 H0Z', fill: '#F3E7C6', opacity: '.7' }));
    g.appendChild(s('path', { d: 'M70 140 C72 110 74 85 78 62', stroke: '#6B4F2A', 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round' }));
    ['M78 62 C60 50 42 52 28 64', 'M78 62 C70 42 58 32 44 30', 'M78 62 C84 40 96 30 112 30', 'M78 62 C98 52 116 56 128 68', 'M78 62 C92 64 104 76 108 92', 'M78 62 C64 66 54 78 50 94'].forEach(function (d) {
      g.appendChild(s('path', { d: d, stroke: '#A8D5B0', 'stroke-width': 6, fill: 'none', 'stroke-linecap': 'round' }));
    });
    g.appendChild(s('path', { d: 'M150 118 c10 -14 4 -22 0 -30 c-1 8 -9 10 -9 20 a9 9 0 0 0 9 10z', fill: '#F08A3C', opacity: '.95' }));
    g.appendChild(s('path', { d: 'M168 128 c6 -9 6 -16 0 -22 c-6 6 -6 13 0 22z', fill: '#7FC8E8' }));
    return g;
  }

  function viewWelcome() {
    var codeInput = h('input', { type: 'text', id: 'fc', autocomplete: 'off', autocapitalize: 'characters', dir: 'ltr', 'aria-describedby': 'fc-h fc-e' });
    var farmerBox = h('div', { class: 'card', hidden: true },
      field('fc', t('farmCodeLabel'), t('farmCodeHelp'), codeInput, null, true),
      h('button', { class: 'btn', type: 'button', onclick: function () {
        var code = codeInput.value.trim().toUpperCase();
        if (code === 'SAMPLE-A' || code === 'SAMPLE-B') { loadSample(); S.settings.includeSample = true; }
        var f = S.farms.filter(function (x) { return x.code === code; })[0];
        if (!code || !f) { setErr('fc', 'farmCodeUnknown'); return; }
        S.settings.role = 'farmer'; S.settings.farmCode = code; save(); location.hash = '#/'; render();
      } }, t('continue')),
      h('button', { class: 'btn secondary', type: 'button', style: 'margin-top:.75rem', onclick: function () { loadSample(); S.settings.includeSample = true; S.settings.role = 'farmer'; S.settings.farmCode = 'SAMPLE-A'; save(); location.hash = '#/'; render(); } }, t('tryFarmerSample')),
      h('p', { class: 'muted small' }, t('tryFarmerSampleDesc')));
    var hero = h('section', { class: 'hero' },
      h('div', { class: 'heroart', 'aria-hidden': 'true' }, heroArt()),
      h('p', { class: 'kicker' }, t('heroKicker')),
      h('h1', null, t('tagline')),
      h('p', { class: 'lead' }, t('welcomeText')),
      h('button', { class: 'btn big light', type: 'button', onclick: function () { loadSample(); S.settings.role = 'operator'; S.settings.includeSample = true; save(); location.hash = '#/'; render(); } }, t('trySample'), icon('arrow')),
      h('p', { class: 'herosub' }, t('trySampleDesc')));
    return h('div', null, hero,
      h('h2', { class: 'section' }, t('chooseRole')),
      h('div', { class: 'roles' },
        h('button', { class: 'rolecard', type: 'button', onclick: function () { S.settings.role = 'operator'; save(); location.hash = '#/'; render(); } },
          h('span', { class: 'ricon' }, icon('flame')), h('span', { class: 'rtitle' }, t('roleOperator')), h('span', { class: 'rdesc' }, t('roleOperatorDesc')), h('span', { class: 'rgo' }, icon('arrow'))),
        h('button', { class: 'rolecard', type: 'button', onclick: function () { farmerBox.hidden = !farmerBox.hidden; if (!farmerBox.hidden) codeInput.focus(); } },
          h('span', { class: 'ricon alt' }, icon('farm')), h('span', { class: 'rtitle' }, t('roleFarmer')), h('span', { class: 'rdesc' }, t('roleFarmerDesc')), h('span', { class: 'rgo' }, icon('arrow')))),
      farmerBox,
      h('p', { class: 'muted small' }, t('roleNote')), h('p', { class: 'muted small' }, t('reviewNote')));
  }

  /* ---------- dashboard ---------- */
  var dashFarm = '';
  function filteredBurns(farmId, includeSample) {
    return visibleBurns().filter(function (b) { return (!farmId || b.farmId === farmId) && (includeSample || !b.sample); });
  }
  function tile(title, value, unit, help, est) {
    return h('div', { class: 'tile' + (est ? ' est' : '') }, h('div', { class: 't' }, title), h('div', { class: 'v' }, value, unit ? h('small', null, ' ' + unit) : null), help ? h('div', { class: 'h' }, help) : null);
  }
  function barsByFarm(bs) {
    var map = {};
    bs.forEach(function (b) { var f = farmById(b.farmId); var k = f ? f.code : '?'; map[k] = (map[k] || 0) + b.wasteKg; });
    var keys = Object.keys(map).sort(function (a, z) { return map[z] - map[a]; }).slice(0, 10), max = Math.max.apply(null, keys.map(function (k) { return map[k]; })) || 1;
    var rowH = 28, W = 320, labelW = 78, svg = s('svg', { class: 'chart', viewBox: '0 0 ' + W + ' ' + (keys.length * rowH + 4), role: 'img', 'aria-label': t('chartWasteByFarm'), direction: 'ltr' });
    keys.forEach(function (k, i) {
      var y = i * rowH + 2, w = Math.max(2, (W - labelW - 60) * map[k] / max);
      svg.appendChild(s('text', { x: 0, y: y + 17 }, k));
      svg.appendChild(s('rect', { x: labelW, y: y + 3, width: w, height: 18, rx: 4, fill: '#2A7048' }));
      svg.appendChild(s('text', { x: labelW + w + 5, y: y + 17, class: 'val' }, nf(map[k])));
    });
    return svg;
  }
  function yieldChart(bs) {
    var list = bs.slice().sort(function (a, z) { return a.date < z.date ? -1 : 1; }).slice(-12);
    var W = 320, H = 170, pl = 30, pt = 14, pb = 26, maxY = Math.max(45, Math.ceil(Math.max.apply(null, list.map(function (b) { return calc(b).yield; })) / 5) * 5);
    var ph = H - pt - pb, pw = W - pl - 6, bw = Math.min(26, pw / list.length - 6);
    function Y(v) { return pt + ph - v / maxY * ph; }
    var svg = s('svg', { class: 'chart', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': t('chartYieldByBurn'), direction: 'ltr' });
    svg.appendChild(s('rect', { x: pl, y: Y(YIELD_HIGH), width: pw, height: Y(YIELD_LOW) - Y(YIELD_HIGH), fill: '#E1EEE5' }));
    [0, 10, 35].forEach(function (g) { svg.appendChild(s('line', { x1: pl, x2: pl + pw, y1: Y(g), y2: Y(g), stroke: '#D9D0B8', 'stroke-width': 1 })); svg.appendChild(s('text', { x: pl - 4, y: Y(g) + 4, 'text-anchor': 'end' }, g)); });
    list.forEach(function (b, i) {
      var v = calc(b).yield, x = pl + (i + .5) * pw / list.length - bw / 2, out = v < YIELD_LOW || v > YIELD_HIGH;
      svg.appendChild(s('rect', { x: x, y: Y(v), width: bw, height: Math.max(1, Y(0) - Y(v)), rx: 3, fill: out ? '#B7791F' : '#2A7048' }));
      svg.appendChild(s('text', { x: x + bw / 2, y: Y(v) - 3, 'text-anchor': 'middle', class: 'val' }, nf(v, 0)));
      svg.appendChild(s('text', { x: x + bw / 2, y: H - 10, 'text-anchor': 'middle' }, b.date.slice(5)));
    });
    return svg;
  }
  function burnTable(bs) {
    return h('div', { class: 'tablewrap' }, h('table', { class: 'data' },
      h('thead', null, h('tr', null, [t('date'), t('farm'), t('waste'), t('char'), t('yieldPct'), t('co2Est')].map(function (x) { return h('th', { scope: 'col' }, x); }))),
      h('tbody', null, bs.slice().sort(function (a, z) { return a.date < z.date ? 1 : -1; }).map(function (b) {
        var f = farmById(b.farmId), c = calc(b);
        return h('tr', null, h('td', null, b.date), h('td', null, f ? f.code : '?', sampleBadge(b)), h('td', null, nf(b.wasteKg)), h('td', null, nf(b.charKg)), h('td', null, nf(c.yield)), h('td', null, nf(c.co2)));
      }))));
  }
  routes['/'] = function () {
    var op = S.settings.role === 'operator', hasSample = visibleBurns().some(function (b) { return b.sample; });
    var wrap = h('div', null);
    function draw() {
      wrap.textContent = '';
      var bs = filteredBurns(dashFarm, S.settings.includeSample), a = agg(bs);
      var controls = h('div', { class: 'card row noprint' },
        op ? h('div', { class: 'grow' }, h('label', { for: 'df', class: 'lbl' }, t('farmFilter')),
          (function () { var sel = h('select', { id: 'df', onchange: function (e) { dashFarm = e.target.value; draw(); } }, h('option', { value: '' }, t('allFarms')), S.farms.map(function (f) { return h('option', { value: f.id, selected: f.id === dashFarm }, f.code + (f.sample ? ' · ' + t('sample') : '')); })); return sel; })()) : null,
        hasSample ? h('label', { class: 'check', style: 'border:0' }, h('input', { type: 'checkbox', checked: S.settings.includeSample, onchange: function (e) { S.settings.includeSample = e.target.checked; save(); draw(); } }), t('includeSample')) : null);
      wrap.appendChild(controls);
      if (!bs.length) { wrap.appendChild(h('div', { class: 'card' }, h('p', null, t('noData')), op ? h('a', { class: 'btn', href: '#/new' }, t('newBurn')) : null)); return; }
      if (bs.some(function (b) { return b.sample; })) wrap.appendChild(h('div', { class: 'alert warn' }, h('b', { class: 'ic' }, '!'), t('sampleBanner')));
      wrap.appendChild(h('div', { class: 'tiles' },
        tile(t('tileWaste'), nf(a.w), t('kg'), t('tileWasteHelp')), tile(t('tileChar'), nf(a.c), t('kg')),
        tile(t('tileYield'), nf(a.y), '%', t('tileYieldHelp')), tile(t('tileCo2'), nf(a.co2), t('kg'), t('tileCo2Help'), true), tile(t('tileBurns'), nf(a.n, 0))));
      wrap.appendChild(h('div', { class: 'card' }, h('h3', null, t('chartYieldByBurn')), h('p', { class: 'muted' }, t('chartYieldHelp')), yieldChart(bs)));
      if (!dashFarm && visibleFarms().length > 1) wrap.appendChild(h('div', { class: 'card' }, h('h3', null, t('chartWasteByFarm')), barsByFarm(bs)));
      wrap.appendChild(h('details', { class: 'card' }, h('summary', null, t('tableView')), burnTable(bs)));
      wrap.appendChild(h('a', { class: 'btn secondary noprint', href: '#/print' }, t('printDash')));
    }
    draw();
    var all = agg(filteredBurns('', S.settings.includeSample));
    var top = h('section', { class: 'homehero' },
      h('p', { class: 'kicker' }, op ? t('homeHello') : t('farmerHello') + (S.settings.farmCode ? ' · ' + S.settings.farmCode : ''), S.settings.includeSample && visibleBurns().some(function (b) { return b.sample; }) ? h('span', { class: 'badge' }, t('sample')) : null),
      h('div', { class: 'bignum' }, nf(all.w, 0)), h('p', { class: 'bigcap' }, t('homeKept')),
      h('div', { class: 'heroStats' },
        h('span', null, h('b', null, nf(all.c, 0)), ' ', t('kg'), ' · ', t('tileChar')),
        h('span', null, h('b', null, nf(all.n, 0)), ' · ', t('navBurns'))));
    var qa = function (href, ic, title, desc, tone) { return h('a', { class: 'qa ' + (tone || ''), href: href }, h('span', { class: 'qicon' }, icon(ic)), h('span', { class: 'qtitle' }, title), h('span', { class: 'qdesc' }, desc)); };
    var quick = op ? h('nav', { class: 'quick', 'aria-label': t('homeHello') },
      qa('#/new', 'flame', t('newBurn'), t('qLogDesc'), 'primary'),
      qa('#/sand', 'cup', t('qSand'), t('qSandDesc')),
      qa('#/farms', 'farm', t('navFarms'), t('qFarmsDesc')),
      qa('#/burns', 'report', t('qReports'), t('qReportsDesc'))) : h('nav', { class: 'quick' }, qa('#/burns', 'report', t('qReports'), t('qReportsDesc'), 'primary'));
    return h('div', null, top, quick, h('h2', { class: 'section' }, t('insights')), wrap);
  };

  /* ---------- burn wizard ---------- */
  var draft = null;
  function newDraft() {
    return { step: 1, farmId: '', date: today(), ck: [], wasteKg: '', charKg: '', tempC: '', noThermo: false, smoke: '', operatorCode: S.settings.operatorCode || '', notes: '', ckDuring: false };
  }
  routes['/new'] = function () {
    if (!draft) draft = newDraft();
    var d = draft, root = h('div', null);
    function go(n) { d.step = n; draw(); window.scrollTo(0, 0); }
    function head() {
      return [h('h1', null, t('newBurn')),
        h('div', { class: 'steps', role: 'img', 'aria-label': t('step', { n: d.step, total: 4 }) }, [1, 2, 3, 4].map(function (i) { return h('i', { class: i <= d.step ? 'on' : '' }); })),
        h('p', { class: 'muted' }, t('step', { n: d.step, total: 4 }) + ' · ' + t('step' + d.step))];
    }
    function nav(nextFn, label, disabled) {
      var next = h('button', { class: 'btn', type: 'button', onclick: nextFn, disabled: disabled }, label || t('next'));
      return { next: next, el: h('div', { class: 'actionbar noprint' }, d.step > 1 ? h('button', { class: 'btn secondary', type: 'button', onclick: function () { go(d.step - 1); } }, t('back')) : null, next) };
    }
    function draw() {
      root.textContent = ''; head().forEach(function (x) { root.appendChild(x); });
      if (d.step === 1) step1(); else if (d.step === 2) step2(); else if (d.step === 3) step3(); else step4();
    }
    function step1() {
      var farms = visibleFarms(), items = T().ckBefore;
      var sel = farmSelect('nf', d.farmId, false), dt = h('input', { type: 'date', id: 'nd', value: d.date, max: today() });
      var navb = nav(function () {
        var ok = true;
        if (!d.farmId) { setErr('nf', 'errFarm'); ok = false; } else setErr('nf', null);
        if (!d.date || d.date > today()) { setErr('nd', 'errDate'); ok = false; } else setErr('nd', null);
        if (ok && d.ck.length === items.length) go(2);
      }, null, false);
      var block = h('p', { class: 'err', id: 'blk' }, '');
      function refresh() { var all = d.ck.length === items.length; block.textContent = all ? '' : t('checklistBlocked'); navb.next.disabled = !all; }
      sel.addEventListener('change', function () { d.farmId = sel.value; if (sel.value) setErr('nf', null); });
      dt.addEventListener('change', function () { d.date = dt.value; });
      root.appendChild(h('div', { class: 'card' },
        farms.length ? field('nf', t('chooseFarm'), null, sel, null, true) : h('div', { class: 'alert warn' }, t('noFarmsYet')),
        h('a', { href: '#/farms' }, t('addFarmLink')),
        h('div', { style: 'margin-top:1rem' }, field('nd', t('burnDate'), null, dt, null, true))));
      root.appendChild(h('div', { class: 'card cklist' }, h('h2', null, t('beforeTitle')),
        items.map(function (txt, i) {
          return h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: d.ck.indexOf(i) >= 0, onchange: function (e) { var ix = d.ck.indexOf(i); if (e.target.checked && ix < 0) d.ck.push(i); if (!e.target.checked && ix >= 0) d.ck.splice(ix, 1); refresh(); } }), h('span', null, txt));
        }), block, h('p', { class: 'muted' }, t('ckEmergency'))));
      root.appendChild(navb.el); refresh();
    }
    function step2() {
      var w = h('input', { type: 'text', inputmode: 'decimal', id: 'w', value: d.wasteKg, autocomplete: 'off', 'aria-describedby': 'w-h w-e', dir: 'ltr' });
      var c = h('input', { type: 'text', inputmode: 'decimal', id: 'c', value: d.charKg, autocomplete: 'off', 'aria-describedby': 'c-h c-e', dir: 'ltr' });
      var live = h('p', { class: 'muted', 'aria-live': 'polite' });
      function upd() {
        d.wasteKg = w.value; d.charKg = c.value;
        var a = parseNum(w.value), b = parseNum(c.value);
        live.textContent = a > 0 && b > 0 && b < a ? t('resultYield') + ': ' + nf(b / a * 100) + '%' : '';
      }
      w.addEventListener('input', upd); c.addEventListener('input', upd);
      root.appendChild(h('div', { class: 'card' }, field('w', t('wasteLabel'), t('wasteHelp'), w, null, true), field('c', t('charLabel'), t('charHelp'), c, null, true), live));
      var navb = nav(function () {
        upd(); var a = parseNum(w.value), b = parseNum(c.value), e = validateWeights(a, b);
        setErr('w', e.waste); setErr('c', e.char);
        if (!e.waste && !e.char) go(3);
      });
      root.appendChild(navb.el); upd();
    }
    function step3() {
      var tmp = h('input', { type: 'text', inputmode: 'decimal', id: 'tp', value: d.tempC, disabled: d.noThermo, dir: 'ltr', 'aria-describedby': 'tp-h tp-e' });
      var no = h('input', { type: 'checkbox', checked: d.noThermo, onchange: function (e) { d.noThermo = e.target.checked; tmp.disabled = d.noThermo; if (d.noThermo) { tmp.value = ''; d.tempC = ''; setErr('tp', null); } } });
      tmp.addEventListener('input', function () { d.tempC = tmp.value; });
      var op = h('input', { type: 'text', id: 'op', value: d.operatorCode, maxlength: 20, dir: 'ltr', autocapitalize: 'characters', 'aria-describedby': 'op-h' });
      op.addEventListener('input', function () { d.operatorCode = op.value; });
      var nt = h('textarea', { id: 'nt', rows: 3, maxlength: 300, 'aria-describedby': 'nt-h' }, d.notes);
      nt.addEventListener('input', function () { d.notes = nt.value; });
      var smokes = [['none', 'smokeNone'], ['light', 'smokeLight'], ['heavy', 'smokeHeavy']];
      var smokeErr = h('div', { class: 'err', id: 'sm-e', role: 'alert' });
      root.appendChild(h('div', { class: 'card' },
        field('tp', t('tempLabel'), t('tempHelp'), tmp, null, false),
        h('label', { class: 'check' }, no, h('span', null, t('noThermo'))),
        h('fieldset', { style: 'border:0;padding:0;margin:1rem 0 0' }, h('legend', { class: 'lbl', style: 'font-weight:600' }, t('smokeLabel'), h('span', { class: 'req' }, '*')),
          h('span', { class: 'help' }, t('smokeHelp')),
          h('div', { class: 'radios cols3' }, smokes.map(function (x) { return h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'smoke', value: x[0], checked: d.smoke === x[0], onchange: function () { d.smoke = x[0]; smokeErr.textContent = ''; } }), t(x[1])); })), smokeErr)));
      root.appendChild(h('div', { class: 'card' }, field('op', t('operatorLabel'), t('operatorHelp'), op, null, false), field('nt', t('notesLabel'), t('notesHelp'), nt, null, false)));
      root.appendChild(h('div', { class: 'card' }, h('h2', null, t('duringTitle')), h('ul', null, T().ckDuring.map(function (x) { return h('li', null, x); })),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: d.ckDuring, onchange: function (e) { d.ckDuring = e.target.checked; } }), h('span', null, t('ckDuringDone')))));
      root.appendChild(nav(function () {
        var ok = true, tv = null;
        if (!d.noThermo && String(d.tempC).trim() !== '') { tv = parseNum(d.tempC); if (!(tv >= 0 && tv <= 1500)) { setErr('tp', 'errTemp'); ok = false; } else setErr('tp', null); } else setErr('tp', null);
        if (!d.smoke) { smokeErr.textContent = t('errSmoke'); ok = false; }
        if (ok) go(4);
      }).el);
    }
    function record() {
      var tv = !d.noThermo && String(d.tempC).trim() !== '' ? parseNum(d.tempC) : null;
      return { farmId: d.farmId, date: d.date, wasteKg: parseNum(d.wasteKg), charKg: parseNum(d.charKg), tempC: tv, smoke: d.smoke, operatorCode: d.operatorCode.trim().toUpperCase(), notes: d.notes.trim(), checklistBefore: true, checklistDuring: !!d.ckDuring };
    }
    function step4() {
      var r = record(), c = calc(r), w = warningsFor(r), f = farmById(r.farmId);
      root.appendChild(h('div', { class: 'card' }, h('h2', null, t('review')),
        h('p', null, h('b', null, f ? f.code : '?'), ' · ', r.date),
        h('div', { class: 'tiles' }, tile(t('waste'), nf(r.wasteKg), t('kg')), tile(t('char'), nf(r.charKg), t('kg')), tile(t('resultYield'), nf(c.yield), '%'), tile(t('resultCo2'), nf(c.co2), t('kg'), null, true)),
        h('p', { class: 'muted' }, t('co2Explain'))));
      root.appendChild(h('div', { class: 'card' }, w.length ? w.map(function (x) { return h('div', { class: 'alert warn', role: 'alert' }, h('b', { class: 'ic' }, '!'), t(x.k, x.p)); }) : h('div', { class: 'alert ok' }, t('noWarnings')), h('p', { class: 'muted' }, t('thresholdNote'))));
      root.appendChild(nav(function () {
        var rec = Object.assign({ id: uid('b'), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, r);
        S.burns.push(rec); if (rec.operatorCode) S.settings.operatorCode = rec.operatorCode; save(); draft = null; toast(t('savedOk')); location.hash = '#/burn/' + rec.id;
      }, t('save')).el);
    }
    draw();
    return root;
  };

  /* ---------- report ---------- */
  var reportLang = null;
  routes['/burn'] = function (id) {
    var b = S.burns.filter(function (x) { return x.id === id; })[0];
    if (!b) return h('div', { class: 'card' }, t('noBurns'));
    var L = reportLang || S.settings.lang, box = h('div', null);
    function draw() {
      box.textContent = ''; var txt = reportData(b, L), warns = warningsFor(b);
      box.appendChild(h('div', { class: 'row noprint', role: 'group', 'aria-label': t('reportLang') }, h('span', { class: 'muted' }, t('reportLang') + ':'),
        ['ar', 'en'].map(function (l) { return h('button', { class: 'btn small ' + (L === l ? '' : 'secondary'), type: 'button', 'aria-pressed': String(L === l), onclick: function () { reportLang = l; L = l; draw(); } }, l === 'ar' ? 'العربية' : 'English'); })));
      box.appendChild(h('pre', { class: 'report', dir: L === 'ar' ? 'rtl' : 'ltr', lang: L }, txt.replace(/\*/g, '')));
      box.appendChild(h('div', { class: 'row noprint' },
        h('a', { class: 'btn wa', target: '_blank', rel: 'noopener', href: 'https://wa.me/?text=' + encodeURIComponent(txt) }, t('reportSendWa')),
        h('button', { class: 'btn secondary', type: 'button', onclick: function () { copy(txt.replace(/\*/g, '')); } }, t('reportCopy')),
        h('button', { class: 'btn secondary', type: 'button', onclick: function () { window.print(); } }, t('reportPrint'))));
    }
    draw();
    return h('div', null, h('h1', null, t('report'), sampleBadge(b)), box);
  };
  function copy(text) {
    function ok() { toast(t('reportCopied')); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback); else fallback();
    function fallback() { var ta = h('textarea', { style: 'position:fixed;opacity:0' }, text); document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { /* ignore */ } ta.remove(); }
  }

  /* ---------- burns list ---------- */
  routes['/burns'] = function () {
    var op = S.settings.role === 'operator', bs = visibleBurns().sort(function (a, z) { return a.date < z.date ? 1 : -1; }), a = agg(bs);
    var list = h('div', { class: 'card' });
    if (!bs.length) list.appendChild(h('p', null, t('noBurns')));
    bs.forEach(function (b) {
      var f = farmById(b.farmId), c = calc(b);
      list.appendChild(h('div', { class: 'listitem' }, h('div', null, h('b', null, f ? f.code : '?'), sampleBadge(b), h('div', { class: 'muted' }, b.date + ' · ' + nf(b.wasteKg) + ' → ' + nf(b.charKg) + ' ' + t('kg') + ' · ' + nf(c.yield) + '%' + (warningsFor(b).length ? ' · !' : ''))),
        h('div', { class: 'row' }, h('a', { class: 'btn small secondary', href: '#/burn/' + b.id }, t('open')),
          op ? h('button', { class: 'btn small danger', type: 'button', onclick: function () { if (confirm(t('confirmDelete'))) { S.burns = S.burns.filter(function (x) { return x.id !== b.id; }); save(); render(); } } }, t('delete')) : null)));
    });
    return h('div', null, h('h1', null, t('myBurns')),
      bs.length ? h('div', { class: 'tiles' }, tile(t('tileWaste'), nf(a.w), t('kg')), tile(t('tileChar'), nf(a.c), t('kg')), tile(t('tileCo2'), nf(a.co2), t('kg'), null, true)) : null,
      list, bs.length ? h('button', { class: 'btn secondary', type: 'button', onclick: exportBurns }, t('exportCsv')) : null);
  };
  function exportBurns() {
    var rows = [['id', 'farm_code', 'date', 'waste_kg', 'biochar_kg', 'yield_pct', 'co2_estimate_kg', 'max_temp_c', 'smoke', 'operator_code', 'checklist_before', 'checklist_during', 'notes', 'sample_data']];
    visibleBurns().forEach(function (b) { var f = farmById(b.farmId), c = calc(b); rows.push([b.id, f ? f.code : '', b.date, b.wasteKg, b.charKg, c.yield.toFixed(1), c.co2.toFixed(1), b.tempC === null ? '' : b.tempC, b.smoke, b.operatorCode, b.checklistBefore ? 'yes' : 'no', b.checklistDuring ? 'yes' : 'no', b.notes, b.sample ? 'SAMPLE DATA' : 'no']); });
    download('burn-nothing-burns-' + today() + '.csv', toCsv(rows), 'text/csv;charset=utf-8');
  }
  function exportSands() {
    var rows = [['id', 'farm_code', 'date', 'material', 'cups', 'water_held_A_g', 'water_held_B_g', 'difference_pct', 'stand_in', 'sample_data']];
    visibleSands().forEach(function (x) { var f = farmById(x.farmId), st = sandStats(x); rows.push([x.id, f ? f.code : '', x.date, x.standIn ? 'crushed charcoal (stand-in)' : 'biochar', x.sets.length, st.heldA.toFixed(1), st.heldB.toFixed(1), isFinite(st.gain) ? st.gain.toFixed(1) : '', x.standIn ? 'yes' : 'no', x.sample ? 'SAMPLE DATA' : 'no']); });
    download('burn-nothing-sand-tests-' + today() + '.csv', toCsv(rows), 'text/csv;charset=utf-8');
  }

  /* ---------- farms ---------- */
  function nextCode() {
    var m = 0; S.farms.forEach(function (f) { var x = /^DH-(\d+)$/.exec(f.code); if (x) m = Math.max(m, Number(x[1])); });
    return 'DH-' + String(m + 1).padStart(3, '0');
  }
  routes['/farms'] = function () {
    var code = h('input', { type: 'text', id: 'fcode', value: nextCode(), dir: 'ltr', maxlength: 20, autocapitalize: 'characters', 'aria-describedby': 'fcode-e' });
    var lab = h('input', { type: 'text', id: 'flab', maxlength: 40, 'aria-describedby': 'flab-h' });
    var pal = h('input', { type: 'text', id: 'fpal', inputmode: 'numeric', dir: 'ltr', 'aria-describedby': 'fpal-h fpal-e' });
    var form = h('div', { class: 'card' }, h('h2', null, t('addFarm')), h('p', { class: 'muted' }, t('noPersonal')),
      field('fcode', t('farmCode'), null, code, null, true), field('flab', t('farmLabel'), t('farmLabelHelp'), lab), field('fpal', t('palms'), t('palmsHelp'), pal),
      h('p', { class: 'muted' }, t('region') + ': ' + t('regionDefault')),
      h('button', { class: 'btn', type: 'button', onclick: function () {
        var c = code.value.trim().toUpperCase(), ok = true, p = null;
        if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(c)) { setErr('fcode', 'errCode'); ok = false; } else if (S.farms.some(function (f) { return f.code === c; })) { setErr('fcode', 'errCodeDup'); ok = false; } else setErr('fcode', null);
        if (pal.value.trim() !== '') { p = parseNum(pal.value); if (!(p >= 1 && p <= 100000 && Math.floor(p) === p)) { setErr('fpal', 'errPalms'); ok = false; } else setErr('fpal', null); } else setErr('fpal', null);
        if (!ok) return;
        S.farms.push({ id: uid('f'), code: c, label: lab.value.trim(), palms: p, region: 'Al Dhafra', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
        save(); toast(t('farmSaved')); render();
      } }, t('addFarm')));
    var list = h('div', { class: 'card' }, h('h2', null, t('farms')));
    if (!S.farms.length) list.appendChild(h('p', { class: 'muted' }, t('noFarmsYet')));
    S.farms.forEach(function (f) {
      var n = S.burns.filter(function (b) { return b.farmId === f.id; }).length;
      list.appendChild(h('div', { class: 'listitem' }, h('div', null, h('b', { dir: 'ltr' }, f.code), sampleBadge(f), h('div', { class: 'muted' }, (f.label ? f.label + ' · ' : '') + (f.palms ? nf(f.palms, 0) + ' · ' : '') + t('burnsCount', { n: n }))),
        h('button', { class: 'btn small danger', type: 'button', onclick: function () { if (confirm(t('confirmDelete'))) { S.farms = S.farms.filter(function (x) { return x.id !== f.id; }); S.burns = S.burns.filter(function (x) { return x.farmId !== f.id; }); S.sands = S.sands.filter(function (x) { return x.farmId !== f.id; }); save(); render(); } } }, t('delete'))));
    });
    return h('div', null, h('h1', null, t('farms')), form, list);
  };

  /* ---------- sand test ---------- */
  var sandResult = null;
  routes['/sand'] = function () {
    var op = S.settings.role === 'operator', root = h('div', null, h('h1', null, t('sandTitle')));
    if (op) {
      root.appendChild(h('div', { class: 'card' }, h('p', null, t('sandIntro')), h('h3', null, t('sandHow')),
        h('ol', { class: 'how' }, ['sandS1', 'sandS2', 'sandS3', 'sandS4', 'sandS5', 'sandS6'].map(function (k) { return h('li', null, t(k)); })), h('p', { class: 'muted' }, t('sandNeed'))));
      var ids = {}; function num(id, label) { ids[id] = h('input', { type: 'text', id: id, inputmode: 'decimal', dir: 'ltr', autocomplete: 'off', 'aria-describedby': id + '-e' }); return field(id, label, null, ids[id], null, id.indexOf('r') < 0); }
      var farmSel = farmSelect('sf', '', true), mat = h('select', { id: 'sm' }, h('option', { value: 'biochar' }, t('matBiochar')), h('option', { value: 'standin' }, t('matStandIn')));
      var resBox = h('div', { 'aria-live': 'polite' });
      var req = h('div', { class: 'card' }, h('h2', null, t('sandRequired')),
        field('sf', t('optionalFarm'), null, farmSel), field('sm', t('sandMaterial'), t('matStandInHelp'), mat),
        h('h3', null, t('cupA')), h('div', { class: 'row' }, h('div', { class: 'grow' }, num('a0', t('before'))), h('div', { class: 'grow' }, num('a1', t('after')))),
        h('h3', null, t('cupB')), h('div', { class: 'row' }, h('div', { class: 'grow' }, num('b0', t('before'))), h('div', { class: 'grow' }, num('b1', t('after')))));
      var optional = h('details', { class: 'card' }, h('summary', null, t('sandOptional')), h('p', { class: 'muted' }, t('sandOptionalHelp')));
      [2, 3].forEach(function (n) {
        optional.appendChild(h('h3', null, t('repeatN', { n: n })));
        optional.appendChild(h('div', { class: 'row' }, h('div', { class: 'grow' }, num('r' + n + 'a0', t('cupA') + ' · ' + t('before'))), h('div', { class: 'grow' }, num('r' + n + 'a1', t('cupA') + ' · ' + t('after')))));
        optional.appendChild(h('div', { class: 'row' }, h('div', { class: 'grow' }, num('r' + n + 'b0', t('cupB') + ' · ' + t('before'))), h('div', { class: 'grow' }, num('r' + n + 'b1', t('cupB') + ' · ' + t('after')))));
      });
      function readSet(p, req) {
        var keys = ['a0', 'a1', 'b0', 'b1'], vals = keys.map(function (k) { return ids[p + k].value.trim(); }), any = vals.some(Boolean);
        if (!any && !req) return null;
        var nums = vals.map(parseNum), bad = false;
        keys.forEach(function (k, i) { if (!(nums[i] > 0)) { setErr(p + k, 'errSandBefore'); bad = true; } else setErr(p + k, null); });
        if (bad) return false;
        var o = { a0: nums[0], a1: nums[1], b0: nums[2], b1: nums[3] };
        if (o.a1 <= o.a0) { setErr(p + 'a1', 'errSandAfter'); bad = true; }
        if (o.b1 <= o.b0) { setErr(p + 'b1', 'errSandAfter'); bad = true; }
        return bad ? false : o;
      }
      var calcBtn = h('button', { class: 'btn', type: 'button', onclick: function () {
        resBox.textContent = ''; sandResult = null; var sets = [], fail = false;
        [['', true], ['r2', false], ['r3', false]].forEach(function (x) { var r = readSet(x[0], x[1]); if (r === false) fail = true; else if (r) sets.push(r); });
        if (fail) return;
        var rec = { id: uid('s'), farmId: farmSel.value || '', date: today(), standIn: mat.value === 'standin', sets: sets, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        var st = sandStats(rec);
        if (!(st.heldA > 0)) { setErr('a1', 'errSandHeldA'); return; }
        sandResult = rec;
        var warns = [];
        if (sets.some(function (x) { return Math.abs(x.a0 - x.b0) > 15; })) warns.push('warnSandCups');
        if (sets.some(function (x) { return x.a1 - x.a0 > 100 || x.b1 - x.b0 > 100; })) warns.push('warnSandWater');
        resBox.appendChild(h('div', { class: 'card' }, h('h2', null, t('sandResult'), rec.standIn ? h('span', { class: 'badge' }, t('standIn')) : null),
          h('div', { class: 'tiles' }, tile(t('heldA'), nf(st.heldA), 'g'), tile(t('heldB'), nf(st.heldB), 'g'), tile(t('gain'), (st.gain >= 0 ? '+' : '') + nf(st.gain, 0), '%')),
          h('p', null, t('sandGainText', { g: nf(Math.abs(st.gain), 0), more: t(st.gain >= 0 ? 'wordMore' : 'wordLess') })),
          warns.map(function (k) { return h('div', { class: 'alert warn', role: 'alert' }, h('b', { class: 'ic' }, '!'), t(k)); }),
          h('p', { class: 'muted' }, t('sandCaveat')),
          h('button', { class: 'btn', type: 'button', onclick: function () { S.sands.push(sandResult); save(); sandResult = null; toast(t('sandSaved')); render(); } }, t('sandSave'))));
      } }, t('sandCalc'));
      root.appendChild(req); root.appendChild(optional); root.appendChild(calcBtn); root.appendChild(resBox);
    }
    var hist = h('div', { class: 'card' }, h('h2', null, t('sandHistory')));
    var ss = visibleSands().slice().sort(function (a, z) { return a.date < z.date ? 1 : -1; });
    if (!ss.length) hist.appendChild(h('p', { class: 'muted' }, t('noSand')));
    ss.forEach(function (x) {
      var f = farmById(x.farmId), st = sandStats(x);
      hist.appendChild(h('div', { class: 'listitem' }, h('div', null, h('b', null, x.date + (f ? ' · ' + f.code : '')), x.standIn ? h('span', { class: 'badge' }, t('standIn')) : null, sampleBadge(x),
        h('div', { class: 'muted' }, nf(st.heldA) + ' g / ' + nf(st.heldB) + ' g · ' + (isFinite(st.gain) ? (st.gain >= 0 ? '+' : '') + nf(st.gain, 0) + '%' : ''))),
        op ? h('button', { class: 'btn small danger', type: 'button', onclick: function () { if (confirm(t('confirmDelete'))) { S.sands = S.sands.filter(function (y) { return y.id !== x.id; }); save(); render(); } } }, t('delete')) : null));
    });
    root.appendChild(hist);
    if (ss.length) root.appendChild(h('button', { class: 'btn secondary', type: 'button', onclick: exportSands }, t('exportSandCsv')));
    return root;
  };

  /* ---------- checklist ---------- */
  routes['/checklist'] = function () {
    return h('div', null, h('h1', null, t('checklist')), h('p', null, t('checklistIntro')),
      h('div', { class: 'card' }, h('h2', null, t('beforeTitle')), h('ol', { class: 'how' }, T().ckBefore.map(function (x) { return h('li', null, x); }))),
      h('div', { class: 'card' }, h('h2', null, t('duringTitle')), h('ol', { class: 'how' }, T().ckDuring.map(function (x) { return h('li', null, x); }))),
      h('div', { class: 'alert bad' }, h('b', { class: 'ic' }, '!'), t('ckEmergency')));
  };

  /* ---------- more ---------- */
  routes['/more'] = function () {
    var op = S.settings.role === 'operator';
    function link(href, key) { return h('a', { class: 'listitem', href: href, style: 'text-decoration:none;color:inherit' }, h('span', null, t(key)), h('span', { 'aria-hidden': 'true' }, S.settings.lang === 'ar' ? '‹' : '›')); }
    return h('div', null, h('h1', null, t('navMore')), h('div', { class: 'card' },
      link('#/sand', 'moreSand'), link('#/checklist', 'moreChecklist'), link('#/print', 'moreExport'), link('#/settings', 'moreSettings'), link('#/about', 'moreAbout'),
      h('a', { class: 'listitem', href: SITE_URL, style: 'text-decoration:none;color:inherit' }, h('span', null, t('siteLink')))));
  };

  /* ---------- print view ---------- */
  routes['/print'] = function () {
    var bs = filteredBurns('', S.settings.includeSample), a = agg(bs), f = visibleFarms();
    return h('div', null, h('h1', null, t('brand') + ' · ' + t('printable')), h('p', { class: 'muted' }, today() + ' · ' + f.map(function (x) { return x.code; }).join(', ')),
      bs.some(function (b) { return b.sample; }) ? h('div', { class: 'alert warn' }, t('sampleBanner')) : null,
      h('div', { class: 'tiles' }, tile(t('tileWaste'), nf(a.w), t('kg')), tile(t('tileChar'), nf(a.c), t('kg')), tile(t('tileYield'), nf(a.y), '%'), tile(t('tileCo2'), nf(a.co2), t('kg'), t('tileCo2Help'), true), tile(t('tileBurns'), nf(a.n, 0))),
      bs.length ? h('div', { class: 'card' }, burnTable(bs)) : h('p', null, t('noData')),
      h('p', { class: 'muted' }, t('aboutCo2Body')), h('p', { class: 'muted' }, t('notBuiltBanner')),
      h('div', { class: 'row noprint' }, h('button', { class: 'btn', type: 'button', onclick: function () { window.print(); } }, t('reportPrint')), bs.length ? h('button', { class: 'btn secondary', type: 'button', onclick: exportBurns }, t('exportCsv')) : null));
  };

  /* ---------- about ---------- */
  routes['/about'] = function () {
    return h('div', null, h('h1', null, t('aboutTitle')), h('p', null, t('tagline')),
      h('div', { class: 'card' }, h('h2', null, t('aboutStatus')), h('p', null, t('aboutWorks')), h('p', null, t('aboutNotBuilt')), h('p', null, t('aboutDesigned'))),
      h('div', { class: 'card' }, h('h2', null, t('aboutCo2Title')), h('p', null, t('aboutCo2Body')), h('p', { class: 'muted' }, t('aboutThresholds'))),
      h('div', { class: 'card' }, h('h2', null, t('aboutPrivacy')), h('p', null, t('aboutPrivacyBody')), h('p', null, t('aboutRoles'))),
      h('p', { class: 'muted' }, t('reviewNote')), h('p', null, t('aboutSources') + ' '), h('a', { class: 'btn secondary', href: SITE_URL }, t('siteLink')));
  };

  /* ---------- sample data ---------- */
  function loadSample() {
    if (S.farms.some(function (f) { return f.sample; })) return;
    var now = new Date().toISOString();
    var fa = { id: 'sample-fa', code: 'SAMPLE-A', label: 'Sample farm A', palms: 120, region: 'Al Dhafra', sample: true, createdAt: now, updatedAt: now };
    var fb = { id: 'sample-fb', code: 'SAMPLE-B', label: 'Sample farm B', palms: 60, region: 'Al Dhafra', sample: true, createdAt: now, updatedAt: now };
    S.farms.push(fa, fb);
    [['sample-fa', 21, 200, 36, 520, 'light'], ['sample-fa', 14, 150, 30, 540, 'none'], ['sample-fb', 10, 300, 45, 480, 'light'], ['sample-fb', 7, 120, 9, 380, 'heavy'], ['sample-fa', 4, 250, 60, 600, 'none'], ['sample-fb', 1, 180, 34, 550, 'light']].forEach(function (x, i) {
      S.burns.push({ id: 'sample-b' + i, farmId: x[0], date: daysAgo(x[1]), wasteKg: x[2], charKg: x[3], tempC: x[4], smoke: x[5], operatorCode: 'OP-SAMPLE', notes: '', checklistBefore: true, checklistDuring: true, sample: true, createdAt: now, updatedAt: now });
    });
    S.sands.push({ id: 'sample-s0', farmId: 'sample-fa', date: daysAgo(5), standIn: true, sample: true, sets: [{ a0: 150, a1: 188, b0: 150, b1: 197 }], createdAt: now, updatedAt: now });
    save();
  }
  function removeSample() {
    S.farms = S.farms.filter(function (x) { return !x.sample; }); S.burns = S.burns.filter(function (x) { return !x.sample; }); S.sands = S.sands.filter(function (x) { return !x.sample; }); save();
  }

  /* ---------- sync (optional) ---------- */
  function mergeIn(list, remote) {
    var n = 0;
    (remote || []).forEach(function (r) {
      if (!r || !r.id) return;
      var i = -1; list.forEach(function (x, k) { if (x.id === r.id) i = k; });
      if (i < 0) { list.push(r); n++; } else if ((r.updatedAt || '') > (list[i].updatedAt || '')) { list[i] = r; n++; }
    });
    return n;
  }
  function syncNow(statusEl) {
    var sy = S.settings.sync; if (!sy.url || !sy.token) { toast(t('syncNotSet')); return; }
    var farmer = S.settings.role === 'farmer';
    var real = function (x) { return !x.sample; };
    var payload = { token: sy.token, action: 'sync', farmCode: farmer ? S.settings.farmCode : '', farms: farmer ? [] : S.farms.filter(real), burns: farmer ? [] : S.burns.filter(real), sands: farmer ? [] : S.sands.filter(real) };
    var sent = payload.farms.length + payload.burns.length + payload.sands.length;
    statusEl.textContent = '…';
    fetch(sy.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) throw new Error('bad');
        var got = mergeIn(S.farms, j.farms) + mergeIn(S.burns, j.burns) + mergeIn(S.sands, j.sands);
        sy.last = new Date().toISOString(); save(); statusEl.textContent = t('syncOk', { s: sent, r: got }); render();
      }).catch(function () { statusEl.textContent = t('syncErr'); });
  }

  /* ---------- settings ---------- */
  var deferredInstall = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; });
  routes['/settings'] = function () {
    var op = S.settings.role === 'operator', L = S.settings.lang;
    var root = h('div', null, h('h1', null, t('settings')));
    root.appendChild(h('div', { class: 'card' }, h('h2', null, t('language')), h('div', { class: 'row' },
      ['ar', 'en'].map(function (l) { return h('button', { class: 'btn ' + (L === l ? '' : 'secondary'), type: 'button', 'aria-pressed': String(L === l), onclick: function () { S.settings.lang = l; save(); render(); } }, l === 'ar' ? 'العربية' : 'English'); })), h('p', { class: 'muted' }, t('reviewNote'))));
    root.appendChild(h('div', { class: 'card' }, h('h2', null, t('role')), h('p', null, t(op ? 'roleOperator' : 'roleFarmer') + (op ? '' : ' · ' + S.settings.farmCode)),
      h('button', { class: 'btn secondary', type: 'button', onclick: function () { S.settings.role = null; S.settings.farmCode = ''; save(); location.hash = '#/'; render(); } }, t('switchRole')), h('p', { class: 'muted' }, t('roleNote'))));
    var inst = h('div', { class: 'card' }, h('h2', null, t('installApp')), h('p', { class: 'muted' }, t('installHelp')));
    if (deferredInstall) inst.appendChild(h('button', { class: 'btn', type: 'button', onclick: function () { deferredInstall.prompt(); deferredInstall = null; } }, t('installApp')));
    else inst.appendChild(h('p', { class: 'muted' }, t('installIos')));
    root.appendChild(inst);
    if (op) {
      var oc = h('input', { type: 'text', id: 'oc', value: S.settings.operatorCode, maxlength: 20, dir: 'ltr', autocapitalize: 'characters' });
      oc.addEventListener('change', function () { S.settings.operatorCode = oc.value.trim().toUpperCase(); save(); });
      root.appendChild(h('div', { class: 'card' }, field('oc', t('operatorCode'), t('operatorHelp'), oc)));
      var u = h('input', { type: 'url', id: 'su', value: S.settings.sync.url, dir: 'ltr', autocomplete: 'off', placeholder: 'https://script.google.com/macros/s/…/exec' });
      var k = h('input', { type: 'password', id: 'sk', value: S.settings.sync.token, dir: 'ltr', autocomplete: 'off' });
      var st = h('p', { class: 'muted', 'aria-live': 'polite' }, S.settings.sync.last ? t('syncLast', { t: S.settings.sync.last.slice(0, 16).replace('T', ' ') }) : '');
      u.addEventListener('change', function () { S.settings.sync.url = u.value.trim(); save(); }); k.addEventListener('change', function () { S.settings.sync.token = k.value.trim(); save(); });
      root.appendChild(h('div', { class: 'card' }, h('h2', null, t('sync')), h('p', { class: 'muted' }, t('syncHelp')), field('su', t('syncUrl'), null, u), field('sk', t('syncToken'), t('syncWarn'), k),
        h('button', { class: 'btn', type: 'button', onclick: function () { S.settings.sync.url = u.value.trim(); S.settings.sync.token = k.value.trim(); save(); syncNow(st); } }, t('syncNow')), st));
    } else {
      var u2 = S.settings.sync;
      if (u2.url) root.appendChild(h('div', { class: 'card' }, h('h2', null, t('sync')), (function () { var st2 = h('p', { class: 'muted', 'aria-live': 'polite' }); return [h('button', { class: 'btn', type: 'button', onclick: function () { syncNow(st2); } }, t('syncNow')), st2]; })()));
    }
    var hasSample = S.farms.some(function (f) { return f.sample; });
    var file = h('input', { type: 'file', accept: 'application/json', class: 'sr', id: 'rf', onchange: function (e) {
      var fl = e.target.files[0]; if (!fl) return; var rd = new FileReader();
      rd.onload = function () { try { var j = JSON.parse(rd.result); if (!j || j.v !== 1 || !Array.isArray(j.burns)) throw 0; mergeIn(S.farms, j.farms); mergeIn(S.burns, j.burns); mergeIn(S.sands, j.sands); save(); toast(t('restoreOk')); render(); } catch (x) { toast(t('restoreErr')); } };
      rd.readAsText(fl);
    } });
    root.appendChild(h('div', { class: 'card' }, h('h2', null, t('data')),
      h('div', { class: 'row' },
        op ? (hasSample ? h('button', { class: 'btn secondary', type: 'button', onclick: function () { removeSample(); toast(t('sampleRemoved')); render(); } }, t('removeSample')) : h('button', { class: 'btn secondary', type: 'button', onclick: function () { loadSample(); toast(t('sampleLoaded')); render(); } }, t('loadSample'))) : null,
        h('button', { class: 'btn secondary', type: 'button', onclick: function () { var c = JSON.parse(JSON.stringify(S)); c.settings.sync.token = ''; download('burn-nothing-backup-' + today() + '.json', JSON.stringify(c), 'application/json'); } }, t('backup')),
        op ? h('label', { class: 'btn secondary', for: 'rf', tabindex: '0' }, t('restore')) : null, file,
        op ? h('button', { class: 'btn danger', type: 'button', onclick: function () { if (confirm(t('confirmDelete'))) { var lang = S.settings.lang; S = blank(); S.settings.lang = lang; save(); toast(t('erased')); location.hash = '#/'; render(); } } }, t('eraseAll')) : null)));
    return root;
  };

  /* ---------- boot ---------- */
  render();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        if (!navigator.serviceWorker.controller) reg.addEventListener('updatefound', function () { var w = reg.installing; if (w) w.addEventListener('statechange', function () { if (w.state === 'activated') toast(t('offlineReady')); }); });
      }).catch(function () { /* offline support unavailable: app still works online */ });
    });
  }
})();
