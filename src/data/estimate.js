/* The cost calculator's sums: the same as the server's (server/src/leads.js), so the price
   shown while choosing matches the emailed estimate. Prices come from the admin settings. */
const round = (n, to = 500) => Math.max(to, Math.round(n / to) * to);

export function estimate(a, p) {
  if (!a?.type || !p?.[a.type]) return null;
  let total = Number(p[a.type]) * (a.size === 'm' ? p.sizeM / 100 : a.size === 'l' ? p.sizeL / 100 : 1);
  total += (a.extras || []).reduce((n, x) => n + Number(p[x] || 0), 0);
  if (a.design === 'custom') total *= 1 + p.customDesign / 100;
  if (a.rush) total *= 1 + p.rush / 100;
  const weeks = (total / Math.max(500, p.weekly)) * (a.rush ? 0.7 : 1);
  return {
    low: round((total * p.rangeLow) / 100), high: round((total * p.rangeHigh) / 100),
    weeksLow: Math.max(1, Math.floor(weeks)), weeksHigh: Math.max(2, Math.ceil(weeks * 1.4)),
  };
}

// what each size means for each kind of project
export const SIZE_HINTS = {
  website: { s: 'Up to 5 pages', m: '6 to 15 pages', l: '16+ pages, or a large resource hub' },
  shop: { s: 'Up to 50 products', m: '50 to 500 products', l: '500+ products' },
  webapp: { s: 'A few screens, one type of user', m: 'Several features and user roles', l: 'A large system with many parts' },
  mobile: { s: 'A simple app with a few screens', m: 'Accounts, data sync, several features', l: 'A complex app with many features' },
  ai: { s: 'One task automated', m: 'Several tasks, or a chat assistant', l: 'An AI system used across teams' },
};

export const pounds = (n) => `£${Number(n).toLocaleString('en-GB')}`;
