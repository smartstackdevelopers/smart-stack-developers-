/* One-off: writes the website's current guides and projects to server/seed/content.json,
   which the admin API loads into an empty database on its first start.
   Run: node scripts/export-seed.mjs */
import { mkdir, writeFile } from 'node:fs/promises';
import { STORIES, INSIGHTS } from '../src/data/content.js';
import { ARTICLE_BODIES } from '../src/data/details.js';
import { fromBlocks } from '../src/lib/mdlite.js';

const MONTHS = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const iso = (d) => { const [day, m, y] = d.split(' '); return `${y}-${MONTHS[m]}-${day.padStart(2, '0')}`; };

const posts = INSIGHTS.map((a, i) => {
  const b = ARTICLE_BODIES[a.slug] || {};
  return {
    slug: a.slug, title: a.t, kicker: a.k, topic: a.tp, excerpt: a.d, cover: a.img, tags: a.tags, service: a.svc || null,
    seo_title: (b.seoTitle || '').replace(/\s*\|\s*Smart Stack Developers$/, ''), seo_desc: b.desc || '',
    body: fromBlocks(b.blocks), faqs: b.faqs || [], status: 'published', featured: i === 0, published_at: iso(a.date),
  };
});

const projects = STORIES.map((s, i) => ({
  slug: s.slug, title: s.t, industry: s.i, tags: s.s, kind: s.url ? 'live' : 'demo', year: s.y, cover: s.img,
  live_url: s.url || '', video_url: s.video || '', summary: s.d, status: 'published', sort: (i + 1) * 10,
}));

await mkdir(new URL('../server/seed/', import.meta.url), { recursive: true });
await writeFile(new URL('../server/seed/content.json', import.meta.url), `${JSON.stringify({ posts, projects }, null, 1)}\n`);
console.log(`seed: ${posts.length} posts, ${projects.length} projects`);
