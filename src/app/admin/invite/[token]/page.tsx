import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard, NotReady } from "@/components/admin/AuthCard";
import { InviteForm } from "@/components/admin/AuthForms";
import { adminReady } from "@/lib/server/auth";
import { sha256 } from "@/lib/server/crypto";
import { one } from "@/lib/server/db";

export const metadata: Metadata = { title: "Join" };

export default async function InvitePage({ params }: PageProps<"/admin/invite/[token]">) {
  if (!adminReady()) return <NotReady />;
  const { token } = await params;
  const invite =
    token.length <= 100
      ? await one<{ email: string; name: string }>(
          "select email, name from admin_invites where id = $1 and used_at is null and expires_at > now()",
          [sha256(token)],
        )
      : undefined;

  if (!invite)
    return (
      <AuthCard title="This link has expired" lede="Invitations work once and last 48 hours. Ask an admin to send you a new one." foot={<Link href="/admin/login">Go to sign in</Link>}>
        {null}
      </AuthCard>
    );

  return (
    <AuthCard title={`Welcome, ${invite.name.split(" ")[0]}`} lede="Choose a password. Next you'll connect an authenticator app for 2-step sign-in." wide>
      <InviteForm token={token} email={invite.email} name={invite.name} />
    </AuthCard>
  );
}
