import Link from "next/link";
import { AdminNav, IdleGuard } from "@/components/admin/Nav";
import { SESSION, requireAdmin } from "@/lib/server/auth";
import { one } from "@/lib/server/db";
import { signOut } from "../auth-actions";

// The frame around every signed-in admin page. Each page also checks the
// session itself; this layout only draws the navigation.
export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const { admin } = await requireAdmin();
  const counts = await one<{ orders: number; messages: number }>(
    `select (select count(*)::int from orders where status in ('pending', 'paid')) as orders,
            (select count(*)::int from contact_messages where handled_at is null) as messages`,
  );
  return (
    <div className="adm-shell">
      <aside className="adm-side">
        <Link href="/admin" className="adm-side__brand">
          <b>OnDogGo</b>
          <small>Admin</small>
        </Link>
        <AdminNav badges={{ orders: counts?.orders ?? 0, messages: counts?.messages ?? 0 }} />
        <div className="adm-side__me">
          <div>
            <b>{admin.name}</b>
            <span>{admin.email}</span>
          </div>
          <form action={signOut}>
            <button type="submit" className="adm-btn adm-btn--small">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="adm-main" id="main">
        {children}
      </main>
      <IdleGuard minutes={SESSION.idleMinutes} />
    </div>
  );
}
