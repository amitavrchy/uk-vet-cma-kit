import { describe, expect, it } from 'vitest';
import { buildRcvsExport, parseCsv, rcvsExportToCsv } from '../src';
import { completeBundle } from './fixtures';

const urls = { practiceInformation: 'https://x/info', priceList: 'https://x/prices', parasiticidePriceList: 'https://x/para', petCarePlans: 'https://x/plans' };
const now = new Date('2027-10-01T10:00:00Z');

describe('RCVS Find a Vet export (Art 10)', () => {
  const e = buildRcvsExport(completeBundle(), { urls, now });
  it('flags itself as an assumed format', () => {
    expect(e.schemaVersion).toMatch(/assumed/);
    expect(e.status).toMatch(/not yet been published/);
  });
  it('contains Basic Information', () => {
    expect(e.basicInformation).toMatchObject({ tradingName: 'Test Vets', webAddress: 'https://example.com', email: 'a@example.com', telephone: '01234 567890' });
    expect(e.basicInformation.postalAddress).toMatchObject({ line1: '1 St', town: 'Town', postcode: 'AB1 2CD' });
  });
  it('contains all 36 price list lines, parasiticides, plans and public URLs', () => {
    expect(e.priceList.items).toHaveLength(36);
    expect(e.priceList.items[0].scheduleName).toBe('First consultation');
    expect(e.parasiticidePriceList.items[0].fullAuthorisedProductName).toBe('Full Product Name 10 mg');
    expect(e.petCarePlans[0].parasiticides?.included).toEqual(['Brand']);
    expect(e.petCarePlans[0].cancellationTerms.noticePeriodDays).toBe(30);
    expect(e.publicUrls).toEqual(urls);
  });
  it('includes ownership / Main Entity name for groups, none for independents', () => {
    expect(e.ownership.displayName).toBeNull();
    const b = completeBundle();
    b.ownership = { legalName: 'X Ltd', ownershipType: 'GROUP_OR_NETWORK', mainEntityName: 'BigGroup plc', groupTradingName: 'BigVets' };
    const g = buildRcvsExport(b, { urls, now });
    expect(g.ownership).toMatchObject({ mainEntityName: 'BigGroup plc', groupTradingName: 'BigVets', displayName: 'BigVets' });
  });
  it('exposes * component flags only for * items', () => {
    const castration = e.priceList.items.find((i) => i.scheduleCode === 'CASTRATION')!;
    expect(Object.keys(castration.componentsIncluded!)).toHaveLength(7);
    expect(e.priceList.items.find((i) => i.scheduleCode === 'FIRST_CONSULTATION')!.componentsIncluded).toBeNull();
  });
  it('flattens to a parseable long-format CSV', () => {
    const rows = parseCsv(rcvsExportToCsv(e));
    expect(rows[0]).toEqual(['section', 'item', 'field', 'value']);
    expect(rows.some((r) => r[0] === 'basicInformation' && r[2] === 'tradingName' && r[3] === 'Test Vets')).toBe(true);
    expect(rows.length).toBeGreaterThan(300);
  });
});
