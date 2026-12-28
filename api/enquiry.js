/* Both contact forms post here. The enquiry is mailed straight to info@ through the
   studio's own iCloud mailbox, with the visitor's address as reply-to.
   Needs MAIL_USER (the full iCloud address) and MAIL_PASSWORD (an app-specific
   password) in Vercel's environment variables. Neither belongs in this repo. */
import nodemailer from 'nodemailer';

const TO = 'info@prismaticsyntax.com';
const LABELS = {
  name: 'Name', email: 'Email', whatsapp: 'WhatsApp', business: 'Business', website: 'Current website',
  call_time: 'Best time for a call', package: 'Package', terms_accepted: 'Agreed to the terms',
};
const EMAIL = /^[^@\s<>,;:"()]+@[^@\s<>,;:"()]+\.[^@\s<>,;:"()]+$/;

// Returns the mail to send, or null when the form's own required fields are missing or malformed.
export function toMail(form) {
  const get = key => String(form.get(key) || '').trim();
  const line = key => get(key).replace(/\s+/g, ' ');
  const email = get('email'), message = get('message');
  if (!line('name') || !line('business') || !message || !(email || get('whatsapp'))) return null;
  if (email && !EMAIL.test(email)) return null;
  const details = Object.keys(LABELS).filter(line).map(key => `${LABELS[key]}: ${line(key)}`);
  return {
    to: TO,
    subject: `Website enquiry: ${line('business')} (${line('name')})`.slice(0, 200),
    text: `${details.join('\n')}\n\n${message}\n`,
    ...(email && { replyTo: { name: line('name'), address: email } }),
  };
}

export async function POST(request) {
  // The pages ask for JSON. Without JavaScript the browser posts the form itself and shows this answer.
  const answer = (status, text) => (request.headers.get('accept') || '').includes('application/json')
    ? Response.json({ ok: status === 200 }, { status })
    : new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Prismatic Syntax</title><p>${text}</p><p><a href="/">Back to the site</a></p></html>`,
      { status, headers: { 'content-type': 'text/html; charset=utf-8' } });

  let form;
  try { form = await request.formData(); } catch { return answer(400, 'That request could not be read. Please go back and try again.'); }
  if (form.get('_gotcha')) return answer(200, 'Thanks, message received.'); // a bot filled the hidden field

  const mail = toMail(form);
  if (!mail || mail.text.length > 20000) return answer(400, 'Something in the form is missing or too long. Please go back and check it.');

  const { MAIL_USER: user, MAIL_PASSWORD: pass } = process.env;
  try {
    if (!user || !pass) throw new Error('MAIL_USER or MAIL_PASSWORD is not set');
    await nodemailer.createTransport({
      host: 'smtp.mail.me.com', port: 587, requireTLS: true, auth: { user, pass },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    }).sendMail({ from: { name: 'Prismatic Syntax website', address: user }, ...mail });
  } catch (err) {
    console.error('enquiry not sent:', err.code || err.message); // never the visitor's details
    return answer(502, `Your message did not send. Please email us at <a href="mailto:${TO}">${TO}</a> instead.`);
  }
  return answer(200, 'Thanks, message received. We reply within one working day.');
}
