/**
 * Mind Anchor: all website forms, with email (Google Apps Script). One file for every form on mindanchors.com.
 *
 *   Form                     Sent from                         Saved in tab              Email to Mind Anchor   Email to the person
 *   Strategic Inquiry        /Enquiry/                         Strategic Inquiries       Yes                    "Received", reply within five working days
 *   Contact                  /Enquiry/#contact                 Contact                   Yes                    "Received"
 *   Newsletter sign-up       /Newsletters/                     Newsletter subscribers    No                     Welcome
 *   Weekly Workbook          /Forms/T[xx]/E[yy]/workbook/      Workbook submissions      Yes                    A copy of their answers, only if they asked for a reply
 *   Self-check totals        homepage                          Self-check totals         No                     None (anonymous: no name, no email)
 *   Newsletter issue         sent by you each Monday (menu: Mind Anchor > Send a newsletter issue…), see sendIssue below
 *
 * The same code is pasted into both Apps Script projects, so the Inquiry sheet and the Workbook sheet stay separate
 * (Workbooks are never routed into commercial review: Part II, Article 14.3; Part IV, Article 30.4):
 *   A. The project behind the Enquiry page (its /exec URL is ENDPOINT in /Enquiry/ and /Newsletters/): Inquiry, Contact, Newsletter.
 *   B. The "Forms submissions" sheet (Drive / Mind Anchor / Commerce): Workbook and Self-check totals. Its /exec URL is "submit_url".
 *
 * To switch it on, in each project:
 *  1. Open the sheet > Extensions > Apps Script. Replace all the code with this file. Save.
 *  2. Run the function "authorise" once (Run button). Google asks for permission to edit the sheet and send email as you: allow.
 *  3. Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy. The /exec URL stays the same.
 *     (Project B, first time: Deploy > New deployment > Web app > Execute as: Me > Who has access: Anyone.)
 *
 * Emails are sent from the Google account that owns the script; every email carries Reply-To: mind.anchor@zohomail.in,
 * so replies reach the Mind Anchor inbox. A personal Google account can send about 100 emails a day this way.
 * Rows are deleted after 12 months unless an Inquiry became an engagement; newsletter addresses are kept until the
 * person unsubscribes (Part IV, Article 37.6).
 */
const OWNER = 'mind.anchor@zohomail.in';     // where new submissions are announced
const REPLY_TO = 'mind.anchor@zohomail.in';  // where the person's replies go
const FROM_NAME = 'Mind Anchor';
const SITE = 'https://mindanchors.com';
const REPLY_TIME = 'within five working days';

const TABS = {
  inquiry: ['Strategic Inquiries', ['Received', 'Track', 'Name', 'Email', 'Country', 'Organisation', 'Answers', 'May read', 'May use anonymised', 'Newsletter', 'Status']],
  contact: ['Contact', ['Received', 'About', 'Name', 'Email', 'Message', 'May read', 'Status']],
  newsletter: ['Newsletter subscribers', ['Subscribed', 'First name', 'Email', 'Source', 'Status']],
  workbook: ['Workbook submissions', ['Received', 'Workbook', 'Reply wanted', 'Name', 'Email', 'May read', 'May use anonymised', 'Answers (JSON)', 'Sent at (browser)']],
  selfcheck: ['Self-check totals', ['Received (date only)', 'Self-check', 'Answers (0-3 each)', 'Score', 'Band']]
};

