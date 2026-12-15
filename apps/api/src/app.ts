import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './lib/config';
import { HttpError } from './lib/http';
import { csrfGuard, requireAuth } from './lib/auth';
import { authRouter } from './routes/auth.routes';
import { orgRouter } from './routes/org.routes';
import { practicesRouter, dashboardRouter } from './routes/practices.routes';
import { priceRouter } from './routes/price.routes';
import { parasiticideRouter, carePlanRouter } from './routes/disclosures.routes';
import { complianceRouter } from './routes/compliance.routes';
import { usersRouter } from './routes/users.routes';
import { auditRouter } from './routes/audit.routes';
import { billingRouter, stripeWebhook } from './routes/billing.routes';
import { publicRouter } from './routes/public.routes';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY : false);
  app.use(helmet());

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'uk-vet-cma-kit-api' });
  });

  // Public (no cookies, any origin). Registered before the credentialed CORS below.
  app.use('/public', publicRouter);

  // Stripe webhook needs the RAW body for signature verification, so it precedes express.json().
  app.post('/billing/webhook', express.raw({ type: '*/*', limit: '1mb' }), (req, res, next) => {
    stripeWebhook(req, res).catch(next);
  });

  const credentialed = cors({ origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)), credentials: true });
  app.use(express.json({ limit: '5mb' })); // CSV imports are posted as JSON { csv }

  app.use('/auth', credentialed, authRouter);

  const api = express.Router();
  api.use(csrfGuard, requireAuth);
  api.use('/organisation', orgRouter);
  api.use('/dashboard', dashboardRouter);
  api.use('/practices', practicesRouter);
  api.use('/practices/:id/prices', priceRouter);
  api.use('/practices/:id/parasiticides', parasiticideRouter);
  api.use('/practices/:id/care-plans', carePlanRouter);
  api.use('/practices/:id', complianceRouter);
  api.use('/users', usersRouter);
  api.use('/audit', auditRouter);
  api.use('/billing', billingRouter);
  app.use('/api', credentialed, api);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
    const e = err as { type?: string; status?: number };
    if (e?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    if (e?.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}
