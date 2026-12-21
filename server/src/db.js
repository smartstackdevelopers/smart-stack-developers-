/* Database access. Production uses PostgreSQL through `pg`. Local development without
   DATABASE_URL uses PGlite (PostgreSQL compiled to WebAssembly), so nothing has to be installed. */
import { config } from './config.js';

let impl;

async function open() {
  if (impl) return impl;
  if (config.databaseUrl) {
    const { default: pg } = await import('pg');
    pg.types.setTypeParser(1082, (v) => v); // DATE stays '2026-12-31', no timezone shift
    const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });
    impl = {
      query: (text, params) => pool.query(text, params),
      exec: (text) => pool.query(text),
      tx: async (fn) => {
        const c = await pool.connect();
        try { await c.query('BEGIN'); const r = await fn({ query: (t, p) => c.query(t, p) }); await c.query('COMMIT'); return r; }
        catch (e) { await c.query('ROLLBACK'); throw e; }
        finally { c.release(); }
      },
      close: () => pool.end(),
    };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const db = await PGlite.create(config.devDataDir, { parsers: { 1082: (v) => v } });
    impl = {
      query: (text, params) => db.query(text, params),
      exec: (text) => db.exec(text),
      tx: (fn) => db.transaction((t) => fn({ query: (q, p) => t.query(q, p) })),
      close: () => db.close(),
    };
  }
  return impl;
}

export const db = {
  async query(text, params = []) { return (await open()).query(text, params); },
  async rows(text, params = []) { return (await this.query(text, params)).rows; },
  async one(text, params = []) { return (await this.query(text, params)).rows[0] || null; },
  async exec(text) { return (await open()).exec(text); },
  async tx(fn) { return (await open()).tx(fn); },
  async close() { if (impl) await impl.close(); impl = null; },
};
