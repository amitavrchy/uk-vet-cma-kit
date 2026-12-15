import { describe, expect, it } from 'vitest';
import { buildRcvsFeed } from '../src/rcvs';
import { daysUntil, nextWorkingDay, smallBusinessComplianceDate } from '../src/deadline';

describe('deadline', () => {
  it('computes working day after 22 Mar 2027 (Mon) as Tue 23 Mar 2027', () => {
    expect(smallBusinessComplianceDate()).toBe('2027-03-23');
  });
  it('skips weekends and holidays', () => {
    expect(nextWorkingDay('2027-03-26')).toBe('2027-03-29'); // Fri → Mon
    expect(nextWorkingDay('2027-03-22', ['2027-03-23'])).toBe('2027-03-24');
  });
  it('counts days', () => {
    expect(daysUntil('2027-03-23', new Date('2026-12-15T10:00:00Z'))).toBe(98);
  });
});

describe('RCVS feed', () => {
  it('includes standard + parasiticide prices but not OTHER', () => {
    const feed = buildRcvsFeed(
      { name: 'P', slug: 'p', addressLine1: '1 St', town: 'T', postcode: 'PC1' },
      { legalName: 'P Ltd', isPartOfGroup: false, practicesInGroup: 1 },
      [
        { code: 'A', name: 'A', category: 'STANDARD', priceType: 'FIXED', pricePence: 100 },
        { code: 'B', name: 'B', category: 'PARASITICIDE', priceType: 'FIXED', pricePence: 200 },
        { code: 'C', name: 'C', category: 'OTHER', priceType: 'FIXED', pricePence: 300 },
      ],
      [],
      new Date('2026-12-15T00:00:00Z'),
    );
    expect(feed.prices.map((p) => p.code)).toEqual(['A', 'B']);
    expect(feed.generatedAt).toBe('2026-12-15T00:00:00.000Z');
    expect(feed.practice.address).toBe('1 St, T');
  });
});
