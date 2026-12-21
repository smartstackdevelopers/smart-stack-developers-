// Image helper: local paths ("/images/...") are used as-is; anything else is a
// free-licence Unsplash photo id (hotlinked).
export const U = (id, w = 1200) => (id.startsWith('/') ? id : `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`);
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

/* Projects from smartstackdevelopers.com/work.
   "Live client site" = real client in production. "Product demo" = a build for a realistic scenario. */
const LIVE = 'Live client site';
const DEMO = 'Product demo';
export const STORIES = [
  { t: 'SVS Midlands: Detailing & Vehicle Specialists', i: 'Automotive', s: ['Website', 'AI Features', 'APIs'], l: LIVE, y: 2025, img: B('case-svs.webp'), url: 'https://svsmidlands.co.uk/',
    d: 'A premium Wolverhampton site for independent vehicle specialists, with AI-powered estimated quotes, a car visualiser to preview finishes and DVLA-connected reg-plate lookup.' },
  { t: 'CSSG UK: Commercial Services Platform', i: 'Facilities', s: ['Website', 'Content Architecture'], l: LIVE, y: 2025, img: B('case-cssg.webp'), url: 'https://cssguk.co.uk/',
    d: 'Marketing site for a multi-trade facilities group: property care, cleaning, waste and security, structured so buyers can find the right service fast.' },
  { t: 'Anchor Housing: Lettings & Community Site', i: 'Housing', s: ['Website', 'Product UX'], l: LIVE, y: 2025, img: B('case-anchor.webp'), url: 'https://anchorhousingltd.com/',
    d: 'A trusted housing brand presence with property discovery, community storytelling and clear paths for applicants and partners.' },
  { t: 'Complete Care Support: Care Services Site', i: 'Healthcare', s: ['Website', 'Accessibility'], l: LIVE, y: 2025, img: B('case-completecare.webp'), url: 'https://completecaresupport.com/',
    d: 'A warm, accessible website for domiciliary care: companionship, personal care and clinical support explained with clarity and dignity.' },
  { t: 'FleetDispatch AI: Live Job & Van Orchestration', i: 'Logistics', s: ['AI Agent', 'Dispatch', 'Maps'], l: DEMO, y: 2026, img: B('demo-fleet.webp'),
    d: 'An AI dispatch agent reads new jobs, matches vans by ETA and capacity, and posts confirmed runs back to ops, with a human override lane for exceptions.' },
  { t: 'FieldKit: Engineer Job & Proof App', i: 'Field Operations', s: ['Mobile App', 'Offline-First'], l: DEMO, y: 2026, img: B('demo-field.webp'),
    d: 'An iOS and Android app with an offline queue, arrive/depart, before/after photo proof and sync to the office CRM.' },
  { t: 'ClinicLine AI: Voice Triage & Booking', i: 'Healthcare', s: ['AI Agent', 'Voice', 'Calendar'], l: DEMO, y: 2026, img: B('demo-clinic.webp'),
    d: 'A voice agent answers calls, triages urgency with clinic rules, offers the next slots and books into the practice calendar, escalating red flags to a nurse.' },
  { t: 'ClauseExtract: Contract Intelligence', i: 'Professional Services', s: ['AI Tool', 'Documents'], l: DEMO, y: 2026, img: B('demo-doc.webp'),
    d: 'Upload a contract and the tool extracts parties, dates, renewals and liabilities, flags risky clauses and exports to CRM or a review pack.' },
  { t: 'ViewReady AI: Buyer Qualification Agent', i: 'Property', s: ['AI Agent', 'WhatsApp', 'CRM'], l: DEMO, y: 2026, img: '1460925895917-afdab827c52f',
    d: 'An agent greets portal leads on web chat or WhatsApp, qualifies budget, timeline and mortgage status, and only books viewings for sales-ready buyers.' },
  { t: 'Table & Tome: Restaurant Brand + Booking', i: 'Hospitality', s: ['Website', 'Booking UX'], l: DEMO, y: 2025, img: '1530521954074-e64f6810b32d',
    d: 'A neighbourhood restaurant site that sells the room as hard as the plate: menus, events and online table booking wired to their diary.' },
  { t: 'SignalBoard: Ops Anomaly Copilot', i: 'SaaS', s: ['AI Tool', 'Analytics'], l: DEMO, y: 2026, img: '1551288049-bebda4e38f71',
    d: 'An AI copilot watches KPIs, surfaces anomalies in plain English and proposes the next action: approve, snooze or escalate to a human.' },
  { t: 'ResidentGo: Tenant Self-Serve App', i: 'Housing', s: ['Mobile App', 'Resident UX'], l: DEMO, y: 2026, img: '1511707171634-5f897ff02aa9',
    d: 'Rent status, maintenance requests with photos and push updates, cutting routine calls while keeping dignity and clarity.' },
  { t: 'HireDesk: Car Rental Management System', i: 'Automotive', s: ['Business System', 'Fleet Ops'], l: DEMO, y: 2026, img: '1761587941453-bd1790225d52',
    d: 'Back office for fleet inventory, availability calendar, contracts, deposits, damage logging and revenue, so every car’s status is in one place.' },
  { t: 'DriveNow: Car Rental Customer App', i: 'Automotive', s: ['Mobile App', 'Booking'], l: DEMO, y: 2026, img: '1512941937669-90a1b58e7e9c',
    d: 'Vehicle search, date selection, digital paperwork and pickup instructions, synced to HireDesk on the ops side.' },
  { t: 'ChairFlow: Barber Management App', i: 'Retail', s: ['Mobile App', 'Appointments'], l: DEMO, y: 2026, img: '1559526324-593bc073d938',
    d: 'Chair schedules, client profiles, deposit holds, a walk-in queue and SMS reminders, built for a busy shop floor.' },
  { t: 'PulseClub: Gym Operations System', i: 'Fitness', s: ['Business System', 'Memberships'], l: DEMO, y: 2026, img: '1522071820081-009f0129c71c',
    d: 'One system for members, class timetables, access check-in and staff notes, so the front desk stops juggling tabs.' },
  { t: 'SmileOps: Dental Practice System', i: 'Healthcare', s: ['Business System', 'Practice Ops'], l: DEMO, y: 2026, img: '1576091160550-2173dba999ef',
    d: 'Appointments, treatment plans, patient notes and automated recall SMS, with clear handoffs between front desk and chair.' },
  { t: 'StayBoard: Boutique Hotel PMS', i: 'Hospitality', s: ['Business System', 'Bookings'], l: DEMO, y: 2026, img: '1504150558240-0b4fd8946624',
    d: 'Room status, guest check-in, housekeeping tasks and channel bookings, sized for a boutique property, not an enterprise suite.' },
  { t: 'ChargeYard: EV Fleet Charging Ops', i: 'Energy', s: ['Business System', 'Scheduling'], l: DEMO, y: 2026, img: '1558494949-ef010cbdcc31',
    d: 'Charge-point map, state of charge per vehicle and scheduled overnight windows, so the fleet is ready at 06:00 without peak-rate waste.' },
  { t: 'AI Receptionist: Voice & Booking Agent', i: 'AI Agents', s: ['AI Agent', 'Voice'], l: DEMO, y: 2026, img: '1677442135703-1787eea5ce01',
    d: 'Answers calls, qualifies intent, books appointments and hands complex cases to humans with full transcripts.' },
  { t: 'WhatsApp AI Agent: Sales & Support', i: 'AI Agents', s: ['AI Agent', 'WhatsApp'], l: DEMO, y: 2026, img: '1674027444485-cec3da58eef4',
    d: 'Answers FAQs, captures leads, shares availability and escalates when a human should take over.' },
  { t: 'Facebook & Instagram AI Agents', i: 'AI Agents', s: ['AI Agent', 'Social'], l: DEMO, y: 2026, img: '1526628953301-3e589a6a8b74',
    d: 'Inbox agents for Messenger and Instagram DMs that reply, route and draft responses with approval before sending.' },
  { t: 'Email & SMS AI Agents', i: 'AI Agents', s: ['AI Agent', 'Email & SMS'], l: DEMO, y: 2026, img: '1607799279861-4dd421887fb3',
    d: 'Reminders, nurture sequences, support triage and compliant opt-out handling across email and SMS.' },
];

