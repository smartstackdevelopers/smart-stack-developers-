/* Applies migrations/*.sql in order, once each, each inside a transaction. Run: npm run migrate */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './config.js';
import { db } from './db.js';

export async function migrate({ log = console.log } = {}) {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
  const done = new Set((await db.rows('SELECT name FROM schema_migrations')).map((r) => r.name));
  const dir = join(ROOT, 'migrations');
  const files = (await readdir(dir)).filter((f) => /^\d+_[a-z0-9_]+\.sql$/.test(f)).sort();
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = await readFile(join(dir, f), 'utf8');
    try {
      // one multi-statement call works the same on PostgreSQL and PGlite
      await db.exec(`BEGIN;\n${sql}\n;INSERT INTO schema_migrations (name) VALUES ('${f}');\nCOMMIT;`);
    } catch (e) {
      await db.exec('ROLLBACK').catch(() => {});
      throw new Error(`migration ${f} failed: ${e.message}`);
    }
    log(`migrated ${f}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  migrate().then(() => db.close()).catch((e) => { console.error(e.message); process.exit(1); });
}
