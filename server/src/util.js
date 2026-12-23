/* Small shared helpers: errors, input checks, rate limits, slugs, dates. */

export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}
export const bad = (message, fields) => new HttpError(422, message, fields);
export const notFound = (what = 'Not found') => new HttpError(404, what);

export const clientIp = (req) => String(req.ip || '').replace(/^::ffff:/, '').slice(0, 64);

export const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);

export const EMAIL_RE = /^[^\s@<>()]{1,64}@[^\s@<>()]{1,190}\.[a-z]{2,24}$/i;
export const URL_RE = /^https?:\/\/[^\s<>"]{3,500}$/i;

/* Checks a body against a field list and returns clean values.
   type: text | long | enum | bool | int | date | list | pairs | url | email | image
   `partial` skips fields that are not in the body (for PATCH). */
export function clean(body, fields, { partial = false } = {}) {
  const out = {};
  const errors = {};
  const src = body && typeof body === 'object' ? body : {};
  for (const [key, f] of Object.entries(fields)) {
    if (partial && !(key in src)) continue;
    let v = src[key];
    const empty = v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
    if (empty) {
      if (f.required) { errors[key] = 'Required'; continue; }
      out[key] = f.default !== undefined ? f.default : (['list', 'pairs'].includes(f.type) ? [] : f.type === 'bool' ? false : ['int', 'date', 'datetime', 'enum'].includes(f.type) ? null : '');
      if (f.type === 'enum' && f.default === undefined && f.values) out[key] = f.values[0];
      continue;
    }
    switch (f.type) {
      case 'bool': out[key] = v === true || v === 'true' || v === 1 || v === '1' || v === 'on'; break;
      case 'int': {
        const n = Number(v);
        if (!Number.isInteger(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) errors[key] = 'Must be a whole number in range';
        else out[key] = n;
        break;
      }
      case 'enum': if (!f.values.includes(v)) errors[key] = 'Not an allowed value'; else out[key] = v; break;
      case 'date': {
        const s = String(v).slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) errors[key] = 'Use a date like 2026-12-31';
        else out[key] = s;
        break;
      }
      case 'datetime': { // a moment in time, sent by the browser as an ISO string
        const t = new Date(String(v));
        if (Number.isNaN(t.getTime()) || t.getFullYear() < 2000 || t.getFullYear() > 2100) errors[key] = 'Choose a date and time';
        else out[key] = t.toISOString();
        break;
      }
      case 'email': { const s = String(v).trim(); if (!EMAIL_RE.test(s) || s.length > 254) errors[key] = 'Enter a valid email'; else out[key] = s.toLowerCase(); break; }
      case 'url': { const s = String(v).trim(); if (!URL_RE.test(s)) errors[key] = 'Enter a full link starting with https://'; else out[key] = s; break; }
      // an image is an uploaded file (/api/media/...), a full https link, or an Unsplash photo id
      case 'image': {
        const s = String(v).trim();
        if (!(/^\/api\/(v1\/)?media\/[a-z0-9._-]+$/i.test(s) || /^\/images\/[a-z0-9/._-]+$/i.test(s) || URL_RE.test(s) || /^\d{10,13}-[a-z0-9]{6,20}$/i.test(s))) errors[key] = 'Upload an image or paste an image link';
        else out[key] = s;
        break;
      }
      case 'list': {
        const arr = Array.isArray(v) ? v : String(v).split(/\r?\n|,(?=\s)/);
        const items = arr.map((x) => String(x).trim()).filter(Boolean).map((x) => x.slice(0, f.itemMax || 300));
        if (items.length > (f.maxItems || 60)) errors[key] = 'Too many items';
        else out[key] = items;
        break;
      }
      case 'pairs': { // [[question, answer], ...]
        if (!Array.isArray(v)) { errors[key] = 'Invalid list'; break; }
        const items = v.map((p) => (Array.isArray(p) ? [String(p[0] || '').trim().slice(0, 300), String(p[1] || '').trim().slice(0, 3000)] : null))
          .filter((p) => p && p[0] && p[1]);
        if (items.length > 30) errors[key] = 'Too many items'; else out[key] = items;
        break;
      }
      default: { // text / long
        const s = String(v).replace(/\r\n/g, '\n');
        const max = f.max || (f.type === 'long' ? 50000 : 300);
        const t = f.type === 'long' ? s.trim() : s.replace(/\s+/g, ' ').trim();
        if (t.length > max) errors[key] = `Keep it under ${max} characters`;
        else if (f.min && t.length < f.min) errors[key] = `At least ${f.min} characters`;
        else if (f.pattern && !f.pattern.test(t)) errors[key] = f.patternMsg || 'Invalid format';
        else out[key] = t;
      }
    }
  }
  if (Object.keys(errors).length) throw bad('Please check the highlighted fields.', errors);
  return out;
}

/* In-memory sliding-window limiter: limit(key) returns false once `max` hits fall in `windowMs`. */
export function limiter(max, windowMs) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, list] of hits) if (!list.some((t) => now - t < windowMs)) hits.delete(k);
  }, windowMs).unref();
  return (key) => {
    const now = Date.now();
    const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
    list.push(now);
    hits.set(key, list);
    return list.length <= max;
  };
}

export const page = (q) => {
  const p = Math.max(1, Math.min(10000, Number.parseInt(q.page, 10) || 1));
  const size = Math.max(5, Math.min(100, Number.parseInt(q.size, 10) || 20));
  return { page: p, size, offset: (p - 1) * size };
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// 2026-07-02 -> "2 Jul 2026" (the format the website shows)
export const humanDate = (d) => {
  if (!d) return '';
  const x = d instanceof Date ? d : new Date(`${String(d).slice(0, 10)}T00:00:00Z`);
  return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
};
export const isoDate = (d) => (d ? (d instanceof Date ? d.toISOString() : new Date(d).toISOString()).slice(0, 10) : null);
