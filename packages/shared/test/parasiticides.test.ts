import { describe, expect, it } from 'vitest';
import { mostCommonParasiticideIds, parasiticideIssues, parasiticideTotalPence, parseParasiticide, selectParasiticidesForList, type ParasiticideInfo } from '../src';

const rec = (n: number, units: number | null) => ({ id: `p${n}`, unitsSold: units });

describe('Most Common Parasiticides (Order Art 2)', () => {
  it('(a) includes every product with >=100 units when at least 10 qualify', () => {
    const r = Array.from({ length: 12 }, (_, i) => rec(i, 100 + i));
    expect(mostCommonParasiticideIds(r)).toHaveLength(12);
  });
  it('(b) otherwise takes the top 10 by sales', () => {
    const r = [...Array.from({ length: 4 }, (_, i) => rec(i, 500 - i)), ...Array.from({ length: 12 }, (_, i) => rec(10 + i, 50 - i))];
    const ids = mostCommonParasiticideIds(r);
    expect(ids).toHaveLength(10);
    expect(ids.slice(0, 4)).toEqual(['p0', 'p1', 'p2', 'p3']);
    expect(ids).not.toContain('p21');
  });
  it('includes ties at the 10th place', () => {
    const r = [...Array.from({ length: 9 }, (_, i) => rec(i, 90 - i)), rec(20, 10), rec(21, 10), rec(22, 9)];
    expect(mostCommonParasiticideIds(r)).toHaveLength(11);
  });
  it('returns everything with sales when fewer than 10 products exist; ignores no-sales products', () => {
    expect(mostCommonParasiticideIds([rec(1, 5), rec(2, 0), rec(3, null), rec(4, 300)])).toEqual(['p4', 'p1']);
    expect(mostCommonParasiticideIds([])).toEqual([]);
  });
});

const base: ParasiticideInfo = { id: 'a', productName: 'Full name', brandName: 'B', isOwnBrand: false, activeIngredients: ['x'], amount: '3', strength: 's', pricePence: 1000, vatPence: 167, additionalChargesPence: 500, unitsSoldLastFy: null };

describe('published list selection', () => {
  it('publishes everything when no sales data has been entered', () => {
    expect(selectParasiticidesForList([base, { ...base, id: 'b' }])).toHaveLength(2);
  });
  it('filters to most common plus alwaysShow when sales exist', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...base, id: `m${i}`, productName: `P${i}`, unitsSoldLastFy: 1000 - i }));
    const extra = { ...base, id: 'low', productName: 'Low', unitsSoldLastFy: 1 };
    const forced = { ...base, id: 'forced', productName: 'Forced', unitsSoldLastFy: 1, alwaysShow: true };
    const out = selectParasiticidesForList([...many, extra, forced]);
    expect(out.some((p) => p.id === 'low')).toBe(false);
    expect(out.find((p) => p.id === 'forced')?.isMostCommon).toBe(false);
    expect(out).toHaveLength(13);
  });
});

describe('parasiticide validation', () => {
  it('requires the Order fields and defaults VAT', () => {
    const { data, issues } = parseParasiticide({ productName: 'N', brandName: 'B', activeIngredients: ['a'], amount: '3 tablets', strength: '10mg', pricePence: 1200 });
    expect(issues).toEqual([]);
    expect(data.vatPence).toBe(200);
    expect(data.isOwnBrand).toBe(false);
  });
  it('rejects missing ingredients and VAT above price; allows partial updates', () => {
    expect(parseParasiticide({ productName: 'N', brandName: 'B', amount: 'a', strength: 's' }).issues.join()).toMatch(/activeIngredients/);
    expect(parseParasiticide({ pricePence: 100, vatPence: 200 }, true).issues.join()).toMatch(/vat/i);
    expect(parseParasiticide({ pricePence: 100 }, true).issues).toEqual([]);
  });
  it('reports missing required info and totals charges', () => {
    expect(parasiticideIssues({ ...base, pricePence: null, vatPence: null, amount: '' })).toEqual(['amount (volume or number of tablets)', 'price inc. VAT', 'amount payable in VAT']);
    expect(parasiticideTotalPence(base)).toBe(1500);
  });
});
