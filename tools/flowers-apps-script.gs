/**
 * Memorial flowers: names -> Google Sheet, plus a confirmation email to the donor.
 *
 * SETUP (once):
 *  1. Create a Google Sheet (e.g. "Flower Names"). Leave it empty.
 *  2. Extensions > Apps Script. Delete what's there, paste this whole file, Save.
 *  3. Deploy > New deployment > type "Web app".
 *       Execute as: Me      Who has access: Anyone
 *     Authorize when asked (it will ask for permission to send email), then copy the
 *     Web app URL (ends in /exec).
 *  4. Paste that URL into `endpoint` in give/flowers/occasions.js.
 *
 * Deploy it from the account whose name should appear on the confirmation email
 * (the parish office account is a good choice). Emails go out from that account.
 *
 * IF YOU EDIT THIS LATER: Deploy > Manage deployments > pencil on the existing
 * deployment > Version: "New version" > Deploy. (Saving alone does not update the
 * live web app, and "New deployment" would create a second URL.)
 *
 * Check it's live: open the /exec URL in a browser. It should say "Flower names is running."
 *
 * ADMIN PANEL: the "Settings" tab in this Sheet. Change a season's Year to start a new year
 * (the first submission creates a new tab, e.g. "Easter 2028"; last year's tab is left
 * untouched). Set Open to No to stop taking names. Changes reach the site within a minute.
 *
 * ONE ROW PER NAME: each name gets its own row (columns D and E), so you can sort and filter.
 * Rows from the same submission share an Entry code (column A).
 *
 * KEEP THE LAYOUT: the script writes columns A to J in a fixed order (see HEADERS). Do not insert
 * or delete columns inside A to J. Add your own helper columns to the RIGHT of column J only.
 *
 * MATCHING TO REALM: each season, compare this sheet with the REALM gifts to the
 * flowers fund. Mark column J "Gift received" once the two match. A row with no
 * matching gift after a week or so is worth a friendly nudge.
 */
var SEASONS = ['Christmas', 'All Saints', 'Easter'];
var NOTIFY = 'giving@stjcsh.org';            // gets a copy of each submission; '' to turn off
var REALM_URL = 'https://onrealm.org/stjcsh/-/form/give/flowers';
var HEADERS = ['Entry', 'Timestamp', 'Season', 'Name', 'In memory / In thanksgiving', 'Donor', 'Email', 'Phone',
               'Note (first row of entry)', 'Gift received in REALM'];

var SETTINGS_TAB = 'Settings';
var SEASON_KEYS = { 'Christmas': 'christmas', 'All Saints': 'all-saints', 'Easter': 'easter' };
var DEFAULT_SETTINGS = [['Christmas', 2026, 'Yes', ''], ['All Saints', 2027, 'No', ''], ['Easter', 2027, 'Yes', '']];

function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'settings') {
    var cache = CacheService.getScriptCache(), hit = cache.get('settings');
    if (!hit) {
      hit = JSON.stringify({ ok: true, seasons: readSettings_() });
      cache.put('settings', hit, 60);
    }
    return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput('Flower names is running.');
}

// The Settings tab is the admin panel. Created on first use.
function settingsSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(SETTINGS_TAB);
  if (!sh) {
    sh = ss.insertSheet(SETTINGS_TAB, 0);
    sh.getRange(1, 1, 1, 4).setValues([['Season', 'Year', 'Open for names? (Yes / No)', 'Message on the page (optional)']]).setFontWeight('bold');
    sh.getRange(2, 1, DEFAULT_SETTINGS.length, 4).setValues(DEFAULT_SETTINGS);
    sh.getRange(2, 3, DEFAULT_SETTINGS.length, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build());
    sh.getRange(2, 2, DEFAULT_SETTINGS.length, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireNumberBetween(2026, 2100).setAllowInvalid(false).build());
    sh.getRange('A7').setValue('HOW TO USE: To start a new year, change the Year. To stop taking names, set Open to No. Changes reach the website within about a minute. Leave the Season names as they are.').setFontStyle('italic');
    sh.getRange('A8').setValue('The message (column D) shows on that season\u2019s page, for example: Please send names by March 14.').setFontStyle('italic');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 120); sh.setColumnWidth(2, 80); sh.setColumnWidth(3, 190); sh.setColumnWidth(4, 420);
  }
  return sh;
}

