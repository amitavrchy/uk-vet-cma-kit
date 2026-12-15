'use client';
import { API_URL } from '@/lib/api';
import { usePracticeData } from '@/lib/usePracticeData';
import { NoPractice } from '../NoPractice';

export default function RcvsPage() {
  const { practiceId, data, error } = usePracticeData<unknown>('/rcvs-feed');
  if (!practiceId) return <NoPractice />;
  return (
    <>
      <h1>RCVS Find a Vet feed</h1>
      <p className="notice">Draft format — will be aligned with the RCVS data specification once confirmed.</p>
      <p><a href={`${API_URL}/api/practices/${practiceId}/rcvs-feed`}>Download JSON</a></p>
      {error && <p className="error">{error}</p>}
      {data !== null && <pre>{JSON.stringify(data, null, 2)}</pre>}
    </>
  );
}
