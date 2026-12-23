/* Where a lead came from, and the cost calculator's sums (the website runs the same sums). */
import { db } from './db.js';

const s = (v, max = 80) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };

/* The channel, from what the website saw on the first page of the visit:
   a referral code, utm_ tags on the link, or the site the visitor came from. */
export function channelOf(v = {}) {
  const src = String(v.utm_source || '').toLowerCase();
  const med = String(v.utm_medium || '').toLowerCase();
  const host = hostOf(v.referrer);
  const any = `${src} ${host}`;
  if (v.ref) return 'Referral';
  if (v.mk) return 'Marketer referral';
  if (/^(e-?mail|newsletter)$/.test(med) || /newsletter|mailchimp|email/.test(src)) return 'Email';
  if (/^(cpc|ppc|paid|paid[-_ ]?social|display|ads?)$/.test(med)) return 'Paid ads';
  if (/linkedin|lnkd\.in/.test(any)) return 'LinkedIn';
  if (/facebook|instagram|fb\.me|twitter|(^|\s|\.)x\.com|t\.co$|tiktok|youtube|reddit|threads\.net/.test(any)) return 'Social media';
  if (/chatgpt|openai|perplexity|claude\.ai|gemini\.google|copilot|you\.com/.test(any)) return 'AI assistants';
  if (/google|bing|duckduckgo|yahoo|ecosia|brave|yandex|baidu/.test(any) && (med === '' || med === 'organic')) return 'Search';
  if (/clutch|goodfirms|designrush|trustpilot|upwork/.test(any)) return 'Directories';
  if (src) return src.replace(/(^|[\s_-])\w/g, (c) => c.toUpperCase()).slice(0, 40);
  if (host) return 'Other websites';
  return 'Direct';
}

/* The visit details a form sends (body.visit), cleaned, with the channel and the referring
   client (for a valid referral code). Never fails: bad input just means "Direct". */
export async function leadSource(body) {
  const raw = body && typeof body.visit === 'object' && body.visit ? body.visit : {};
  const v = {
    utm_source: s(raw.utm_source), utm_medium: s(raw.utm_medium), utm_campaign: s(raw.utm_campaign),
    ref: s(raw.ref, 24).toLowerCase().replace(/[^a-z0-9-]/g, ''), mk: s(raw.mk, 20).toLowerCase().replace(/[^a-z0-9]/g, ''), referrer: /^https?:\/\//i.test(String(raw.referrer || '')) ? s(raw.referrer, 300) : '', landing: s(raw.landing, 200),
  };
  let referredBy = null;
  if (v.ref) {
    referredBy = (await db.one('SELECT id FROM clients WHERE ref_code = $1', [v.ref]).catch(() => null))?.id || null;
    if (!referredBy) v.ref = '';
  }
  const utm = Object.fromEntries(Object.entries(v).filter(([, x]) => x));
  return { source: channelOf(v), utm, referredBy };
}

/* ---------- cost calculator ---------- */
// what can be chosen (prices for each live in Settings → Cost calculator)
export const CALC = {
  types: [['website', 'Business website'], ['shop', 'Online shop'], ['webapp', 'Web app or custom software'], ['mobile', 'Mobile app (iPhone and Android)'], ['ai', 'AI automation or AI assistant']],
  sizes: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']],
  extras: [['accounts', 'User accounts and log-in'], ['payments', 'Online payments'], ['admin', 'Admin dashboard'], ['integrations', 'Connections to other systems (CRM, accounting...)'], ['languages', 'More than one language'], ['aiFeature', 'AI features (chat, search, writing help)'], ['content', 'Copywriting and SEO set-up']],
};
export const CALC_DEFAULTS = {
  open: true,
  website: 3500, shop: 7000, webapp: 15000, mobile: 18000, ai: 8000,
  sizeM: 170, sizeL: 280,
  accounts: 2500, payments: 2000, admin: 3000, integrations: 3000, languages: 1500, aiFeature: 4000, content: 1200,
  customDesign: 25, rush: 25, rangeLow: 85, rangeHigh: 130, weekly: 2500,
};

const round = (n, to = 500) => Math.max(to, Math.round(n / to) * to);
/* answers: { type, size, extras: [], design: 'standard'|'custom', rush: bool } */
export function estimate(a = {}, p = CALC_DEFAULTS) {
  const type = CALC.types.some(([k]) => k === a.type) ? a.type : null;
  if (!type) return null;
  const size = ['s', 'm', 'l'].includes(a.size) ? a.size : 's';
  const extras = (Array.isArray(a.extras) ? a.extras : []).filter((x) => CALC.extras.some(([k]) => k === x));
  let total = Number(p[type]) * (size === 'm' ? Number(p.sizeM) / 100 : size === 'l' ? Number(p.sizeL) / 100 : 1);
  total += extras.reduce((n, x) => n + Number(p[x] || 0), 0);
  if (a.design === 'custom') total *= 1 + Number(p.customDesign) / 100;
  if (a.rush) total *= 1 + Number(p.rush) / 100;
  const weeks = total / Math.max(500, Number(p.weekly)) * (a.rush ? 0.7 : 1);
  return {
    answers: { type, size, extras, design: a.design === 'custom' ? 'custom' : 'standard', rush: !!a.rush },
    low: round(total * Number(p.rangeLow) / 100), high: round(total * Number(p.rangeHigh) / 100),
    weeksLow: Math.max(1, Math.floor(weeks)), weeksHigh: Math.max(2, Math.ceil(weeks * 1.4)),
  };
}
export const label = (list, k) => (CALC[list].find(([x]) => x === k) || [k, k])[1];
export function describe(a) {
  return [
    `Project: ${label('types', a.type)} (${label('sizes', a.size).toLowerCase()})`,
    `Extras: ${a.extras.length ? a.extras.map((x) => label('extras', x)).join(', ') : 'none'}`,
    `Design: ${a.design === 'custom' ? 'fully custom' : 'standard, from a proven layout'}`,
    `Timeline: ${a.rush ? 'urgent' : 'normal'}`,
  ];
}
// the contact form's budget bands, so estimates sort with the other enquiries
export const budgetBand = (mid) => (mid < 15000 ? 'Under £15k' : mid < 35000 ? '£15k to £35k' : mid < 75000 ? '£35k to £75k' : '£75k+');
export const serviceOf = (type) => ({ website: 'Website', shop: 'Website', webapp: 'Software', mobile: 'Mobile app', ai: 'AI agent' }[type] || 'Other');