function doPost(e) {
  // The Enquiry and Newsletter pages send JSON; Workbooks and the Self-check send form fields.
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (err) { p = e.parameter || {}; }
  const kind = p.kind === 'selfcheck' ? 'selfcheck' : p.workbook ? 'workbook'
    : p.type === 'Newsletter' ? 'newsletter' : p.type === 'Contact' ? 'contact' : 'inquiry';
  if (kind === 'selfcheck') return selfcheck(p);
  if (String(p.consent_read).toLowerCase() !== 'yes') return out({ ok: false, reason: 'no consent' });
  const email = clip(p.email, 200).trim();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  if (kind === 'newsletter') {
    if (!validEmail) return out({ ok: false });
    row('newsletter', [new Date(), clip(p.name, 80), email, 'Website', 'Subscribed']);
    tryMail(email, 'Welcome to Anchored Intelligence',
      para('Hello' + (p.name ? ' ' + clip(p.name, 80) : '') + ',') +
      para('Thank you for subscribing to Anchored Intelligence, the Mind Anchor newsletter. Each issue follows the week\'s Episode: the pattern, a real case, and one question to take into your week.') +
      para('Past issues are here: <a href="' + SITE + '/Newsletters/">' + SITE + '/Newsletters/</a>') +
      para('To stop receiving it at any time, reply to this email with "Unsubscribe".') + sign());
    return out({ ok: true });
  }

  if (kind === 'contact') {
    row('contact', [new Date(), clip(p.about, 60), clip(p.name, 120), email, clip(p.message, 5000), 'Yes', 'New']);
    tryMail(OWNER, 'Website contact: ' + clip(p.about, 60), table([['About', p.about], ['Name', p.name], ['Email', email], ['Message', p.message]]), email);
    if (validEmail) tryMail(email, 'Your message to Mind Anchor',
      para('Hello' + (p.name ? ' ' + clip(p.name, 80) : '') + ',') +
      para('Thank you for writing. Your message has been received and you will hear back ' + REPLY_TIME + '.') + sign());
    return out({ ok: true });
  }

  if (kind === 'workbook') {
    const reply = String(p.reply).toLowerCase() === 'yes';
    row('workbook', [new Date(), clip(p.workbook, 20), reply ? 'Yes' : 'No', reply ? clip(p.name, 120) : '', reply ? email : '',
      'Yes', String(p.consent_anonymised).toLowerCase() === 'yes' ? 'Yes' : 'No', clip(p.answers, 45000), clip(p.sent_at, 40)]);
    const answers = answerRows(p.answers);
    tryMail(OWNER, 'Workbook submitted: ' + clip(p.workbook, 20) + (reply ? ' (reply wanted)' : ''),
      table([['Workbook', p.workbook], ['Reply wanted', reply ? 'Yes' : 'No'], ['Name', reply ? p.name : ''], ['Email', reply ? email : '']].concat(answers)), reply && validEmail ? email : '');
    if (reply && validEmail) tryMail(email, 'Your Workbook: ' + clip(p.workbook, 20),
      para('Hello' + (p.name ? ' ' + clip(p.name, 80) : '') + ',') +
      para('Thank you for completing the Workbook. A copy of your answers is below. You will hear back ' + REPLY_TIME + '.') +
      table(answers) + para('A Workbook is a reflection aid, not a request for paid help, and not therapy or a diagnosis.') + sign());
    return out({ ok: true });
  }

  // Strategic Inquiry
  const answers = Object.entries(p.answers || {}).map(([q, a]) => q + '\n' + a).join('\n\n');
  row('inquiry', [new Date(), clip(p.track, 40), clip(p.name, 120), email, clip(p.country, 80), clip(p.organisation, 200),
    clip(answers, 45000), 'Yes', p.consent_anonymised === 'Yes' ? 'Yes' : 'No', p.newsletter === 'Yes' ? 'Yes' : 'No', 'Received']);
  if (p.newsletter === 'Yes' && validEmail) row('newsletter', [new Date(), clip(p.name, 80), email, 'Strategic Inquiry', 'Subscribed']);
  tryMail(OWNER, 'Strategic Inquiry: ' + clip(p.track, 40) + ' · ' + clip(p.name, 80),
    table([['Track', p.track], ['Name', p.name], ['Email', email], ['Country', p.country], ['Organisation', p.organisation],
      ['May use anonymised', p.consent_anonymised === 'Yes' ? 'Yes' : 'No'], ['Newsletter', p.newsletter === 'Yes' ? 'Yes' : 'No']]
      .concat(Object.entries(p.answers || {}))), validEmail ? email : '');
  if (validEmail) tryMail(email, 'Your Strategic Inquiry has been received',
    para('Hello' + (p.name ? ' ' + clip(p.name, 80) : '') + ',') +
    para('Thank you for your Strategic Inquiry. It has been received and will be read in full. You will hear back ' + REPLY_TIME + ', either with a proposed next step or with an honest note if Mind Anchor is not the right fit.') +
    para('An Inquiry does not create an engagement, and nothing is charged unless you later agree to a written proposal.') + sign());
  return out({ ok: true });
}

function selfcheck(p) {
  const answers = String(p.answers || '').split(',').map(Number);
  if (answers.length !== 5 || answers.some(a => !(a >= 0 && a <= 3))) return out({ ok: false });
  const d = new Date(); d.setHours(0, 0, 0, 0);   // date only: no time that could single someone out
  row('selfcheck', [d, clip(p.selfcheck, 20), answers.join(','), Number(p.score) || 0, clip(p.band, 40)]);
  return out({ ok: true });
}

/* Run once from the editor to grant permission for the sheet and for email. Sends nothing. */
function authorise() { SpreadsheetApp.getActiveSpreadsheet(); MailApp.getRemainingDailyQuota(); UrlFetchApp.getRequest(SITE); }

/* ---------------------------------------------------------------- Sending the newsletter (project A only)
 * Each Monday, after the issue is live: in the Apps Script editor choose sendIssue_ask, press Run, type the issue number.
 * It fetches the email from mindanchors.com/Newsletters/email/IssueNN.html (and its .txt plain-text part) and sends it,
 * as the email body, to everyone in "Newsletter subscribers" whose Status is Subscribed. Each send is logged in
 * "Issue sends"; running it again for the same issue skips anyone already sent, so a run stopped by the daily limit
 * can simply be repeated the next day. To unsubscribe someone, change their Status to Unsubscribed.
 * sendIssueTest(NN) sends the same email only to Mind Anchor, to check it first.
 */
