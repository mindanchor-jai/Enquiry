/**
 * Mind Anchor: Strategic Inquiry and Contact submissions (Google Apps Script).
 * Receives both forms on mindanchors.com/Enquiry/ and writes one row per submission, in two separate tabs:
 * "Strategic Inquiries" and "Contact". Contact is never routed into commercial review (Part IV, Article 30.4).
 * Each Strategic Inquiry is then entered in Notion's Inquiry Queue as Received (Part IV, Article 30.5).
 *
 * To switch it on, in the Apps Script project that the current form already uses (its /exec URL is in index.html):
 *  1. Replace the code with this file and save.
 *  2. Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy. The URL stays the same.
 *  (Or create a new Sheet in Drive / Mind Anchor / Commerce, add this script, deploy as a Web app
 *   executing as Me with access Anyone, and put the new URL in ENDPOINT in index.html.)
 * Rows are deleted after 12 months unless the Inquiry became an engagement (Part IV, Article 37.6).
 */
const INQ = 'Strategic Inquiries', CON = 'Contact';
const INQ_HEAD = ['Received', 'Track', 'Name', 'Email', 'Country', 'Organisation', 'Answers', 'May read', 'May use anonymised', 'Newsletter', 'Status'];
const CON_HEAD = ['Received', 'About', 'Name', 'Email', 'Message', 'May read', 'Status'];

function doPost(e) {
  let p;
  try { p = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false }); }
  if (p.consent_read !== 'Yes') return out({ ok: false, reason: 'no consent' });
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const clip = (s, n) => String(s || '').slice(0, n);
  if (p.type === 'Contact') {
    const sh = tab(ss, CON, CON_HEAD);
    sh.appendRow([new Date(), clip(p.about, 60), clip(p.name, 120), clip(p.email, 200), clip(p.message, 5000), 'Yes', 'New']);
  } else {
    const sh = tab(ss, INQ, INQ_HEAD);
    const answers = Object.entries(p.answers || {}).map(([q, a]) => q + '\n' + a).join('\n\n');
    sh.appendRow([new Date(), clip(p.track, 40), clip(p.name, 120), clip(p.email, 200), clip(p.country, 80), clip(p.organisation, 200),
      clip(answers, 45000), 'Yes', p.consent_anonymised === 'Yes' ? 'Yes' : 'No', p.newsletter === 'Yes' ? 'Yes' : 'No', 'Received']);
  }
  return out({ ok: true });
}
function tab(ss, name, head) { const sh = ss.getSheetByName(name) || ss.insertSheet(name); if (sh.getLastRow() === 0) sh.appendRow(head); return sh; }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
