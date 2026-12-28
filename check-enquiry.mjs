/* The contact form handler, with the mail server replaced by a recorder. Nothing is sent.
   Run: node check-enquiry.mjs (after npm install) */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import nodemailer from 'nodemailer';

let sent = [], fail = false;
nodemailer.createTransport = () => ({
  sendMail: async mail => { if (fail) throw Object.assign(new Error('no'), { code: 'EAUTH' }); sent.push(mail); },
});
const { POST } = await import('./api/enquiry.js');
console.error = () => {};
const post = async (fields, accept = 'application/json') => {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) body.set(k, v);
  sent = [];
  return POST(new Request('https://x.test/api/enquiry', { method: 'POST', body, headers: { accept } }));
};
const intl = { _gotcha: '', name: 'Ann Lee', email: 'ann@example.com', business: 'Lee & Co', website: '', call_time: 'Tuesday', package: 'Pro', message: 'Hi\nthere' };
const za = { _gotcha: '', name: 'Sipho', whatsapp: '+27 60 000 0000', business: 'Sipho Plumbing', website: '', email: '', message: 'A site', terms_accepted: 'yes' };

delete process.env.MAIL_USER; delete process.env.MAIL_PASSWORD;
assert.equal((await post(intl)).status, 502, 'without the mailbox settings the visitor must get the fallback, not a thank-you');
process.env.MAIL_USER = 'box@example.com'; process.env.MAIL_PASSWORD = 'x';

assert.equal((await post(intl)).status, 200);
assert.equal(sent[0].to, 'info@prismaticsyntax.com');
assert.equal(sent[0].from.address, 'box@example.com');
assert.deepEqual(sent[0].replyTo, { name: 'Ann Lee', address: 'ann@example.com' });
assert.match(sent[0].text, /Package: Pro\n\nHi\r?\nthere\n$/);
assert.equal((await post(za)).status, 200);
assert.ok(!sent[0].replyTo && sent[0].text.includes('WhatsApp: +27 60 000 0000'), 'a WhatsApp-only enquiry must still go through');

await post({ ...intl, name: 'A\r\nBcc: x@example.com' });
assert.doesNotMatch(sent[0].subject + sent[0].replyTo.name, /[\r\n]/, 'a line break reached a mail header');
for (const bad of [{ name: '' }, { message: ' ' }, { business: '' }, { email: '' }, { email: 'a@b.co,c@d.co' }, { message: 'x'.repeat(20001) }]) {
  assert.equal((await post({ ...intl, ...bad })).status, 400, JSON.stringify(bad).slice(0, 60));
  assert.equal(sent.length, 0);
}
assert.equal((await post({ ...intl, _gotcha: 'bot' })).status, 200);
assert.equal(sent.length, 0, 'the honeypot let a bot through');
fail = true;
assert.equal((await post(intl)).status, 502, 'a refused mail must not read as sent');
assert.match((await post(intl, 'text/html')).headers.get('content-type'), /text\/html/, 'no page for a browser without JavaScript');

// every field a visitor can fill reaches the mail
fail = false;
for (const page of ['index.html', 'south-africa.html']) {
  const form = readFileSync(page, 'utf8').match(/<form action="\/api\/enquiry"[\s\S]*?<\/form>/)[0];
  const names = [...form.matchAll(/ name="([^"]+)"/g)].map(m => m[1]).filter(n => n !== '_gotcha');
  await post(Object.fromEntries(names.map(n => [n, n === 'email' ? 'e@example.com' : `value-of-${n}`])));
  for (const n of names) assert.ok(sent[0].text.includes(n === 'email' ? 'e@example.com' : `value-of-${n}`), `${page}: ${n} is dropped from the mail`);
}
console.log('ok enquiry: both forms reach info@ with every field, bad input and a failed send never read as sent');
