/* Settings come from environment variables (on the server: /var/www/smartstack/.env).
   Nothing secret has a default; the API refuses to start in production without it. */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// minimal .env loader (KEY=value lines), so no extra dependency is needed
const envFile = process.env.ENV_FILE || join(ROOT, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const env = process.env;
export const PROD = env.NODE_ENV === 'production';

if (PROD && (!env.JWT_SECRET || env.JWT_SECRET.length < 32)) throw new Error('JWT_SECRET (32+ characters) must be set in production');
if (PROD && !env.DATABASE_URL) throw new Error('DATABASE_URL must be set in production');

export const config = {
  port: Number(env.PORT || 4300),
  host: env.HOST || '127.0.0.1',
  databaseUrl: env.DATABASE_URL || '', // empty in local dev: an embedded database is used
  devDataDir: env.DEV_DATA_DIR || join(ROOT, '.devdb'),
  // a random secret per start in dev: logins simply reset when the dev server restarts
  jwtSecret: env.JWT_SECRET || randomBytes(32).toString('hex'),
  sessionHours: Number(env.SESSION_HOURS || 10),
  uploadDir: env.UPLOAD_DIR || join(ROOT, 'uploads'),
  // browser origins allowed to send changes (the website, and local dev)
  origins: (env.ALLOWED_ORIGINS || 'http://localhost:5190,http://127.0.0.1:5190').split(',').map((s) => s.trim()).filter(Boolean),
  // behind nginx (and Vercel) the client address comes from X-Forwarded-For
  trustProxy: env.TRUST_PROXY || 'loopback',
  // public website address, used in unsubscribe links (they reach this API through the site)
  siteUrl: (env.PUBLIC_SITE_URL || 'https://smartstack-developers.vercel.app').replace(/\/+$/, ''),
  // encrypts stored secrets such as the mail app password (falls back to the session secret)
  dataKey: env.DATA_KEY || env.JWT_SECRET || '',
  // "json" = do not really send mail (tests and local trials); anything else = SMTP
  mailTransport: env.MAIL_TRANSPORT || 'smtp',
};
// in dev without a fixed secret, stored secrets only last until the next restart
if (!config.dataKey) config.dataKey = config.jwtSecret;
