import { describe, expect, it } from 'vitest';
import { exportPriceCsv, importPriceCsv, parseCsv } from '../src/csv';
import { formatPence, parsePriceToPence } from '../src/money';

describe('money', () => {
  it('parses PMS-style prices to pence', () => {
    expect(parsePriceToPence('£1,234.50')).toBe(123450);
    expect(parsePriceToPence('45')).toBe(4500);
    expect(parsePriceToPence('12.5')).toBe(1250);
    expect(parsePriceToPence('')).toBeNull();
    expect(parsePriceToPence('abc')).toBeNull();
  });
  it('formats pence', () => {
    expect(formatPence(123450)).toBe('£1,234.50');
    expect(formatPence(null)).toBe('—');
  });
});

describe('parseCsv', () => {
  it('handles quotes, commas and CRLF', () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi"""\r\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
    ]);
  });
});

describe('importPriceCsv with column mapping', () => {
  it('maps custom PMS headers to price items', () => {
    const csv = 'Item Code,Description,Price Inc VAT,Type\nCONSULT_STANDARD_DOG,Consultation,£48.00,standard\nFLEA1,Flea spot-on,"£1,012.10",parasiticide\n';
    const { items, errors } = importPriceCsv(csv, {
      code: 'Item Code',
      name: 'Description',
      price: 'Price Inc VAT',
      category: 'Type',
    });
    expect(errors).toEqual([]);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ code: 'CONSULT_STANDARD_DOG', pricePence: 4800, category: 'STANDARD', priceType: 'FIXED' });
    expect(items[1]).toMatchObject({ code: 'FLEA1', pricePence: 101210, category: 'PARASITICIDE' });
  });

  it('reports missing required columns and bad rows with line numbers', () => {
    expect(importPriceCsv('foo,bar\n1,2\n').errors[0].message).toMatch(/Missing required column "code"/);
    const { items, errors } = importPriceCsv('code,name,price\nA,Alpha,12\nB,Beta,notaprice\n,Gamma,1\n');
    expect(items).toHaveLength(1);
    expect(errors).toEqual([
      { line: 3, message: 'Invalid price "notaprice"' },
      { line: 4, message: 'Missing code' },
    ]);
  });

  it('round-trips export → import', () => {
    const original = [
      { code: 'X', name: 'Thing, with comma', category: 'OTHER' as const, priceType: 'RANGE' as const, pricePence: 1000, maxPricePence: 2500, qualifier: 'Dog', description: null },
    ];
    const { items, errors } = importPriceCsv(exportPriceCsv(original));
    expect(errors).toEqual([]);
    expect(items).toEqual(original);
  });
});
