import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/admin/AuthCard";
import { CodeForm } from "@/components/admin/AuthForms";
import { requireStage, safeNext } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Enter your code" };

export default async function VerifyPage({ searchParams }: PageProps<"/admin/login/verify">) {
  await requireStage("mfa");
  const { next } = await searchParams;
  return (
    <AuthCard
      title="Enter your code"
      lede="Open your authenticator app and type the 6-digit code for OnDogGo Admin."
      foot={<Link href="/admin/login">Use a different account</Link>}
    >
      <CodeForm next={safeNext(typeof next === "string" ? next : "")} />
    </AuthCard>
  );
}
