import type { Metadata } from "next";
import QRCode from "qrcode";
import { AuthCard } from "@/components/admin/AuthCard";
import { EnrollForm } from "@/components/admin/AuthForms";
import { requireStage } from "@/lib/server/auth";
import { newTotpSecret, otpauthUri, seal, unseal } from "@/lib/server/crypto";
import { one, q } from "@/lib/server/db";

export const metadata: Metadata = { title: "Set up 2-step sign-in" };

export default async function EnrollPage() {
  const s = await requireStage("enroll", "confirmed");
  if (s.stage === "confirmed")
    return (
      <AuthCard title="Turn on 2-step sign-in" wide>
        <EnrollForm confirmed />
      </AuthCard>
    );

  // one pending secret per account until it's confirmed, so a reload shows the same QR code
  let row = await one<{ totp_secret: string | null }>("select totp_secret from admins where id = $1", [s.admin.id]);
  if (!row?.totp_secret) {
    await q("update admins set totp_secret = $2 where id = $1 and totp_secret is null and not totp_enabled", [s.admin.id, seal(newTotpSecret())]);
    row = await one("select totp_secret from admins where id = $1", [s.admin.id]);
  }
  const secret = unseal(row!.totp_secret!);
  const svg = await QRCode.toString(otpauthUri(secret, s.admin.email), { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#2a0a10", light: "#ffffff" } });

  return (
    <AuthCard
      title="Turn on 2-step sign-in"
      lede="Every sign-in needs your password and a code from your phone, so a stolen password alone can't get in."
      wide
    >
      <EnrollForm qr={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} manualKey={secret.replace(/(.{4})/g, "$1 ").trim()} />
    </AuthCard>
  );
}