function readSettings_() {
  var sh = settingsSheet_(), last = Math.max(sh.getLastRow(), 2), rows = sh.getRange(2, 1, last - 1, 4).getValues(), out = {};
  rows.forEach(function (r) {
    var label = String(r[0]).trim(), key = SEASON_KEYS[label], year = parseInt(r[1], 10);
    if (!key || !year) return;
    out[key] = { label: label, year: year, open: String(r[2]).trim().toLowerCase() === 'yes', deadline: String(r[3] || '').trim().slice(0, 200) };
  });
  return out;
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var d = JSON.parse(e.postData.contents);

    var name = clean_(d.name, 200), email = clean_(d.email, 200), phone = clean_(d.phone, 60),
        occasion = clean_(d.occasion, 80), year = clean_(d.year, 4),
        memory = cleanLines_(d.memory), honor = cleanLines_(d.honor), note = cleanLines_(d.note);

    if (SEASONS.indexOf(occasion) < 0 || !/^20\d\d$/.test(year) || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || (!memory && !honor)) {
      return json_({ ok: false, error: 'invalid' });
    }
    var cfg = readSettings_()[SEASON_KEYS[occasion]];
    if (cfg && (!cfg.open || String(cfg.year) !== year)) {
      return json_({ ok: false, error: 'closed' });        // season closed or year changed since the page loaded
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tab = occasion + ' ' + year;                 // e.g. "Easter 2027": one tab per season and year
    var sh = ss.getSheetByName(tab);
    if (!sh) {
      sh = ss.insertSheet(tab);
      sh.appendRow(HEADERS);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setWrap(true);
      sh.getRange('H:H').setNumberFormat('@');                 // keep phone numbers as text
      sh.getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm');
      sh.setColumnWidths(1, 1, 110); sh.setColumnWidths(2, 1, 130); sh.setColumnWidths(4, 1, 220); sh.setColumnWidths(5, 1, 150);
      sh.setColumnWidths(6, 3, 170); sh.setColumnWidths(9, 1, 220); sh.setColumnWidths(10, 1, 130);
    }

    // One row per name, so the list can be sorted and filtered. Every row of one submission
    // shares an Entry code and a timestamp. The note goes on the first row only.
    var now = new Date();
    var entry = Utilities.formatDate(now, 'America/New_York', 'yyMMdd-HHmmss');
    var rows = [];
    memory.split('\n').filter(String).forEach(function (n) { rows.push([n, 'In memory']); });
    honor.split('\n').filter(String).forEach(function (n) { rows.push([n, 'In thanksgiving / honor']); });
    var out = rows.map(function (r, i) {
      return [entry, now, occasion + ' ' + year, r[0], r[1], name, email, phone,
              i === 0 ? note : '', ''];
    });
    // Find the first free row by looking only at the columns this script writes (A to J).
    // sh.getLastRow() is not used: a helper formula filled down another column (for example an
    // ARRAYFORMULA for "Last Name") makes it report the bottom of the sheet, and new rows
    // would be written far below the real list.
    var start = nextRow_(sh);
    if (start + out.length - 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), start + out.length - 1 - sh.getMaxRows());
    sh.getRange(start, 1, out.length, HEADERS.length).setValues(out);

    try { sendConfirmation_(name, email, occasion + ' ' + year, memory, honor); } catch (x) {}
    try { if (NOTIFY) sendNotice_(name, email, occasion + ' ' + year, memory, honor); } catch (x) {}
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: 'server' });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function sendConfirmation_(name, email, occasion, memory, honor) {
  var lines = ['Dear ' + name + ',', '',
    'Thank you for offering flowers at St. John’s' + (occasion ? ' for ' + occasion : '') + '. We have your names:', ''];
  if (memory) lines.push('In loving memory of:', memory, '');
  if (honor) lines.push('In thanksgiving for / in honor of:', honor, '');
  lines.push('Your flowers are confirmed once your gift is received. If you have not yet given, you can finish here:',
    REALM_URL, '',
    'If anything above needs correcting, just reply to this message.', '',
    'With gratitude,', 'The people of St. John’s Episcopal Church', '(516) 692-6368');
  MailApp.sendEmail({ to: email, replyTo: NOTIFY || '', name: 'St. John’s Episcopal Church',
                      subject: 'Your flower names for St. John’s' + (occasion ? ' – ' + occasion : ''),
                      body: lines.join('\n') });
}

function sendNotice_(name, email, occasion, memory, honor) {
  MailApp.sendEmail({ to: NOTIFY, replyTo: email, name: 'Flower names form',
    subject: 'Flower names: ' + name + (occasion ? ' (' + occasion + ')' : ''),
    body: ['From: ' + name + ' <' + email + '>', '',
           'In memory of:', memory || '(none)', '', 'In thanksgiving / honor of:', honor || '(none)'].join('\n') });
}

// First empty row after the last row that has anything in columns A to J.
function nextRow_(sh) {
  var vals = sh.getRange(1, 1, sh.getMaxRows(), HEADERS.length).getValues();
  for (var i = vals.length - 1; i >= 1; i--) {
    for (var j = 0; j < vals[i].length; j++) {
      if (String(vals[i][j]).trim() !== '') return i + 2;
    }
  }
  return 2;
}

// Trim, cap length, and defuse spreadsheet formulas (=, +, -, @ at the start).
function clean_(v, max) {
  v = String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 200);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

// For name lists: keep line breaks, cap at 60 lines and 2000 characters, defuse formulas per line.
function cleanLines_(v) {
  var lines = String(v == null ? '' : v).split(/\r?\n/).slice(0, 60).map(function (l) {
    l = l.replace(/[ \t]+/g, ' ').trim().slice(0, 200);
    return /^[=+\-@]/.test(l) ? "'" + l : l;
  }).filter(function (l) { return l; });
  return lines.join('\n').slice(0, 2000);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
