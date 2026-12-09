import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard, NotReady } from "@/components/admin/AuthCard";
import { SignInForm } from "@/components/admin/AuthForms";
import { adminReady, readSession, safeNext } from "@/lib/server/auth";
import { one } from "@/lib/server/db";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  if (!adminReady()) return <NotReady />;
  const sp = await searchParams;
  const session = await readSession();
  if (session?.stage === "full") redirect("/admin");
  const anyAdmin = await one("select 1 from admins limit 1");

  const notice =
    sp["signed-out"] !== undefined
      ? "You're signed out."
      : sp.expired !== undefined
        ? "Your session ended. Please sign in again."
        : null;

  return (
    <AuthCard
      title="Sign in"
      lede="For OnDogGo shop admins. You'll need your authenticator app."
      foot={
        anyAdmin ? (
          <>Forgot your password? Ask another admin to reset your access, or contact the shop owner.</>
        ) : (
          <>
            First time here? <Link href="/admin/setup">Set up the first admin account</Link>.
          </>
        )
      }
    >
      {notice && (
        <p className="adm-alert adm-alert--info" role="status" style={{ marginBottom: 14 }}>
          {notice}
        </p>
      )}
      <SignInForm next={safeNext(typeof sp.next === "string" ? sp.next : "")} />
    </AuthCard>
  );
}
