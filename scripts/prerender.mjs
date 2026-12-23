/* After `vite build` and the server build, write a finished HTML file for every page,
   plus sitemap.xml and robots.txt. Search engines and social previews then see the
   full content and the right head without running JavaScript.

   dist/index.html            -> /
   dist/about.html            -> /about           (Vercel cleanUrls)
   dist/services/ai.html      -> /services/ai
   dist/404.html              -> any unknown address, with a real 404 status */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const ssrDir = join(root, 'dist-ssr');
const { render, allRoutes, SITE } = await import(pathToFileURL(join(ssrDir, 'entry-server.js')).href);

const template = await readFile(join(dist, 'index.html'), 'utf8');
const manifest = JSON.parse(await readFile(join(dist, '.vite', 'manifest.json'), 'utf8'));

// the code chunk each kind of page needs, preloaded so it downloads with the HTML
const PAGE_SRC = [
  [/^\/$/, null], [/^\/about$/, 'About'], [/^\/how-we-work$/, 'HowWeWork'], [/^\/what-we-do$/, 'WhatWeDo'],
  [/^\/success-stories$/, 'SuccessStories'], [/^\/insights$/, 'Insights'], [/^\/careers$/, 'Careers'], [/^\/contact$/, 'Contact'],
  [/^\/book$/, 'BookPage'], [/^\/(privacy|cookies|security)$/, 'LegalPage'], [/^\/cost-calculator$/, 'CostCalculator'], [/^\/partners$/, 'Partners'], [/^\/events(\/|$)/, 'Events'], [/^\/locations\//, 'LocationPage'],
  [/^\/services\//, 'ServicePage'], [/^\/success-stories\//, 'StoryPage'], [/^\/insights\//, 'ArticlePage'], [/^\/careers\//, 'JobPage'], [/.*/, 'NotFound'],
];
const chunkFiles = (src, seen = new Set()) => {
  const entry = manifest[src];
  if (!entry || seen.has(src)) return [];
  seen.add(src);
  return [entry.file, ...(entry.imports || []).flatMap((i) => chunkFiles(i, seen))];
};
const entryFiles = new Set(chunkFiles('index.html'));
const preloadFor = (route) => {
  const name = PAGE_SRC.find(([re]) => re.test(route))[1];
  if (!name) return '';
  return chunkFiles(`src/pages/${name}.jsx`).filter((f) => !entryFiles.has(f))
    .map((f) => `<link rel="modulepreload" crossorigin href="/${f}" />`).join('\n  ');
};
// the first hero photo on the home page is the largest thing drawn at load
const HOME_LCP = '<link rel="preload" as="image" href="/images/brand/ai-command-center.webp" type="image/webp" fetchpriority="high" />';

const page = async (route) => {
  const { html, head } = await render(route);
  const extra = [route === '/' ? HOME_LCP : '', preloadFor(route)].filter(Boolean).join('\n  ');
  return template.replace('<!--head-->', head).replace('<!--preload-->', extra).replace('<!--app-->', html);
};

const routes = allRoutes();
for (const route of routes) {
  const file = route === '/' ? join(dist, 'index.html') : join(dist, `${route.slice(1)}.html`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, await page(route));
}
await writeFile(join(dist, '404.html'), await page('/404'));
// An empty page that starts the app in the browser: used for /admin, and for posts,
// projects and jobs added in the admin since this build (see the rewrites in vercel.json).
await writeFile(join(dist, '_app.html'), template
  .replace('<!--head-->', '<title>Smart Stack Developers</title>\n  <meta name="robots" content="noindex, nofollow" />')
  .replace('<!--preload-->', '').replace('<!--app-->', ''));

const today = new Date().toISOString().slice(0, 10);
const prio = (r) => (r === '/' ? '1.0' : r.split('/').length === 2 ? '0.8' : '0.7');
await writeFile(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.map((r) => `  <url><loc>${SITE}${r === '/' ? '/' : r}</loc><lastmod>${today}</lastmod><priority>${prio(r)}</priority></url>`).join('\n')}
</urlset>
`);
await writeFile(join(dist, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /partner/
Disallow: /partner$

Sitemap: ${SITE}/sitemap.xml
`);

await rm(ssrDir, { recursive: true, force: true });
await rm(join(dist, '.vite'), { recursive: true, force: true });
console.log(`pre-rendered ${routes.length + 1} pages for ${SITE}`);