// URL slug for each project page: /success-stories/<slug>
const slugify = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
STORIES.forEach((s) => { s.slug = slugify(s.t.split(':')[0]); });

// which service each project tag belongs to, to link projects and services both ways
const TAG_SERVICE = {
  Website: 'web', 'Content Architecture': 'web', 'Product UX': 'web', Accessibility: 'web', 'Booking UX': 'web', 'Resident UX': 'web',
  'AI Features': 'ai', 'AI Agent': 'ai', 'AI Tool': 'ai', Voice: 'ai', WhatsApp: 'ai', Social: 'ai', 'Email & SMS': 'ai',
  APIs: 'software', 'Business System': 'software', 'Mobile App': 'software', Dispatch: 'software', 'Offline-First': 'software', Analytics: 'software',
};
export const servicesOfStory = (s) => [...new Set(s.s.map((t) => TAG_SERVICE[t]).filter(Boolean))];
export const storiesOfService = (id) => {
  const own = STORIES.filter((s) => servicesOfStory(s).includes(id));
  // services without their own projects show the live client work instead
  return (own.length ? own : STORIES.filter((s) => s.l === LIVE)).sort((a, b) => (b.l === LIVE) - (a.l === LIVE));
};

/* Articles from smartstackdevelopers.com/blog */
export const INSIGHTS = [
  { slug: 'ai-automation-uk-sme-guide', svc: 'ai', t: 'AI Automation for UK SMEs: A Practical Buyer’s Guide', k: 'Featured Guide', tp: 'AI & Automation', date: '2 Jul 2026', read: '10 min read', tags: ['AI automation', 'UK SMEs', 'AI governance'],
    d: 'Learn how to choose a worthwhile AI automation use case, assess suppliers, control data risk and move from a small pilot to a dependable business process.', img: '1677442135703-1787eea5ce01' },
  { slug: 'website-development-cost-uk', svc: 'web', t: 'Website Development Cost in the UK: A Buyer’s Planning Guide', k: 'Buyer Guide', tp: 'Website Development', date: '4 Jul 2026', read: '10 min read', tags: ['Website cost', 'Web development'],
    d: 'Understand what drives UK website development cost, what a scoped quote should contain and how to budget for content, accessibility, hosting and ongoing care.', img: '1460925895917-afdab827c52f' },
  { slug: 'bespoke-software-vs-saas', svc: 'software', t: 'Bespoke Software vs SaaS: A UK Buyer’s Decision Guide', k: 'Buyer Guide', tp: 'Software Development', date: '5 Jul 2026', read: '10 min read', tags: ['Bespoke software', 'SaaS'],
    d: 'Decide whether to configure SaaS, integrate existing products or commission bespoke software using a balanced framework for value, risk and ownership.', img: '1515879218367-8466d910aaa4' },
  { slug: 'seo-aeo-geo-uk-business-guide', svc: 'seo', t: 'SEO, AEO and GEO for UK Businesses: One Practical Search Guide', k: 'Buyer Guide', tp: 'Search', date: '7 Jul 2026', read: '10 min read', tags: ['SEO', 'AEO', 'GEO'],
    d: 'Build one durable search strategy for classic results, direct answers and AI-assisted discovery without chasing unsupported tactics or stuffing keywords.', img: '1551288049-bebda4e38f71' },
  { slug: 'digital-marketing-social-media-cost-uk', svc: 'marketing', t: 'Digital Marketing and Social Media Cost in the UK', k: 'Buyer Guide', tp: 'Digital Marketing', date: '8 Jul 2026', read: '10 min read', tags: ['Marketing cost', 'Social media'],
    d: 'A practical guide to agency, freelancer, content and paid-media budgeting, with planning ranges and safeguards for choosing accountable support.', img: '1542744173-8e7e53415bb0' },
  { slug: 'software-testing-qa-launch-checklist', svc: 'qa', t: 'Software Testing and QA: A Practical Launch Checklist', k: 'Checklist', tp: 'Quality Assurance', date: '9 Jul 2026', read: '11 min read', tags: ['Software testing', 'Website launch'],
    d: 'A risk-based launch guide that turns requirements into evidence, tests critical journeys, and prepares rollback, monitoring and ownership.', img: '1550751827-4bd374c3f58b' },
];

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
