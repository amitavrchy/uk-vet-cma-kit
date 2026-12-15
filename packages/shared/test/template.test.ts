import { describe, expect, it } from 'vitest';
import { STANDARD_SERVICES, buildTemplatePriceItems } from '../src/template';

describe('36-service template', () => {
  it('has exactly 36 services with unique codes', () => {
    expect(STANDARD_SERVICES).toHaveLength(36);
    expect(new Set(STANDARD_SERVICES.map((s) => s.code)).size).toBe(36);
  });

  it('builds unpriced STANDARD items', () => {
    const items = buildTemplatePriceItems();
    expect(items).toHaveLength(36);
    expect(items.every((i) => i.category === 'STANDARD' && i.pricePence === null)).toBe(true);
  });
});
