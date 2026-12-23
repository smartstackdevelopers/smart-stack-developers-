/* A quick check of a cold email before it goes out: things that make inbox filters (and
   readers) treat a message as spam. Advice only; nothing is blocked. */

const TRIGGERS = [
  'free', 'guarantee', 'guaranteed', 'winner', 'urgent', 'act now', 'risk-free', 'risk free', 'cash', 'click here',
  'limited time', 'no obligation', 'earn money', 'make money', 'cheap', 'best price', 'buy now', 'order now',
  'special promotion', 'congratulations', 'dear friend', 'once in a lifetime', '100%', 'double your', 'no cost',
  'lowest price', 'apply now', 'exclusive deal', 'amazing offer', 'increase sales', 'call now',
];
const SHORTENERS = /\b(bit\.ly|tinyurl\.com|goo\.gl|t\.co|ow\.ly|is\.gd|buff\.ly|cutt\.ly|rebrand\.ly)\//i;
const URL_RE = /https?:\/\/[^\s<]+/gi;

/* Returns { score 0-100, items: [{ ok, text }] }, problems first. */
export function spamCheck(subject = '', body = '') {
  const items = [];
  const add = (ok, text, weight = 0) => items.push({ ok, text, weight });
  const s = String(subject).trim();
  const b = String(body).trim();
  const all = `${s}\n${b}`.toLowerCase();

  if (!s) add(false, 'Add a subject line.', 30);
  else if (s.length > 70) add(false, `The subject is long (${s.length} characters). Under 60 reads better on phones.`, 8);
  else add(true, 'Subject length is fine.');

  const capsWords = (s.match(/\b[A-Z]{4,}\b/g) || []).filter((w) => !['SEO', 'HTML', 'UK', 'API', 'CRM', 'B2B', 'SAAS'].includes(w));
  if (capsWords.length) add(false, `Avoid shouting in the subject: ${capsWords.slice(0, 3).join(', ')}.`, 12);

  const bangs = (`${s} ${b}`.match(/!/g) || []).length;
  if (bangs > 2 || /!!/.test(`${s}${b}`)) add(false, `Too many exclamation marks (${bangs}). One at most.`, 10);
  if (/[$£€]{2,}|\$\d|£\d/.test(all) && /\b(save|off|discount|deal)\b/.test(all)) add(false, 'Prices and discounts in a first email look like an advert.', 8);

  const hits = TRIGGERS.filter((w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i').test(all));
  if (hits.length) add(false, `Words spam filters dislike: ${hits.slice(0, 5).map((w) => `"${w}"`).join(', ')}.`, Math.min(25, hits.length * 7));
  else add(true, 'No common spam words.');

  const links = b.match(URL_RE) || [];
  if (links.some((u) => SHORTENERS.test(u))) add(false, 'Link shorteners (bit.ly and similar) are often blocked. Use the full address.', 15);
  if (links.length > 3) add(false, `${links.length} links. Keep a cold email to one or two.`, 10);
  else if (links.length) add(true, `${links.length} link${links.length > 1 ? 's' : ''}, fine.`);

  const words = b.split(/\s+/).filter(Boolean).length;
  if (!b) add(false, 'Write the message.', 30);
  else if (words < 25) add(false, `Very short (${words} words). A few clear sentences do better.`, 6);
  else if (words > 250) add(false, `Long for a cold email (${words} words). 50 to 150 words gets more replies.`, 6);
  else add(true, `Length is good (${words} words).`);

  if (b && !/\{\{\s*(first_name|name|company)/.test(`${s} ${b}`)) add(false, 'Not personal yet: add {{first_name}} or {{company}}.', 8);
  else if (b) add(true, 'Personalised with the contact’s details.');

  if (b && !/\?/.test(b)) add(false, 'End with a simple question (for example "Worth a quick call next week?"). Replies help delivery.', 4);

  const score = Math.max(0, 100 - items.reduce((n, i) => n + (i.ok ? 0 : i.weight), 0));
  items.sort((x, y) => Number(x.ok) - Number(y.ok));
  return { score, items };
}
