import { describe, expect, it } from 'vitest';
import { Reader, formatPence, grossFromNet, isEmail, isHttpUrl, isValidSlug, parsePriceToPence, penceToDecimal, slugify, vatFromGross, MAX_PRACTICES_PER_BUSINESS, parsePractice, parseOwnership } from '../src';

describe('money', () => {
  it('parses prices into integer pence without float error', () => {
    expect(parsePriceToPence('£1,234.50')).toBe(123450);
    expect(parsePriceToPence('12')).toBe(1200);
    expect(parsePriceToPence('0.1')).toBe(10);
    expect(parsePriceToPence('19.99')).toBe(1999);
    expect(parsePriceToPence('abc')).toBeNull();
    expect(parsePriceToPence('1.234')).toBeNull();
    expect(parsePriceToPence('')).toBeNull();
    expect(parsePriceToPence(4.35)).toBe(435);
  });
  it('formats and converts', () => {
    expect(formatPence(123450)).toBe('£1,234.50');
    expect(formatPence(null)).toBe('—');
    expect(penceToDecimal(5)).toBe('0.05');
    expect(vatFromGross(1200)).toBe(200);
    expect(grossFromNet(4000)).toBe(4800);
  });
});

describe('validation helpers', () => {
  it('validates URLs (http/https only), emails and slugs', () => {
    expect(isHttpUrl('https://example.com/a')).toBe(true);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpUrl('ftp://x')).toBe(false);
    expect(isEmail('a@b.co')).toBe(true);
    expect(isEmail('nope')).toBe(false);
    expect(isValidSlug('meadow-vets')).toBe(true);
    expect(isValidSlug('Bad Slug')).toBe(false);
    expect(slugify('Meadow Vets & Co.')).toBe('meadow-vets-co');
  });
  it('Reader collects typed issues', () => {
    const r = new Reader({ n: 'x', u: 'javascript:1', s: 'y'.repeat(300) });
    r.int('n');
    r.url('u');
    r.str('s', { max: 10 });
    expect(r.issues).toHaveLength(3);
  });
  it('enforces the 14-practice rule constant', () => expect(MAX_PRACTICES_PER_BUSINESS).toBe(14));
  it('parsePractice / parseOwnership whitelist and validate', () => {
    const ok = parsePractice({ slug: 'meadow-vets', name: 'M', addressLine1: 'a', town: 't', postcode: 'p', isAdmin: true, organisationId: 'hack' });
    expect(ok.issues).toEqual([]);
    expect(Object.keys(ok.data)).not.toContain('organisationId');
    expect(parsePractice({ name: 'x' }).issues.length).toBeGreaterThan(0);
    expect(parsePractice({ slug: 'Bad Slug' }, true).issues.length).toBeGreaterThan(0);
    expect(parseOwnership({ legalName: '' }).issues.length).toBeGreaterThan(0);
    expect(parseOwnership({ ownershipType: 'MAYBE' }).issues.length).toBeGreaterThan(0);
  });
});
