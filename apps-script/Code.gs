/**
 * Burn Nothing - optional sync back end (Google Apps Script + Google Sheet).
 * The Burn Log app works fully without this. See docs/sync-setup.md.
 *
 * Protocol: the app POSTs JSON (Content-Type text/plain) to the web app URL:
 *   { token, action: "sync", farmCode, farms: [...], burns: [...], sands: [...] }
 * The script upserts records by id (newer updatedAt wins) and replies with:
 *   { ok: true, farms: [...], burns: [...], sands: [...] }
 * If farmCode is set (farmer view), only that farm's records are returned.
 *
 * SECURITY (prototype): one shared secret token protects the whole sheet.
 * Anyone holding the token can read and write all rows. Per-user sign-in is
 * part of the full design in docs/architecture.md and is NOT built.
 */

var SHEETS = {
  farms: ['id', 'code', 'label', 'palms', 'region', 'updatedAt', 'json'],
  burns: ['id', 'farmId', 'date', 'wasteKg', 'charKg', 'tempC', 'smoke', 'operatorCode', 'updatedAt', 'json'],
  sands: ['id', 'farmId', 'date', 'standIn', 'updatedAt', 'json']
};

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('BURN_TOKEN');
    if (!secret || body.token !== secret) return out_({ ok: false, error: 'unauthorized' });
    if (body.action !== 'sync') return out_({ ok: false, error: 'bad action' });

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ['farms', 'burns', 'sands'].forEach(function (name) {
      upsert_(sheet_(ss, name), SHEETS[name], body[name] || []);
    });

    var res = { ok: true, farms: readAll_(sheet_(ss, 'farms')), burns: readAll_(sheet_(ss, 'burns')), sands: readAll_(sheet_(ss, 'sands')) };
    if (body.farmCode) {
      var farms = res.farms.filter(function (f) { return f.code === body.farmCode; });
      var ids = farms.map(function (f) { return f.id; });
      res.farms = farms;
      res.burns = res.burns.filter(function (b) { return ids.indexOf(b.farmId) >= 0; });
      res.sands = res.sands.filter(function (s) { return ids.indexOf(s.farmId) >= 0; });
    }
    return out_(res);
  } catch (err) {
    return out_({ ok: false, error: 'server error' });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function doGet() { return out_({ ok: true, service: 'burn-nothing-sync' }); }

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(SHEETS[name]); sh.setFrozenRows(1); }
  return sh;
}

function safeCell_(v) { // stop spreadsheet formula injection from user text
  if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v;
  return v === undefined || v === null ? '' : v;
}

function upsert_(sh, cols, records) {
  if (!records.length) return;
  var last = sh.getLastRow();
  var existing = last > 1 ? sh.getRange(2, 1, last - 1, cols.length).getValues() : [];
  var rowById = {}, updById = {};
  existing.forEach(function (r, i) { rowById[r[0]] = i + 2; updById[r[0]] = String(r[cols.indexOf('updatedAt')]); });
  records.forEach(function (rec) {
    if (!rec || !rec.id || typeof rec.id !== 'string' || rec.sample) return; // never store sample data
    var row = cols.map(function (c) { return c === 'json' ? JSON.stringify(rec) : safeCell_(rec[c]); });
    if (rowById[rec.id]) {
      if ((rec.updatedAt || '') > (updById[rec.id] || '')) sh.getRange(rowById[rec.id], 1, 1, cols.length).setValues([row]);
    } else {
      sh.appendRow(row);
    }
  });
}

function readAll_(sh) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  var header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0], ji = header.indexOf('json');
  return sh.getRange(2, ji + 1, last - 1, 1).getValues().map(function (r) {
    try { return JSON.parse(r[0]); } catch (e) { return null; }
  }).filter(Boolean);
}
