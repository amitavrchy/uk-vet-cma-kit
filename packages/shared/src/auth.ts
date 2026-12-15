/**
 * Roles, permissions and tenant-scoping rules (pure; enforced by the API on every route).
 *
 * Tenancy: Organisation (the Veterinary Business) → Practices (FOPs, ≤14) → Users.
 * OWNER/ADMIN see every practice in their organisation. PRACTICE_MANAGER/VIEWER see only the
 * practices they are explicitly assigned to.
 */
export const ROLES = ['OWNER', 'ADMIN', 'PRACTICE_MANAGER', 'VIEWER'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  PRACTICE_MANAGER: 'Practice manager',
  VIEWER: 'Staff (view only)',
};

export type Permission =
  | 'practice:read'
  | 'practice:write' // prices, parasiticides, care plans, practice info, CSV import
  | 'practice:create'
  | 'practice:delete'
  | 'org:write' // ownership info
  | 'users:manage'
  | 'billing:manage'
  | 'audit:read';

const MATRIX: Record<Role, readonly Permission[]> = {
  OWNER: ['practice:read', 'practice:write', 'practice:create', 'practice:delete', 'org:write', 'users:manage', 'billing:manage', 'audit:read'],
  ADMIN: ['practice:read', 'practice:write', 'practice:create', 'practice:delete', 'org:write', 'users:manage', 'audit:read'],
  PRACTICE_MANAGER: ['practice:read', 'practice:write', 'audit:read'],
  VIEWER: ['practice:read'],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role]?.includes(permission) ?? false;
}

export function isOrgWideRole(role: Role): boolean {
  return role === 'OWNER' || role === 'ADMIN';
}

export interface AuthSubject {
  userId: string;
  organisationId: string;
  role: Role;
  /** Explicit practice assignments (ignored for org-wide roles). */
  practiceIds: string[];
}

/** Can this user see/act on this practice? The practice must belong to the user's organisation. */
export function canAccessPractice(user: AuthSubject, practice: { id: string; organisationId: string }): boolean {
  if (practice.organisationId !== user.organisationId) return false;
  return isOrgWideRole(user.role) || user.practiceIds.includes(practice.id);
}

/** Practice-id filter for list queries: null = all practices in the org. */
export function practiceScope(user: AuthSubject): string[] | null {
  return isOrgWideRole(user.role) ? null : user.practiceIds;
}

/** Which roles may this user assign when inviting/editing users? (no privilege escalation) */
export function assignableRoles(role: Role): Role[] {
  if (role === 'OWNER') return [...ROLES];
  if (role === 'ADMIN') return ['ADMIN', 'PRACTICE_MANAGER', 'VIEWER'];
  return [];
}

export const PASSWORD_MIN_LENGTH = 10;

export function passwordIssues(pw: unknown, email?: string): string[] {
  if (typeof pw !== 'string') return ['Password is required'];
  const out: string[] = [];
  if (pw.length < PASSWORD_MIN_LENGTH) out.push(`Password must be at least ${PASSWORD_MIN_LENGTH} characters`);
  if (pw.length > 200) out.push('Password must be at most 200 characters');
  if (!/[a-zA-Z]/.test(pw) || !/[^a-zA-Z]/.test(pw)) out.push('Password must contain letters and at least one number or symbol');
  if (email && pw.toLowerCase().includes(email.split('@')[0].toLowerCase()) && email.split('@')[0].length >= 4)
    out.push('Password must not contain your email name');
  return out;
}
