import type { Prisma } from '@prisma/client';
import { diffObjects, type FieldChange } from '@cma/shared';

export interface AuditEntry {
  practiceId: string | null;
  entityType: 'PriceItem' | 'Business' | 'Practice' | 'CarePlan';
  entityId: string;
  action: 'create' | 'update' | 'delete' | 'import';
  before: Record<string, unknown> | null;
  after: Record<string, unknown>;
  actor?: string;
  source?: 'ui' | 'csv' | 'api' | 'seed';
}

/**
 * Write an audit row inside the caller's transaction. Returns the computed changes;
 * no row is written for no-op updates.
 */
export async function recordAudit(tx: Prisma.TransactionClient, e: AuditEntry): Promise<FieldChange[]> {
  const changes = diffObjects(e.before, e.after);
  if (e.action === 'update' && changes.length === 0) return changes;
  await tx.auditLog.create({
    data: {
      practiceId: e.practiceId,
      entityType: e.entityType,
      entityId: e.entityId,
      action: e.action,
      changes: changes as unknown as Prisma.InputJsonValue,
      actor: e.actor ?? 'system',
      source: e.source ?? 'api',
    },
  });
  return changes;
}

/** Pick only known, defined keys from a request body (prevents mass-assignment). */
export function pick<T extends Record<string, unknown>>(body: T, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of keys) if (body && body[k] !== undefined) out[k] = body[k];
  return out;
}
