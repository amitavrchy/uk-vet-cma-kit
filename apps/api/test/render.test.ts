import { describe, expect, it } from 'vitest';
import { STATEMENTS } from '@cma/shared';
import { completeBundle } from '../../../packages/shared/test/fixtures';
import { renderPublicPage, renderFragment, renderSections, widgetScript } from '../src/services/render.service';
import { renderReceptionPdf } from '../src/services/pdf.service';

const evil = '<script>alert(1)</script>"\'';

describe('public HTML rendering', () => {
  it('renders all 36 Schedule 1 names, markers and checkboxes', () => {
    const html = renderSections(completeBundle(), ['prices']);
    expect(html).toContain('First consultation');
    expect(html).toContain('Castration*');
    expect(html).toContain('Cremation: communal**');
    expect(html).toContain('&#9745;'); // ticked
    expect(html).toContain('&#9744;'); // unticked
    expect(html).toContain('Standard appointment: 20 minutes');
    expect(html).toContain('Each additional animal');
    expect(html).toContain('All prices include VAT');
    expect(html).toContain('typical case');
    expect((html.match(/<tr><td>/g) ?? []).length).toBeGreaterThanOrEqual(36);
  });
  it('renders species/weight prices, OOH prices, variants and the standard option', () => {
    const b = completeBundle();
    const e = b.prices.find((x) => x.code === 'EUTHANASIA')!;
    e.pricingMode = 'BY_SPECIES_WEIGHT';
    e.bandPrices = { CAT: 8000, DOG_GIANT: 17000 };
    e.oohBandPrices = { CAT: 12000 };
    b.prices.push({ ...e, variant: 'Home visit', isStandardOption: false, pricingMode: 'SINGLE', pricePence: 25000, bandPrices: {}, oohBandPrices: {} });
    const html = renderSections(b, ['prices']);
    expect(html).toContain('Giant dog (60kg and over)');
    expect(html).toContain('£80.00');
    expect(html).toContain('out of hours £120.00');
    expect(html).toContain('Home visit');
    expect(html).toContain('Standard option');
  });
  it('shows not-offered and referred items without a price (Art 7(7))', () => {
    const b = completeBundle();
    b.prices.find((x) => x.code === 'CT_SCAN')!.status = 'REFERRED';
    b.prices.find((x) => x.code === 'CT_SCAN')!.thirdPartyName = 'Referral Hospital';
    b.prices.find((x) => x.code === 'MRI_SCAN')!.status = 'NOT_OFFERED';
    const html = renderSections(b, ['prices']);
    expect(html).toContain('referred to a third party');
    expect(html).toContain('Referral Hospital');
    expect(html).toContain('Not offered');
  });
  it('renders parasiticides with the required statement and VMD link', () => {
    const html = renderSections(completeBundle(), ['parasiticides']);
    expect(html).toContain(STATEMENTS.parasiticideAdvice.slice(0, 60));
    expect(html).toContain('vmd.defra.gov.uk');
    expect(html).toContain('Full Product Name 10 mg');
  });
  it('renders care plans with equal-prominence savings comparisons and parasiticide disclosures', () => {
    const b = completeBundle();
    b.carePlans[0].annualPricePence = 20000;
    const html = renderSections(b, ['care-plans']);
    expect(html).toContain('Excluding services needed only once');
    expect(html).toContain('Including services needed only once');
    expect(html).toContain(STATEMENTS.carePlanParasiticideAdvice.slice(0, 40));
    expect(html).toContain('Notice period to cancel: 30 days');
  });
  it('page title and description use "price(s)" (Art 7(4)(b)) and include ownership metadata + JSON-LD', () => {
    const b = completeBundle();
    b.ownership = { legalName: 'L', ownershipType: 'GROUP_OR_NETWORK', mainEntityName: 'BigGroup plc', groupTradingName: 'BigVets' };
    const html = renderPublicPage(b, 'prices', { canonicalUrl: 'https://api/public/test-vets/prices' });
    expect(html).toMatch(/<title>Prices and fees \| Test Vets<\/title>/);
    expect(html).toMatch(/<meta name="description" content="Prices for/);
    expect(html).toContain('application/ld+json');
    expect(html).toContain('BigVets');
  });
  it('escapes all user-controlled values (XSS)', () => {
    const b = completeBundle();
    b.practice.name = evil;
    b.practice.phone = evil;
    b.ownership = { legalName: evil, ownershipType: 'GROUP_OR_NETWORK', mainEntityName: evil, groupTradingName: evil, logoUrl: 'javascript:alert(1)' };
    b.practice.staffQualifications = [{ role: evil, name: evil, qualifications: evil }];
    b.practice.oohArrangement = 'OUTSOURCED';
    b.practice.oohProvider = { tradingName: evil, phone: evil, website: 'javascript:alert(1)', address: evil, openingTimes: evil };
    b.prices[0].variant = evil;
    b.prices[1].thirdPartyName = evil;
    b.prices[1].thirdPartyUrl = 'javascript:alert(1)';
    b.prices[0].infoUrl = 'javascript:alert(1)';
    b.parasiticides[0].productName = evil;
    b.carePlans[0].name = evil;
    b.carePlans[0].items[0].name = evil;
    b.carePlans[0].cancellationFeesSummary = evil;
    const html = renderPublicPage(b, 'prices', { canonicalUrl: 'https://x/y/prices' }) + renderFragment(b);
    expect(html).not.toContain('<script>alert(1)');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('src="javascript:');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    // the only <script> tags are the JSON-LD block
    expect((html.match(/<script/g) ?? []).length).toBe(1);
  });
  it('widget script embeds only the fragment URL (JSON-encoded)', () => {
    const js = widgetScript('https://api.example/public/x/fragment');
    expect(js).toContain('"https://api.example/public/x/fragment"');
    expect(js).toContain('data-cma-prices');
    expect(widgetScript('https://a/"+alert(1)+"')).not.toContain('"+alert(1)+"');
  });
});

describe('reception PDF', () => {
  it('generates a multi-page PDF including * checkboxes without throwing', async () => {
    const pdf = await renderReceptionPdf(completeBundle(), new Date('2027-01-01T00:00:00Z'));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(5000);
    expect((pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
  it('handles an empty template practice', async () => {
    const b = completeBundle();
    b.prices = [];
    b.parasiticides = [];
    b.carePlans = [];
    const pdf = await renderReceptionPdf(b);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
