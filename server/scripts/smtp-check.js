/* Checks whether a mailbox can sign in to its SMTP server from THIS computer.
   The password is typed by you, hidden, and is not saved or sent anywhere except the mail server.
   Run from the server folder:  node scripts/smtp-check.js */
import readline from 'node:readline';
import nodemailer from 'nodemailer';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let muted = false;
rl._writeToOutput = (s) => { if (!muted) rl.output.write(s); };
const ask = (q, hidden = false) => new Promise((resolve) => {
  rl.question(q, (a) => { muted = false; if (hidden) process.stdout.write('\n'); resolve(a.trim()); });
  muted = hidden;
});

const host = (await ask('SMTP server [mail.privateemail.com]: ')) || 'mail.privateemail.com';
const user = (await ask('Email [info@smartstackdevelopers.com]: ')) || 'info@smartstackdevelopers.com';
const pass = await ask('Password (hidden, not saved): ', true);
rl.close();

for (const [port, secure] of [[465, true], [587, false]]) {
  const t = nodemailer.createTransport({ host, port, secure, requireTLS: !secure, auth: { user, pass }, connectionTimeout: 15000 });
  try { await t.verify(); console.log(`port ${port}: LOGIN OK`); t.close(); break; }
  catch (e) { console.log(`port ${port}: LOGIN FAILED ${e.responseCode || e.code || ''} ${String(e.response || e.message).replace(/\s+/g, ' ').slice(0, 100)}`); }
  t.close();
}
