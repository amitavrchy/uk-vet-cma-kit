import type { PriceCategory, PriceItemInput, PriceType } from './types';
import { parsePriceToPence } from './money';

/** Minimal RFC-4180 CSV parser (quotes, escaped quotes, CRLF). No external deps. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
}

function escapeCell(v: string): string {
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows.map((r) => r.map((v) => escapeCell(v === null || v === undefined ? '' : String(v))).join(',')).join('\r\n') + '\r\n';
}

/** Target fields we can import. Values are the source CSV header names. */
export interface CsvColumnMapping {
  code: string;
  name: string;
  price: string;
  category?: string;
  priceType?: string;
  maxPrice?: string;
  qualifier?: string;
  description?: string;
}

/**
 * Generic mapping preset. PMS-specific presets (e.g. RxWorks, Teleos, Provet Cloud, Robovet)
 * TODO: add once we have real sample exports from each PMS.
 */
export const GENERIC_MAPPING: CsvColumnMapping = {
  code: 'code',
  name: 'name',
  price: 'price',
  category: 'category',
  priceType: 'price_type',
  maxPrice: 'max_price',
  qualifier: 'qualifier',
  description: 'description',
};

export const MAPPING_PRESETS: Record<string, CsvColumnMapping> = {
  generic: GENERIC_MAPPING,
};

export interface CsvImportError {
  /** 1-based line number in the source file (header = line 1). */
  line: number;
  message: string;
}

export interface CsvImportResult {
  items: PriceItemInput[];
  errors: CsvImportError[];
}

const CATEGORIES: PriceCategory[] = ['STANDARD', 'PARASITICIDE', 'OTHER'];
const PRICE_TYPES: PriceType[] = ['FIXED', 'FROM', 'RANGE'];

/** Apply a column mapping to CSV text, producing validated price items + per-line errors. */
export function importPriceCsv(text: string, mapping: CsvColumnMapping = GENERIC_MAPPING): CsvImportResult {
  const rows = parseCsv(text);
  const errors: CsvImportError[] = [];
  const items: PriceItemInput[] = [];
  if (rows.length === 0) return { items, errors: [{ line: 1, message: 'Empty file' }] };

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (col?: string) => (col ? header.indexOf(col.trim().toLowerCase()) : -1);
  for (const required of ['code', 'name', 'price'] as const) {
    if (idx(mapping[required]) === -1) {
      errors.push({ line: 1, message: `Missing required column "${mapping[required]}" (mapped to ${required})` });
    }
  }
  if (errors.length) return { items, errors };

  const get = (row: string[], col?: string) => {
    const i = idx(col);
    return i === -1 ? undefined : (row[i] ?? '').trim();
  };

  rows.slice(1).forEach((row, n) => {
    const line = n + 2;
    const code = get(row, mapping.code);
    const name = get(row, mapping.name);
    const rawPrice = get(row, mapping.price) ?? '';
    if (!code) return errors.push({ line, message: 'Missing code' });
    if (!name) return errors.push({ line, message: 'Missing name' });
    const pricePence = parsePriceToPence(rawPrice);
    if (rawPrice !== '' && pricePence === null) return errors.push({ line, message: `Invalid price "${rawPrice}"` });

    const cat = (get(row, mapping.category) || 'OTHER').toUpperCase() as PriceCategory;
    if (!CATEGORIES.includes(cat)) return errors.push({ line, message: `Invalid category "${cat}"` });
    const pt = (get(row, mapping.priceType) || 'FIXED').toUpperCase() as PriceType;
    if (!PRICE_TYPES.includes(pt)) return errors.push({ line, message: `Invalid price type "${pt}"` });

    items.push({
      code,
      name,
      category: cat,
      priceType: pt,
      pricePence,
      maxPricePence: parsePriceToPence(get(row, mapping.maxPrice) ?? null),
      qualifier: get(row, mapping.qualifier) || null,
      description: get(row, mapping.description) || null,
    });
  });
  return { items, errors };
}

/** Export price items in the generic format (round-trips with importPriceCsv + GENERIC_MAPPING). */
export function exportPriceCsv(items: PriceItemInput[]): string {
  const m = GENERIC_MAPPING;
  const header = [m.code, m.name, m.price, m.category!, m.priceType!, m.maxPrice!, m.qualifier!, m.description!];
  const pounds = (p: number | null | undefined) => (p === null || p === undefined ? '' : (p / 100).toFixed(2));
  return toCsv([
    header,
    ...items.map((i) => [i.code, i.name, pounds(i.pricePence), i.category, i.priceType, pounds(i.maxPricePence), i.qualifier, i.description]),
  ]);
}
