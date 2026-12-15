import { PriceTable } from '../PriceTable';

export default function ParasiticidesPage() {
  return (
    <>
      <h1>Parasiticide price list</h1>
      <p>Flea, tick and worm treatments. Import from your PMS via CSV with category <code>PARASITICIDE</code>.</p>
      <PriceTable category="PARASITICIDE" />
    </>
  );
}
