import type { Prisma } from '@prisma/client';
import { diffObjects, type AuditAction, type AuditEntityType, type AuditSource, type FieldChange } from '@cma/shared';
import type { AuthContext } from '../lib/auth';

export interface AuditActor {
  organisationId: string;
  userId: string | null;
  actorEmail: string | null;
  source: AuditSource;
}

export function actorFrom(a: AuthContext, source: AuditSource = 'ui'): AuditActor {
  return { organisationId: a.organisationId, userId: a.userId, actorEmail: a.email, source };
}

export interface AuditEntry {
  practiceId: string | null;
  entityType: AuditEntityType;
  entityId: string;
  entityLabel?: string | null;
  action: AuditAction;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  /** Restrict the compared fields. */
  fields?: string[];
}

/**
 * Write an audit row inside the caller's transaction. Returns the changes; no row is written for
 * no-op updates. Convention: every mutation of PriceItem / Parasiticide / CarePlan / Organisation /
 * Practice / User / Invite calls this inside the same prisma.$transaction as the write.
 */
export async function recordAudit(tx: Prisma.TransactionClient, actor: AuditActor, e: AuditEntry): Promise<FieldChange[]> {
  const changes =
    e.action === 'delete'
      ? diffObjects(e.before, Object.fromEntries(Object.keys(e.before ?? {}).map((k) => [k, null])), e.fields)
      : diffObjects(e.before, e.after ?? {}, e.fields);
  if (e.action === 'update' && changes.length === 0) return changes;
  await tx.auditLog.create({
    data: {
      organisationId: actor.organisationId,
      practiceId: e.practiceId,
      userId: actor.userId,
      actorEmail: actor.actorEmail,
      entityType: e.entityType,
      entityId: e.entityId,
      entityLabel: e.entityLabel ?? null,
      action: e.action,
      source: actor.source,
      changes: changes as unknown as Prisma.InputJsonValue,
    },
  });
  return changes;
}