function sendIssue_ask() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Send Anchored Intelligence', 'Issue number to send to all subscribers:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const res = sendIssue(Number(r.getResponseText()));
  ui.alert(res);
}
function sendIssueTest(n) { const m = issueMail(n); MailApp.sendEmail({ to: OWNER, subject: '[Test] ' + m.subject, htmlBody: m.html, body: m.text, name: FROM_NAME, replyTo: REPLY_TO }); }
function issueMail(n) {
  const id = 'Issue' + String(n).padStart(2, '0');
  const get = ext => { const r = UrlFetchApp.fetch(SITE + '/Newsletters/email/' + id + ext, { muteHttpExceptions: true }); if (r.getResponseCode() !== 200) throw new Error(id + ext + ' is not on the site yet'); return r.getContentText('UTF-8'); };
  const html = get('.html'), text = get('.txt');
  const title = (html.match(/<title>([^<]*)<\/title>/) || [, 'Anchored Intelligence'])[1].replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');
  return { id: id, html: html, text: text, subject: 'Anchored Intelligence · Issue ' + String(n).padStart(2, '0') + ' · ' + title };
}
function sendIssue(n) {
  if (!(n > 0)) return 'No issue number given.';
  const m = issueMail(n);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const subs = ss.getSheetByName(TABS.newsletter[0]);
  if (!subs || subs.getLastRow() < 2) return 'No subscribers yet.';
  const log = ss.getSheetByName('Issue sends') || ss.insertSheet('Issue sends');
  if (log.getLastRow() === 0) log.appendRow(['Sent', 'Issue', 'Email']);
  const done = new Set(log.getLastRow() > 1 ? log.getRange(2, 2, log.getLastRow() - 1, 2).getValues().filter(r => r[0] === m.id).map(r => String(r[1]).toLowerCase()) : []);
  const rows = subs.getRange(2, 1, subs.getLastRow() - 1, 5).getValues();
  const seen = new Set(); let sent = 0, left = 0;
  for (const [, , email, , status] of rows) {
    const to = String(email).trim().toLowerCase();
    if (!to || status !== 'Subscribed' || seen.has(to) || done.has(to)) continue;
    seen.add(to);
    if (MailApp.getRemainingDailyQuota() < 1) { left++; continue; }
    try {
      MailApp.sendEmail({ to: to, subject: m.subject, htmlBody: m.html, body: m.text, name: FROM_NAME, replyTo: REPLY_TO });
      log.appendRow([new Date(), m.id, to]); sent++;
    } catch (err) { console.error(to + ': ' + err); left++; }
  }
  return m.id + ': sent to ' + sent + (left ? '. ' + left + ' not sent (daily limit or error): run it again tomorrow.' : '. Done.');
}
function onOpen() { SpreadsheetApp.getUi().createMenu('Mind Anchor').addItem('Send a newsletter issue…', 'sendIssue_ask').addToUi(); }

/* helpers */
function row(kind, values) {
  const [name, head] = TABS[kind];
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) sh.appendRow(head);
  sh.appendRow(values);
}
function tryMail(to, subject, html, replyTo) {
  if (!to) return;
  try {
    MailApp.sendEmail({ to: to, subject: subject, htmlBody: wrap(html), name: FROM_NAME, replyTo: replyTo || REPLY_TO });
  } catch (err) { console.error('Email not sent: ' + err); }   // the row is already saved
}
function answerRows(json) {
  let a; try { a = JSON.parse(json); } catch (err) { return [['Answers', json]]; }
  if (Array.isArray(a)) return a.map((x, i) => typeof x === 'object' && x ? [x.q || x.label || ('Answer ' + (i + 1)), x.a || x.answer || x.value || ''] : ['Answer ' + (i + 1), x]);
  if (a && typeof a === 'object') return Object.entries(a);
  return [['Answers', json]];
}
function clip(s, n) { return String(s == null ? '' : s).slice(0, n); }
function esc(s) { return clip(s, 50000).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/\n/g, '<br>'); }
function para(html) { return '<p style="margin:0 0 14px">' + html + '</p>'; }
function table(rows) {
  return '<table style="border-collapse:collapse;width:100%;margin:0 0 16px">' + rows.filter(r => r[1] !== undefined && r[1] !== '').map(r =>
    '<tr><td style="padding:8px 12px 8px 0;vertical-align:top;color:#5a5f73;width:32%;border-bottom:1px solid #e6dfcc">' + esc(r[0]) +
    '</td><td style="padding:8px 0;vertical-align:top;border-bottom:1px solid #e6dfcc">' + esc(typeof r[1] === 'object' ? JSON.stringify(r[1]) : r[1]) + '</td></tr>').join('') + '</table>';
}
function sign() { return para('Jai<br><span style="color:#5a5f73">Mind Anchor · <a href="' + SITE + '">mindanchors.com</a></span>'); }
function wrap(inner) {
  return '<div style="background:#F5EFE0;padding:24px 0"><div style="max-width:600px;margin:0 auto;background:#ffffff;border-top:4px solid #0B1238;padding:28px 32px;font:15px/1.6 Georgia,serif;color:#0B1238">' +
    '<div style="font:600 13px/1 Georgia,serif;letter-spacing:.22em;color:#B98A1E;margin-bottom:22px">MIND ANCHOR</div>' + inner + '</div></div>';
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
