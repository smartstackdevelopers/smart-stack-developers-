/* Admin sign-in. The session is a signed token in an HttpOnly cookie that page scripts
   cannot read. Changes must carry a custom header and come from an allowed origin, which
   blocks cross-site form posts. Repeated wrong passwords lock the account for 15 minutes. */
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Router } from 'express';
import { config, PROD } from './config.js';
import { db } from './db.js';
import { can, ROLE_LABELS } from './roles.js';
import { audit } from './audit.js';
import { bad, clientIp, HttpError, limiter } from './util.js';

const COOKIE = 'ss_admin';
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
// a real hash to compare against when the email is unknown, so timing does not reveal accounts
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-placeholder', 12);
const loginLimit = limiter(10, 15 * 60 * 1000);

export const hashPassword = (p) => bcrypt.hash(p, 12);

export function checkPasswordRules(password, email = '') {
  const p = String(password || '');
  if (p.length < 10) return 'Use at least 10 characters';
  if (p.length > 200) return 'Too long';
  if (email && p.toLowerCase().includes(email.split('@')[0].toLowerCase())) return 'Do not include your email name in the password';
  if (!/[a-z]/i.test(p) || !/[0-9]/.test(p)) return 'Use letters and at least one number';
  return null;
}

const cookieOpts = () => ({
  httpOnly: true,
  secure: PROD,
  sameSite: 'strict',
  path: '/api',
  maxAge: config.sessionHours * 3600 * 1000,
});

export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, roleLabel: ROLE_LABELS[u.role], active: u.active, lastLoginAt: u.last_login_at, createdAt: u.created_at });

/* Blocks cross-site requests that try to change data. */
export function csrfGuard(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-with') !== 'ss-admin') return next(new HttpError(403, 'Missing request header'));
  const origin = req.get('origin');
  if (origin && !config.origins.includes(origin)) return next(new HttpError(403, 'Origin not allowed'));
  next();
}

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[COOKIE];
    if (!token) throw new HttpError(401, 'Please sign in');
    let claims;
    try { claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }); } catch { throw new HttpError(401, 'Your session has ended. Please sign in again.'); }
    const u = await db.one('SELECT * FROM users WHERE id = $1', [claims.sub]);
    if (!u || !u.active || u.token_version !== claims.v) throw new HttpError(401, 'Your session has ended. Please sign in again.');
    req.user = u;
    next();
  } catch (e) { next(e); }
}

export const requireAccess = (section) => (req, _res, next) =>
  (can(req.user?.role, section) ? next() : next(new HttpError(403, 'Your role cannot open this section')));

export const authRoutes = Router();

authRoutes.post('/login', async (req, res) => {
  const ip = clientIp(req);
  if (!loginLimit(ip)) throw new HttpError(429, 'Too many sign-in attempts. Wait 15 minutes and try again.');
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 254);
  const password = String(req.body?.password || '').slice(0, 200);
  if (!email || !password) throw bad('Enter your email and password');

  const u = await db.one('SELECT * FROM users WHERE email = $1', [email]);
  if (u?.locked_until && new Date(u.locked_until) > new Date()) {
    throw new HttpError(423, `This account is locked after too many wrong passwords. Try again after ${LOCK_MINUTES} minutes.`);
  }
  const ok = await bcrypt.compare(password, u?.password_hash || DUMMY_HASH);
  if (!u || !ok || !u.active) {
    if (u) {
      const fails = u.failed_attempts + 1;
      await db.query('UPDATE users SET failed_attempts = $2, locked_until = $3 WHERE id = $1',
        [u.id, fails >= MAX_FAILS ? 0 : fails, fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000) : null]);
      if (fails >= MAX_FAILS) await audit({ user: u, ip }, 'lock', 'user', u.id, `${u.email} locked after ${MAX_FAILS} wrong passwords`);
    }
    throw new HttpError(401, 'Email or password is not correct');
  }
  await db.query('UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [u.id]);
  const token = jwt.sign({ sub: u.id, v: u.token_version }, config.jwtSecret, { algorithm: 'HS256', expiresIn: `${config.sessionHours}h` });
  res.cookie(COOKIE, token, cookieOpts());
  await audit({ user: u, ip }, 'login', 'user', u.id, `${u.email} signed in`);
  res.json({ user: publicUser(u) });
});

authRoutes.post('/logout', (_req, res) => {
  res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
  res.json({ ok: true });
});

authRoutes.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

// change own password; signs out every other session
authRoutes.post('/password', requireAuth, async (req, res) => {
  const { current, next: nextPw } = req.body || {};
  if (!(await bcrypt.compare(String(current || ''), req.user.password_hash))) throw bad('Current password is not correct', { current: 'Not correct' });
  const rule = checkPasswordRules(nextPw, req.user.email);
  if (rule) throw bad(rule, { next: rule });
  const u = await db.one('UPDATE users SET password_hash = $2, token_version = token_version + 1, updated_at = now() WHERE id = $1 RETURNING *', [req.user.id, await hashPassword(nextPw)]);
  const token = jwt.sign({ sub: u.id, v: u.token_version }, config.jwtSecret, { algorithm: 'HS256', expiresIn: `${config.sessionHours}h` });
  res.cookie(COOKIE, token, cookieOpts());
  await audit(req, 'update', 'user', u.id, 'Changed own password');
  res.json({ ok: true });
});

// sign out on every device
authRoutes.post('/logout-all', requireAuth, async (req, res) => {
  await db.query('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [req.user.id]);
  res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
  await audit(req, 'logout', 'user', req.user.id, 'Signed out on all devices');
  res.json({ ok: true });
});
