/* Creates the first Super Admin (or resets a Super Admin's password).
   The password is typed here, hidden, and only its hash is stored.
   Run on the server:  cd /var/www/smartstack/server && npm run create-admin */
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { migrate } from '../src/migrate.js';
import { db } from '../src/db.js';
import { checkPasswordRules, hashPassword } from '../src/auth.js';
import { EMAIL_RE } from '../src/util.js';

let muted = false;
const out = new Writable({ write(chunk, enc, cb) { if (!muted) process.stdout.write(chunk, enc); cb(); } });
const rl = createInterface({ input: process.stdin, output: out, terminal: true });
// The question is readline's own prompt (text written before it was wiped when readline
// redrew the line); typing is muted only after the prompt is on screen.
const ask = (q, hidden = false) => new Promise((resolve) => {
  rl.question(q, (a) => { muted = false; if (hidden) process.stdout.write('\n'); resolve(a.trim()); });
  muted = hidden;
});

try {
  await migrate({ log: () => {} });
  const email = (await ask('Email: ')).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new Error('That is not a valid email');
  const existing = await db.one('SELECT * FROM users WHERE email = $1', [email]);
  const name = existing ? existing.name : await ask('Full name: ');
  if (!existing && name.length < 2) throw new Error('Enter a name');
  const pw = await ask('Password (hidden, 10+ characters with letters and a number): ', true);
  const rule = checkPasswordRules(pw, email);
  if (rule) throw new Error(rule);
  if (pw !== await ask('Type the password again: ', true)) throw new Error('The two passwords do not match');
  const hash = await hashPassword(pw);
  if (existing) {
    await db.query("UPDATE users SET password_hash = $2, role = 'super_admin', active = TRUE, failed_attempts = 0, locked_until = NULL, token_version = token_version + 1, updated_at = now() WHERE id = $1", [existing.id, hash]);
    console.log(`Updated ${email}: Super Admin with the new password.`);
  } else {
    await db.query("INSERT INTO users (email, name, role, password_hash) VALUES ($1, $2, 'super_admin', $3)", [email, name, hash]);
    console.log(`Created Super Admin ${email}. Sign in at /admin on the website.`);
  }
} catch (e) {
  console.error(`Not saved: ${e.message}`);
  process.exitCode = 1;
} finally {
  rl.close();
  await db.close();
}
