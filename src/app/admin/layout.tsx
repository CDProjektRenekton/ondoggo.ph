import type { Metadata } from "next";
import "./admin.css";

// Admin pages are private: never indexed, never cached, never framed
// (see the headers in next.config.ts), and every page checks the session itself.
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · OnDogGo Admin" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className="adm">{children}</div>;
}
