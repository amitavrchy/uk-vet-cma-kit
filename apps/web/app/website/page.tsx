'use client';
import { usePracticeData } from '@/lib/usePracticeData';
import { NoPractice } from '../NoPractice';

interface Snippets { headSnippet: string; homepageLink: string; iframe: string; pageUrl: string }

export default function WebsitePage() {
  const { practiceId, data, error } = usePracticeData<Snippets>('/website-snippets');
  if (!practiceId) return <NoPractice />;
  return (
    <>
      <h1>Website &amp; widget</h1>
      {error && <p className="error">{error}</p>}
      {data && (
        <>
          <h2>1. Homepage link (price list ≤ 1 click from homepage)</h2>
          <pre>{data.homepageLink}</pre>
          <p>Public page: <a href={data.pageUrl} target="_blank" rel="noreferrer">{data.pageUrl}</a></p>
          <h2>2. Or embed the price list on your own page</h2>
          <pre>{data.iframe}</pre>
          <h2>3. Ownership metadata — paste into your homepage &lt;head&gt;</h2>
          <pre>{data.headSnippet}</pre>
        </>
      )}
      {/* TODO: WordPress plugin / JS widget, automated "is it linked from the homepage?" checker */}
    </>
  );
}
