import type { BandPrices, ComponentFlags, ItemStatus, PriceBand, PriceListEntry, SurgicalComponent } from './types';
import { PRICE_BANDS, PRICE_BAND_KEYS, SCHEDULE_SERVICES, SURGICAL_COMPONENT_KEYS, blankEntry, getScheduleService, sortEntries } from './template';
import { grossFromNet, parsePriceToPence, penceToDecimal } from './money';
import { diffObjects, type FieldChange } from './audit';
import { isHttpUrl } from './validate';

// ---------------------------------------------------------------------------------------------
// RFC-4180 CSV
// ---------------------------------------------------------------------------------------------

/** Minimal RFC-4180 CSV parser (quotes, escaped quotes, CRLF, BOM). Auto-detects ; or tab delimiters. */
export function parseCsv(text: string, delimiter?: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const delim = delimiter ?? ([',', ';', '\t'].map((d) => [d, firstLine.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0]);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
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
    else if (c === delim) {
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
  return rows.filter((r) => !r.every((c) => c.trim() === ''));
}

/** Neutralise spreadsheet formula injection (=, +, -, @ at the start of text cells). */
function escapeCell(v: string): string {
  let s = v;
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: (string | number | boolean | null | undefined)[][]): string {
  return rows.map((r) => r.map((v) => escapeCell(v === null || v === undefined ? '' : String(v))).join(',')).join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------------------------------------
// Column mapping & PMS presets
// ---------------------------------------------------------------------------------------------

type BandField = `price_${PriceBand}` | `ooh_${PriceBand}`;
type ComponentField = `comp_${SurgicalComponent}`;
export type CsvField =
  | 'code' | 'name' | 'variant' | 'standardOption' | 'status' | 'price' | 'priceExVat' | 'vatRate' | 'band' | 'isOoh' | 'oohPrice'
  | 'durationMinutes' | 'additionalAnimalPrice' | 'infoUrl' | 'thirdPartyName' | 'thirdPartyUrl'
  | BandField | ComponentField;

/** Target field → source CSV header (exact header text). */
export type CsvColumnMapping = Partial<Record<CsvField, string>>;

export interface CsvFieldDef {
  field: CsvField;
  label: string;
  group: 'Identify' | 'Price' | 'Species/weight prices' | 'Out-of-hours' | 'Required information' | 'Art 7(2)(e) components';
  help?: string;
}

const COMPONENT_EXPORT_HEADERS: Record<SurgicalComponent, string> = {
  GENERAL_ANAESTHESIA: 'general_anaesthesia',
  LOCAL_ANAESTHESIA: 'local_anaesthesia',
  SEDATION: 'sedation',
  POST_OP_PAIN_RELIEF: 'post_op_pain_relief',
  HOSPITALISATION_MONITORING: 'hospitalisation_monitoring',
  PRE_OP_BLOOD_TESTS: 'pre_op_blood_tests',
  POST_OP_CHECKUPS: 'post_op_checkups',
};
const BAND_EXPORT: Record<PriceBand, string> = {
  CAT: 'cat', DOG_SMALL: 'dog_small', DOG_MEDIUM: 'dog_medium', DOG_LARGE: 'dog_large', DOG_XL: 'dog_xl', DOG_GIANT: 'dog_giant',
};

export const CSV_FIELDS: readonly CsvFieldDef[] = [
  { field: 'code', label: 'Service code', group: 'Identify', help: 'Schedule 1 code (e.g. FIRST_CONSULTATION) or your PMS item code (map it below)' },
  { field: 'name', label: 'Service name / description', group: 'Identify', help: 'Matched against the exact Schedule 1 names if the code is not recognised' },
  { field: 'variant', label: 'Variant label', group: 'Identify', help: 'Art 7(2)(b): blank for the main item' },
  { field: 'standardOption', label: 'Standard option (Y/N)', group: 'Identify' },
  { field: 'status', label: 'Status (OFFERED / NOT_OFFERED / REFERRED)', group: 'Identify' },
  { field: 'price', label: 'Price inc. VAT', group: 'Price' },
  { field: 'priceExVat', label: 'Price ex. VAT', group: 'Price', help: 'Used only if no inc-VAT price column; VAT added at the VAT rate (default 20%)' },
  { field: 'vatRate', label: 'VAT rate %', group: 'Price' },
  { field: 'band', label: 'Species/weight band (one row per band)', group: 'Price', help: 'e.g. "Cat", "Small dog", "Dog 10-25kg"' },
  { field: 'isOoh', label: 'Out-of-hours row (Y/N)', group: 'Price' },
  ...PRICE_BANDS.map((b) => ({ field: `price_${b.key}` as CsvField, label: `Price — ${b.label}`, group: 'Species/weight prices' as const })),
  { field: 'oohPrice', label: 'Out-of-hours price', group: 'Out-of-hours' },
  ...PRICE_BANDS.map((b) => ({ field: `ooh_${b.key}` as CsvField, label: `OOH price — ${b.label}`, group: 'Out-of-hours' as const })),
  { field: 'durationMinutes', label: 'Standard duration (minutes)', group: 'Required information' },
  { field: 'additionalAnimalPrice', label: 'Additional animal charge (certificate)', group: 'Required information' },
  { field: 'infoUrl', label: 'Pet care plan info link', group: 'Required information' },
  { field: 'thirdPartyName', label: 'Third-party provider name', group: 'Required information' },
  { field: 'thirdPartyUrl', label: 'Third-party provider link', group: 'Required information' },
  ...SURGICAL_COMPONENT_KEYS.map((k) => ({ field: `comp_${k}` as CsvField, label: k.replace(/_/g, ' ').toLowerCase(), group: 'Art 7(2)(e) components' as const })),
];

/** Our own export format (round-trips through import with the "generic" preset). */
export const GENERIC_HEADERS: Partial<Record<CsvField, string>> = {
  code: 'code',
  name: 'service',
  variant: 'variant',
  standardOption: 'standard_option',
  status: 'status',
  price: 'price',
  ...Object.fromEntries(PRICE_BAND_KEYS.map((b) => [`price_${b}`, `price_${BAND_EXPORT[b]}`])),
  oohPrice: 'ooh_price',
  ...Object.fromEntries(PRICE_BAND_KEYS.map((b) => [`ooh_${b}`, `ooh_price_${BAND_EXPORT[b]}`])),
  durationMinutes: 'duration_minutes',
  additionalAnimalPrice: 'additional_animal_price',
  infoUrl: 'info_url',
  thirdPartyName: 'third_party_name',
  thirdPartyUrl: 'third_party_url',
  ...Object.fromEntries(SURGICAL_COMPONENT_KEYS.map((k) => [`comp_${k}`, COMPONENT_EXPORT_HEADERS[k]])),
};

export interface CsvPreset {
  id: string;
  label: string;
  /** Candidate header names per field, most likely first. Matched case/punctuation-insensitively. */
  headers: Partial<Record<CsvField, string[]>>;
  note: string;
}

const COMMON: Partial<Record<CsvField, string[]>> = {
  code: ['code', 'item code', 'product code', 'service code', 'stock code', 'sku', 'item id', 'plu', 'id'],
  name: ['service', 'name', 'description', 'item description', 'item name', 'product name', 'product description', 'item'],
  price: ['price', 'price inc vat', 'price (inc vat)', 'price incl vat', 'price incl. vat', 'gross price', 'sell price inc vat', 'retail price inc vat', 'unit price inc vat', 'price inc', 'total inc vat'],
  priceExVat: ['price ex vat', 'price (ex vat)', 'price excl vat', 'price excl. vat', 'net price', 'sell price ex vat', 'sell price', 'unit price', 'retail price'],
  vatRate: ['vat rate', 'vat %', 'vat', 'tax rate', 'vat percent'],
  band: ['band', 'species', 'weight band', 'size', 'species/weight'],
  variant: ['variant', 'option'],
  status: ['status', 'offered'],
};

/**
 * PMS presets are BEST-EFFORT ASSUMPTIONS about typical export headers — we have not validated
 * them against real exports from each vendor. Always review the guessed mapping before importing.
 */
export const CSV_PRESETS: readonly CsvPreset[] = [
  {
    id: 'generic',
    label: 'Generic / CMA Kit export',
    headers: Object.fromEntries(Object.entries(GENERIC_HEADERS).map(([k, v]) => [k, [v!, ...(COMMON[k as CsvField] ?? [])]])),
    note: 'Our own export format; also matches common header names.',
  },
  {
    id: 'rxworks',
    label: 'RxWorks (assumed)',
    headers: { code: ['item code', 'code', 'stock code'], name: ['description', 'item description'], price: ['sell price inc', 'sell price inc vat', 'price inc gst', 'price inc tax'], priceExVat: ['sell price', 'sell price ex', 'price ex tax'], vatRate: ['tax rate', 'gst rate', 'vat rate'] },
    note: 'Assumed RxWorks item list export headers (Item Code / Description / Sell Price Inc).',
  },
  {
    id: 'teleos',
    label: 'Teleos (assumed)',
    headers: { code: ['product code', 'code'], name: ['product description', 'description', 'product name'], price: ['price inc vat', 'retail price inc vat', 'selling price inc vat'], priceExVat: ['price ex vat', 'retail price', 'selling price'], vatRate: ['vat rate', 'vat %'] },
    note: 'Assumed Teleos product/price list export headers.',
  },
  {
    id: 'vetit',
    label: 'VetIT (assumed)',
    headers: { code: ['item id', 'item code', 'code'], name: ['item name', 'description'], price: ['gross price', 'price (inc vat)', 'price inc vat'], priceExVat: ['net price', 'price (ex vat)'], vatRate: ['vat %', 'vat rate'] },
    note: 'Assumed VetIT price list export headers.',
  },
  {
    id: 'provet',
    label: 'Provet Cloud (assumed)',
    headers: { code: ['code', 'item code', 'item number'], name: ['name', 'item name', 'description'], price: ['price incl. vat', 'price (incl. vat)', 'gross price', 'price with vat'], priceExVat: ['price excl. vat', 'price (excl. vat)', 'net price', 'price'], vatRate: ['vat %', 'vat rate', 'vat'] },
    note: 'Assumed Provet Cloud item list export headers.',
  },
];

export const MAPPING_PRESETS: Record<string, CsvPreset> = Object.fromEntries(CSV_PRESETS.map((p) => [p.id, p]));

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9%]/g, '');

/** Guess a column mapping from the file's header row using a preset (falls back to common names). */
export function guessMapping(headers: string[], presetId = 'generic'): CsvColumnMapping {
  const preset = MAPPING_PRESETS[presetId] ?? MAPPING_PRESETS.generic;
  const byNorm = new Map(headers.map((h) => [norm(h), h]));
  const used = new Set<string>();
  const out: CsvColumnMapping = {};
  const fields = new Set<CsvField>([...(Object.keys(preset.headers) as CsvField[]), ...(Object.keys(COMMON) as CsvField[])]);
  // Inc-VAT price first so "price" isn't stolen by the ex-VAT candidates.
  const order = ['code', 'name', 'price', ...[...fields].filter((f) => !['code', 'name', 'price'].includes(f))] as CsvField[];
  for (const f of order) {
    const candidates = [...(preset.headers[f] ?? []), ...(COMMON[f] ?? [])];
    for (const c of candidates) {
      const h = byNorm.get(norm(c));
      if (h && !used.has(h)) {
        out[f] = h;
        used.add(h);
        break;
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Row parsing
// ---------------------------------------------------------------------------------------------

export function parseBand(raw: string): PriceBand | 'ALL' | null {
  const s = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!s || /^(all|any|all pets|n\/a)$/.test(s)) return 'ALL';
  if (/\bcat|feline/.test(s)) return 'CAT';
  const direct = PRICE_BAND_KEYS.find((k) => k.toLowerCase() === s.replace(/[ -]/g, '_'));
  if (direct) return direct;
  if (/giant|60\s*kg\s*(\+|and over|or over|plus)|>=?\s*60|60\+/.test(s)) return 'DOG_GIANT';
  if (/extra[- ]?large|\bxl\b|40\s*(-|to|–)\s*<?\s*60/.test(s)) return 'DOG_XL';
  if (/large|25\s*(-|to|–)\s*<?\s*40/.test(s)) return 'DOG_LARGE';
  if (/medium|10\s*(-|to|–)\s*<?\s*25/.test(s)) return 'DOG_MEDIUM';
  if (/small|<\s*10|under 10|up to 10|0\s*(-|to|–)\s*<?\s*10/.test(s)) return 'DOG_SMALL';
  return null;
}

function parseBool(raw: string): boolean | null {
  const s = raw.trim().toLowerCase();
  if (s === '') return null;
  if (['y', 'yes', 'true', '1', 'x', '✓', '✔', 'included'].includes(s)) return true;
  if (['n', 'no', 'false', '0', 'not included', '-'].includes(s)) return false;
  return null;
}

function parseStatus(raw: string): ItemStatus | null {
  const s = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (['OFFERED', 'YES', 'Y', 'TRUE'].includes(s)) return 'OFFERED';
  if (['NOT_OFFERED', 'NO', 'N', 'FALSE', 'NONE'].includes(s)) return 'NOT_OFFERED';
  if (['REFERRED', 'REFERRAL', 'THIRD_PARTY'].includes(s)) return 'REFERRED';
  return null;
}

const nameKey = (s: string) => s.toLowerCase().replace(/\*/g, '').replace(/[^a-z0-9]/g, '');
const NAME_INDEX = new Map(SCHEDULE_SERVICES.map((s) => [nameKey(s.name), s.code]));

/** Resolve a row to a Schedule 1 code: exact code → user code map → exact Schedule name. */
export function resolveScheduleCode(code: string | undefined, name: string | undefined, codeMap: Record<string, string> = {}): string | null {
  const c = (code ?? '').trim();
  if (c) {
    const up = c.toUpperCase().replace(/[\s-]+/g, '_');
    if (getScheduleService(up)) return up;
    if (codeMap[c] && getScheduleService(codeMap[c])) return codeMap[c];
  }
  const n = (name ?? '').trim();
  if (n) {
    if (codeMap[n] && getScheduleService(codeMap[n])) return codeMap[n];
    const byName = NAME_INDEX.get(nameKey(n));
    if (byName) return byName;
  }
  return null;
}

export interface CsvImportError {
  /** 1-based line number in the source file (header = line 1). 0 = whole file. */
  line: number;
  message: string;
}

export interface UnmatchedRow {
  line: number;
  code: string;
  name: string;
}

/** A parsed import row: only fields present in the mapped columns are set (partial patch). */
export interface ImportPatch {
  code: string;
  variant: string;
  lines: number[];
  patch: Partial<PriceListEntry>;
}

export interface CsvParseResult {
  patches: ImportPatch[];
  errors: CsvImportError[];
  warnings: CsvImportError[];
  unmatched: UnmatchedRow[];
  headers: string[];
  rowCount: number;
}

export interface CsvImportOptions {
  mapping: CsvColumnMapping;
  /** PMS item code or name → Schedule 1 code. */
  codeMap?: Record<string, string>;
}

export const MAX_IMPORT_ROWS = 5000;

/** Parse a price CSV into per-entry patches with line-level validation errors. */
export function parsePriceCsv(text: string, opts: CsvImportOptions): CsvParseResult {
  const rows = parseCsv(text);
  const errors: CsvImportError[] = [];
  const warnings: CsvImportError[] = [];
  const unmatched: UnmatchedRow[] = [];
  const result = (patches: ImportPatch[] = []): CsvParseResult => ({ patches, errors, warnings, unmatched, headers: rows[0] ?? [], rowCount: Math.max(rows.length - 1, 0) });
  if (rows.length === 0) {
    errors.push({ line: 0, message: 'Empty file' });
    return result();
  }
  if (rows.length - 1 > MAX_IMPORT_ROWS) {
    errors.push({ line: 0, message: `Too many rows (max ${MAX_IMPORT_ROWS})` });
    return result();
  }
  const header = rows[0].map((h) => h.trim());
  const col = new Map<CsvField, number>();
  for (const [field, h] of Object.entries(opts.mapping) as [CsvField, string | undefined][]) {
    if (!h) continue;
    const i = header.findIndex((x) => x.toLowerCase() === h.trim().toLowerCase());
    if (i === -1) errors.push({ line: 1, message: `Mapped column "${h}" (for ${field}) not found in the file` });
    else col.set(field, i);
  }
  if (!col.has('code') && !col.has('name')) errors.push({ line: 1, message: 'Map at least a service code or service name column' });
  const hasPriceCol = col.has('price') || col.has('priceExVat') || PRICE_BAND_KEYS.some((b) => col.has(`price_${b}`));
  if (!hasPriceCol && !col.has('status')) errors.push({ line: 1, message: 'Map a price column (inc. or ex. VAT) or a status column' });
  if (errors.length) return result();

  const byKey = new Map<string, ImportPatch>();
  const seenCells = new Set<string>();

  rows.slice(1).forEach((row, n) => {
    const line = n + 2;
    const get = (f: CsvField) => (col.has(f) ? (row[col.get(f)!] ?? '').trim() : undefined);
    const rawCode = get('code');
    const rawName = get('name');
    if (!rawCode && !rawName) return warnings.push({ line, message: 'Blank code and name — row skipped' });
    const code = resolveScheduleCode(rawCode, rawName, opts.codeMap);
    if (!code) {
      unmatched.push({ line, code: rawCode ?? '', name: rawName ?? '' });
      errors.push({ line, message: `Unknown service code "${rawCode || rawName}" — not a Schedule 1 item. Map it to a Schedule item or remove the row.` });
      return;
    }
    const variant = (get('variant') ?? '').slice(0, 80);
    const key = `${code}|${variant.toLowerCase()}`;
    const entry = byKey.get(key) ?? { code, variant, lines: [], patch: {} };
    entry.lines.push(line);
    const p = entry.patch;
    const rowErr = (message: string) => errors.push({ line, message });

    const price = (f: CsvField): number | null | undefined => {
      const raw = get(f);
      if (raw === undefined || raw === '') return undefined;
      const v = parsePriceToPence(raw);
      if (v === null || v < 0) return rowErr(`Invalid price "${raw}" in ${opts.mapping[f]}`), undefined;
      return v;
    };

    // Main price (inc. VAT preferred; else ex. VAT + rate).
    let main = price('price');
    if (main === undefined && col.has('priceExVat')) {
      const net = price('priceExVat');
      if (net !== undefined && net !== null) {
        const rateRaw = get('vatRate');
        const rate = rateRaw ? Number(rateRaw.replace('%', '')) : 20;
        if (!Number.isFinite(rate) || rate < 0 || rate > 100) rowErr(`Invalid VAT rate "${rateRaw}"`);
        else main = grossFromNet(net, rate);
      }
    }
    const isOoh = col.has('isOoh') ? parseBool(get('isOoh') ?? '') === true : false;
    const bandRaw = get('band');
    let band: PriceBand | 'ALL' = 'ALL';
    if (bandRaw !== undefined) {
      const b = parseBand(bandRaw);
      if (b === null) rowErr(`Unrecognised species/weight band "${bandRaw}" (use Cat, Small/Medium/Large/Extra-large/Giant dog)`);
      else band = b;
    }
    if (main !== undefined && main !== null) {
      const cellKey = `${key}|${band}|${isOoh}`;
      if (seenCells.has(cellKey)) rowErr(`Duplicate row for ${code}${variant ? ` (${variant})` : ''}${band !== 'ALL' ? ` [${band}]` : ''}${isOoh ? ' OOH' : ''}`);
      seenCells.add(cellKey);
      if (band === 'ALL') {
        if (isOoh) p.oohPricePence = main;
        else p.pricePence = main;
      } else if (isOoh) p.oohBandPrices = { ...(p.oohBandPrices ?? {}), [band]: main };
      else p.bandPrices = { ...(p.bandPrices ?? {}), [band]: main };
    } else if (byKey.has(key) && PRICE_BAND_KEYS.some((b) => get(`price_${b}`))) {
      rowErr(`Duplicate row for ${code}${variant ? ` (${variant})` : ''}`);
    }

    // Wide band columns.
    for (const b of PRICE_BAND_KEYS) {
      const v = price(`price_${b}`);
      if (v !== undefined && v !== null) p.bandPrices = { ...(p.bandPrices ?? {}), [b]: v };
      const o = price(`ooh_${b}`);
      if (o !== undefined && o !== null) p.oohBandPrices = { ...(p.oohBandPrices ?? {}), [b]: o };
    }
    const ooh = price('oohPrice');
    if (ooh !== undefined) p.oohPricePence = ooh;

    const statusRaw = get('status');
    if (statusRaw) {
      const s = parseStatus(statusRaw);
      if (!s) rowErr(`Invalid status "${statusRaw}" (OFFERED, NOT_OFFERED or REFERRED)`);
      else p.status = s;
    }
    const std = get('standardOption');
    if (std) {
      const b = parseBool(std);
      if (b === null) rowErr(`Invalid standard option "${std}" (Y/N)`);
      else p.isStandardOption = b;
    }
    const dur = get('durationMinutes');
    if (dur) {
      const d = Number(dur.replace(/\s*(mins?|minutes)$/i, ''));
      if (!Number.isInteger(d) || d < 1 || d > 600) rowErr(`Invalid duration "${dur}"`);
      else p.durationMinutes = d;
    }
    const extra = price('additionalAnimalPrice');
    if (extra !== undefined) p.additionalAnimalPricePence = extra;
    for (const [f, k] of [['infoUrl', 'infoUrl'], ['thirdPartyUrl', 'thirdPartyUrl']] as const) {
      const u = get(f);
      if (u) {
        if (!isHttpUrl(u)) rowErr(`Invalid URL "${u}" in ${opts.mapping[f]}`);
        else p[k] = u;
      }
    }
    const tp = get('thirdPartyName');
    if (tp) p.thirdPartyName = tp.slice(0, 200);
    const comps: ComponentFlags = { ...(p.components ?? {}) };
    let anyComp = false;
    for (const k of SURGICAL_COMPONENT_KEYS) {
      const raw = get(`comp_${k}`);
      if (raw === undefined || raw === '') continue;
      const b = parseBool(raw);
      if (b === null) rowErr(`Invalid checkbox value "${raw}" for ${k} (Y/N)`);
      else {
        comps[k] = b;
        anyComp = true;
      }
    }
    if (anyComp) p.components = comps;
    byKey.set(key, entry);
  });

  // Derive pricing mode / default status from what was supplied.
  for (const e of byKey.values()) {
    const p = e.patch;
    const hasBands = !!p.bandPrices && Object.keys(p.bandPrices).length > 0;
    if (hasBands) p.pricingMode = 'BY_SPECIES_WEIGHT';
    else if (p.pricePence !== undefined) p.pricingMode = 'SINGLE';
    if (hasBands && p.pricePence !== undefined) warnings.push({ line: e.lines[0], message: `${e.code}: both a single price and species/weight prices given — using species/weight prices` });
    if (p.status === undefined && (p.pricePence != null || hasBands)) p.status = 'OFFERED';
  }
  return result([...byKey.values()]);
}

// ---------------------------------------------------------------------------------------------
// Diff preview (dry run) and export
// ---------------------------------------------------------------------------------------------

export type DiffStatus = 'added' | 'changed' | 'unchanged' | 'removed';

export interface PriceDiffRow {
  status: DiffStatus;
  code: string;
  variant: string;
  before: PriceListEntry | null;
  after: PriceListEntry | null;
  changes: FieldChange[];
  lines: number[];
}

export interface PriceDiff {
  rows: PriceDiffRow[];
  counts: Record<DiffStatus, number>;
}

export const PRICE_COMPARE_FIELDS: readonly (keyof PriceListEntry)[] = [
  'isStandardOption', 'status', 'pricingMode', 'pricePence', 'bandPrices', 'oohPricePence', 'oohBandPrices', 'durationMinutes',
  'additionalAnimalPricePence', 'infoUrl', 'components', 'thirdPartyName', 'thirdPartyUrl',
];

const keyOf = (e: { code: string; variant: string }) => `${e.code}|${e.variant.toLowerCase()}`;

/** Clear the prices that don't belong to the entry's pricing mode, so diffs reflect what's displayed. */
export function normaliseEntry(e: PriceListEntry): PriceListEntry {
  const out = { ...e, bandPrices: { ...e.bandPrices }, oohBandPrices: { ...e.oohBandPrices }, components: { ...e.components } };
  if (out.pricingMode === 'SINGLE') {
    out.bandPrices = {};
    out.oohBandPrices = {};
  } else {
    out.pricePence = null;
    out.oohPricePence = null;
  }
  return out;
}

/**
 * Plan an import: apply each patch on top of the current entry (or a blank one) and classify rows.
 * With `removeMissing`, current entries not in the file become "removed" (base items are set to
 * NOT_OFFERED; variants are deleted).
 */
export function diffPriceImport(current: PriceListEntry[], patches: ImportPatch[], opts: { removeMissing?: boolean } = {}): PriceDiff {
  const cur = new Map(current.map((e) => [keyOf(e), e]));
  const rows: PriceDiffRow[] = [];
  const touched = new Set<string>();
  for (const p of patches) {
    const k = keyOf(p);
    touched.add(k);
    const before = cur.get(k) ?? null;
    const base = before ?? blankEntry(p.code, 0, p.variant);
    const after = normaliseEntry({ ...base, ...p.patch, code: p.code, variant: before?.variant ?? p.variant });
    const changes = before ? diffObjects(normaliseEntry(before) as never, after as never, PRICE_COMPARE_FIELDS as string[]) : diffObjects(null, after as never, PRICE_COMPARE_FIELDS as string[]);
    rows.push({ status: before ? (changes.length ? 'changed' : 'unchanged') : 'added', code: p.code, variant: after.variant, before, after, changes, lines: p.lines });
  }
  for (const [k, before] of cur) {
    if (touched.has(k)) continue;
    if (!opts.removeMissing) {
      rows.push({ status: 'unchanged', code: before.code, variant: before.variant, before, after: before, changes: [], lines: [] });
      continue;
    }
    if (before.variant === '') {
      const after = normaliseEntry({ ...blankEntry(before.code, before.sortOrder ?? 0), status: 'NOT_OFFERED' });
      const changes = diffObjects(normaliseEntry(before) as never, after as never, PRICE_COMPARE_FIELDS as string[]);
      rows.push({ status: changes.length ? 'removed' : 'unchanged', code: before.code, variant: '', before, after, changes, lines: [] });
    } else rows.push({ status: 'removed', code: before.code, variant: before.variant, before, after: null, changes: [], lines: [] });
  }
  const sorted = sortEntries(rows);
  const counts: Record<DiffStatus, number> = { added: 0, changed: 0, unchanged: 0, removed: 0 };
  for (const r of sorted) counts[r.status]++;
  return { rows: sorted, counts };
}

/** Export the price list in the generic format (round-trips with the "generic" preset). */
export function exportPriceCsv(entries: PriceListEntry[]): string {
  const fields = Object.keys(GENERIC_HEADERS) as CsvField[];
  const header = fields.map((f) => GENERIC_HEADERS[f]!);
  const yn = (b: boolean | undefined) => (b === undefined ? '' : b ? 'Y' : 'N');
  const rows = sortEntries(entries).map((raw) => {
    const e = normaliseEntry(raw);
    const svc = getScheduleService(e.code);
    const v: Record<string, string | number> = {
      code: e.code,
      name: svc?.name ?? e.code,
      variant: e.variant,
      standardOption: yn(e.isStandardOption),
      status: e.status,
      price: penceToDecimal(e.pricePence),
      oohPrice: penceToDecimal(e.oohPricePence),
      durationMinutes: e.durationMinutes ?? '',
      additionalAnimalPrice: penceToDecimal(e.additionalAnimalPricePence),
      infoUrl: e.infoUrl ?? '',
      thirdPartyName: e.thirdPartyName ?? '',
      thirdPartyUrl: e.thirdPartyUrl ?? '',
    };
    for (const b of PRICE_BAND_KEYS) {
      v[`price_${b}`] = penceToDecimal((e.bandPrices as BandPrices)[b]);
      v[`ooh_${b}`] = penceToDecimal((e.oohBandPrices as BandPrices)[b]);
    }
    for (const k of SURGICAL_COMPONENT_KEYS) v[`comp_${k}`] = yn(e.components[k]);
    return fields.map((f) => v[f] ?? '');
  });
  return toCsv([header, ...rows]);
}

/** The mapping that reads our own export format. */
export function genericMapping(): CsvColumnMapping {
  return { ...GENERIC_HEADERS };
}
