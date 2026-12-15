/**
 * Billing rules (owner's pricing assumption): £395 one-off setup + £29/month, per practice.
 * Stripe integration is a stub behind BILLING_ENABLED (see apps/api/src/services/billing.service.ts).
 */
export const SETUP_FEE_PENCE_PER_PRACTICE = 39_500;
export const MONTHLY_FEE_PENCE_PER_PRACTICE = 2_900;

export const SUBSCRIPTION_STATUSES = ['NONE', 'TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED', 'INCOMPLETE'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export function quoteForPractices(practiceCount: number) {
  const n = Math.max(1, Math.floor(practiceCount));
  return {
    practices: n,
    setupPence: SETUP_FEE_PENCE_PER_PRACTICE * n,
    monthlyPence: MONTHLY_FEE_PENCE_PER_PRACTICE * n,
    firstYearPence: SETUP_FEE_PENCE_PER_PRACTICE * n + MONTHLY_FEE_PENCE_PER_PRACTICE * n * 12,
  };
}

/** Map a Stripe subscription status onto ours. */
export function mapStripeStatus(s: string | null | undefined): SubscriptionStatus {
  switch (s) {
    case 'trialing':
      return 'TRIALING';
    case 'active':
      return 'ACTIVE';
    case 'past_due':
    case 'unpaid':
      return 'PAST_DUE';
    case 'canceled':
    case 'incomplete_expired':
      return 'CANCELED';
    case 'incomplete':
      return 'INCOMPLETE';
    default:
      return 'NONE';
  }
}
