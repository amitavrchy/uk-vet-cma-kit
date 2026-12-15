import { describe, expect, it } from 'vitest';
import { blankEntry, entryIssues, formatEntryPrice, groupPriceList, parsePriceEntryPatch, priceListIssues, priceListStats, type PriceListEntry } from '../src';
import { completeBundle } from './fixtures';

const offered = (code: string, extra: Partial<PriceListEntry> = {}): PriceListEntry => ({ ...blankEntry(code), status: 'OFFERED', pricePence: 1000, ...extra });

describe('price list validation', () => {
  it('complete fixture has no errors', () => {
    const b = completeBundle();
    expect(priceListIssues(b.prices).filter((i) => i.severity === 'error')).toEqual([]);
    expect(priceListStats(b.prices)).toMatchObject({ total: 36, offered: 36, errorCount: 0 });
  });
  it('requires a price for offered items', () => {
    expect(entryIssues(offered('REPEAT_CONSULTATION', { pricePence: null })).map((i) => i.message)).toContain('Offered but no price set');
  });
  it('requires duration, extra-animal charge, plan link, checkboxes and third-party link', () => {
    expect(entryIssues(offered('FIRST_CONSULTATION')).some((i) => /duration/i.test(i.message))).toBe(true);
    expect(entryIssues(offered('ANIMAL_HEALTH_CERTIFICATE')).some((i) => /additional animals/i.test(i.message))).toBe(true);
    expect(entryIssues(offered('PET_CARE_PLAN_MONTHLY')).some((i) => /care plan/i.test(i.message))).toBe(true);
    expect(entryIssues(offered('CASTRATION', { components: { SEDATION: true } })).some((i) => /checkbox/i.test(i.message))).toBe(true);
    expect(entryIssues(offered('CREMATION_COMMUNAL', { thirdPartyName: 'X' })).some((i) => /link/i.test(i.message))).toBe(true);
  });
  it('zero is a valid additional-animal charge', () => {
    expect(entryIssues(offered('ANIMAL_HEALTH_CERTIFICATE', { additionalAnimalPricePence: 0 }))).toEqual([]);
  });
  it('rejects non-Schedule codes', () => {
    expect(entryIssues(offered('MADE_UP'))[0].severity).toBe('error');
  });
  it('flags several offered variants without exactly one standard option (Art 7(2)(b))', () => {
    const a = offered('NAIL_CLIPPING');
    const b = offered('NAIL_CLIPPING', { variant: 'Cat', isStandardOption: false });
    const base = blankEntry('NAIL_CLIPPING');
    void base;
    expect(priceListIssues([{ ...a, isStandardOption: false }, b]).some((i) => i.ref === 'Art 7(2)(b)')).toBe(true);
    expect(priceListIssues([a, b]).filter((i) => i.ref === 'Art 7(2)(b)')).toEqual([]);
    expect(priceListIssues([a, { ...b, variant: '' }]).some((i) => i.message === 'Duplicate variant')).toBe(true);
  });
  it('warns on partially priced species bands and missing referral name', () => {
    const e = offered('EUTHANASIA', { pricingMode: 'BY_SPECIES_WEIGHT', pricePence: null, bandPrices: { CAT: 5000 } });
    expect(entryIssues(e).some((i) => i.severity === 'warning' && i.ref === 'Art 7(2)(c)')).toBe(true);
    expect(entryIssues({ ...blankEntry('CT_SCAN'), status: 'REFERRED' }).some((i) => i.ref === 'Art 7(7)')).toBe(true);
  });
});

describe('patch parsing (no mass assignment, validation)', () => {
  it('accepts valid fields and ignores unknown ones', () => {
    const { patch, issues } = parsePriceEntryPatch({ pricePence: 1234, status: 'OFFERED', evil: 'x', code: 'HACK', id: 'y' });
    expect(issues).toEqual([]);
    expect(patch).toEqual({ pricePence: 1234, status: 'OFFERED' });
  });
  it('rejects bad values', () => {
    expect(parsePriceEntryPatch({ pricePence: -1 }).issues.length).toBeGreaterThan(0);
    expect(parsePriceEntryPatch({ pricePence: 12.5 }).issues.length).toBeGreaterThan(0);
    expect(parsePriceEntryPatch({ status: 'MAYBE' }).issues.length).toBeGreaterThan(0);
    expect(parsePriceEntryPatch({ bandPrices: { PONY: 100 } }).issues.length).toBeGreaterThan(0);
    expect(parsePriceEntryPatch({ components: { NOPE: true } }).issues.length).toBeGreaterThan(0);
    expect(parsePriceEntryPatch({ infoUrl: 'javascript:alert(1)' }).issues.length).toBeGreaterThan(0);
    expect(parsePriceEntryPatch('nope').issues.length).toBeGreaterThan(0);
  });
});

describe('display helpers', () => {
  it('formats single, banded, OOH, referred and not offered prices', () => {
    expect(formatEntryPrice(offered('REPEAT_CONSULTATION', { pricePence: 3000, oohPricePence: 9000 }))).toBe('£30.00 (out of hours £90.00)');
    expect(formatEntryPrice(offered('EUTHANASIA', { pricingMode: 'BY_SPECIES_WEIGHT', bandPrices: { CAT: 5000, DOG_SMALL: 6000 } }))).toBe('Cat £50.00 · Small dog (<10kg) £60.00');
    expect(formatEntryPrice({ ...blankEntry('CT_SCAN'), status: 'REFERRED' })).toBe('Referred to third party');
    expect(formatEntryPrice(blankEntry('CT_SCAN'))).toBe('Not offered');
  });
  it('groups all 36 items into the 5 categories even when entries are missing', () => {
    const groups = groupPriceList([offered('FIRST_CONSULTATION')]);
    expect(groups.map((g) => g.rows.length)).toEqual([12, 6, 6, 9, 3]);
    expect(groups[0].rows[0].entry.status).toBe('OFFERED');
    expect(groups[0].rows[1].entry.status).toBe('NOT_OFFERED');
  });
});
