import { createHmac } from 'node:crypto';
import { mapStripeStatus, quoteForPractices, type SubscriptionStatus } from '@cma/shared';
import { config } from '../lib/config';
import { safeEqual } from '../lib/crypto';
import { HttpError } from '../lib/http';

/**
 * Stripe billing STUB: £395 setup + £29/month per practice. Disabled unless BILLING_ENABLED=true AND
 * keys are configured; no SDK — plain HTTPS calls and HMAC verification, so nothing real is required.
 */
export function billingAvailability(): { enabled: boolean; configured: boolean; reason: string | null } {
  const b = config.billing;
  if (!b.enabled) return { enabled: false, configured: false, reason: 'Billing is disabled (BILLING_ENABLED=false).' };
  const configured = !!(b.stripeSecretKey && b.priceSetup && b.priceMonthly);
  return { enabled: true, configured, reason: configured ? null : 'Billing is enabled but STRIPE_SECRET_KEY / STRIPE_PRICE_SETUP / STRIPE_PRICE_MONTHLY are not set.' };
}

export function billingOverview(org: { subscriptionStatus: SubscriptionStatus | string }, practiceCount: number) {
  return { ...billingAvailability(), subscriptionStatus: org.subscriptionStatus, quote: quoteForPractices(practiceCount) };
}

/** Create a Stripe Checkout Session (subscription + one-off setup line) for N practices. */
export async function createCheckoutSession(org: { id: string; stripeCustomerId: string | null }, practiceCount: number, fetchImpl: typeof fetch = fetch): Promise<{ url: string }> {
  const avail = billingAvailability();
  if (!avail.enabled || !avail.configured) throw new HttpError(503, avail.reason ?? 'Billing unavailable');
  const b = config.billing;
  const n = Math.max(1, practiceCount);
  const form = new URLSearchParams({
    mode: 'subscription',
    'line_items[0][price]': b.priceMonthly,
    'line_items[0][quantity]': String(n),
    'line_items[1][price]': b.priceSetup,
    'line_items[1][quantity]': String(n),
    success_url: `${config.webBaseUrl}/billing?status=success`,
    cancel_url: `${config.webBaseUrl}/billing?status=cancelled`,
    client_reference_id: org.id,
    'metadata[organisationId]': org.id,
    'subscription_data[metadata][organisationId]': org.id,
  });
  if (org.stripeCustomerId) form.set('customer', org.stripeCustomerId);
  const r = await fetchImpl('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${b.stripeSecretKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  const data = (await r.json().catch(() => ({}))) as { url?: string; error?: { message?: string } };
  if (!r.ok || !data.url) throw new HttpError(502, `Stripe error: ${data.error?.message ?? r.status}`);
  return { url: data.url };
}

/** Verify a `Stripe-Signature` header (t=…,v1=…) over the RAW body, with a replay tolerance. */
export function verifyStripeSignature(rawBody: string | Buffer, header: string | undefined, secret: string, nowSec = Math.floor(Date.now() / 1000), toleranceSec = 300): boolean {
  if (!header || !secret) return false;
  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1];
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || sigs.length === 0 || !/^\d+$/.test(t)) return false;
  if (Math.abs(nowSec - Number(t)) > toleranceSec) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody.toString('utf8')}`).digest('hex');
  return sigs.some((s) => safeEqual(s, expected));
}

export interface StripeEventEffect {
  organisationId: string | null;
  status?: SubscriptionStatus;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
}

/** Map a Stripe event to what we store. Unknown events → null. */
export function effectOfStripeEvent(event: { type?: string; data?: { object?: Record<string, any> } }): StripeEventEffect | null {
  const o = event.data?.object ?? {};
  switch (event.type) {
    case 'checkout.session.completed':
      return {
        organisationId: o.client_reference_id ?? o.metadata?.organisationId ?? null,
        status: o.payment_status === 'paid' || o.status === 'complete' ? 'ACTIVE' : 'INCOMPLETE',
        stripeCustomerId: typeof o.customer === 'string' ? o.customer : undefined,
        stripeSubscriptionId: typeof o.subscription === 'string' ? o.subscription : undefined,
      };
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      return {
        organisationId: o.metadata?.organisationId ?? null,
        status: event.type === 'customer.subscription.deleted' ? 'CANCELED' : mapStripeStatus(o.status),
        stripeCustomerId: typeof o.customer === 'string' ? o.customer : undefined,
        stripeSubscriptionId: typeof o.id === 'string' ? o.id : undefined,
      };
    default:
      return null;
  }
}
