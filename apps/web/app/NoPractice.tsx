import Link from 'next/link';

export function NoPractice() {
  return (
    <p className="notice">
      No practice selected. Pick one on the <Link href="/">dashboard</Link> (run <code>npm run db:seed</code> to create a demo practice).
    </p>
  );
}
