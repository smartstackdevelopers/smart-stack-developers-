/* List / read / create / update / delete routes for a content table (jobs, posts, projects). */
import { Router } from 'express';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { bad, clean, notFound, page, slugify } from '../util.js';

const JSON_TYPES = new Set(['list', 'pairs']);

export function crudRoutes({ table, entity, fields, search = ['title'], order = 'updated_at DESC', listExtra = '', publishCol, publishWhen, beforeDelete, onPublish }) {
  // runs once, when something goes live for the first time (never blocks the save)
  const published = (row, req) => onPublish && Promise.resolve(onPublish(row, req)).catch((e) => console.error(`[${entity}] after publish:`, e.message));
  const r = Router();
  const toDb = (k, v) => (JSON_TYPES.has(fields[k].type) ? JSON.stringify(v) : v);

  // makes the slug unique by adding -2, -3 ... when needed
  async function uniqueSlug(base, id) {
    const root = slugify(base) || entity;
    for (let n = 1; n < 200; n++) {
      const s = n === 1 ? root : `${root}-${n}`;
      const hit = await db.one(`SELECT id FROM ${table} WHERE slug = $1 AND id <> $2`, [s, id || 0]);
      if (!hit) return s;
    }
    throw bad('Could not make a unique link name');
  }

  r.get('/', async (req, res) => {
    const { page: p, size, offset } = page(req.query);
    const where = [];
    const args = [];
    if (req.query.q) {
      args.push(`%${String(req.query.q).slice(0, 100)}%`);
      where.push(`(${search.map((c) => `${table}.${c} ILIKE $${args.length}`).join(' OR ')})`);
    }
    if (req.query.status) { args.push(String(req.query.status)); where.push(`${table}.status = $${args.length}`); }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = Number((await db.one(`SELECT count(*)::int AS n FROM ${table} ${w}`, args)).n);
    args.push(size, offset);
    const rows = await db.rows(`SELECT ${table}.* ${listExtra} FROM ${table} ${w} ORDER BY ${order} LIMIT $${args.length - 1} OFFSET $${args.length}`, args);
    res.json({ rows, total, page: p, size });
  });

  r.get('/:id', async (req, res) => {
    const row = await db.one(`SELECT * FROM ${table} WHERE id = $1`, [Number(req.params.id) || 0]);
    if (!row) throw notFound();
    res.json(row);
  });

  r.post('/', async (req, res) => {
    const d = clean(req.body, fields);
    d.slug = await uniqueSlug(d.slug || d.title);
    if (publishCol && publishWhen(d)) d[publishCol] = new Date();
    const keys = Object.keys(d);
    const row = await db.one(
      `INSERT INTO ${table} (${keys.join(', ')}${entity === 'post' ? ', author_id' : entity === 'job' ? ', created_by' : ''})
       VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}${['post', 'job'].includes(entity) ? `, $${keys.length + 1}` : ''}) RETURNING *`,
      [...keys.map((k) => (k in fields ? toDb(k, d[k]) : d[k])), ...(['post', 'job'].includes(entity) ? [req.user.id] : [])],
    );
    await audit(req, 'create', entity, row.id, `Created ${entity} "${row.title}"`);
    if (publishWhen && publishWhen(d)) await published(row, req);
    res.status(201).json(row);
  });

  r.put('/:id', async (req, res) => {
    const id = Number(req.params.id) || 0;
    const old = await db.one(`SELECT * FROM ${table} WHERE id = $1`, [id]);
    if (!old) throw notFound();
    const d = clean(req.body, fields, { partial: true });
    if ('slug' in d || 'title' in d) d.slug = await uniqueSlug(d.slug || old.slug || d.title, id);
    if (publishCol && !old[publishCol] && publishWhen({ ...old, ...d })) d[publishCol] = new Date();
    const keys = Object.keys(d);
    if (!keys.length) return res.json(old);
    const row = await db.one(
      `UPDATE ${table} SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`,
      [id, ...keys.map((k) => (k in fields ? toDb(k, d[k]) : d[k]))],
    );
    const statusNote = d.status && d.status !== old.status ? ` (status ${old.status} → ${d.status})` : '';
    await audit(req, 'update', entity, id, `Updated ${entity} "${row.title}"${statusNote}`);
    if (publishWhen && !publishWhen(old) && publishWhen(row)) await published(row, req);
    res.json(row);
  });

  r.delete('/:id', async (req, res) => {
    const id = Number(req.params.id) || 0;
    const row = await db.one(`SELECT * FROM ${table} WHERE id = $1`, [id]);
    if (!row) throw notFound();
    if (beforeDelete) await beforeDelete(row);
    await db.query(`DELETE FROM ${table} WHERE id = $1`, [id]);
    await audit(req, 'delete', entity, id, `Deleted ${entity} "${row.title}"`);
    res.json({ ok: true });
  });

  return r;
}
