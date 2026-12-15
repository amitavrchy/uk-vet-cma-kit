'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Msg, Text } from '@/components/ui';

export default function AcceptInvitePage() {
  const [token, setToken] = useState<string | null>(null);
  const [info, setInfo] = useState<{ email: string; role: string; organisationName: string } | null>(null);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { reload } = useAuth();

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('token');
    setToken(t);
    if (!t) return setError('This invitation link is missing its token.');
    api<{ email: string; role: string; organisationName: string }>(`/auth/invite/${encodeURIComponent(t)}`)
      .then(setInfo)
      .catch((e) => setError(e instanceof Error ? e.message : 'Invalid invitation'));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api(`/auth/invite/${encodeURIComponent(token!)}/accept`, { body: { name, password } });
      await reload();
      router.replace('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not accept the invitation');
    }
  }
  return (
    <form className="card" onSubmit={submit}>
      <h1>Accept invitation</h1>
      {info && <p>Join <strong>{info.organisationName}</strong> as <strong>{info.role.replace('_', ' ').toLowerCase()}</strong> ({info.email}).</p>}
      {info && (
        <>
          <Text label="Your name" value={name} onChange={setName} />
          <Text label="Choose a password" type="password" value={password} onChange={setPassword} hint="At least 10 characters, with a number or symbol." />
          <p><button disabled={!name || !password}>Create account</button></p>
        </>
      )}
      <Msg error={error} />
    </form>
  );
}
