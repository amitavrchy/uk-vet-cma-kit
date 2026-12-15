'use client';
import { CITATIONS } from '@cma/shared';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { Card, Msg, NoPractice, Page } from '@/components/ui';

interface W { urls: Record<string, string>; published: boolean; headSnippet: string; ownershipBannerHtml: string; homepageLinkHtml: string; scriptEmbed: string; iframeEmbed: string }

function Snippet({ title, text, note }: { title: string; text: string; note?: string }) {
  return (
    <Card title={title}>
      {note && <p className="muted">{note}</p>}
      <pre>{text}</pre>
      <button className="secondary" onClick={() => void navigator.clipboard?.writeText(text)}>Copy</button>
    </Card>
  );
}

export default function WebsitePage() {
  const { practiceId } = useAuth();
  const { data, error } = useLoad<W>(practiceId ? `/api/practices/${practiceId}/website` : null);
  if (!practiceId) return <NoPractice />;
  return (
    <Page title="Website, widget and metadata" cite={[CITATIONS.oneClick, CITATIONS.ownershipMetadata, CITATIONS.priceTerms]}>
      <Msg error={error} />
      {data && (
        <>
          {!data.published && <p className="notice">The hosted public pages are not published yet. Tick "Publish" on the Practice information page; until then these URLs return 404.</p>}
          <Card title="Hosted public pages">
            <ul>
              <li>Prices (all sections): <a href={data.urls.priceList} target="_blank" rel="noopener noreferrer">{data.urls.priceList}</a></li>
              <li>Parasiticide prices: <a href={data.urls.parasiticidePriceList} target="_blank" rel="noopener noreferrer">{data.urls.parasiticidePriceList}</a></li>
              <li>Pet care plan prices: <a href={data.urls.petCarePlans} target="_blank" rel="noopener noreferrer">{data.urls.petCarePlans}</a></li>
              <li>Practice information &amp; ownership: <a href={data.urls.practiceInformation} target="_blank" rel="noopener noreferrer">{data.urls.practiceInformation}</a></li>
              <li>JSON: <a href={data.urls.json} target="_blank" rel="noopener noreferrer">{data.urls.json}</a></li>
            </ul>
            <p className="muted">The page titles and descriptions use the words "price"/"prices" (Art 7(4)(b)).</p>
          </Card>
          <Snippet title="1. Homepage link (one click from the homepage)" text={data.homepageLinkHtml} note='Add a clearly visible "Prices" link on your homepage (Art 7(4)(a)).' />
          <Snippet title="2. Ownership banner (top of the homepage)" text={data.ownershipBannerHtml} />
          <Snippet title="3. <head> metadata + schema.org JSON-LD (every page)" text={data.headSnippet} note="Includes the group/Main Entity name in the metadata of all pages (Art 5(4)(b))." />
          <Snippet title="4a. Embed the price list on your own page — script" text={data.scriptEmbed} note="Injects the price list into the page (rendered in a shadow root, so your site styles don't clash)." />
          <Snippet title="4b. Embed — iframe alternative" text={data.iframeEmbed} note="Framing is allowed only from your practice website's domain (set the Website URL under Practice information)." />
        </>
      )}
    </Page>
  );
}
