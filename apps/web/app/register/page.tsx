'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PASSWORD_MIN_LENGTH, passwordIssues } from '@cma/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Msg, Text } from '@/components/ui';

export default function RegisterPage() {
  const [f, setF] = useState({ organisationName: '', name: '', email: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { reload } = useAuth();
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const issues = f.password ? passwordIssues(f.password, f.email) : [];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/auth/register', { body: f });
      await reload();
      router.replace('/practices');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="card" onSubmit={submit}>
      <h1>Create your organisation</h1>
      <p className="muted">You become the Owner. Next you will add your practice(s) — up to 14 per business.</p>
      <Text label="Veterinary business (legal name)" value={f.organisationName} onChange={set('organisationName')} />
      <Text label="Your name" value={f.name} onChange={set('name')} />
      <Text label="Email" type="email" value={f.email} onChange={set('email')} />
      <Text label="Password" type="password" value={f.password} onChange={set('password')} hint={`At least ${PASSWORD_MIN_LENGTH} characters, with a number or symbol.`} />
      {issues.map((i) => <p key={i} className="error">{i}</p>)}
      <Msg error={error} />
      <p><button disabled={busy || !f.organisationName || !f.name || !f.email || issues.length > 0 || !f.password}>Create account</button></p>
      <p className="muted">Already registered? <Link href="/login">Sign in</Link></p>
    </form>
  );
}
