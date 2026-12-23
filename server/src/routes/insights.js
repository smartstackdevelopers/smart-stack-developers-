/* Website visits without cookies, the SEO checker, and approved reviews for the website. */
import { Router } from 'express';
import { createHash, createHmac } from 'node:crypto';
import { db } from '../db.js';
import { requireAccess } from '../auth.js';
import { config } from '../config.js';
import { clientIp, HttpError, limiter } from '../util.js';

/* ---------- public ---------- */
export const insightsPublic = Router();
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless|lighthouse|pingdom|uptime|curl|wget|python|axios|node-fetch|go-http/i;
const hitLimit = limiter(240, 10 * 60 * 1000);
let lastSweep = '';
const ukDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
// the actions the website counts, and how the admin names them
export const EVENT_NAMES = {
  whatsapp: 'WhatsApp button', announce: 'Notice bar link', calc_start: 'Calculator started', calc_done: 'Calculator: price shown',
  estimate_sent: 'Calculator: estimate requested', phone: 'Phone number tapped', email: 'Email address tapped', share: 'Share buttons',
  case_pdf: 'Case study PDF', event_signup: 'Event registration',
};
const EVENTS = new Set(Object.keys(EVENT_NAMES));

// one page view: daily totals only. Unique visitors use a hash with a secret that changes
// every day, kept for two days, so a visitor cannot be followed from day to day.
insightsPublic.post('/hit', async (req, res) => {
  res.status(204).end();
  const ua = String(req.get('user-agent') || '');
  if (!ua || BOT.test(ua) || req.get('dnt') === '1' || req.get('sec-gpc') === '1') return;
  // through the website the visitor's address arrives from Vercel (the VPS is only reachable with its key)
  const ip = String(req.get('x-vercel-forwarded-for') || req.get('x-real-ip') || clientIp(req)).split(',')[0].trim().slice(0, 64);
  if (!hitLimit(ip)) return;
  // a counted action (a button pressed), not a page view
  if (req.body?.event) {
    const name = String(req.body.event);
    if (!EVENTS.has(name)) return;
    await db.query('INSERT INTO page_events (day, name, n) VALUES ($1, $2, 1) ON CONFLICT (day, name) DO UPDATE SET n = page_events.n + 1', [ukDay(), name]).catch((e) => console.error('[hit]', e.message));
    return;
  }
  const path = String(req.body?.path || '').split(/[?#]/)[0].slice(0, 120);
  if (!/^\/[a-z0-9\-/]*$/i.test(path) || path.startsWith('/admin')) return;
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path;
  let ref = '';
  try {
    const host = new URL(String(req.body?.ref || '')).hostname.replace(/^www\./, '').slice(0, 100);
    if (host && host !== new URL(config.siteUrl).hostname && !host.endsWith('vercel.app') && !host.includes('localhost')) ref = host;
  } catch { /* no referrer */ }
  const device = /iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : 'desktop';
  const day = ukDay();
  const salt = createHmac('sha256', config.dataKey).update(`visits:${day}`).digest();
  const hash = createHash('sha256').update(salt).update(`${ip}|${ua}`).digest('hex').slice(0, 32);
  try {
    await db.query('INSERT INTO page_views (day, path, views) VALUES ($1, $2, 1) ON CONFLICT (day, path) DO UPDATE SET views = page_views.views + 1', [day, clean]);
    await db.query('INSERT INTO page_devices (day, device, views) VALUES ($1, $2, 1) ON CONFLICT (day, device) DO UPDATE SET views = page_devices.views + 1', [day, device]);
    if (ref) await db.query('INSERT INTO page_referrers (day, host, views) VALUES ($1, $2, 1) ON CONFLICT (day, host) DO UPDATE SET views = page_referrers.views + 1', [day, ref]);
    const fresh = await db.one('INSERT INTO visit_hashes (day, hash) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING hash', [day, hash]);
    if (fresh) await db.query('INSERT INTO visit_days (day, visitors) VALUES ($1, 1) ON CONFLICT (day) DO UPDATE SET visitors = visit_days.visitors + 1', [day]);
    if (lastSweep !== day) { lastSweep = day; await db.query("DELETE FROM visit_hashes WHERE day < CURRENT_DATE - 1"); }
  } catch (e) { console.error('[hit]', e.message); }
});

insightsPublic.get('/reviews', async (_req, res) => {
  const rows = await db.rows("SELECT id, name, role, company, rating, text, submitted_at FROM reviews WHERE status = 'approved' AND consent ORDER BY submitted_at DESC LIMIT 24");
  res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  res.json(rows);
});

/* ---------- admin ---------- */
export const insightsAdmin = Router();
insightsAdmin.get('/analytics', requireAccess('analytics'), async (req, res) => {
  const days = Math.min(365, Math.max(7, Number(req.query.days) || 30));
  const since = `CURRENT_DATE - ${days - 1}`;
  const [views, visitors, pages, refs, devices, actions] = await Promise.all([
    db.rows(`SELECT day::text AS day, sum(views)::int AS n FROM page_views WHERE day >= ${since} GROUP BY day ORDER BY day`),
    db.rows(`SELECT day::text AS day, visitors AS n FROM visit_days WHERE day >= ${since} ORDER BY day`),
    db.rows(`SELECT path, sum(views)::int AS n FROM page_views WHERE day >= ${since} GROUP BY path ORDER BY n DESC LIMIT 20`),
    db.rows(`SELECT host, sum(views)::int AS n FROM page_referrers WHERE day >= ${since} GROUP BY host ORDER BY n DESC LIMIT 15`),
    db.rows(`SELECT device, sum(views)::int AS n FROM page_devices WHERE day >= ${since} GROUP BY device ORDER BY n DESC`),
    db.rows(`SELECT name, sum(n)::int AS n FROM page_events WHERE day >= ${since} GROUP BY name ORDER BY n DESC`),
  ]);
  // every day in the range, so the chart has no gaps
  const fill = (rows) => {
    const m = new Map(rows.map((r) => [r.day.slice(0, 10), r.n]));
    return Array.from({ length: days }, (_, i) => {
      const d = new Date(Date.now() - (days - 1 - i) * 86400000).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
      return { day: d, n: m.get(d) || 0 };
    });
  };
  const sum = (rows) => rows.reduce((n, r) => n + r.n, 0);
  res.json({ days, views: fill(views), visitors: fill(visitors), totals: { views: sum(views), visitors: sum(visitors) }, pages, refs, devices,
    actions: actions.map((a) => ({ ...a, label: EVENT_NAMES[a.name] || a.name })) });
});

/* SEO checker: reads the sitemap and checks every page like a search engine would */
let seoRunning = false;
let seoLast = null;
async function fetchText(url, ms = 10000) {
  const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(ms), headers: { 'user-agent': 'SmartStackSEOCheck/1.0' } });
  return { status: r.status, location: r.headers.get('location'), text: r.status === 200 && /html|xml/.test(r.headers.get('content-type') || '') ? await r.text() : '' };
}
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i')); return m ? (m[1] ?? m[2]) : undefined; };
const decode = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

