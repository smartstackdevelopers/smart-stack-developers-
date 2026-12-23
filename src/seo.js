/* Page titles, descriptions and structured data for every route.
   The same function feeds the pre-rendered HTML (build time) and the browser (page changes). */
import { CO, INSIGHTS, JOBS, SERVICES, STORIES, U } from './data/content';
import { SERVICE_DETAILS } from './data/details';
import BODIES from './data/bodies.json';
import { LEGAL_PAGES } from './data/legal';

// Absolute site address for canonical links, the sitemap and social cards.
// On Vercel it follows the production domain, so it moves with the domain.
/* global __SITE_URL__ */
export const SITE = (typeof __SITE_URL__ !== 'undefined' && __SITE_URL__) || 'https://smartstack-developers.vercel.app';
const OG = '/images/brand/og-image.jpg';
const brand = ' | Smart Stack Developers';

const ORG_ID = `${SITE}/#organization`;
const org = {
  '@type': 'ProfessionalService',
  '@id': ORG_ID,
  name: CO.name,
  legalName: CO.legal,
  url: `${SITE}/`,
  logo: `${SITE}/images/brand/logo-mark-160.png`,
  image: `${SITE}${OG}`,
  email: CO.email,
  telephone: CO.tel,
  description: CO.tagline,
  address: { '@type': 'PostalAddress', streetAddress: CO.address[0], addressLocality: 'London', postalCode: 'EC2A 4NE', addressCountry: 'GB' },
  areaServed: 'Worldwide',
  identifier: { '@type': 'PropertyValue', propertyID: 'Companies House number', value: CO.number },
  knowsAbout: SERVICES.map((s) => s.t),
};

