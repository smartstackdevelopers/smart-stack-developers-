/* Field rules for the editable content, and how each record is shown on the website
   (the website's own short field names, so its pages work with either source). */
import { humanDate, isoDate } from './util.js';

const SLUG = { type: 'text', max: 90, pattern: /^[a-z0-9]+(-[a-z0-9]+)*$/, patternMsg: 'Use lowercase letters, numbers and dashes' };

export const SERVICE_IDS = ['ai', 'web', 'software', 'seo', 'marketing', 'qa', 'brand'];

export const POST_FIELDS = {
  title: { type: 'text', max: 160, required: true },
  slug: SLUG,
  kicker: { type: 'enum', values: ['Buyer Guide', 'Featured Guide', 'Checklist', 'Article', 'News', 'Case Study'], default: 'Buyer Guide' },
  topic: { type: 'text', max: 60 },
  excerpt: { type: 'text', max: 400 },
  cover: { type: 'image' },
  tags: { type: 'list', maxItems: 10, itemMax: 40 },
  service: { type: 'enum', values: [null, ...SERVICE_IDS], default: null },
  seo_title: { type: 'text', max: 90 },
  seo_desc: { type: 'text', max: 200 },
  body: { type: 'long', max: 80000 },
  faqs: { type: 'pairs' },
  status: { type: 'enum', values: ['draft', 'published', 'archived'], default: 'draft' },
  featured: { type: 'bool' },
  published_at: { type: 'date' },
  focus_kw: { type: 'text', max: 80 },
  share_image: { type: 'image' },
};

export const PROJECT_FIELDS = {
  title: { type: 'text', max: 160, required: true },
  slug: SLUG,
  industry: { type: 'text', max: 60 },
  tags: { type: 'list', maxItems: 10, itemMax: 40 },
  kind: { type: 'enum', values: ['demo', 'live'], default: 'demo' },
  year: { type: 'int', min: 2000, max: 2100 },
  cover: { type: 'image' },
  live_url: { type: 'url' },
  video_url: { type: 'url' },
  summary: { type: 'text', max: 600 },
  challenge: { type: 'long', max: 5000 },
  solution: { type: 'long', max: 5000 },
  results: { type: 'list', maxItems: 12, itemMax: 200 },
  gallery: { type: 'list', maxItems: 20, itemMax: 300 },
  status: { type: 'enum', values: ['published', 'draft'], default: 'published' },
  sort: { type: 'int', min: -10000, max: 10000, default: 0 },
};

export const JOB_FIELDS = {
  title: { type: 'text', max: 120, required: true },
  slug: SLUG,
  department: { type: 'text', max: 60 },
  location: { type: 'text', max: 80, default: 'London, UK' },
  work_type: { type: 'enum', values: ['Remote', 'Hybrid', 'On-site'], default: 'Remote' },
  employment_type: { type: 'enum', values: ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship'], default: 'Full-time' },
  experience: { type: 'text', max: 60 },
  salary: { type: 'text', max: 80 },
  summary: { type: 'text', max: 400 },
  description: { type: 'long', max: 20000 },
  requirements: { type: 'list', maxItems: 30, itemMax: 300 },
  benefits: { type: 'list', maxItems: 30, itemMax: 300 },
  status: { type: 'enum', values: ['draft', 'open', 'closed'], default: 'draft' },
  closes_at: { type: 'date' },
};

// roughly 220 words a minute
export const readTime = (body) => `${Math.max(1, Math.round(String(body || '').split(/\s+/).filter(Boolean).length / 220))} min read`;

export const postCard = (p) => ({
  slug: p.slug, t: p.title, k: p.kicker, tp: p.topic, date: humanDate(p.published_at || p.created_at), read: readTime(p.body),
  tags: p.tags, d: p.excerpt, img: p.cover, svc: p.service || undefined, featured: p.featured || undefined,
});
export const postFull = (p) => ({ ...postCard(p), seoTitle: p.seo_title || p.title, desc: p.seo_desc || p.excerpt, body: p.body, faqs: p.faqs, updated: isoDate(p.updated_at), share: p.share_image || undefined });

export const LANDING_FIELDS = {
  title: { type: 'text', max: 160, required: true },
  slug: SLUG,
  service: { type: 'enum', values: [null, ...SERVICE_IDS], default: null },
  city: { type: 'text', max: 60 },
  intro: { type: 'text', max: 600 },
  body: { type: 'long', max: 40000 },
  faqs: { type: 'pairs' },
  cover: { type: 'image' },
  seo_title: { type: 'text', max: 90 },
  seo_desc: { type: 'text', max: 200 },
  status: { type: 'enum', values: ['draft', 'published'], default: 'draft' },
};
export const landingFull = (l) => ({
  slug: l.slug, t: l.title, svc: l.service || undefined, city: l.city, intro: l.intro, body: l.body, faqs: l.faqs, img: l.cover || undefined,
  seoTitle: l.seo_title || l.title, desc: l.seo_desc || l.intro, updated: isoDate(l.updated_at),
});

export const EVENT_FIELDS = {
  title: { type: 'text', max: 160, required: true },
  slug: SLUG,
  summary: { type: 'text', max: 400 },
  body: { type: 'long', max: 20000 },
  starts_at: { type: 'datetime' },
  minutes: { type: 'int', min: 15, max: 600, default: 60 },
  place: { type: 'text', max: 160, default: 'Online' },
  join_link: { type: 'url' },
  capacity: { type: 'int', min: 1, max: 100000 },
  cover: { type: 'image' },
  status: { type: 'enum', values: ['draft', 'published', 'cancelled'], default: 'draft' },
};
export const eventCard = (e) => ({
  slug: e.slug, t: e.title, d: e.summary, at: e.starts_at ? new Date(e.starts_at).toISOString() : null, minutes: e.minutes, place: e.place,
  img: e.cover || undefined, cancelled: e.status === 'cancelled' || undefined,
});
export const eventFull = (e) => ({ ...eventCard(e), body: e.body });

export const LIVE = 'Live client site';
export const DEMO = 'Product demo';
export const projectCard = (p) => ({
  slug: p.slug, t: p.title, i: p.industry, s: p.tags, l: p.kind === 'live' ? LIVE : DEMO, y: p.year, img: p.cover,
  url: p.live_url || undefined, d: p.summary, video: p.video_url || undefined,
});
export const projectFull = (p) => ({ ...projectCard(p), challenge: p.challenge, solution: p.solution, results: p.results, gallery: p.gallery });

export const jobCard = (j) => ({
  slug: j.slug, title: j.title, department: j.department, location: j.location, workType: j.work_type, employmentType: j.employment_type,
  experience: j.experience, salary: j.salary, summary: j.summary, closesAt: isoDate(j.closes_at), posted: isoDate(j.published_at || j.created_at),
});
export const jobFull = (j) => ({ ...jobCard(j), description: j.description, requirements: j.requirements, benefits: j.benefits });
