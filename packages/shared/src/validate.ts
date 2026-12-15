/** Small, dependency-free input validators used by the API (and the web for inline hints). */

export class ValidationError extends Error {
  constructor(public issues: string[]) {
    super(issues.join('; '));
  }
}

export function isHttpUrl(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > 2000) return false;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isEmail(v: unknown): v is string {
  return typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

export function normaliseEmail(v: string): string {
  return v.trim().toLowerCase();
}

/** Collects issues while reading typed fields out of an untrusted object. */
export class Reader {
  issues: string[] = [];
  constructor(private src: Record<string, unknown>, private prefix = '') {}

  has(k: string): boolean {
    return this.src[k] !== undefined;
  }

  private err(k: string, msg: string) {
    this.issues.push(`${this.prefix}${k} ${msg}`);
  }

  str(k: string, opts: { required?: boolean; max?: number } = {}): string | null | undefined {
    const v = this.src[k];
    if (v === undefined) {
      if (opts.required) this.err(k, 'is required');
      return undefined;
    }
    if (v === null || v === '') {
      if (opts.required) this.err(k, 'is required');
      return null;
    }
    if (typeof v !== 'string') return this.err(k, 'must be a string'), undefined;
    const t = v.trim();
    if (opts.max && t.length > opts.max) return this.err(k, `must be at most ${opts.max} characters`), undefined;
    if (opts.required && !t) return this.err(k, 'is required'), undefined;
    return t || null;
  }

  url(k: string): string | null | undefined {
    const v = this.str(k, { max: 2000 });
    if (v && !isHttpUrl(v)) return this.err(k, 'must be an http(s) URL'), undefined;
    return v;
  }

  email(k: string): string | null | undefined {
    const v = this.str(k, { max: 254 });
    if (v && !isEmail(v)) return this.err(k, 'must be a valid email address'), undefined;
    return v;
  }

  int(k: string, opts: { min?: number; max?: number; required?: boolean } = {}): number | null | undefined {
    const v = this.src[k];
    if (v === undefined) {
      if (opts.required) this.err(k, 'is required');
      return undefined;
    }
    if (v === null || v === '') {
      if (opts.required) this.err(k, 'is required');
      return null;
    }
    if (typeof v !== 'number' || !Number.isInteger(v)) return this.err(k, 'must be an integer'), undefined;
    if (opts.min !== undefined && v < opts.min) return this.err(k, `must be ≥ ${opts.min}`), undefined;
    if (opts.max !== undefined && v > opts.max) return this.err(k, `must be ≤ ${opts.max}`), undefined;
    return v;
  }

  pence(k: string, required = false): number | null | undefined {
    return this.int(k, { min: 0, max: 100_000_000, required });
  }

  bool(k: string): boolean | undefined {
    const v = this.src[k];
    if (v === undefined) return undefined;
    if (typeof v !== 'boolean') return this.err(k, 'must be true/false'), undefined;
    return v;
  }

  oneOf<T extends string>(k: string, values: readonly T[], required = false): T | undefined {
    const v = this.src[k];
    if (v === undefined || v === null) {
      if (required) this.err(k, 'is required');
      return undefined;
    }
    if (typeof v !== 'string' || !values.includes(v as T)) return this.err(k, `must be one of ${values.join(', ')}`), undefined;
    return v as T;
  }

  strArray(k: string, opts: { maxItems?: number; maxLen?: number } = {}): string[] | undefined {
    const v = this.src[k];
    if (v === undefined) return undefined;
    if (v === null) return [];
    if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) return this.err(k, 'must be a list of strings'), undefined;
    const out = (v as string[]).map((s) => s.trim()).filter(Boolean);
    if (opts.maxItems && out.length > opts.maxItems) return this.err(k, `must have at most ${opts.maxItems} items`), undefined;
    if (opts.maxLen && out.some((s) => s.length > opts.maxLen!)) return this.err(k, `items must be at most ${opts.maxLen} characters`), undefined;
    return out;
  }

  raw(k: string): unknown {
    return this.src[k];
  }
}

/** Drop undefined values so partial updates only touch supplied fields. */
export function defined<T extends Record<string, unknown>>(o: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) (out as Record<string, unknown>)[k] = v;
  return out;
}

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** URL-safe practice slug. */
export function isValidSlug(v: unknown): v is string {
  return typeof v === 'string' && /^[a-z0-9](?:[a-z0-9-]{1,62}[a-z0-9])$/.test(v);
}

export function slugify(v: string): string {
  return v
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}