const crumbs = (list) => ({
  '@type': 'BreadcrumbList',
  itemListElement: list.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${path}` })),
});
const faqPage = (faqs) => faqs?.length && ({
  '@type': 'FAQPage',
  mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
});
const MONTHS = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const iso = (d) => { const [day, m, y] = d.split(' '); return `${y}-${MONTHS[m]}-${day.padStart(2, '0')}`; };
const abs = (img) => (img.startsWith('http') ? img : `${SITE}${img}`);

const PAGES = {
  '/': ['Smart Stack Developers | Websites, AI & Custom Software, London',
    'Senior-led websites, AI automation and custom software from a London team. Weekly demos, you own the code, and a reply from a senior engineer within one business day.'],
  '/about': ['About Us: A Senior-Led London Delivery Studio' + brand,
    'Smart Stack Developers is a London studio of senior engineers and designers building websites, AI tools and custom software for growing businesses worldwide.'],
  '/how-we-work': ['How We Work: Weekly Demos, Senior Pods, Your IP' + brand,
    'Our delivery method: small senior pods, deployable progress every week, AI with human oversight, and code, cloud and IP owned by you from day one.'],
  '/what-we-do': ['Services: AI, Websites, Software, SEO, Marketing, QA' + brand,
    'Seven services from one partner: AI development and automation, websites, custom software, SEO, digital marketing, QA and testing, and brand and print design.'],
  '/success-stories': ['Our Work: Client Sites and Product Demos' + brand,
    'Live client websites in production and working product demos across healthcare, housing, automotive, logistics, hospitality and AI agents.'],
  '/insights': ['Insights: Practical Buyer Guides on AI, Software and Search' + brand,
    'Clear guides on AI automation, website cost, bespoke software vs SaaS, SEO, marketing budgets and QA, written for founders making supplier decisions.'],
  '/careers': ['Careers: Join Our Network of Senior Specialists' + brand,
    'Join the Smart Stack network of senior engineers, designers and marketers. Remote-first project work with a London delivery studio.'],
  '/contact': ['Contact Us: Book a Strategy Call' + brand,
    `Tell us about your project. A senior engineer replies within one business day. Call ${CO.phone} or email ${CO.email}. 86-90 Paul Street, London.`],
  '/book': ['Book a Free 30-Minute Strategy Call' + brand,
    'Pick a time that suits you for a free 30-minute call with a senior engineer. Talk through your website, software or AI project, with no obligation.'],
  ...Object.fromEntries(Object.values(LEGAL_PAGES).map((p) => [p.path, [p.title + brand, p.seo]])),
};

const NAMES = { '/about': 'About', '/how-we-work': 'How We Work', '/what-we-do': 'What We Do', '/success-stories': 'Success Stories', '/insights': 'Insights', '/careers': 'Careers', '/contact': 'Contact', '/book': 'Book a Call', ...Object.fromEntries(Object.values(LEGAL_PAGES).map((p) => [p.path, p.title])) };

/** Every address that gets its own pre-rendered page. */
export function allRoutes() {
  return [
    ...Object.keys(PAGES),
    ...SERVICES.map((s) => `/services/${s.id}`),
    ...STORIES.map((s) => `/success-stories/${s.slug}`),
    ...INSIGHTS.map((a) => `/insights/${a.slug}`),
    ...JOBS.map((j) => `/careers/${j.slug}`),
  ];
}

/** Head data for one address: { title, desc, path, image, type, ld, noindex } */
export function seoFor(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  const home = ['Home', '/'];

  if (PAGES[path]) {
    const [title, desc] = PAGES[path];
    const ld = path === '/'
      ? [org, { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: CO.name, publisher: { '@id': ORG_ID }, inLanguage: 'en-GB' }]
      : [crumbs([home, [NAMES[path], path]])];
    if (path === '/contact') ld.push({ '@type': 'ContactPage', url: `${SITE}/contact`, about: { '@id': ORG_ID } });
    if (path === '/what-we-do') ld.push({ '@type': 'ItemList', itemListElement: SERVICES.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/services/${s.id}`, name: s.t })) });
    return { title, desc, path, image: OG, type: 'website', ld };
  }

  let m = path.match(/^\/services\/([^/]+)$/);
  if (m) {
    const s = SERVICES.find((x) => x.id === m[1]);
    const d = SERVICE_DETAILS[m[1]];
    if (s && d) {
      return {
        title: d.seoTitle.includes('|') ? d.seoTitle : d.seoTitle + brand, desc: d.desc, path, image: U(s.img, 1200), type: 'website',
        ld: [
          { '@type': 'Service', name: s.t, serviceType: s.t, description: d.desc, url: `${SITE}${path}`, provider: { '@id': ORG_ID }, areaServed: 'Worldwide', audience: { '@type': 'BusinessAudience', name: d.sectors.join(', ') } },
          crumbs([home, ['What We Do', '/what-we-do'], [s.short, path]]),
          faqPage(d.faqs),
        ].filter(Boolean),
      };
    }
  }

  m = path.match(/^\/insights\/([^/]+)$/);
  if (m) {
    const a = INSIGHTS.find((x) => x.slug === m[1]);
    const b = BODIES[m[1]];
    if (a && b) {
      return {
        title: b.seoTitle.includes('|') ? b.seoTitle : b.seoTitle + brand, desc: b.desc, path, image: U(a.img, 1200), type: 'article', published: iso(a.date),
        ld: [
          { '@type': 'Article', headline: a.t, description: b.desc, image: [U(a.img, 1200)], datePublished: iso(a.date), dateModified: b.updated || iso(a.date), inLanguage: 'en-GB',
            author: { '@id': ORG_ID }, publisher: { '@id': ORG_ID }, mainEntityOfPage: `${SITE}${path}`, keywords: a.tags.join(', '), articleSection: a.tp },
          crumbs([home, ['Insights', '/insights'], [a.tp, path]]),
          faqPage(b.faqs),
          org,
        ].filter(Boolean),
      };
    }
  }

  m = path.match(/^\/success-stories\/([^/]+)$/);
  if (m) {
    const s = STORIES.find((x) => x.slug === m[1]);
    if (s) {
      const [name, sub] = s.t.split(/:\s*/);
      return {
        title: `${name}: ${sub || s.i} (${s.url ? 'Case Study' : 'Product Demo'})${brand}`, desc: s.d, path, image: abs(U(s.img, 1200)), type: 'article',
        ld: [
          { '@type': 'CreativeWork', name: s.t, description: s.d, image: abs(U(s.img, 1200)), dateCreated: String(s.y), creator: { '@id': ORG_ID }, genre: s.l, keywords: s.s.join(', '), ...(s.url ? { url: s.url } : {}) },
          crumbs([home, ['Success Stories', '/success-stories'], [name, path]]),
        ],
      };
    }
  }

  m = path.match(/^\/careers\/([^/]+)$/);
  if (m) {
    const j = JOBS.find((x) => x.slug === m[1]);
    if (j) {
      const remote = /remote/i.test(j.workType || '');
      return {
        title: `${j.title} (${j.location})` + brand, desc: (j.summary || `${j.title} at ${CO.name}.`).slice(0, 300), path, image: OG, type: 'website',
        ld: [
          { '@type': 'JobPosting', title: j.title, description: j.summary || j.title, datePosted: j.posted, ...(j.closesAt ? { validThrough: j.closesAt } : {}),
            employmentType: String(j.employmentType || '').toUpperCase().replace(/[\s-]+/g, '_'), hiringOrganization: { '@id': ORG_ID, name: CO.name, sameAs: `${SITE}/` },
            ...(remote ? { jobLocationType: 'TELECOMMUTE', applicantLocationRequirements: { '@type': 'Country', name: j.location } } : { jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: j.location, addressCountry: 'GB' } } }),
            directApply: true, url: `${SITE}${path}` },
          crumbs([home, ['Careers', '/careers'], [j.title, path]]),
        ],
      };
    }
  }

  // added in the admin after the last build: the page itself loads it, search engines get it after the next build
  m = path.match(/^\/(insights|success-stories|careers)\/[^/]+$/);
  if (m) return { title: NAMES[`/${m[1]}`] + brand, desc: PAGES[`/${m[1]}`][1], path, image: OG, type: 'website', ld: [], noindex: true };

  return { title: 'Page Not Found' + brand, desc: 'The page you are looking for does not exist or has moved.', path, image: OG, type: 'website', ld: [], noindex: true };
}

