'use client';
import { useState } from 'react';
import { ROLES, ROLE_LABELS, isOrgWideRole, type Role } from '@cma/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { Card, Msg, Page } from '@/components/ui';

interface U { id: string; email: string; name: string; role: Role; isActive: boolean; lastLoginAt: string | null; practiceIds: string[] }
interface Inv { id: string; email: string; role: Role; practiceIds: string[]; expiresAt: string }
interface Resp { users: U[]; invites: Inv[]; assignableRoles: Role[] }

function PracticePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { practices } = useAuth();
  return (
    <span>
      {practices.map((p) => (
        <label key={p.id} className="check"><input type="checkbox" checked={value.includes(p.id)} onChange={(e) => onChange(e.target.checked ? [...value, p.id] : value.filter((x) => x !== p.id))} /> {p.name}</label>
      ))}
    </span>
  );
}

export default function TeamPage() {
  const { me, practices } = useAuth();
  const { data, error, reload } = useLoad<Resp>('/api/users');
  const [inv, setInv] = useState<{ email: string; role: Role; practiceIds: string[] }>({ email: '', role: 'PRACTICE_MANAGER', practiceIds: [] });
  const [link, setLink] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [edit, setEdit] = useState<Record<string, { role: Role; practiceIds: string[] }>>({});
  const roles = data?.assignableRoles ?? [];

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setLink(null);
    try {
      const r = await api<{ acceptUrl: string }>('/api/users/invites', { body: { ...inv, practiceIds: isOrgWideRole(inv.role) ? [] : inv.practiceIds } });
      setLink(r.acceptUrl);
      setInv({ ...inv, email: '' });
      await reload();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed');
    }
  }
  async function patch(id: string, body: object) {
    setMsg(null);
    try {
      await api(`/api/users/${id}`, { method: 'PATCH', body });
      await reload();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed');
    }
  }
  return (
    <Page title="Team & invites">
      <Msg error={error ?? msg} />
      <Card title="Users">
        <table>
          <thead><tr><th>Name</th><th>Role</th><th>Practices</th><th>Status</th><th /></tr></thead>
          <tbody>
            {data?.users.map((u) => {
              const e = edit[u.id];
              const canModify = roles.includes(u.role) && u.id !== me?.id;
              return (
                <tr key={u.id}>
                  <td>{u.name}<div className="muted">{u.email}</div></td>
                  <td>{e ? <select value={e.role} onChange={(ev) => setEdit({ ...edit, [u.id]: { ...e, role: ev.target.value as Role } })}>{roles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select> : ROLE_LABELS[u.role]}</td>
                  <td>{e ? (isOrgWideRole(e.role) ? 'All' : <PracticePicker value={e.practiceIds} onChange={(v) => setEdit({ ...edit, [u.id]: { ...e, practiceIds: v } })} />) : isOrgWideRole(u.role) ? 'All practices' : u.practiceIds.map((id) => practices.find((p) => p.id === id)?.name ?? id).join(', ')}</td>
                  <td>{u.isActive ? 'Active' : 'Deactivated'}</td>
                  <td className="row">
                    {canModify && !e && <button className="secondary" onClick={() => setEdit({ ...edit, [u.id]: { role: u.role, practiceIds: u.practiceIds } })}>Edit</button>}
                    {e && <button onClick={async () => { await patch(u.id, e); setEdit(({ [u.id]: _x, ...rest }) => rest); }}>Save</button>}
                    {canModify && <button className="danger" onClick={() => void patch(u.id, { isActive: !u.isActive })}>{u.isActive ? 'Deactivate' : 'Reactivate'}</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <form className="card" onSubmit={invite}>
        <h2>Invite a user</h2>
        <div className="row">
          <input type="email" placeholder="Email" value={inv.email} onChange={(e) => setInv({ ...inv, email: e.target.value })} />
          <select value={inv.role} onChange={(e) => setInv({ ...inv, role: e.target.value as Role })}>{ROLES.filter((r) => roles.includes(r)).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select>
        </div>
        {!isOrgWideRole(inv.role) && <p>Practices: <PracticePicker value={inv.practiceIds} onChange={(v) => setInv({ ...inv, practiceIds: v })} /></p>}
        <button disabled={!inv.email || (!isOrgWideRole(inv.role) && inv.practiceIds.length === 0)}>Create invite</button>
        {link && <div className="notice" style={{ marginTop: '.8rem' }}><strong>No email provider is configured — send this link to the invitee yourself (shown once, valid 7 days):</strong><pre>{link}</pre><button type="button" className="secondary" onClick={() => void navigator.clipboard?.writeText(link)}>Copy link</button></div>}
      </form>
      <Card title="Pending invites">
        {data?.invites.length === 0 && <p className="muted">None.</p>}
        {data?.invites.map((i) => (
          <div key={i.id} className="row">{i.email} — {ROLE_LABELS[i.role]} <span className="muted">expires {new Date(i.expiresAt).toLocaleDateString('en-GB')}</span>
            <button className="danger" onClick={() => api(`/api/users/invites/${i.id}`, { method: 'DELETE' }).then(reload)}>Revoke</button></div>
        ))}
      </Card>
    </Page>
  );
}
