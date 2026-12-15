'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PUBLIC_PATHS, useAuth } from '@/lib/auth';

interface NavItem { href: string; label: string; perm?: 'users:manage' | 'audit:read' | 'billing:manage' }
const NAV: NavItem[] = [
  { href: '/', label: 'Dashboard' },
  { href: '/prices', label: 'Price list (36 services)' },
  { href: '/parasiticides', label: 'Parasiticides' },
  { href: '/care-plans', label: 'Pet care plans' },
  { href: '/practice', label: 'Practice information' },
  { href: '/ownership', label: 'Ownership info' },
  { href: '/import', label: 'CSV import / export' },
  { href: '/website', label: 'Website & widget' },
  { href: '/reception', label: 'Reception PDF' },
  { href: '/rcvs', label: 'RCVS Find a Vet' },
  { href: '/audit', label: 'Change log', perm: 'audit:read' },
  { href: '/practices', label: 'Practices' },
  { href: '/team', label: 'Team & invites', perm: 'users:manage' },
  { href: '/billing', label: 'Billing' },
  { href: '/account', label: 'My account' },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const { me, loading, logout, practices, practiceId, setPracticeId, can } = useAuth();
  const pathname = usePathname();
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (isPublic) return <main className="solo">{children}</main>;
  if (loading || !me) return <main className="solo"><p>Loading…</p></main>;

  return (
    <div className="shell">
      <nav aria-label="Main">
        <strong className="brand">CMA Kit</strong>
        <div className="who">
          <div>{me.name}</div>
          <small>{me.organisation.legalName}</small>
          <small>{me.role.replace('_', ' ').toLowerCase()}</small>
        </div>
        <label className="pick">
          <span>Practice</span>
          <select value={practiceId ?? ''} onChange={(e) => setPracticeId(e.target.value)} disabled={practices.length === 0}>
            {practices.length === 0 && <option value="">No practices</option>}
            {practices.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        {NAV.filter((n) => !n.perm || can(n.perm)).map((n) => (
          <Link key={n.href} href={n.href} className={pathname === n.href ? 'active' : ''}>{n.label}</Link>
        ))}
        <button className="linklike" onClick={() => void logout()}>Sign out</button>
      </nav>
      <main>{children}</main>
    </div>
  );
}
