'use client';
import { useState } from 'react';
import { CITATIONS, RCVS_EXPORT_SCHEMA_VERSION } from '@cma/shared';
import { downloadFile } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { Card, Msg, NoPractice, Page } from '@/components/ui';

interface Dl { articles: string; title: string; date: string; daysRemaining: number; provisional?: boolean }

export default function RcvsPage() {
  const { practiceId, practice } = useAuth();
  const { data } = useLoad<{ deadlines: Dl[] }>(practiceId ? `/api/practices/${practiceId}/compliance` : null);
  const [err, setErr] = useState<string | null>(null);
  if (!practiceId) return <NoPractice />;
  const base = `/api/practices/${practiceId}`;
  const a10 = data?.deadlines.find((d) => d.articles === 'Art 10');
  return (
    <Page title="RCVS Find a Vet export" cite={CITATIONS.rcvs}>
      <Card tone="warn">
        <p><strong>Assumed format.</strong> The RCVS "Find a Vet Web Form" specification has not been published. This export (schema {RCVS_EXPORT_SCHEMA_VERSION}) contains every item Article 10 lists, in our best-guess structure, so you can copy it into the form when it opens. See docs/RCVS_FIND_A_VET.md.</p>
        {a10 && <p>Article 10 deadline: <strong>{a10.date}</strong>{a10.provisional ? ' (provisional — the RCVS go-live date is not yet known)' : ''} — {a10.daysRemaining} days.</p>}
      </Card>
      <Card title="Download">
        <p>Basic Information, Practice Information, Price List, Parasiticide Price List, Pet Care Plan Standard Information (with included parasiticides), ownership / Main Entity name, and the public URLs where each is published.</p>
        <div className="row">
          <button onClick={() => downloadFile(`${base}/rcvs.json`, `${practice?.slug}-rcvs.json`).catch((e) => setErr(e.message))}>Download JSON</button>
          <button className="secondary" onClick={() => downloadFile(`${base}/rcvs.csv`, `${practice?.slug}-rcvs.csv`).catch((e) => setErr(e.message))}>Download CSV</button>
        </div>
        <Msg error={err} />
      </Card>
    </Page>
  );
}
