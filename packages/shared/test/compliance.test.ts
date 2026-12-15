import { describe, expect, it } from 'vitest';
import { blankEntry, buildTemplatePriceItems, evaluateChecklist, type PracticeBundle } from '../src';
import { completeBundle } from './fixtures';

const status = (b: PracticeBundle, id: string) => evaluateChecklist(b).items.find((i) => i.id === id)?.status;

describe('compliance checklist', () => {
  it('passes a complete practice', () => {
    const r = evaluateChecklist(completeBundle());
    expect(r.items.filter((i) => i.status === 'fail')).toEqual([]);
    expect(r.ready).toBe(true);
    expect(r.score).toBe(100);
  });
  it('fails a brand-new practice on prices, publication, ownership website steps', () => {
    const b = completeBundle();
    b.prices = buildTemplatePriceItems();
    b.parasiticides = [];
    b.carePlans = [];
    b.practice.isPublished = false;
    b.practice.homepageLinkConfirmed = false;
    const r = evaluateChecklist(b);
    expect(r.ready).toBe(false);
    expect(status(b, 'price-coverage')).toBe('fail');
    expect(status(b, 'published')).toBe('fail');
    expect(status(b, 'website-integration')).toBe('fail');
    expect(status(b, 'care-plans')).toBe('na');
    expect(status(b, 'parasiticides')).toBe('warn');
  });
  it('flags missing component checkboxes, third-party links and standard options', () => {
    const b = completeBundle();
    b.prices.find((e) => e.code === 'SPAY_OPEN')!.components = {};
    b.prices.find((e) => e.code === 'CREMATION_INDIVIDUAL')!.thirdPartyUrl = null;
    b.prices.push({ ...blankEntry('NAIL_CLIPPING', 0, 'Cat'), status: 'OFFERED', pricePence: 900, isStandardOption: true });
    expect(status(b, 'price-components')).toBe('fail');
    expect(status(b, 'price-third-party')).toBe('fail');
    expect(status(b, 'price-variants')).toBe('fail');
  });
  it('requires ownership details for groups, parasiticide fields and care plan fields', () => {
    const b = completeBundle();
    b.ownership = { legalName: 'X', ownershipType: 'GROUP_OR_NETWORK' };
    b.parasiticides[0].amount = '';
    b.carePlans[0].cancellationFeesSummary = null;
    expect(status(b, 'ownership')).toBe('fail');
    expect(status(b, 'parasiticides')).toBe('fail');
    expect(status(b, 'care-plans')).toBe('fail');
  });
  it('requires the OOH provider details and mobile price factors when applicable', () => {
    const b = completeBundle();
    b.practice.oohArrangement = 'OUTSOURCED';
    b.practice.oohProvider = null;
    b.practice.isMobile = true;
    expect(status(b, 'practice-info')).toBe('fail');
    expect(status(b, 'mobile')).toBe('fail');
  });
  it('warns when an independent business runs several practices', () => {
    const b = completeBundle();
    b.ownership.practiceCount = 3;
    expect(status(b, 'ownership')).toBe('warn');
  });
});
