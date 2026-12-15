import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { requireAdmin } from './lib/auth';
import { HttpError } from './lib/http';
import { businessRouter } from './routes/business.routes';
import { priceRouter } from './routes/price.routes';
import { complianceRouter } from './routes/compliance.routes';
import { publicRouter } from './routes/public.routes';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '5mb' })); // CSV imports are posted as JSON { csv }

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'uk-vet-cma-kit-api' });
  });

  app.use('/public', publicRouter);
  app.use('/api', requireAdmin, businessRouter, priceRouter, complianceRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}
