import type { Metadata, Viewport } from "next";
import { Fredoka, Figtree } from "next/font/google";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { PackingOverlay } from "@/components/packing/PackingOverlay";
import { SITE } from "@/lib/site";
import "./globals.css";

const display = Fredoka({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["wdth"],
});

const body = Figtree({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "ondoggo · your all-in-one leash",
    template: "%s · ondoggo",
  },
  description:
    "A retractable dog leash with a built-in LED flashlight, foldable bowl, kibble storage and waste-bag dispenser. Two colourways, ₱1,499, from Quezon City.",
  applicationName: "ondoggo",
  openGraph: {
    type: "website",
    siteName: "ondoggo",
    locale: "en_PH",
    images: [{ url: "/images/both-flavors.jpg", width: 1800, height: 1200, alt: "Both ondoggo leash colourways on a red studio set" }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#761c29",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-PH" className={`${display.variable} ${body.variable}`}>
      <body>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <PackingOverlay />
      </body>
    </html>
  );
}