/** The head tags as an HTML string (used by the pre-render step). */
export function headHtml(p) {
  const e = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const url = `${SITE}${p.path === '/' ? '/' : p.path}`;
  const img = abs(p.image);
  const graph = p.ld.length ? JSON.stringify({ '@context': 'https://schema.org', '@graph': p.ld }).replace(/</g, '\\u003c') : '';
  return [
    `<title>${e(p.title)}</title>`,
    `<meta name="description" content="${e(p.desc)}" />`,
    p.noindex ? '<meta name="robots" content="noindex, follow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />',
    p.noindex ? '' : `<link rel="canonical" href="${e(url)}" />`,
    `<meta property="og:type" content="${p.type}" />`,
    `<meta property="og:site_name" content="${e(CO.name)}" />`,
    '<meta property="og:locale" content="en_GB" />',
    `<meta property="og:title" content="${e(p.title)}" />`,
    `<meta property="og:description" content="${e(p.desc)}" />`,
    `<meta property="og:url" content="${e(url)}" />`,
    `<meta property="og:image" content="${e(img)}" />`,
    p.published ? `<meta property="article:published_time" content="${p.published}" />` : '',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${e(p.title)}" />`,
    `<meta name="twitter:description" content="${e(p.desc)}" />`,
    `<meta name="twitter:image" content="${e(img)}" />`,
    graph ? `<script type="application/ld+json" id="ld">${graph}</script>` : '',
  ].filter(Boolean).join('\n  ');
}

/** Browser side: bring the head in line with the page after client-side navigation. */
export function applySeo(p) {
  const d = document;
  d.title = p.title;
  const url = `${SITE}${p.path === '/' ? '/' : p.path}`;
  const set = (attr, key, val) => {
    let el = d.head.querySelector(`meta[${attr}="${key}"]`);
    if (val == null) { el?.remove(); return; }
    if (!el) { el = d.createElement('meta'); el.setAttribute(attr, key); d.head.appendChild(el); }
    el.setAttribute('content', val);
  };
  set('name', 'description', p.desc);
  set('name', 'robots', p.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large');
  set('property', 'og:type', p.type);
  set('property', 'og:title', p.title);
  set('property', 'og:description', p.desc);
  set('property', 'og:url', url);
  set('property', 'og:image', abs(p.image));
  set('property', 'article:published_time', p.published ?? null);
  set('name', 'twitter:title', p.title);
  set('name', 'twitter:description', p.desc);
  set('name', 'twitter:image', abs(p.image));
  let can = d.head.querySelector('link[rel="canonical"]');
  if (p.noindex) can?.remove();
  else { if (!can) { can = d.createElement('link'); can.rel = 'canonical'; d.head.appendChild(can); } can.href = url; }
  let ld = d.getElementById('ld');
  if (!p.ld.length) { ld?.remove(); return; }
  if (!ld) { ld = d.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'ld'; d.head.appendChild(ld); }
  ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': p.ld });
}
