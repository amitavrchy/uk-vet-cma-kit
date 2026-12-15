'use client';
import { useState } from 'react';
import { downloadFile } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Card, Msg, NoPractice, Page } from '@/components/ui';

export default function ReceptionPage() {
  const { practiceId, practice } = useAuth();
  const [err, setErr] = useState<string | null>(null);
  if (!practiceId) return <NoPractice />;
  const path = `/api/practices/${practiceId}/reception.pdf`;
  return (
    <Page title="Reception PDF">
      <Card>
        <p>A printable A4 list generated from the same data as the website: price list (with the * component checkboxes), parasiticide prices, pet care plans and ownership. Regenerate it whenever prices change.</p>
        <div className="row">
          <button onClick={() => downloadFile(path, `${practice?.slug ?? 'practice'}-reception-prices.pdf`, true).catch((e) => setErr(e.message))}>Open PDF</button>
          <button className="secondary" onClick={() => downloadFile(path, `${practice?.slug ?? 'practice'}-reception-prices.pdf`).catch((e) => setErr(e.message))}>Download PDF</button>
        </div>
        <Msg error={err} />
      </Card>
    </Page>
  );
}
