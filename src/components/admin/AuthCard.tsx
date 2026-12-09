import type { ReactNode } from "react";
import { dbConfigured } from "@/lib/server/db";
import { adminSecretConfigured } from "@/lib/server/crypto";

export function AuthCard({ title, lede, children, foot, wide }: { title: string; lede?: ReactNode; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  return (
    <main className="adm-auth">
      <div className={`adm-auth__card${wide ? " adm-auth__card--wide" : ""}`}>
        <p className="adm-auth__brand">
          OnDogGo <span>Admin</span>
        </p>
        <h1>{title}</h1>
        {lede && <p className="adm-auth__lede">{lede}</p>}
        {children}
        {foot && <div className="adm-auth__foot">{foot}</div>}
      </div>
    </main>
  );
}

/** Shown instead of a sign-in form until the deployment has what admin sign-in needs. */
export function NotReady() {
  const db = dbConfigured();
  const secret = adminSecretConfigured();
  return (
    <AuthCard title="Admin isn't switched on yet" lede="Two things are needed in Vercel before anyone can sign in:">
      <ul className="adm-steps">
        <li>
          {db ? "✓" : "✗"} A database: Vercel → your project → Storage → add <b>Neon</b> (Postgres). It sets DATABASE_URL.
        </li>
        <li>
          {secret ? "✓" : "✗"} <b>ADMIN_SECRET</b> in Settings → Environment Variables: a random value of 32+ characters.
        </li>
      </ul>
      <p className="adm-muted">Then redeploy and open this page again.</p>
    </AuthCard>
  );
}
