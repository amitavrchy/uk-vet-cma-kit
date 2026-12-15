import { describe, expect, it } from 'vitest';
import { buildHeadSnippet, buildOwnershipBannerHtml, buildOwnershipMetaTags, buildPracticeJsonLd, escapeHtml, ownershipDisplayName, ownershipStatement, safeJsonForScript } from '../src';
import { completeBundle } from './fixtures';

const group = { legalName: 'Local Vets Ltd', ownershipType: 'GROUP_OR_NETWORK' as const, mainEntityName: 'BigGroup plc', groupTradingName: 'BigVets', logoUrl: 'https://x/logo.png' };

describe('ownership JSON-LD and metadata', () => {
  const { practice, ownership } = completeBundle();
  it('describes an independent practice', () => {
    const j = buildPracticeJsonLd(practice, ownership) as Record<string, any>;
    expect(j['@type']).toContain('VeterinaryCare');
    expect(j.name).toBe('Test Vets');
    expect(j.additionalProperty[0].value).toMatch(/Independent/);
    expect(j.parentOrganization).toBeUndefined();
  });
  it('includes the group / Main Entity name for groups (Art 5(4)(b))', () => {
    const j = buildPracticeJsonLd(practice, group, 'https://x/prices') as Record<string, any>;
    expect(j.parentOrganization).toMatchObject({ name: 'BigVets', legalName: 'BigGroup plc' });
    expect(j.hasOfferCatalog.name).toBe('Prices');
    expect(ownershipDisplayName(group)).toBe('BigVets');
    expect(ownershipDisplayName({ ...group, groupTradingName: null })).toBe('BigGroup plc');
    expect(ownershipStatement('Test Vets', group)).toBe('Test Vets is part of BigVets (BigGroup plc).');
    expect(buildOwnershipMetaTags(practice, group).join('\n')).toContain('BigVets');
  });
  it('escapes everything for HTML and script embedding', () => {
    const evil = { ...practice, name: '</script><img src=x onerror=alert(1)>' };
    const head = buildHeadSnippet(evil, ownership);
    expect(head.match(/<\/script>/g)).toHaveLength(1); // only the real closing tag
    expect(head).not.toContain('<img');
    expect(buildOwnershipBannerHtml(evil, group)).not.toContain('<img src=x');
    expect(escapeHtml(`"'<>&`)).toBe('&quot;&#39;&lt;&gt;&amp;');
    const out = safeJsonForScript({ a: `${String.fromCharCode(0x2028)}${String.fromCharCode(0x2029)}<` });
    expect(out).not.toContain(String.fromCharCode(0x2028));
    expect(out).not.toContain(String.fromCharCode(0x2029));
    expect(out).not.toContain('<');
  });
});
