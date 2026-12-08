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
 * NEW YEAR: nothing to do here. Change the year in give/flowers/occasions.js and the
 * first submission creates a new tab ("Easter 2028"). Last year's tab is left untouched.
 *
 * MATCHING TO REALM: each season, compare this sheet with the REALM gifts to the
 * flowers fund. Mark column J "Gift received" once the two match. A row with no
 * matching gift after a week or so is worth a friendly nudge.
 */
var SEASONS = ['Christmas', 'All Saints', 'Easter'];   // must match occasions.js
var NOTIFY = 'giving@stjcsh.org';            // gets a copy of each submission; '' to turn off
var REALM_URL = 'https://onrealm.org/stjcsh/-/form/give/flowers';
var HEADERS = ['Timestamp', 'Season', 'Donor', 'Email', 'Phone', 'Planned amount',
               'In memory of', 'In thanksgiving / honor of', 'Note', 'Gift received in REALM'];

function doGet() {
  return ContentService.createTextOutput('Flower names is running.');
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var d = JSON.parse(e.postData.contents);

    var name = clean_(d.name, 200), email = clean_(d.email, 200), phone = clean_(d.phone, 60),
        amount = clean_(d.amount, 40), occasion = clean_(d.occasion, 80), year = clean_(d.year, 4),
        memory = cleanLines_(d.memory), honor = cleanLines_(d.honor), note = cleanLines_(d.note);

    if (SEASONS.indexOf(occasion) < 0 || !/^20\d\d$/.test(year) || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || (!memory && !honor)) {
      return json_({ ok: false, error: 'invalid' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tab = occasion + ' ' + year;                 // e.g. "Easter 2027": one tab per season and year
    var sh = ss.getSheetByName(tab);
    if (!sh) {
      sh = ss.insertSheet(tab);
      sh.appendRow(HEADERS);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sh.getRange('E:E').setNumberFormat('@');
      sh.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm');
      sh.getRange('G:I').setWrap(true);
      sh.setColumnWidths(7, 3, 240);
    }
    sh.appendRow([new Date(), occasion + ' ' + year, name, email, phone, amount, memory, honor, note, '']);

    try { sendConfirmation_(name, email, occasion + ' ' + year, memory, honor); } catch (x) {}
    try { if (NOTIFY) sendNotice_(name, email, occasion + ' ' + year, memory, honor, amount); } catch (x) {}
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

function sendNotice_(name, email, occasion, memory, honor, amount) {
  MailApp.sendEmail({ to: NOTIFY, replyTo: email, name: 'Flower names form',
    subject: 'Flower names: ' + name + (occasion ? ' (' + occasion + ')' : ''),
    body: ['From: ' + name + ' <' + email + '>', 'Planned amount: ' + (amount || 'not given'), '',
           'In memory of:', memory || '(none)', '', 'In thanksgiving / honor of:', honor || '(none)'].join('\n') });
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
