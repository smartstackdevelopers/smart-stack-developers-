/* Loads the starter guides and projects (seed/content.json) into empty tables, once.
   Content edited in the admin is never overwritten. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './config.js';
import { db } from './db.js';

const J = (v) => JSON.stringify(v);

export async function seed({ log = console.log } = {}) {
  const file = join(ROOT, 'seed', 'content.json');
  if (!existsSync(file)) return;
  const { posts = [], projects = [] } = JSON.parse(readFileSync(file, 'utf8'));

  if (Number((await db.one('SELECT count(*)::int AS n FROM posts')).n) === 0) {
    for (const p of posts) {
      await db.query(
        // last-changed date = the publish date, not the day of the import
        `INSERT INTO posts (slug, title, kicker, topic, excerpt, cover, tags, service, seo_title, seo_desc, body, faqs, status, featured, published_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,coalesce($15::date, CURRENT_DATE)::timestamptz)`,
        [p.slug, p.title, p.kicker, p.topic, p.excerpt, p.cover, J(p.tags), p.service, p.seo_title, p.seo_desc, p.body, J(p.faqs), p.status, p.featured, p.published_at],
      );
    }
    log(`seeded ${posts.length} posts`);
  }
  if (Number((await db.one('SELECT count(*)::int AS n FROM projects')).n) === 0) {
    for (const p of projects) {
      await db.query(
        `INSERT INTO projects (slug, title, industry, tags, kind, year, cover, live_url, video_url, summary, status, sort)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [p.slug, p.title, p.industry, J(p.tags), p.kind, p.year, p.cover, p.live_url, p.video_url, p.summary, p.status, p.sort],
      );
    }
    log(`seeded ${projects.length} projects`);
  }
}
