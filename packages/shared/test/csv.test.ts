import { describe, expect, it } from 'vitest';
import {
  CSV_PRESETS, blankEntry, diffPriceImport, exportPriceCsv, genericMapping, guessMapping, parseBand, parseCsv, parsePriceCsv, resolveScheduleCode, toCsv, type PriceListEntry,
} from '../src';
import { completeBundle } from './fixtures';

describe('CSV parsing', () => {
  it('handles quotes, embedded commas/newlines, CRLF and BOM', () => {
    const rows = parseCsv('﻿a,b\r\n"x, y","line1\nline2"\r\n');
    expect(rows).toEqual([['a', 'b'], ['x, y', 'line1\nline2']]);
  });
  it('detects semicolon delimiters', () => {
    expect(parseCsv('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
  });
  it('round-trips through toCsv', () => {
    const rows = [['a', 'b,c'], ['"q"', 'x\ny']];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
  it('neutralises spreadsheet formula injection on export', () => {
    expect(toCsv([['=cmd()', '+1', '@x', '-5']]).split(',').every((c) => !/^[=+@]/.test(c.replace(/^"/, '')))).toBe(true);
  });
});

describe('PMS presets', () => {
  it('offers rxworks, teleos, vetit, provet cloud and generic, documented as best-effort', () => {
    const ids = CSV_PRESETS.map((p) => p.id);
    for (const id of ['generic', 'rxworks', 'teleos', 'vetit', 'provet']) expect(ids.some((x) => x.startsWith(id))).toBe(true);
    expect(CSV_PRESETS.filter((p) => p.id !== 'generic').every((p) => /assum/i.test(p.note))).toBe(true);
  });
  it('guesses a mapping from headers', () => {
    const m = guessMapping(['Item Code', 'Description', 'Price inc VAT', 'Price ex VAT'], 'rxworks');
    expect(m).toMatchObject({ code: 'Item Code', name: 'Description', price: 'Price inc VAT', priceExVat: 'Price ex VAT' });
  });
  it('maps our own export headers', () => {
    const m = guessMapping(['code', 'service', 'status', 'price', 'price_cat'], 'generic');
    expect(m.code).toBe('code');
    expect(m.price).toBe('price');
  });
});

describe('row parsing and validation', () => {
  const mapping = { code: 'code', price: 'price' };
  it('maps Schedule codes and exact Schedule names; prices become pence', () => {
    const r = parsePriceCsv('code,price\nFIRST_CONSULTATION,£52.50\nRepeat consultation,30', { mapping });
    expect(r.errors).toEqual([]);
    expect(r.patches.map((p) => [p.code, p.patch.pricePence, p.patch.status])).toEqual([['FIRST_CONSULTATION', 5250, 'OFFERED'], ['REPEAT_CONSULTATION', 3000, 'OFFERED']]);
  });
  it('reports unknown codes, bad prices, negative prices and duplicates with line numbers', () => {
    const r = parsePriceCsv('code,price\nNOPE,10\nFIRST_CONSULTATION,abc\nREPEAT_CONSULTATION,-5\nNAIL_CLIPPING,10\nNAIL_CLIPPING,12', { mapping });
    const msgs = r.errors.map((e) => `${e.line}:${e.message}`).join('\n');
    expect(msgs).toMatch(/2:.*Unknown service code/);
    expect(msgs).toMatch(/3:.*Invalid price/);
    expect(msgs).toMatch(/4:/);
    expect(msgs).toMatch(/uplicate/);
    expect(r.unmatched[0]).toMatchObject({ line: 2, code: 'NOPE' });
  });
  it('uses a PMS code map and converts ex-VAT prices', () => {
    const r = parsePriceCsv('item,net\nX100,40', { mapping: { code: 'item', priceExVat: 'net' }, codeMap: { X100: 'FIRST_CONSULTATION' } });
    expect(r.errors).toEqual([]);
    expect(r.patches[0].patch.pricePence).toBe(4800);
  });
  it('requires a code or name column and rejects an empty file', () => {
    expect(parsePriceCsv('a,b\n1,2', { mapping: { price: 'a' } }).errors.length).toBeGreaterThan(0);
    expect(parsePriceCsv('', { mapping }).errors.length).toBeGreaterThan(0);
  });
  it('parses band names and resolves codes', () => {
    expect(parseBand('Cat')).toBe('CAT');
    expect(parseBand('Small dog')).toBe('DOG_SMALL');
    expect(parseBand('nonsense')).toBeNull();
    expect(resolveScheduleCode('first_consultation', undefined)).toBe('FIRST_CONSULTATION');
    expect(resolveScheduleCode(undefined, 'Spay (traditional/open)')).toBe('SPAY_OPEN');
    expect(resolveScheduleCode('zzz', 'nothing')).toBeNull();
  });
});

describe('diff preview', () => {
  const current = (): PriceListEntry[] => [
    { ...blankEntry('FIRST_CONSULTATION'), status: 'OFFERED', pricePence: 4800, durationMinutes: 20 },
    { ...blankEntry('REPEAT_CONSULTATION'), status: 'OFFERED', pricePence: 3000 },
    blankEntry('NAIL_CLIPPING'),
    { ...blankEntry('NAIL_CLIPPING', 0, 'Cat'), status: 'OFFERED', pricePence: 900, isStandardOption: false },
  ];
  it('classifies added / changed / unchanged / removed', () => {
    const p = parsePriceCsv('code,price\nFIRST_CONSULTATION,52\nREPEAT_CONSULTATION,30\nMICROCHIPPING,25', { mapping: { code: 'code', price: 'price' } });
    const d = diffPriceImport(current(), p.patches, { removeMissing: false });
    expect(d.counts).toEqual({ added: 1, changed: 1, unchanged: 3, removed: 0 });
    expect(d.rows.find((r) => r.code === 'FIRST_CONSULTATION')!.changes.map((c) => c.field)).toEqual(['pricePence']);
  });
  it('treats missing rows as removed only when asked (variants deleted, base items set to not offered)', () => {
    const p = parsePriceCsv('code,price\nFIRST_CONSULTATION,48', { mapping: { code: 'code', price: 'price' } });
    const d = diffPriceImport(current(), p.patches, { removeMissing: true });
    expect(d.counts.removed).toBe(2); // repeat consultation + the Cat variant (nail clipping base is already not offered)
    expect(d.rows.find((r) => r.variant === 'Cat')!.after).toBeNull();
    expect(d.rows.find((r) => r.code === 'REPEAT_CONSULTATION')!.after!.status).toBe('NOT_OFFERED');
  });
  it('a re-import of an export is a no-op (round trip)', () => {
    const b = completeBundle();
    const csv = exportPriceCsv(b.prices);
    const parsed = parsePriceCsv(csv, { mapping: genericMapping() });
    expect(parsed.errors).toEqual([]);
    const d = diffPriceImport(b.prices, parsed.patches);
    expect(d.counts.changed + d.counts.added + d.counts.removed).toBe(0);
  });
});
