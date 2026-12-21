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

export default defineConfig({
  plugins: [react(), tailwindcss(), devApi()],
});
