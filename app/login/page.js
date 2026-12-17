import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { LoginForm } from '@/components/forms';

export const metadata = { title: 'Sign in — CyberLast' };

export default async function Login() {
  if (await currentUser()) redirect('/');
  return (
    <main style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', background: 'var(--navy)' }}>
      <div className="panel" style={{ width: 'min(380px, 92vw)', padding: 28 }}>
        <div className="brand" style={{ color: 'var(--navy)', padding: 0, marginBottom: 4 }}>Cyber<span style={{ color: 'var(--accent)' }}>Last</span></div>
        <p className="sub" style={{ marginBottom: 20 }}>Tender &amp; cyber legal compliance</p>
        <h1 style={{ fontSize: 18, marginBottom: 12 }}>Sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
