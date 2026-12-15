import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'CMA Compliance Kit — Admin',
  description: 'Price lists, ownership info and RCVS Find a Vet data for UK independent vet practices.',
};

const NAV = [
  ['/', 'Dashboard'],
  ['/prices', 'Price list (36 services)'],
  ['/parasiticides', 'Parasiticides'],
  ['/care-plans', 'Pet care plans'],
  ['/import', 'CSV import / export'],
  ['/ownership', 'Ownership info'],
  ['/website', 'Website & widget'],
  ['/reception', 'Reception PDF'],
  ['/rcvs', 'RCVS Find a Vet feed'],
  ['/audit', 'Change log'],
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <div className="shell">
          <nav>
            <strong>CMA Kit</strong>
            {NAV.map(([href, label]) => (
              <Link key={href} href={href}>{label}</Link>
            ))}
          </nav>
          <main>{children}</main>
        </div>
      </body>
    </html>
  );
}
