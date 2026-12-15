import { PriceTable } from '../PriceTable';

export default function PricesPage() {
  return (
    <>
      <h1>Price list — standard services</h1>
      <p>The 36-service standard template. Prices include VAT.</p>
      <PriceTable category="STANDARD" />
    </>
  );
}
