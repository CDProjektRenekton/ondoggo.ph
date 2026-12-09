import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthCard, NotReady } from "@/components/admin/AuthCard";
import { SetupForm } from "@/components/admin/AuthForms";
import { adminReady } from "@/lib/server/auth";
import { one } from "@/lib/server/db";

export const metadata: Metadata = { title: "Set up" };

// Only works once: as soon as one admin exists, this page sends people to sign in.
export default async function SetupPage() {
  await connection(); // checked on every visit, never at build time
  if (!adminReady()) return <NotReady />;
  if (await one("select 1 from admins limit 1")) redirect("/admin/login");

  if ((process.env.ADMIN_SETUP_TOKEN ?? "").length < 16)
    return (
      <AuthCard title="One more setting" lede="To create the first admin account safely, add a setup key in Vercel:">
        <ul className="adm-steps">
          <li>
            Settings → Environment Variables → add <b>ADMIN_SETUP_TOKEN</b> with a random value (16+ characters).
          </li>
          <li>Redeploy, come back here and type that value as the setup key.</li>
          <li>After your account exists you can delete the variable; this page closes for good.</li>
        </ul>
      </AuthCard>
    );

  return (
    <AuthCard title="Create the first admin" lede="This page works once. Other admins are invited from the Team page afterwards." wide>
      <SetupForm />
    </AuthCard>
  );
}
