/** Field-level diff for the change log / audit trail. */
export interface FieldChange {
  field: string;
  from: unknown;
  to: unknown;
}

export const AUDIT_ENTITY_TYPES = [
  'PriceItem', 'Parasiticide', 'CarePlan', 'Organisation', 'Practice', 'User', 'Invite', 'Import', 'Billing',
] as const;
export type AuditEntityType = (typeof AUDIT_ENTITY_TYPES)[number];
export const AUDIT_ACTIONS = ['create', 'update', 'delete', 'import', 'login', 'invite', 'accept', 'password'] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export const AUDIT_SOURCES = ['ui', 'csv', 'api', 'seed', 'system', 'webhook'] as const;
export type AuditSource = (typeof AUDIT_SOURCES)[number];

const IGNORED = new Set(['updatedAt', 'createdAt', 'passwordHash', 'tokenHash']);

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if ((a === null || a === undefined) && (b === null || b === undefined)) return true;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (typeof a === 'object' && typeof b === 'object' && a && b) return stableStringify(a) === stableStringify(b);
  return false;
}

/** JSON.stringify with sorted object keys, so {a,b} equals {b,a}. */
export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    return `{${Object.keys(v as object)
      .sort()
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stableStringify((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}

/**
 * Compute changed fields between two snapshots. Only keys present in `after` are compared
 * (partial updates), unless `fields` restricts the set explicitly. Secrets are never included.
 */
export function diffObjects(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown>,
  fields?: string[],
): FieldChange[] {
  const keys = fields ?? Object.keys(after);
  const changes: FieldChange[] = [];
  for (const k of keys) {
    if (IGNORED.has(k)) continue;
    const from = before ? before[k] : undefined;
    const to = after[k];
    if (!same(from, to)) changes.push({ field: k, from: from ?? null, to: to ?? null });
  }
  return changes;
}

/** Human-readable one-liner for the change log UI. */
export function describeChanges(entity: string, changes: FieldChange[]): string {
  if (changes.length === 0) return `${entity}: no changes`;
  return `${entity}: ` + changes.map((c) => `${c.field} ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}`).join('; ');
}

export interface AuditRow {
  id: string;
  createdAt: string | Date;
  organisationId?: string | null;
  practiceId: string | null;
  practiceName?: string | null;
  entityType: string;
  entityId: string;
  entityLabel?: string | null;
  action: string;
  source: string;
  actorEmail: string | null;
  changes: FieldChange[] | unknown;
}

/** CSV export of the change log (one row per changed field, so before/after are machine-readable). */
export function auditLogToCsvRows(rows: AuditRow[]): (string | number | null)[][] {
  const out: (string | number | null)[][] = [
    ['timestamp', 'practice', 'entity_type', 'entity_id', 'entity', 'action', 'source', 'actor', 'field', 'before', 'after'],
  ];
  const fmt = (v: unknown) => (v === null || v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v));
  for (const r of rows) {
    const ts = typeof r.createdAt === 'string' ? r.createdAt : r.createdAt.toISOString();
    const base = [ts, r.practiceName ?? r.practiceId ?? '', r.entityType, r.entityId, r.entityLabel ?? '', r.action, r.source, r.actorEmail ?? 'system'];
    const changes = Array.isArray(r.changes) ? (r.changes as FieldChange[]) : [];
    if (changes.length === 0) out.push([...base, '', '', '']);
    for (const c of changes) out.push([...base, c.field, fmt(c.from), fmt(c.to)]);
  }
  return out;
}
