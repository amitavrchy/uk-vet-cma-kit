import 'dotenv/config';

const bool = (v: string | undefined, d = false) => (v === undefined || v === '' ? d : ['1', 'true', 'yes'].includes(v.toLowerCase()));

export const config = {
  port: Number(process.env.API_PORT ?? 4000),
  /** Public base URL of this API (hosted public pages, widget script, RCVS URLs). */
  publicBaseUrl: (process.env.PUBLIC_BASE_URL ?? 'http://localhost:4000').replace(/\/$/, ''),
  /** Public base URL of the web admin (invite links). */
  webBaseUrl: (process.env.WEB_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean),
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS ?? 14),
  cookieSecure: bool(process.env.COOKIE_SECURE),
  isProd: process.env.NODE_ENV === 'production',
  billing: {
    enabled: bool(process.env.BILLING_ENABLED, false),
    stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? '',
    priceSetup: process.env.STRIPE_PRICE_SETUP ?? '',
    priceMonthly: process.env.STRIPE_PRICE_MONTHLY ?? '',
  },
};
