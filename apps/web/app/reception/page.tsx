'use client';
import { API_URL } from '@/lib/api';
import { usePracticeId } from '@/lib/usePracticeData';
import { NoPractice } from '../NoPractice';

export default function ReceptionPage() {
  const practiceId = usePracticeId();
  if (!practiceId) return <NoPractice />;
  return (
    <>
      <h1>Printable reception price list</h1>
      <p>Generated from the same data as your website, so the printed list never drifts from what&apos;s online.</p>
      <p><a href={`${API_URL}/api/practices/${practiceId}/reception.pdf`} target="_blank" rel="noreferrer">Open PDF</a></p>
    </>
  );
}
