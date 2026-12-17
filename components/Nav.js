'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  ['/', 'Dashboard'],
  ['/tenders', 'Tenders'],
  ['/regulations', 'Regulatory library'],
  ['/search', 'Legal text search'],
  ['/coverage', 'Country coverage'],
  ['/remediation', 'Remediation'],
  ['/alerts', 'Regulatory alerts'],
  ['/audit', 'Audit trail'],
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" style={{ display: 'contents' }}>
      {LINKS.map(([href, label]) => {
        const active = href === '/' ? path === '/' : path.startsWith(href);
        return <Link key={href} href={href} aria-current={active ? 'page' : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
