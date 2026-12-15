import { describe, expect, it } from 'vitest';
import { MONTHLY_FEE_PENCE_PER_PRACTICE, SETUP_FEE_PENCE_PER_PRACTICE, mapStripeStatus, quoteForPractices } from '../src';

describe('billing rules', () => {
  it('£395 setup + £29/month per practice', () => {
    expect(SETUP_FEE_PENCE_PER_PRACTICE).toBe(39500);
    expect(MONTHLY_FEE_PENCE_PER_PRACTICE).toBe(2900);
    expect(quoteForPractices(3)).toEqual({ practices: 3, setupPence: 118500, monthlyPence: 8700, firstYearPence: 118500 + 8700 * 12 });
    expect(quoteForPractices(0).practices).toBe(1);
  });
  it('maps Stripe statuses', () => {
    expect(mapStripeStatus('active')).toBe('ACTIVE');
    expect(mapStripeStatus('past_due')).toBe('PAST_DUE');
    expect(mapStripeStatus('canceled')).toBe('CANCELED');
    expect(mapStripeStatus('whatever')).toBe('NONE');
  });
});
