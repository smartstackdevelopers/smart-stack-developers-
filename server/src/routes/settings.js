/* Site-wide settings kept as JSON under a few keys, with defaults for anything unset. */
import { Router } from 'express';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { requireAccess } from '../auth.js';
import { bad, clean } from '../util.js';
import { CALC_DEFAULTS } from '../leads.js';

const DEFAULTS = {
  company: {
    name: 'Smart Stack Developers', email: 'info@smartstackdevelopers.com', phone: '+44 7729 871236',
    address: '86-90 Paul Street, London EC2A 4NE, United Kingdom', whatsapp: '', linkedin: '', instagram: '', facebook: '',
  },
  careers: { open: true, intro: 'We hire senior people who like owning outcomes. Remote-first, with a London studio.', notifyEmail: '' },
  // empty text = the website shows its built-in default for that page
  legal: { privacy: '', cookies: '', security: '', updated: '' },
  // quotes and invoices
  billing: { vatRegistered: false, vatNumber: '', vatRate: 20, paymentDays: 14, quoteDays: 30, bank: '', terms: '' },
  // strategy calls booked on the website (times are UK time)
  booking: {
    open: true, weekdays: ['1', '2', '3', '4', '5'], start: 10, end: 16, minutes: 30, noticeHours: 24, aheadDays: 21, meetingLink: '', notifyEmail: '', remindEmail: true,
    // no bookings on these days: England and Wales bank holidays to the end of 2027 (gov.uk), plus any days off the team adds
    closed: ['2026-12-25', '2026-12-28', '2027-01-01', '2027-03-26', '2027-03-29', '2027-05-03', '2027-05-31', '2027-08-30', '2027-12-27', '2027-12-28'],
  },
  // the cost calculator on the website (prices in pounds; percentages as whole numbers)
  calculator: { ...CALC_DEFAULTS },
  // a short notice at the bottom of the website, and the WhatsApp chat button
  site: { announce: '', announceLink: '', announceUntil: null, whatsappOn: false, whatsappNumber: '', whatsappText: 'Hello, I would like to ask about a project.' },
  // Google Analytics 4 (only after a visitor accepts) and the site-ownership checks of Google and Bing
  tracking: { ga4Id: '', googleFile: '', bingCode: '' },
  // commission-based marketers (Marketers → Settings)
  partners: {
    open: true, defaultType: 'percent', defaultRate: 10, minPayout: 50, protectDays: 180, notifyEmail: '',
    emailMarketers: true, staffReminders: true,
    methods: ['Bank Transfer', 'Payoneer', 'Wise'],
    terms: 'Smart Stack Developers partner programme terms (summary)\n\n1. You are an independent marketer, not an employee. There is no salary; you earn commission only.\n2. Commission is earned only on money the client has actually paid to Smart Stack Developers and we have verified. If a client pays in instalments, commission is earned on each instalment. Refunds reduce commission.\n3. A lead belongs to the marketer who registered it first, for 180 days, unless it was already known to us.\n4. You must have the client\'s permission to pass on their details, and you must not spam, mislead or make promises on our behalf (prices, timelines or guarantees).\n5. Payouts are made on request once your approved commission reaches the minimum payout. You are responsible for your own taxes.\n6. We may suspend accounts that submit false or duplicate leads or break these terms.',
  },
  // emails the system sends by itself
  automation: {
    ackOn: true,
    ackText: 'Thank you for getting in touch with Smart Stack Developers. We have your message, and a senior engineer will reply within one business day.\n\nIf it is urgent, call us on +44 7729 871236.',
    digestOn: true, digestTo: '', digestHour: 8,
    uptimeOn: true, uptimeTo: '',
  },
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
  legal: { privacy: { type: 'long', max: 40000 }, cookies: { type: 'long', max: 40000 }, security: { type: 'long', max: 40000 }, updated: { type: 'date' } },
  billing: {
    vatRegistered: { type: 'bool' }, vatNumber: { type: 'text', max: 30 }, vatRate: { type: 'int', min: 0, max: 30, default: 20 },
    paymentDays: { type: 'int', min: 0, max: 120, default: 14 }, quoteDays: { type: 'int', min: 1, max: 365, default: 30 },
    bank: { type: 'long', max: 600 }, terms: { type: 'long', max: 2000 },
  },
  booking: {
    open: { type: 'bool' }, weekdays: { type: 'list', maxItems: 7, itemMax: 1 }, start: { type: 'int', min: 0, max: 23, default: 10 }, end: { type: 'int', min: 1, max: 24, default: 16 },
    minutes: { type: 'int', min: 15, max: 120, default: 30 }, noticeHours: { type: 'int', min: 0, max: 336, default: 24 }, aheadDays: { type: 'int', min: 1, max: 90, default: 21 },
    meetingLink: { type: 'url' }, notifyEmail: { type: 'email' }, closed: { type: 'list', maxItems: 120, itemMax: 10 }, remindEmail: { type: 'bool' },
  },
  calculator: {
    open: { type: 'bool' },
    ...Object.fromEntries(['website', 'shop', 'webapp', 'mobile', 'ai', 'accounts', 'payments', 'admin', 'integrations', 'languages', 'aiFeature', 'content']
      .map((k) => [k, { type: 'int', min: 0, max: 1000000, default: CALC_DEFAULTS[k] }])),
    sizeM: { type: 'int', min: 100, max: 1000, default: CALC_DEFAULTS.sizeM }, sizeL: { type: 'int', min: 100, max: 2000, default: CALC_DEFAULTS.sizeL },
    customDesign: { type: 'int', min: 0, max: 200, default: CALC_DEFAULTS.customDesign }, rush: { type: 'int', min: 0, max: 200, default: CALC_DEFAULTS.rush },
    rangeLow: { type: 'int', min: 30, max: 100, default: CALC_DEFAULTS.rangeLow }, rangeHigh: { type: 'int', min: 100, max: 400, default: CALC_DEFAULTS.rangeHigh },
    weekly: { type: 'int', min: 500, max: 100000, default: CALC_DEFAULTS.weekly },
  },
  site: {
    announce: { type: 'text', max: 160 }, announceLink: { type: 'text', max: 300 }, announceUntil: { type: 'date' },
    whatsappOn: { type: 'bool' }, whatsappNumber: { type: 'text', max: 30 }, whatsappText: { type: 'text', max: 300 },
  },
  partners: {
    open: { type: 'bool' }, defaultType: { type: 'enum', values: ['percent', 'fixed'] }, defaultRate: { type: 'int', min: 0, max: 100000, default: 10 },
    minPayout: { type: 'int', min: 0, max: 100000, default: 50 }, protectDays: { type: 'int', min: 7, max: 730, default: 180 }, notifyEmail: { type: 'email' },
    emailMarketers: { type: 'bool' }, staffReminders: { type: 'bool' }, methods: { type: 'list', maxItems: 10, itemMax: 40 }, terms: { type: 'long', max: 20000 },
  },
  tracking: { ga4Id: { type: 'text', max: 20 }, googleFile: { type: 'text', max: 80 }, bingCode: { type: 'text', max: 64 } },
  automation: {
    ackOn: { type: 'bool' }, ackText: { type: 'long', max: 2000 },
    digestOn: { type: 'bool' }, digestTo: { type: 'email' }, digestHour: { type: 'int', min: 5, max: 12, default: 8 },
    uptimeOn: { type: 'bool' }, uptimeTo: { type: 'email' },
  },
};
// extra checks a group needs beyond the field types
const CHECKS = {
  booking: (v) => {
    if (v.weekdays.some((d) => !/^[1-7]$/.test(d))) return { weekdays: 'Pick days of the week' };
    if (v.end <= v.start) return { end: 'Must be later than the start hour' };
    if (v.closed.some((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)))) return { closed: 'One date per line, like 2027-12-24' };
    v.closed = [...new Set(v.closed)].sort();
    return null;
  },
  tracking: (v) => {
    v.ga4Id = v.ga4Id.trim().toUpperCase();
    if (v.ga4Id && !/^G-[A-Z0-9]{4,16}$/.test(v.ga4Id)) return { ga4Id: 'The Measurement ID from GA4, like G-AB12CD34EF' };
    // Google gives a file name like google1a2b3c4d5e6f7a8b.html; keep just that name
    v.googleFile = v.googleFile.trim().split('/').pop();
    if (v.googleFile && !/^google[a-z0-9]{6,40}\.html$/.test(v.googleFile)) return { googleFile: 'The file name Google shows, like google1a2b3c4d5e6f.html' };
    v.bingCode = v.bingCode.trim();
    if (v.bingCode && !/^[A-F0-9]{16,64}$/i.test(v.bingCode)) return { bingCode: 'The code inside BingSiteAuth.xml (letters and numbers)' };
    return null;
  },
  partners: (v) => {
    if (v.defaultType === 'percent' && v.defaultRate > 100) return { defaultRate: 'A percentage cannot be over 100' };
    if (!v.methods.length) return { methods: 'Add at least one payment method' };
    if (v.terms.trim().length < 50) return { terms: 'Write the programme terms' };
    return null;
  },
  automation: (v) => (v.ackOn && v.ackText.trim().length < 10 ? { ackText: 'Write a short thank-you message' } : null),
  calculator: (v) => (v.sizeL < v.sizeM ? { sizeL: 'Large should cost at least as much as medium' } : null),
  site: (v) => {
    if (v.announceLink && !/^\/[a-z0-9\-/#?=&]*$/i.test(v.announceLink) && !/^https:\/\/[^\s<>"]+$/i.test(v.announceLink)) return { announceLink: 'A page of this site like /book, or a full https:// link' };
    if (v.whatsappOn && v.whatsappNumber.replace(/\D/g, '').length < 8) return { whatsappNumber: 'The WhatsApp number, with country code, like +44 7700 900000' };
    return null;
  },
};

/* What the website may show (no private settings) */
export function publicSite(s) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  const on = s.site.announce && (!s.site.announceUntil || s.site.announceUntil >= today);
  const wa = String(s.site.whatsappNumber || '').replace(/\D/g, '');
  return {
    announce: on ? s.site.announce : '', announceLink: on ? s.site.announceLink : '',
    whatsapp: s.site.whatsappOn && wa.length >= 8 ? `https://wa.me/${wa}${s.site.whatsappText ? `?text=${encodeURIComponent(s.site.whatsappText)}` : ''}` : '',
    // GA4 loads only after the visitor accepts analytics cookies
    ga4: s.tracking.ga4Id || '',
  };
}

export const settingsRoutes = Router();
settingsRoutes.use(requireAccess('settings'));

settingsRoutes.get('/', async (_req, res) => res.json(await getSettings()));

settingsRoutes.put('/:key', async (req, res) => {
  const { key } = req.params;
  if (!FIELDS[key]) return res.status(404).json({ error: 'Unknown settings group' });
  const value = clean(req.body, FIELDS[key]);
  const problem = CHECKS[key]?.(value);
  if (problem) throw bad('Please check the highlighted fields.', problem);
  await db.query('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', [key, JSON.stringify(value)]);
  await audit(req, 'update', 'settings', key, `Updated ${key} settings`);
  res.json(await getSettings());
});
