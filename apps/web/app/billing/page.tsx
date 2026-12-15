'use client';
import { useState } from 'react';
import { MONTHLY_FEE_PENCE_PER_PRACTICE, SETUP_FEE_PENCE_PER_PRACTICE, formatPence } from '@cma/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { Card, Msg, Page } from '@/components/ui';

interface B { enabled: boolean; configured: boolean; reason: string | null; subscriptionStatus: string; practices: number; quote: { setupPence: number; monthlyPence: number; firstYearPence: number } }

export default function BillingPage() {
  const { can } = useAuth();
  const { data, error } = useLoad<B>('/api/billing');
  const [err, setErr] = useState<string | null>(null);
  async function checkout() {
    setErr(null);
    try {
      const { url } = await api<{ url: string }>('/api/billing/checkout', { method: 'POST', body: {} });
      window.location.href = url;
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    }
  }
  return (
    <Page title="Billing">
      <Msg error={error ?? err} />
      {data && (
        <Card title="Plan">
          <p>{formatPence(SETUP_FEE_PENCE_PER_PRACTICE)} one-off setup + {formatPence(MONTHLY_FEE_PENCE_PER_PRACTICE)} per month, per practice (pricing assumption — see README).</p>
          <p>{data.practices} practice(s): setup <strong>{formatPence(data.quote.setupPence)}</strong>, then <strong>{formatPence(data.quote.monthlyPence)}</strong> per month.</p>
          <p>Subscription status: <strong>{data.subscriptionStatus}</strong></p>
          {!data.enabled || !data.configured ? <p className="notice">{data.reason} No payment is taken.</p> : null}
          <button disabled={!can('billing:manage') || !data.enabled || !data.configured} onClick={() => void checkout()}>Subscribe with Stripe</button>
          {!can('billing:manage') && <p className="muted">Only the owner can manage billing.</p>}
        </Card>
      )}
    </Page>
  );
}
