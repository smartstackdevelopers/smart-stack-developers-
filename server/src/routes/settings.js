/* Site-wide settings kept as JSON under a few keys, with defaults for anything unset. */
import { Router } from 'express';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { requireAccess } from '../auth.js';
import { clean } from '../util.js';

const DEFAULTS = {
  company: {
    name: 'Smart Stack Developers', email: 'info@smartstackdevelopers.com', phone: '+44 7729 871236',
    address: '86-90 Paul Street, London EC2A 4NE, United Kingdom', whatsapp: '', linkedin: '', instagram: '', facebook: '',
  },
  careers: { open: true, intro: 'We hire senior people who like owning outcomes. Remote-first, with a London studio.', notifyEmail: '' },
};

export async function getSettings() {
  const rows = await db.rows('SELECT key, value FROM settings');
  const out = structuredClone(DEFAULTS);
  for (const r of rows) if (out[r.key]) Object.assign(out[r.key], r.value);
  return out;
}

const FIELDS = {
  company: {
    name: { type: 'text', max: 100, required: true }, email: { type: 'email', required: true }, phone: { type: 'text', max: 40 },
    address: { type: 'text', max: 200 }, whatsapp: { type: 'url' }, linkedin: { type: 'url' }, instagram: { type: 'url' }, facebook: { type: 'url' },
  },
  careers: { open: { type: 'bool' }, intro: { type: 'text', max: 400 }, notifyEmail: { type: 'email' } },
};

export const settingsRoutes = Router();
settingsRoutes.use(requireAccess('settings'));

settingsRoutes.get('/', async (_req, res) => res.json(await getSettings()));

settingsRoutes.put('/:key', async (req, res) => {
  const { key } = req.params;
  if (!FIELDS[key]) return res.status(404).json({ error: 'Unknown settings group' });
  const value = clean(req.body, FIELDS[key]);
  await db.query('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', [key, JSON.stringify(value)]);
  await audit(req, 'update', 'settings', key, `Updated ${key} settings`);
  res.json(await getSettings());
});
