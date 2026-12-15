import { describe, expect, it } from 'vitest';
import { annualPrice, carePlanIssues, computeCarePlanSavings, parseCarePlan } from '../src';
import { completeBundle } from './fixtures';

const plan = () => structuredClone(completeBundle().carePlans[0]);

describe('care plan savings (Art 9(7)-(8), Annex 2)', () => {
  it('values recurring items + parasiticide price, and excludes one-off from the main comparison', () => {
    const s = computeCarePlanSavings(plan())!;
    // booster 3800 + 2 consultations x 4800 + parasiticides 10000 = 23400 vs 20000/yr
    expect(s.excludingOneOff.standaloneTotalPence).toBe(3800 + 2 * 4800 + 10000);
    expect(s.excludingOneOff.savingPence).toBe(3400);
    expect(s.includingOneOff?.standaloneTotalPence).toBe(23400 + 2500);
    expect(s.includingOneOff?.savingPence).toBe(5900);
  });
  it('flags a savings claim that disappears once one-offs are excluded (Art 9(7)(b))', () => {
    const p = plan();
    p.annualPricePence = 24000; // saving only appears once the one-off microchip (2500) is counted
    expect(computeCarePlanSavings(p)!.includingOneOff!.savingPence).toBe(1900);
    expect(carePlanIssues(p).some((m) => /Art 9\(7\)\(b\)/.test(m))).toBe(true);
  });
  it('passes when the saving holds without one-offs', () => {
    expect(carePlanIssues(plan())).toEqual([]);
  });
  it('assumes 2 uses for unlimited items without evidence (Art 9(8)(c))', () => {
    const p = plan();
    p.items = [{ name: 'Consults', accessCount: null, unlimited: true, oneOffInLifetime: false, timeframe: 'year', standalonePricePence: 5000, savingsUse: 'RECURRING' }];
    expect(computeCarePlanSavings(p)!.excludingOneOff.standaloneTotalPence).toBe(10000);
    p.items[0].assumedAnnualUses = 3;
    expect(computeCarePlanSavings(p)!.excludingOneOff.standaloneTotalPence).toBe(15000);
  });
  it('does not count EXCLUDED items', () => {
    const p = plan();
    p.items[0].savingsUse = 'EXCLUDED';
    expect(computeCarePlanSavings(p)!.excludingOneOff.lines.map((l) => l.name)).not.toContain('Booster');
  });
  it('annual price defaults to 12 x monthly', () => {
    expect(annualPrice({ monthlyPricePence: 2000, annualPricePence: null })).toBe(24000);
    expect(annualPrice({ monthlyPricePence: null, annualPricePence: null })).toBeNull();
  });
});

describe('care plan information requirements', () => {
  it('reports every missing standard-information field', () => {
    const issues = carePlanIssues({ name: 'x', items: [{ name: 'A', accessCount: null, unlimited: false, oneOffInLifetime: false, timeframe: '', standalonePricePence: null, savingsUse: 'RECURRING' }], monthlyPricePence: null, annualPricePence: null,
      contractDurationMonths: null, autoRenews: true, noticePeriodDays: null, cancellationFeesSummary: null, includesParasiticides: true, includedParasiticides: [], parasiticideAnnualPricePence: null, savingsClaim: 'NONE' });
    const text = issues.join('\n');
    for (const needle of ['number of times', 'time frame', 'standalone price', 'monthly price', 'annual price', 'contract duration', 'notice period', 'cancellation fees', 'which parasiticides', '12-month parasiticide', 'single typical example'])
      expect(text).toContain(needle);
  });
  it('parses and validates a body', () => {
    const ok = parseCarePlan({ name: 'P', monthlyPricePence: 1000, items: [{ name: 'A', accessCount: 2, timeframe: 'yr', standalonePricePence: 500 }], extra: 'ignored' });
    expect(ok.issues).toEqual([]);
    expect(ok.data.items?.[0].savingsUse).toBe('RECURRING');
    expect(ok.data.savingsClaim).toBe('NONE');
    expect(parseCarePlan({ monthlyPricePence: -5 }).issues.length).toBeGreaterThan(0);
    expect(parseCarePlan({ name: 'P', items: [{ savingsUse: 'WEIRD' }] }).issues.length).toBeGreaterThan(0);
    expect(parseCarePlan({ monthlyPricePence: 5 }, true).issues).toEqual([]);
  });
});
