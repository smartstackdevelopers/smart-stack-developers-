// Checks whether a mailbox login works on Namecheap Private Email SMTP.
// Run: node scripts/smtp-check.mjs
// It only logs in and logs out: it sends no email and saves nothing.
import readline from 'node:readline';
import nodemailer from 'nodemailer';

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => { if (s.includes(question)) rl.output.write(s); else if (s === '\r\n' || s === '\n') rl.output.write(s); else rl.output.write('*'); };
    }
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer); });
  });
}

const DEFAULT_USER = 'info@smartstackdevelopers.com';
const user = (await ask(`Mailbox email (press Enter for ${DEFAULT_USER}): `)).trim() || DEFAULT_USER;
const pass = await ask('Password (hidden): ', true);
console.log(`\nChecking login for ${user} on mail.privateemail.com:465 ...`);
console.log(`Password length: ${pass.length} characters${pass !== pass.trim() ? ' (WARNING: it starts or ends with a space)' : ''}`);

try {
  await nodemailer.createTransport({ host: 'mail.privateemail.com', port: 465, secure: true, auth: { user, pass } }).verify();
  console.log('\nLOGIN OK: this email and password work for sending.');
} catch (err) {
  console.log(`\nLOGIN FAILED: ${err.code || ''} ${err.message}`);
}
