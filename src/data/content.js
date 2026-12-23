import snapshot from './snapshot.json';

// Image helper: local paths ("/images/...") are used as-is; anything else is a
// free-licence Unsplash photo id (hotlinked).
export const U = (id, w = 1200) => (!id ? '' : id.startsWith('/') || /^https?:\/\//.test(id) ? id : `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`);
const B = (f) => `/images/brand/${f}`;

/* Company details, from smartstackdevelopers.com */
export const CO = {
  name: 'Smart Stack Developers',
  legal: 'Smart Stack Developers Ltd',
  number: '16757913',
  email: 'info@smartstackdevelopers.com',
  phone: '+44 7729 871236',
  tel: '+447729871236',
  address: ['86-90 Paul Street', 'London EC2A 4NE', 'United Kingdom'],
  whatsapp: 'https://chat.whatsapp.com/JarGqrIPwVU1R6n9B4USU4',
  tagline: 'Senior-led websites, AI, and software, shipped in weeks, owned by you.',
};

export const MENU = [
  { k: 'about', t: 'About', s: 'Who Smart Stack is', h: '/about', items: [
    ['clock', 'Our Story', 'How the studio has grown', '/about#story'],
    ['check', 'Our Values', 'What we believe about good software', '/about#values'],
    ['file', 'Operating Principles', 'The rules we actually follow', '/about#principles'],
    ['award', 'Our Commitments', 'Promises we put in writing', '/about#commitments'],
    ['msg', 'Client Voices', 'What clients say about us', '/#voices'],
    ['user', 'Join the Network', 'Work with a senior studio', '/careers']] },
  { k: 'work', t: 'How We Work', s: 'Our method, step by step', h: '/how-we-work', items: [
    ['clock', 'Weekly Demos', 'Deployable progress every week', '/how-we-work#method'],
    ['users', 'Small Senior Pods', 'Three to five experienced people', '/how-we-work#method'],
    ['lock', 'You Own Everything', 'Code, cloud and IP from day one', '/how-we-work#method'],
    ['eye', 'AI With Oversight', 'Evaluation, logging, a named owner', '/how-we-work#method'],
    ['globe', 'Sectors', 'Who we build for', '/how-we-work#industries'],
    ['file', 'Engagement Sizes', 'From sprints to retainers', '/how-we-work#models']] },
  { k: 'do', t: 'What We Do', s: 'Seven services, one partner', h: '/what-we-do', items: [
    ['cpu', 'AI & Automation', 'Tools, agents and workflows', '/services/ai'],
    ['code', 'Website Development', 'Sites that convert visitors', '/services/web'],
    ['layers', 'Custom Software', 'Built around how you work', '/services/software'],
    ['target', 'SEO', 'Get found by ready buyers', '/services/seo'],
    ['chart', 'Digital Marketing', 'Social, content and paid', '/services/marketing'],
    ['shield', 'QA & Testing', 'Catch issues before customers', '/services/qa'],
    ['star', 'Brand & Print', 'Identity and collateral', '/services/brand']] },
  { k: 'stories', t: 'Success Stories', s: 'Client work and product demos', h: '/success-stories', items: [
    ['globe', 'Live Client Sites', 'Websites in production', '/success-stories?l=Live%20client%20site'],
    ['cpu', 'AI Agents', 'Voice, chat and messaging agents', '/success-stories?i=AI%20Agents'],
    ['heart', 'Care & Healthcare', 'Care, clinic and dental', '/success-stories?i=Healthcare'],
    ['cart', 'Automotive', 'Detailing, hire and rental', '/success-stories?i=Automotive'],
    ['plane', 'Hospitality', 'Restaurants and hotels', '/success-stories?i=Hospitality'],
    ['chart', 'All Projects', 'Every project in one place', '/success-stories']] },
  { k: 'insights', t: 'Insights', s: 'Practical guides for buyers', h: '/insights', items: [
    ['cpu', 'AI & Automation', 'Choosing and running AI well', '/insights?t=AI%20%26%20Automation'],
    ['code', 'Website Development', 'Costs, scope and planning', '/insights?t=Website%20Development'],
    ['layers', 'Software Development', 'Bespoke, SaaS or both', '/insights?t=Software%20Development'],
    ['target', 'Search', 'SEO, AEO and GEO', '/insights?t=Search'],
    ['chart', 'Digital Marketing', 'Budgets and safeguards', '/insights?t=Digital%20Marketing'],
    ['shield', 'Quality Assurance', 'Launch checklists', '/insights?t=Quality%20Assurance']] },
];

/* The seven services (smartstackdevelopers.com/services) */
export const SERVICES = [
  { id: 'ai', n: '01', t: 'AI Development & Automation', short: 'AI & Automation', line: 'AI that handles the busywork, so your team sells, serves, and scales.',
    p: 'We build dependable AI tools and automations around real business processes, from document handling and customer support to internal knowledge and operational hand-offs. The work starts with a clear use case, sensible controls and an integration plan, not AI for its own sake.',
    get: ['Custom AI tools', 'Workflow automation', 'Agents & integrations', 'Internal ops systems'], stack: ['OpenAI', 'Anthropic', 'LangGraph', 'n8n'],
    outcome: 'Reduce repetitive work while keeping people in control of sensitive decisions.', img: B('ai-command-center.webp'), thumb: B('demo-clinic.webp') },
  { id: 'web', n: '02', t: 'Website Development', short: 'Websites', line: 'Sites that look premium and convert visitors into enquiries.',
    p: 'We design and develop business websites that are quick to use, easy to manage, accessible and structured for search. Every build connects content, user journeys, technical performance and measurement so the finished site supports a clear commercial purpose.',
    get: ['Marketing & product sites', 'Performance & accessibility', 'CMS & content workflows', 'Analytics & conversion'], stack: ['React', 'TanStack', 'Tailwind', 'Cloudflare'],
    outcome: 'Give visitors a faster, clearer route from first question to useful action.', img: B('case-svs.webp'), thumb: B('case-cssg.webp') },
  { id: 'software', n: '03', t: 'Custom Software Development', short: 'Custom Software', line: 'Software built around how you work, not the other way around.',
    p: 'We design and build bespoke software when off-the-shelf products cannot support the way your organisation works. That includes internal applications, customer portals, platforms, APIs and integrations engineered around users, operational constraints and long-term ownership.',
    get: ['Web & desktop applications', 'Internal tools & portals', 'APIs & integrations', 'You own the codebase'], stack: ['TypeScript', 'Node', 'PostgreSQL', 'AWS'],
    outcome: 'Replace awkward workarounds with software designed around the real workflow.', img: B('service-software.webp'), thumb: B('demo-fleet.webp') },
  { id: 'seo', n: '04', t: 'Search Engine Optimisation', short: 'SEO', line: 'Get found by buyers already searching for what you sell.',
    p: 'We improve how websites are discovered, understood and selected in traditional search and AI-assisted answer experiences. Our SEO and AEO work combines technical health, clear site structure, genuinely useful content, entity signals and measurement tied to relevant business demand.',
    get: ['Technical SEO audits', 'On-page & structure', 'Content strategy', 'Local & international SEO'], stack: ['Search Console', 'Ahrefs', 'Schema', 'Core Web Vitals'],
    outcome: 'Build durable search visibility around useful pages and measurable enquiries.', img: '1551288049-bebda4e38f71', thumb: '1460925895917-afdab827c52f' },
  { id: 'marketing', n: '05', t: 'Digital Marketing & Social Media', short: 'Digital Marketing', line: 'Marketing that makes you look established, and drives real pipeline.',
    p: 'We plan and manage digital marketing around your audience, offer and commercial priorities. From social media and content to paid campaigns and reporting, the aim is consistent, useful communication and a clearer path from attention to enquiry or sale.',
    get: ['Social media management', 'Content & campaigns', 'Paid social & ads', 'Reporting & iteration'], stack: ['Meta', 'LinkedIn', 'Google Ads', 'Analytics'],
    outcome: 'Turn scattered activity into a focused channel plan tied to commercial goals.', img: '1542744173-8e7e53415bb0', thumb: '1522071820081-009f0129c71c' },
  { id: 'qa', n: '06', t: 'Quality Assurance & Testing', short: 'QA & Testing', line: 'Catch issues before customers do, across web, apps, and software.',
    p: 'We test websites, applications and software releases to give teams clearer evidence about quality before users depend on them. Our QA work combines structured manual testing, exploratory investigation, regression coverage and pragmatic automation, with defects documented so they can be reproduced and resolved.',
    get: ['Functional & regression testing', 'Website & app QA', 'Bug reports & triage', 'Release checklists'], stack: ['Playwright', 'Cypress', 'Manual QA', 'Issue tracking'],
    outcome: 'Find release-critical problems before customers are asked to discover them.', img: '1550751827-4bd374c3f58b', thumb: B('demo-field.webp') },
  { id: 'brand', n: '07', t: 'Brand & Print Design', short: 'Brand & Print', line: 'Print and brand collateral that matches the quality of your digital.',
    p: 'We create practical brand systems and print materials that help organisations present themselves consistently in person and online, from refining an existing visual identity to designing stationery, presentations, brochures and production-ready collateral.',
    get: ['Business cards & stationery', 'Brand collateral', 'Pitch decks & one-pagers', 'Print-ready files'], stack: ['Figma', 'Print production', 'Brand systems'],
    outcome: 'Create a consistent identity system that works across digital and print.', img: '1603201667141-5a2d4c673378', thumb: B('case-anchor.webp') },
];

export const TECH = ['React', 'TypeScript', 'Node', 'PostgreSQL', 'AWS', 'Cloudflare', 'OpenAI', 'Anthropic'];

export const TECH_TILES = [
  ['code', 'React', 'Websites'], ['code', 'TanStack', 'Web apps'], ['layers', 'Tailwind', 'UI'], ['cloud', 'Cloudflare', 'Hosting'],
  ['code', 'TypeScript', 'Software'], ['layers', 'Node', 'APIs'], ['chart', 'PostgreSQL', 'Databases'], ['cloud', 'AWS', 'Cloud'],
  ['cpu', 'OpenAI', 'AI tools'], ['cpu', 'Anthropic', 'AI tools'], ['refresh', 'LangGraph', 'Agents'], ['zap', 'n8n', 'Automation'],
];

export const COMMITMENTS = [
  ['clock', 'Weekly Demos', 'Deployable progress'],
  ['users', 'Senior Pods', 'Three to five people'],
  ['file', 'You Own Everything', 'Code, cloud and IP'],
  ['eye', 'AI With Oversight', 'A named person accountable'],
  ['lock', 'NDA on Request', 'Yours or ours'],
  ['msg', 'Reply in 1 Day', 'From a senior engineer'],
];

/* Projects and guides are edited in the admin (/admin). Each build copies the published
   ones into snapshot.json (scripts/pull-content.mjs); pages also refresh them live.
   "Live client site" = real client in production. "Product demo" = a build for a realistic scenario. */
export const LIVE = 'Live client site';
export const STORIES = snapshot.projects;
export const INSIGHTS = snapshot.posts;
export const JOBS = snapshot.jobs;
export const SITE_SETTINGS = snapshot.settings;
// Privacy / Cookie / Security texts edited in the admin (empty = the default in legal.js)
export const LEGAL = snapshot.legal || {};
// service + city pages and events, written in the admin
export const LANDING = snapshot.landing || [];
export const EVENTS = snapshot.events || [];
// which service each project tag belongs to, to link projects and services both ways
const TAG_SERVICE = {
  Website: 'web', 'Content Architecture': 'web', 'Product UX': 'web', Accessibility: 'web', 'Booking UX': 'web', 'Resident UX': 'web',
  'AI Features': 'ai', 'AI Agent': 'ai', 'AI Tool': 'ai', Voice: 'ai', WhatsApp: 'ai', Social: 'ai', 'Email & SMS': 'ai',
  APIs: 'software', 'Business System': 'software', 'Mobile App': 'software', Dispatch: 'software', 'Offline-First': 'software', Analytics: 'software',
};
export const servicesOfStory = (s) => [...new Set(s.s.map((t) => TAG_SERVICE[t]).filter(Boolean))];
export const storiesOfService = (id, list = STORIES) => {
  const own = list.filter((s) => servicesOfStory(s).includes(id));
  // services without their own projects show the live client work instead
  return (own.length ? own : list.filter((s) => s.l === LIVE)).sort((a, b) => (b.l === LIVE) - (a.l === LIVE));
};

/* Testimonials published on smartstackdevelopers.com */
export const QUOTES = [
  { q: 'AI quotes, the car visualiser, and DVLA reg lookup let customers see the finish before they book. Proper product work, not just a brochure site.', n: 'Nasir Khan', r: 'Owner, SVS Midlands', a: 'NK' },
  { q: 'Three fixes we’d been blind to. Leads jumped 38%. Best free thing we’ve ever done.', n: 'James Morley', r: 'Founder, Ridgeline Studio', a: 'JM' },
];

/* "Before you reach out" FAQ, from smartstackdevelopers.com/contact */
export const FAQ_CONTACT = {
  left: [
    { title: 'How long until we can start?', body: 'Most engagements start within five business days. Discovery sprints can often begin the same week if the brief is clear.' },
    { title: 'What size projects do you take?', body: 'From £8k sprints to £75k+ builds and ongoing retainers. If the scope is smaller, we will refer you to someone suitable.' },
  ],
  right: [
    { title: 'Do you sign NDAs?', body: 'Yes. We are happy to sign yours or send ours. Confidentiality is standard on every engagement.' },
    { title: 'Where are you based?', body: 'We are headquartered in London at 86-90 Paul Street, EC2A 4NE, with a remote-first team across multiple timezones. Registered in England and Wales, company no. 16757913.' },
  ],
};
