import { describe, expect, it } from 'vitest';
import { describeChanges, diffObjects } from '../src/audit';

describe('audit diff', () => {
  it('detects changed fields only', () => {
    const changes = diffObjects({ pricePence: 4500, name: 'Consult', updatedAt: 1 }, { pricePence: 4800, name: 'Consult', updatedAt: 2 });
    expect(changes).toEqual([{ field: 'pricePence', from: 4500, to: 4800 }]);
  });

  it('treats null and undefined as equal and handles creation', () => {
    expect(diffObjects({ a: null }, { a: undefined })).toEqual([]);
    expect(diffObjects(null, { a: 1 })).toEqual([{ field: 'a', from: null, to: 1 }]);
  });

  it('compares arrays/objects structurally', () => {
    expect(diffObjects({ tags: ['a'] }, { tags: ['a'] })).toEqual([]);
    expect(diffObjects({ tags: ['a'] }, { tags: ['a', 'b'] })).toHaveLength(1);
  });

  it('describes changes', () => {
    expect(describeChanges('Price CONSULT', [{ field: 'pricePence', from: 4500, to: 4800 }])).toBe('Price CONSULT: pricePence 4500 → 4800');
  });
});
