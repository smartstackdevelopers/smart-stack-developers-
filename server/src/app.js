/* The Express app: security headers, JSON body limits, routes and error replies. */
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { authRoutes, csrfGuard } from './auth.js';
import { adminRoutes } from './routes/admin.js';
import { mediaRoutes, publicRoutes } from './routes/public.js';
import { bookingPublic } from './routes/booking.js';
import { docRoutes } from './routes/docs.js';
import { insightsPublic } from './routes/insights.js';
import { growthPublic } from './routes/growth.js';
import { partnerRoutes } from './routes/partner.js';
import { HttpError } from './util.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  const api = express.Router();
  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.use('/public', publicRoutes, bookingPublic, insightsPublic, docRoutes, growthPublic);
  api.use('/media', mediaRoutes);
  // commission-based marketers' own portal (own sign-in, never staff access)
  api.use('/partner', partnerRoutes);
  api.use('/admin', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, csrfGuard);
  api.use('/admin/auth', authRoutes);
  api.use('/admin', adminRoutes);
  // the website reaches the API as /api/v1/... through Vercel; nginx may pass either form
  app.use('/api/v1', api);
  app.use('/api', api);

  app.use((_req, _res, next) => next(new HttpError(404, 'Not found')));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    const status = err.status || (err.type === 'entity.too.large' ? 413 : err.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500) console.error(`[${req.method} ${req.originalUrl}]`, err);
    res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side. Please try again.' : err.message, ...(err.fields ? { fields: err.fields } : {}) });
  });
  return app;
}
