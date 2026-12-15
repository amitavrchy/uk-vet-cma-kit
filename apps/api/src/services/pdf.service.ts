import PDFDocument from 'pdfkit';
import {
  STATEMENTS, SURGICAL_COMPONENTS, annualPrice, computeCarePlanSavings, entryPriceCells, formatAddress, formatPence, groupPriceList,
  ownershipStatement, selectParasiticidesForList, type PracticeBundle,
} from '@cma/shared';

/**
 * Printable A4 reception price list, generated from the SAME data as the website so the printed
 * list cannot drift from it. Built-in Helvetica (WinAnsi): checkboxes are drawn as boxes, not glyphs.
 */
export function renderReceptionPdf(b: PracticeBundle, generatedAt: Date = new Date()): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true, info: { Title: `${b.practice.name} - Prices`, Author: b.ownership.legalName } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const L = 40;
    const W = 515;
    const ensure = (h: number) => {
      if (doc.y + h > 790) doc.addPage();
    };
    const h2 = (t: string) => {
      ensure(60);
      doc.moveDown(0.6).font('Helvetica-Bold').fontSize(14).fillColor('#0b4f4f').text(t, L, doc.y);
      doc.moveTo(L, doc.y + 1).lineTo(L + W, doc.y + 1).strokeColor('#0b6e6e').lineWidth(1.2).stroke();
      doc.moveDown(0.4).fillColor('#000');
    };
    const h3 = (t: string) => {
      ensure(40);
      doc.moveDown(0.3).font('Helvetica-Bold').fontSize(11).fillColor('#0b4f4f').text(t, L, doc.y).fillColor('#000');
    };
    const para = (t: string, size = 8.5, color = '#333') => {
      doc.font('Helvetica').fontSize(size);
      ensure(doc.heightOfString(t, { width: W }) + 6);
      doc.fillColor(color).text(t, L, doc.y, { width: W });
      doc.fillColor('#000').moveDown(0.3);
    };
    const box = (checked: boolean, x: number, y: number) => {
      doc.rect(x, y + 1, 7, 7).strokeColor('#000').lineWidth(0.7).stroke();
      if (checked) doc.moveTo(x + 1, y + 4.5).lineTo(x + 3, y + 7).lineTo(x + 6.5, y + 2).strokeColor('#000').lineWidth(1).stroke();
    };
    const row = (left: string, right: string, bold = false) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.5);
      const lh = doc.heightOfString(left, { width: 340 });
      const rh = doc.heightOfString(right, { width: 165 });
      ensure(Math.max(lh, rh) + 6);
      const y = doc.y;
      doc.fillColor('#000').text(left, L, y, { width: 340 });
      doc.text(right, L + 350, y, { width: 165, align: 'right' });
      doc.y = y + Math.max(lh, rh) + 3;
      doc.moveTo(L, doc.y - 1).lineTo(L + W, doc.y - 1).strokeColor('#dfe7e7').lineWidth(0.5).stroke();
    };

    // Header
    doc.font('Helvetica-Bold').fontSize(20).fillColor('#0b4f4f').text(b.practice.name, L, 40);
    doc.fontSize(14).text('Our prices', L, doc.y);
    doc.font('Helvetica').fontSize(9).fillColor('#333').text(ownershipStatement(b.practice.name, b.ownership), L, doc.y + 2, { width: W });
    doc.text(`${formatAddress(b.practice)}${b.practice.phone ? ` | Tel ${b.practice.phone}` : ''}`, L, doc.y, { width: W });
    doc.text(`${STATEMENTS.vat} Printed ${generatedAt.toISOString().slice(0, 10)}.`, L, doc.y, { width: W });
    doc.fillColor('#000').moveDown(0.3);
    para(STATEMENTS.typicalCase, 8.5);

    const offeredCount = new Map<string, number>();
    for (const en of b.prices) if (en.status === 'OFFERED') offeredCount.set(en.code, (offeredCount.get(en.code) ?? 0) + 1);
    h2('Price list');
    for (const { category, rows } of groupPriceList(b.prices)) {
      h3(`${category.number}. ${category.name}${category.note ? ` (${category.note})` : ''}`);
      for (const { service, entry } of rows) {
        const label = `${service.name}${service.marker}${entry.variant ? ` - ${entry.variant}` : ''}${(offeredCount.get(entry.code) ?? 0) > 1 && entry.status === 'OFFERED' && entry.isStandardOption ? ' (standard option)' : ''}`;
        let price: string;
        if (entry.status === 'REFERRED') price = 'Not offered - referred';
        else if (entry.status === 'NOT_OFFERED') price = 'Not offered';
        else if (entry.pricingMode === 'SINGLE')
          price = `${formatPence(entry.pricePence)}${entry.oohPricePence !== null ? `\nOut of hours ${formatPence(entry.oohPricePence)}` : ''}`;
        else
          price =
            entryPriceCells(entry)
              .filter((c) => c.pricePence !== null)
              .map((c) => `${c.label}: ${formatPence(c.pricePence)}${c.oohPricePence !== null ? ` (OOH ${formatPence(c.oohPricePence)})` : ''}`)
              .join('\n') || 'Not offered';
        row(label, price);
        const extra: string[] = [];
        if (entry.status === 'OFFERED') {
          if (entry.durationMinutes) extra.push(`Standard appointment ${entry.durationMinutes} minutes`);
          if (entry.additionalAnimalPricePence !== null) extra.push(`Additional animal on certificate ${formatPence(entry.additionalAnimalPricePence)}`);
          if (entry.infoUrl) extra.push(`Plan details: ${entry.infoUrl}`);
          if (service.marker === '**' && entry.thirdPartyName) extra.push(`Provided by ${entry.thirdPartyName}${entry.thirdPartyUrl ? ` (${entry.thirdPartyUrl})` : ''}`);
        }
        if (entry.status === 'REFERRED' && entry.thirdPartyName) extra.push(`Referred to ${entry.thirdPartyName}`);
        if (extra.length) para(extra.join(' | '), 8, '#555');
        if (service.marker === '*' && entry.status === 'OFFERED') {
          ensure(34);
          let x = L + 8;
          let y = doc.y + 2;
          doc.font('Helvetica').fontSize(8);
          for (const c of SURGICAL_COMPONENTS) {
            const w = doc.widthOfString(c.label) + 16;
            if (x + w > L + W) {
              x = L + 8;
              y += 11;
            }
            box(entry.components[c.key] === true, x, y);
            doc.fillColor('#333').text(c.label, x + 10, y, { lineBreak: false });
            x += w + 6;
          }
          doc.y = y + 14;
          doc.fillColor('#000');
        }
      }
    }
    para(`* ${STATEMENTS.checkboxes}  ** Third-party providers are named where applicable.`, 8);

    h2('Parasiticide prices');
    para(STATEMENTS.parasiticideAdvice, 9, '#000');
    const paras = selectParasiticidesForList(b.parasiticides);
    if (!paras.length) para('No parasiticide prices published.');
    for (const p of paras) {
      row(`${p.productName} (${p.brandName})${p.isOwnBrand ? ' - Own Brand Medicine' : ''}`, `${formatPence(p.pricePence)} (VAT ${formatPence(p.vatPence)})`, true);
      para(
        `Active: ${p.activeIngredients.join(', ')} | ${p.amount} | ${p.strength}${p.additionalChargesPence ? ` | Additional charge ${formatPence(p.additionalChargesPence)}${p.additionalChargesDescription ? ` (${p.additionalChargesDescription})` : ''}` : ''}`,
        8,
        '#555',
      );
    }
    para('You can buy veterinary medicines from other authorised retailers: see the VMD Register of Online Retailers (https://vmd.defra.gov.uk/register/online-retailers).', 8);

    h2('Pet care plans');
    const plans = b.carePlans.filter((c) => c.isActive !== false);
    if (!plans.length) para('We do not currently offer pet care plans.');
    for (const c of plans) {
      h3(`${c.name}: ${formatPence(c.monthlyPricePence)} per month (${formatPence(annualPrice(c))} per year)`);
      for (const i of c.items)
        row(
          `${i.name}${i.oneOffInLifetime ? " (once in a pet's lifetime)" : ''} - ${i.unlimited ? 'unlimited' : `${i.accessCount ?? '-'}x`}, ${i.timeframe || '-'}`,
          i.standalonePricePence !== null ? formatPence(i.standalonePricePence) : i.isParasiticide ? 'see parasiticides' : '-',
        );
      para(
        `Contract: ${c.contractDurationMonths ?? '-'} months; ${c.autoRenews ? 'renews automatically' : 'no automatic renewal'}${c.noticePeriodDays !== null ? `; ${c.noticePeriodDays} days notice` : ''}; cancellation fees: ${c.cancellationFeesSummary ?? '-'}`,
        8.5,
      );
      if (c.includesParasiticides)
        para(
          `Includes: ${c.includedParasiticides.join(', ')}. Indicative standalone 12-month parasiticide price (typical example, incl. dispensing): ${formatPence(c.parasiticideAnnualPricePence)}. ${STATEMENTS.carePlanParasiticideAdvice}`,
          8.5,
        );
      if (c.savingsClaim !== 'NONE') {
        const s = computeCarePlanSavings(c);
        if (s) {
          para(`Saving excluding services needed only once in a pet's lifetime: ${formatPence(Math.max(s.excludingOneOff.savingPence, 0))} a year. ${s.excludingOneOff.basis}`, 8.5, '#000');
          if (s.includingOneOff) para(`Saving including services needed only once: ${formatPence(Math.max(s.includingOneOff.savingPence, 0))}. ${s.includingOneOff.basis}`, 8.5, '#000');
        }
      }
    }

    h2('Ownership and practice information');
    para(ownershipStatement(b.practice.name, b.ownership), 10, '#000');
    if (b.practice.staffQualifications?.length)
      para(`Veterinary team: ${b.practice.staffQualifications.map((s) => `${s.name ? `${s.name}, ` : ''}${s.role} (${s.qualifications})`).join('; ')}`, 8.5);
    if (b.practice.pssAccreditations?.length) para(`RCVS Practice Standards Scheme: ${b.practice.pssAccreditations.map((a) => a.title).join('; ')}`, 8.5);
    const o = b.practice.oohProvider;
    if (b.practice.oohArrangement === 'OUTSOURCED' && o) para(`Out-of-hours care: ${o.tradingName}, tel ${o.phone}, ${o.address}. ${o.openingTimes}${o.website ? ` (${o.website})` : ''}`, 8.5);

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0; // allow drawing the footer below the content area without adding pages
      doc.font('Helvetica').fontSize(7.5).fillColor('#777').text(`${b.practice.name} - prices (inc. VAT) - page ${i + 1} of ${range.count}`, L, 815, { width: W, align: 'center', lineBreak: false });
    }
    doc.end();
  });
}
