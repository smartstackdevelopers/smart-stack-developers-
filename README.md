# Smart Stack Developers website

Company website for Smart Stack Developers, built with React 19, Vite 6, Tailwind CSS v4 and React Router.

Live: https://smartstack-developers.vercel.app

## Run locally

```
npm install
npm run dev
```

Opens on http://127.0.0.1:5190. `npm run build` writes the production site to `dist/`.

## Build and SEO

`npm run build` builds the browser code, then renders every page to finished HTML
(`scripts/prerender.mjs`): 8 main pages, 7 service pages, 23 project pages, 6 guides and a 404 page.
It also writes `sitemap.xml` and `robots.txt`.

- Titles, descriptions, social cards and structured data for every page live in `src/seo.js`.
- Canonical links use the Vercel production domain automatically. Set `SITE_URL` to override it.
- Old site addresses (`/blog/...`, `/work`, `/book`, `/enroll`) redirect in `vercel.json`.
- Fonts are self-hosted (`@fontsource-variable`), photos are WebP.

## Structure

- `src/pages/` one file per page, plus `ServicePage`, `StoryPage`, `ArticlePage` and `NotFound`
- `src/components/` header, footer, mega menu, sliders, proposal form and shared UI
- `src/data/content.js` services, projects, articles, FAQs and company details
- `src/data/details.js` full guide texts and service page details (from the old site)
- To add a project video, give the project a `video` field (a file in `public/` or a URL); its page shows the player
- `src/index.css` design tokens, motion and animation helpers
- `api/contact.js` serverless function that emails the proposal form
- `public/` images and icons served as-is
- `assets-src/` full-size image originals (not served)

## Contact form

The form posts to `/api/contact`, which emails the enquiry to info@smartstackdevelopers.com.
It needs one environment variable on Vercel (never commit it):

- `RESEND_API_KEY`: API key from resend.com

In local dev, without the key, the email is printed in the dev-server log instead of being sent.

## Deploy

Hosted on Vercel (team `smartstack`, project `smartstack-developers`):

```
vercel deploy --prod --scope smartstack
```
