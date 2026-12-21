import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In `npm run dev`, serve /api/contact from api/contact.js the same way Vercel does.
// SMTP settings for local tests can go in .env.local (never committed).
function devApi() {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), 'SMTP_'), loadEnv(server.config.mode, process.cwd(), 'CONTACT_'));
      server.middlewares.use('/api/contact', async (req, res) => {
        try {
          const mod = await server.ssrLoadModule('/api/contact.js');
          await mod.default(req, res);
        } catch (err) {
          server.config.logger.error(`[dev-api] ${err?.stack || err}`);
          res.statusCode = 500;
          res.end('{"ok":false,"error":"Server error"}');
        }
      });
    },
  };
}

// Public address used in canonical links and the sitemap. On Vercel this follows the
// project's production domain; SITE_URL overrides it.
const SITE_URL = (process.env.SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
  || 'https://smartstack-developers.vercel.app').replace(/\/+$/, '');

export default defineConfig({
  plugins: [react(), tailwindcss(), devApi()],
  define: { __SITE_URL__: JSON.stringify(SITE_URL) },
  build: { manifest: true },
  // admin API (server/, `npm run dev` there) in local development; on Vercel a rewrite does this
  server: { proxy: { '/api/v1': { target: process.env.ADMIN_API_DEV || 'http://127.0.0.1:4300', changeOrigin: false } } },
});
