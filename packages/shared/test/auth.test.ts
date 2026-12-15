import { describe, expect, it } from 'vitest';
import { ROLES, assignableRoles, can, canAccessPractice, isOrgWideRole, passwordIssues, practiceScope, type AuthSubject, type Role } from '../src';

const user = (role: Role, practiceIds: string[] = []): AuthSubject => ({ userId: 'u', organisationId: 'org1', role, practiceIds });

describe('roles and permissions', () => {
  it('only owner manages billing; owner/admin manage users and org info', () => {
    expect(can('OWNER', 'billing:manage')).toBe(true);
    expect(can('ADMIN', 'billing:manage')).toBe(false);
    expect(can('ADMIN', 'users:manage')).toBe(true);
    expect(can('PRACTICE_MANAGER', 'users:manage')).toBe(false);
    expect(can('PRACTICE_MANAGER', 'org:write')).toBe(false);
  });
  it('managers can edit practice data; viewers are read-only', () => {
    expect(can('PRACTICE_MANAGER', 'practice:write')).toBe(true);
    expect(can('PRACTICE_MANAGER', 'practice:create')).toBe(false);
    expect(can('VIEWER', 'practice:read')).toBe(true);
    for (const p of ['practice:write', 'practice:create', 'practice:delete', 'org:write', 'users:manage', 'audit:read'] as const) expect(can('VIEWER', p)).toBe(false);
  });
  it('unknown roles have no permissions', () => {
    expect(can('HACKER' as Role, 'practice:read')).toBe(false);
  });
  it('lists roles', () => expect(ROLES).toEqual(['OWNER', 'ADMIN', 'PRACTICE_MANAGER', 'VIEWER']));
});

describe('tenant scoping', () => {
  const p1 = { id: 'p1', organisationId: 'org1' };
  const p2 = { id: 'p2', organisationId: 'org1' };
  const foreign = { id: 'p3', organisationId: 'org2' };
  it('org-wide roles see all practices in their organisation only', () => {
    for (const role of ['OWNER', 'ADMIN'] as const) {
      expect(canAccessPractice(user(role), p1)).toBe(true);
      expect(canAccessPractice(user(role), p2)).toBe(true);
      expect(canAccessPractice(user(role), foreign)).toBe(false);
      expect(practiceScope(user(role))).toBeNull();
      expect(isOrgWideRole(role)).toBe(true);
    }
  });
  it('practice-scoped roles see only assigned practices', () => {
    const m = user('PRACTICE_MANAGER', ['p1']);
    expect(canAccessPractice(m, p1)).toBe(true);
    expect(canAccessPractice(m, p2)).toBe(false);
    expect(practiceScope(m)).toEqual(['p1']);
    expect(practiceScope(user('VIEWER'))).toEqual([]);
  });
  it('a practice-scoped user assigned to a foreign practice id still cannot access it', () => {
    expect(canAccessPractice(user('PRACTICE_MANAGER', ['p3']), foreign)).toBe(false);
  });
  it('prevents privilege escalation when assigning roles', () => {
    expect(assignableRoles('OWNER')).toContain('OWNER');
    expect(assignableRoles('ADMIN')).not.toContain('OWNER');
    expect(assignableRoles('PRACTICE_MANAGER')).toEqual([]);
    expect(assignableRoles('VIEWER')).toEqual([]);
  });
});

describe('password policy', () => {
  it('accepts a decent password', () => expect(passwordIssues('Sturdy-Pass-99', 'a@b.com')).toEqual([]));
  it('rejects short, letters-only, long and email-containing passwords', () => {
    expect(passwordIssues('short1!').length).toBeGreaterThan(0);
    expect(passwordIssues('onlyletterslong').length).toBeGreaterThan(0);
    expect(passwordIssues('x'.repeat(201) + '1').length).toBeGreaterThan(0);
    expect(passwordIssues('olivia-Pass-123', 'olivia@clinic.test').length).toBeGreaterThan(0);
    expect(passwordIssues(undefined)).toEqual(['Password is required']);
  });
});
