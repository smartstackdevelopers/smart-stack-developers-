# Smart Stack Developers website

Company website for Smart Stack Developers, built with React 19, Vite 6, Tailwind CSS v4 and React Router.

Live: https://smartstack-developers.vercel.app

## Run locally

```
npm install
npm run dev
```

Opens on http://127.0.0.1:5190. `npm run build` writes the production site to `dist/`.

## Structure

- `src/pages/` one file per page (Home, About, How We Work, What We Do, Success Stories, Insights, Careers, Contact)
- `src/components/` header, footer, mega menu, sliders, proposal form and shared UI
- `src/data/content.js` services, projects, articles, FAQs and company details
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
