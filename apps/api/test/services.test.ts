import { describe, expect, it } from 'vitest';
import type { PracticeInfo, PriceItemInput } from '@cma/shared';
import { buildEmbedSnippets, formatPriceItem, renderPublicPriceListHtml } from '../src/services/widget.service';
import { renderReceptionPdf } from '../src/services/pdf.service';

const practice: PracticeInfo = { name: 'Meadow <Vets>', slug: 'meadow-vets', addressLine1: '1 High St', town: 'T', postcode: 'PC1' };
const items: PriceItemInput[] = [
  { code: 'A', name: 'Consultation', category: 'STANDARD', priceType: 'FIXED', pricePence: 4800, qualifier: 'Dog' },
  { code: 'B', name: 'Flea spot-on', category: 'PARASITICIDE', priceType: 'FROM', pricePence: 1250 },
  { code: 'C', name: 'Dental', category: 'OTHER', priceType: 'RANGE', pricePence: 20000, maxPricePence: 45000 },
];

describe('public price list widget', () => {
  it('formats price types', () => {
    expect(items.map(formatPriceItem)).toEqual(['£48.00', 'from £12.50', '£200.00 – £450.00']);
    expect(formatPriceItem({ ...items[0], pricePence: null })).toBe('Price on request');
  });

  it('renders escaped HTML with all sections and ownership', () => {
    const html = renderPublicPriceListHtml(practice, 'Meadow Ltd', items, [], new Date('2026-12-15T00:00:00Z'));
    expect(html).toContain('Meadow &lt;Vets&gt;');
    expect(html).not.toContain('<Vets>');
    expect(html).toContain('owned by Meadow Ltd');
    expect(html).toContain('Parasiticides');
    expect(html).toContain('Last updated: 2026-12-15');
  });

  it('builds embed snippets', () => {
    const s = buildEmbedSnippets('https://kit.example', 'meadow-vets');
    expect(s.pageUrl).toBe('https://kit.example/public/meadow-vets/prices');
    expect(s.homepageLink).toContain('href="https://kit.example/public/meadow-vets/prices"');
  });
});

describe('reception PDF', () => {
  it('renders a PDF buffer', async () => {
    const pdf = await renderReceptionPdf(practice, 'Meadow Ltd', items);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(500);
  });
});
