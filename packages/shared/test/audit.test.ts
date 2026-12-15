import { describe, expect, it } from 'vitest';
import { auditLogToCsvRows, diffObjects, parseCsv, stableStringify, toCsv } from '../src';

describe('audit diff', () => {
  it('reports only changed fields and ignores key order / null vs undefined', () => {
    expect(diffObjects({ a: 1, b: { x: 1, y: 2 }, c: null }, { a: 2, b: { y: 2, x: 1 }, c: undefined })).toEqual([{ field: 'a', from: 1, to: 2 }]);
  });
  it('treats creation as all fields changed from null', () => {
    expect(diffObjects(null, { a: 1, b: null })).toEqual([{ field: 'a', from: null, to: 1 }]);
  });
  it('never records secrets', () => {
    expect(diffObjects({ passwordHash: 'a' }, { passwordHash: 'b', tokenHash: 'x' })).toEqual([]);
  });
  it('restricts to the given fields', () => {
    expect(diffObjects({ a: 1, b: 1 }, { a: 2, b: 2 }, ['b'])).toEqual([{ field: 'b', from: 1, to: 2 }]);
  });
  it('compares arrays and objects structurally', () => {
    expect(diffObjects({ l: [1, 2] }, { l: [1, 2] })).toEqual([]);
    expect(diffObjects({ l: [1, 2] }, { l: [2, 1] })).toHaveLength(1);
    expect(stableStringify({ b: 1, a: [2] })).toBe('{"a":[2],"b":1}');
  });
});

describe('change log CSV', () => {
  it('writes one row per changed field with before/after', () => {
    const rows = auditLogToCsvRows([{ id: '1', createdAt: new Date('2027-01-01T00:00:00Z'), practiceId: 'p', practiceName: 'P', entityType: 'PriceItem', entityId: 'e', entityLabel: 'First consultation', action: 'update', source: 'ui', actorEmail: 'a@b.c', changes: [{ field: 'pricePence', from: 4800, to: 5000 }] }]);
    const parsed = parseCsv(toCsv(rows));
    expect(parsed[0]).toContain('before');
    expect(parsed[1]).toEqual(['2027-01-01T00:00:00.000Z', 'P', 'PriceItem', 'e', 'First consultation', 'update', 'ui', 'a@b.c', 'pricePence', '4800', '5000']);
  });
});