export function auditHtml(html, url) {
  const issues = [];
  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);
  const metas = html.match(/<meta\b[^>]*>/gi) || [];
  const meta = (n) => decode(attr(metas.find((m) => new RegExp(`(name|property)\\s*=\\s*["']${n}["']`, 'i').test(m)) || '', 'content'));
  const desc = meta('description');
  const h1 = (html.match(/<h1\b/gi) || []).length;
  const canonical = attr((html.match(/<link\b[^>]*rel\s*=\s*["']canonical["'][^>]*>/i) || [''])[0], 'href');
  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  const noAlt = imgs.filter((t) => attr(t, 'alt') === undefined).length;
  if (!title) issues.push(['error', 'No page title']);
  else if (title.length < 25) issues.push(['warn', `Title is short (${title.length} characters; aim for 30-60)`]);
  else if (title.length > 65) issues.push(['warn', `Title is long (${title.length} characters; Google shows about 60)`]);
  if (!desc) issues.push(['error', 'No meta description']);
  else if (desc.length < 70) issues.push(['warn', `Description is short (${desc.length}; aim for 120-160)`]);
  else if (desc.length > 170) issues.push(['warn', `Description is long (${desc.length}; Google shows about 160)`]);
  if (h1 === 0) issues.push(['error', 'No H1 heading']);
  else if (h1 > 1) issues.push(['warn', `${h1} H1 headings (use one)`]);
  if (!canonical) issues.push(['warn', 'No canonical link']);
  if (!meta('og:image')) issues.push(['warn', 'No social share image (og:image)']);
  if (noAlt) issues.push(['warn', `${noAlt} image${noAlt === 1 ? '' : 's'} without alt text`]);
  if (/<meta[^>]+name\s*=\s*["']robots["'][^>]+noindex/i.test(html)) issues.push(['error', 'Page is set to noindex']);
  if (!/<html[^>]+lang=/i.test(html)) issues.push(['warn', 'No language set on <html>']);
  const words = decode(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).split(' ').length;
  if (words < 250) issues.push(['warn', `Thin content (about ${words} words)`]);
  const base = new URL(url);
  const links = [...html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["']/gi)].map((m) => { try { const u = new URL(decode(m[1]), base); return u.origin === base.origin ? u.pathname.replace(/\/+$/, '') || '/' : null; } catch { return null; } }).filter(Boolean);
  return { title, desc, h1, words, issues, links: [...new Set(links)] };
}

insightsAdmin.get('/seo', requireAccess('seo'), (_req, res) => res.json({ running: seoRunning, last: seoLast }));
insightsAdmin.post('/seo/run', requireAccess('seo'), async (_req, res) => {
  if (seoRunning) throw new HttpError(409, 'A check is already running. Give it a minute.');
  seoRunning = true;
  try {
    const site = config.siteUrl.replace(/\/+$/, '');
    const map = await fetchText(`${site}/sitemap.xml`, 15000).catch(() => null);
    if (!map?.text) throw new HttpError(502, `Could not read ${site}/sitemap.xml`);
    const urls = [...map.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]).slice(0, 120);
    const pages = [];
    const queue = [...urls];
    const work = async () => {
      for (let u = queue.shift(); u; u = queue.shift()) {
        const path = new URL(u).pathname;
        try {
          const r = await fetchText(`${site}${path}`);
          if (r.status !== 200) pages.push({ path, status: r.status, issues: [['error', r.status >= 300 && r.status < 400 ? `Redirects to ${r.location}` : `Answers ${r.status}`]], links: [] });
          else pages.push({ path, status: 200, ...auditHtml(r.text, `${site}${path}`) });
        } catch (e) { pages.push({ path, status: 0, issues: [['error', `Could not load (${e.name === 'TimeoutError' ? 'too slow' : e.message})`]], links: [] }); }
      }
    };
    await Promise.all([work(), work(), work(), work()]);
    // links to our own pages that are not in the sitemap: check they work
    const known = new Set(pages.map((p) => p.path.replace(/\/+$/, '') || '/'));
    const extra = [...new Set(pages.flatMap((p) => p.links))].filter((l) => !known.has(l) && !/^\/(api|admin|q|invoice|offer|review|portal|b)(\/|$)/.test(l) && !/\.[a-z0-9]{2,5}$/i.test(l)).slice(0, 60);
    const broken = [];
    await Promise.all(extra.map(async (l) => { try { const r = await fetch(`${site}${l}`, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(8000) }); if (r.status >= 400) broken.push({ path: l, status: r.status, from: pages.filter((p) => p.links.includes(l)).map((p) => p.path).slice(0, 5) }); } catch { /* skip */ } }));
    const dupTitles = Object.entries(pages.reduce((m, p) => (p.title ? { ...m, [p.title]: [...(m[p.title] || []), p.path] } : m), {})).filter(([, v]) => v.length > 1);
    for (const [t, paths] of dupTitles) for (const p of pages.filter((x) => paths.includes(x.path))) p.issues.push(['warn', `Same title as ${paths.filter((x) => x !== p.path).slice(0, 2).join(', ')}`]);
    pages.sort((a, b) => b.issues.filter((i) => i[0] === 'error').length - a.issues.filter((i) => i[0] === 'error').length || b.issues.length - a.issues.length || a.path.localeCompare(b.path));
    const errors = pages.reduce((n, p) => n + p.issues.filter((i) => i[0] === 'error').length, 0) + broken.length;
    const warnings = pages.reduce((n, p) => n + p.issues.filter((i) => i[0] === 'warn').length, 0);
    // each page starts at 100: -20 per error, -5 per warning; the average, less 5 per broken link
    const avg = pages.reduce((n, p) => n + Math.max(0, 100 - 20 * p.issues.filter((i) => i[0] === 'error').length - 5 * p.issues.filter((i) => i[0] === 'warn').length), 0) / Math.max(1, pages.length);
    const score = Math.max(0, Math.round(avg - 5 * broken.length));
    seoLast = { at: new Date().toISOString(), site, score, errors, warnings, pages: pages.map(({ links, ...p }) => p), broken };
    res.json(seoLast);
  } finally { seoRunning = false; }
});
