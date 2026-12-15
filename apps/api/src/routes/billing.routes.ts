import { Router, type Request, type Response } from 'express';
import { ah } from '../lib/http';
import { auth, requirePerm } from '../lib/auth';
import { config } from '../lib/config';
import { getPrisma } from '../lib/prisma';
import { billingAvailability, billingOverview, createCheckoutSession, effectOfStripeEvent, verifyStripeSignature } from '../services/billing.service';
import { recordAudit } from '../services/audit.service';

export const billingRouter = Router();

billingRouter.get('/', ah(async (req, res) => {
  const a = auth(req);
  const prisma = getPrisma();
  const [org, count] = await Promise.all([prisma.organisation.findUniqueOrThrow({ where: { id: a.organisationId } }), prisma.practice.count({ where: { organisationId: a.organisationId } })]);
  res.json({ ...billingOverview(org, count), practices: count });
}));

billingRouter.post('/checkout', requirePerm('billing:manage'), ah(async (req, res) => {
  const a = auth(req);
  const avail = billingAvailability();
  if (!avail.enabled || !avail.configured) return res.status(503).json({ error: avail.reason, billingEnabled: avail.enabled });
  const prisma = getPrisma();
  const [org, count] = await Promise.all([prisma.organisation.findUniqueOrThrow({ where: { id: a.organisationId } }), prisma.practice.count({ where: { organisationId: a.organisationId } })]);
  res.json(await createCheckoutSession(org, count));
}));

/**
 * Stripe webhook. Mounted with express.raw BEFORE the JSON parser so the signature covers the exact
 * bytes. Fails closed: with no STRIPE_WEBHOOK_SECRET it refuses events rather than trusting them.
 */
export async function stripeWebhook(req: Request, res: Response): Promise<void> {
  if (!config.billing.enabled) {
    res.status(503).json({ error: 'Billing is disabled' });
    return;
  }
  if (!config.billing.stripeWebhookSecret) {
    res.status(503).json({ error: 'STRIPE_WEBHOOK_SECRET is not configured' });
    return;
  }
  const raw = req.body as Buffer;
  if (!Buffer.isBuffer(raw) || !verifyStripeSignature(raw, req.header('stripe-signature'), config.billing.stripeWebhookSecret)) {
    res.status(400).json({ error: 'Invalid signature' });
    return;
  }
  let event: { type?: string; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(raw.toString('utf8'));
  } catch {
    res.status(400).json({ error: 'Invalid JSON' });
    return;
  }
  const effect = effectOfStripeEvent(event);
  if (effect?.organisationId) {
    const prisma = getPrisma();
    await prisma.$transaction(async (tx) => {
      const org = await tx.organisation.findUnique({ where: { id: effect.organisationId! } });
      if (!org) return;
      const after = await tx.organisation.update({
        where: { id: org.id },
        data: { ...(effect.status ? { subscriptionStatus: effect.status } : {}), ...(effect.stripeCustomerId ? { stripeCustomerId: effect.stripeCustomerId } : {}), ...(effect.stripeSubscriptionId ? { stripeSubscriptionId: effect.stripeSubscriptionId } : {}) },
      });
      await recordAudit(tx, { organisationId: org.id, userId: null, actorEmail: 'stripe', source: 'webhook' }, {
        practiceId: null, entityType: 'Billing', entityId: org.id, entityLabel: event.type ?? 'stripe', action: 'update',
        before: { subscriptionStatus: org.subscriptionStatus }, after: { subscriptionStatus: after.subscriptionStatus }, fields: ['subscriptionStatus'],
      });
    });
  }
  res.json({ received: true });
}
