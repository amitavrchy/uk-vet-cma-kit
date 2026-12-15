'use client';
import { useState } from 'react';
import { passwordIssues } from '@cma/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Card, Msg, Page, Text } from '@/components/ui';

export default function AccountPage() {
  const { me } = useAuth();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const issues = next ? passwordIssues(next, me?.email) : [];
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg({});
    try {
      await api('/auth/password', { body: { currentPassword: cur, newPassword: next } });
      setMsg({ ok: 'Password changed. Other devices have been signed out.' });
      setCur('');
      setNext('');
    } catch (err) {
      setMsg({ error: err instanceof Error ? err.message : 'Failed' });
    }
  }
  return (
    <Page title="My account">
      <Card><p>{me?.name} — {me?.email}</p><p className="muted">Role: {me?.role.replace('_', ' ').toLowerCase()} · {me?.organisation.legalName}</p></Card>
      <form className="card" onSubmit={submit}>
        <h2>Change password</h2>
        <Text label="Current password" type="password" value={cur} onChange={setCur} />
        <Text label="New password" type="password" value={next} onChange={setNext} />
        {issues.map((i) => <p key={i} className="error">{i}</p>)}
        <Msg error={msg.error} ok={msg.ok} />
        <button disabled={!cur || !next || issues.length > 0}>Change password</button>
      </form>
    </Page>
  );
}
