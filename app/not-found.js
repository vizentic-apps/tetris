import Link from 'next/link';
export default function NotFound() {
  return <main style={{ padding: 40 }}><h1>Not found</h1><p><Link href="/">Back to the dashboard</Link></p></main>;
}
