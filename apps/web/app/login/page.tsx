'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Msg, Text } from '@/components/ui';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { reload } = useAuth();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/auth/login', { body: { email, password } });
      await reload();
      router.replace('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="card" onSubmit={submit}>
      <h1>Sign in</h1>
      <p className="muted">CMA Compliance Kit for UK vet practices.</p>
      <Text label="Email" type="email" value={email} onChange={setEmail} />
      <Text label="Password" type="password" value={password} onChange={setPassword} />
      <Msg error={error} />
      <p><button disabled={busy || !email || !password}>Sign in</button></p>
      <p className="muted">New here? <Link href="/register">Create an organisation</Link>. Invited? Use the link you were sent.</p>
    </form>
  );
}
