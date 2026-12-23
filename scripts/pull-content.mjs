/* Runs before every build: copies the published guides, projects and open jobs from the
   admin API into src/data/snapshot.json and src/data/bodies.json, so the built pages
   (and search engines) see the latest content. If the API cannot be reached, the files
   already in the repo are kept and the build carries on.

   API address: CONTENT_API (default: the live admin API). */
import { readFile, writeFile } from 'node:fs/promises';

const API = (process.env.CONTENT_API || 'https://srv2246269.hstgr.cloud:8443/api/v1').replace(/\/+$/, '');
const dir = new URL('../src/data/', import.meta.url);

const get = async (path) => {
  const r = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
};

try {
  const [posts, projects, jobs, settings] = await Promise.all([get('/public/posts'), get('/public/projects'), get('/public/jobs'), get('/public/settings')]);
  const bodies = {};
  for (const p of posts) {
    const f = await get(`/public/posts/${encodeURIComponent(p.slug)}`);
    bodies[p.slug] = { seoTitle: f.seoTitle, desc: f.desc, body: f.body, faqs: f.faqs, updated: f.updated, ...(f.share ? { share: f.share } : {}) };
  }
  // full project details (challenge, solution, results, gallery) for the project pages
  const full = await Promise.all(projects.map((p) => get(`/public/projects/${encodeURIComponent(p.slug)}`)));
  const jobsFull = await Promise.all(jobs.map((j) => get(`/public/jobs/${encodeURIComponent(j.slug)}`)));
  // the policy texts edited in the admin (older APIs without them: the site's defaults are used)
  const legal = await get('/public/legal').catch(() => ({}));
  // service + city pages and events (older APIs without them: none)
  const landingList = await get('/public/landing').catch(() => []);
  const landing = await Promise.all(landingList.map((l) => get(`/public/landing/${encodeURIComponent(l.slug)}`)));
  const eventList = await get('/public/events').catch(() => []);
  const events = await Promise.all(eventList.map((e) => get(`/public/events/${encodeURIComponent(e.slug)}`).then(({ spotsLeft: _s, ...x }) => x)));
  await writeFile(new URL('snapshot.json', dir), `${JSON.stringify({ posts, projects: full, jobs: jobsFull, settings, legal, landing, events }, null, 1)}\n`);
  await writeFile(new URL('bodies.json', dir), `${JSON.stringify(bodies)}\n`);
  console.log(`content from ${API}: ${posts.length} guides, ${projects.length} projects, ${jobs.length} jobs, ${landing.length} city pages, ${events.length} events`);
} catch (e) {
  await readFile(new URL('snapshot.json', dir)); // fails the build only if there is no saved copy at all
  console.warn(`content API not reached (${e.message}); building with the saved copy in src/data`);
}
