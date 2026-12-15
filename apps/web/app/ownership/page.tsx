'use client';
import { useEffect, useState } from 'react';
import { CITATIONS, ownershipStatement, type OwnershipType } from '@cma/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { Card, Msg, Page, ReadOnlyNote, Select, Text } from '@/components/ui';

interface Org { legalName: string; companyNumber: string | null; ownershipType: OwnershipType; mainEntityName: string | null; groupTradingName: string | null; logoUrl: string | null; practiceCount?: number; missing: string[] }

export default function OwnershipPage() {
  const { can, practice } = useAuth();
  const { data, error, reload } = useLoad<Org>('/api/organisation');
  const [f, setF] = useState<Org | null>(null);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  useEffect(() => setF(data), [data]);
  const canEdit = can('org:write');
  if (!f) return <Page title="Ownership information" cite={CITATIONS.ownership}><Msg error={error} /></Page>;
  const set = <K extends keyof Org>(k: K, v: Org[K]) => setF({ ...f, [k]: v });

  async function save() {
    setMsg({});
    try {
      await api('/api/organisation', { method: 'PUT', body: { legalName: f!.legalName, companyNumber: f!.companyNumber, ownershipType: f!.ownershipType, mainEntityName: f!.mainEntityName, groupTradingName: f!.groupTradingName, logoUrl: f!.logoUrl } });
      setMsg({ ok: 'Saved' });
      await reload();
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : 'Failed' });
    }
  }
  const group = f.ownershipType === 'GROUP_OR_NETWORK';
  return (
    <Page title="Ownership information" cite={[CITATIONS.ownership, CITATIONS.ownershipMetadata]}>
      <ReadOnlyNote show={!canEdit} />
      <Card>
        <p className="muted">Applies to every practice in your business. It feeds the public pages, the website snippets (banner and &lt;head&gt; metadata) and the RCVS export.</p>
        <div className="grid">
          <Text label="Legal name of the Veterinary Business" value={f.legalName} onChange={(v) => set('legalName', v)} disabled={!canEdit} />
          <Text label="Companies House number" value={f.companyNumber} onChange={(v) => set('companyNumber', v)} disabled={!canEdit} />
          <Select label="Ownership" value={f.ownershipType} disabled={!canEdit} onChange={(v) => set('ownershipType', v)} options={[['INDEPENDENT', 'Independent (not part of a group or network)'], ['GROUP_OR_NETWORK', 'Part of a group or network']]} />
          {group && <Text label="Main Entity name" value={f.mainEntityName} onChange={(v) => set('mainEntityName', v)} disabled={!canEdit} />}
          {group && <Text label="Group / network trading name (if used)" value={f.groupTradingName} onChange={(v) => set('groupTradingName', v)} disabled={!canEdit} />}
          {group && <Text label="Group / network logo URL (https)" value={f.logoUrl} onChange={(v) => set('logoUrl', v)} disabled={!canEdit} />}
        </div>
        {f.missing.length > 0 && <p className="error">Missing: {f.missing.join('; ')}</p>}
        <p><strong>Public statement:</strong> {ownershipStatement(practice?.name ?? 'Your practice', { ...f, practiceCount: f.practiceCount })}</p>
        <Msg error={msg.error} ok={msg.ok} />
        <button onClick={() => void save()} disabled={!canEdit}>Save</button>
      </Card>
    </Page>
  );
}
