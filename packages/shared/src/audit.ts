/** Field-level diff for the change log / audit trail. */
export interface FieldChange {
  field: string;
  from: unknown;
  to: unknown;
}

const IGNORED = new Set(['updatedAt', 'createdAt']);

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if ((a === null || a === undefined) && (b === null || b === undefined)) return true;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (typeof a === 'object' && typeof b === 'object' && a && b) return JSON.stringify(a) === JSON.stringify(b);
  return false;
}

/**
 * Compute changed fields between two snapshots. Only keys present in `after` are compared
 * (partial updates), unless `fields` restricts the set explicitly.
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

/** Human-readable one-liner for the change log UI / reception printout footer. */
export function describeChanges(entity: string, changes: FieldChange[]): string {
  if (changes.length === 0) return `${entity}: no changes`;
  return `${entity}: ` + changes.map((c) => `${c.field} ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}`).join('; ');
}
