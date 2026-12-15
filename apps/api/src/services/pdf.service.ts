import PDFDocument from 'pdfkit';
import type { CarePlanInfo, PracticeInfo, PriceItemInput } from '@cma/shared';
import { formatPriceItem } from './widget.service';

/**
 * Printable A4 reception price list, generated from the SAME data as the website,
 * so the printed list can't drift from the PMS/website (single source of truth).
 * TODO: branding (logo/colours), multi-column layout, QR code linking to the online list.
 */
export function renderReceptionPdf(
  practice: PracticeInfo,
  ownerLegalName: string,
  items: PriceItemInput[],
  carePlans: CarePlanInfo[] = [],
  generatedAt: Date = new Date(),
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, info: { Title: `${practice.name} price list` } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(18).text(`${practice.name} — Price list`);
    doc.fontSize(9).fillColor('#555').text(`Owned by ${ownerLegalName}. All prices include VAT. Printed ${generatedAt.toISOString().slice(0, 10)}.`);
    doc.moveDown();

    const section = (title: string, list: PriceItemInput[]) => {
      if (!list.length) return;
      doc.fillColor('#000').fontSize(13).text(title);
      doc.moveDown(0.3);
      for (const i of list) {
        const label = i.qualifier ? `${i.name} (${i.qualifier})` : i.name;
        const y = doc.y;
        doc.fontSize(10).text(label, 40, y, { width: 380 });
        doc.text(formatPriceItem(i), 430, y, { width: 125, align: 'right' });
        doc.moveDown(0.2);
      }
      doc.moveDown();
    };
    section('Standard services', items.filter((i) => i.category === 'STANDARD'));
    section('Parasiticides', items.filter((i) => i.category === 'PARASITICIDE'));
    section('Other services', items.filter((i) => i.category === 'OTHER'));
    if (carePlans.length) {
      doc.fontSize(13).text('Pet care plans');
      for (const c of carePlans) doc.fontSize(10).text(`${c.name}: £${(c.monthlyPricePence / 100).toFixed(2)}/month`);
    }
    doc.end();
  });
}
