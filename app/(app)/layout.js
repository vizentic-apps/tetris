import Nav from '@/components/Nav';
import { requireUser } from '@/lib/auth';
import { logoutAction } from '@/app/actions';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }) {
  const user = await requireUser();
  return (
    <div className="shell">
      <a href="#main" className="skip">Skip to content</a>
      <aside className="side">
        <div className="brand">Cyber<span>Last</span></div>
        <Nav />
        <div className="foot">
          Signed in as <strong>{user.username}</strong>
          <form action={logoutAction}><button type="submit">Sign out</button></form>
        </div>
      </aside>
      <main id="main">{children}</main>
    </div>
  );
}
