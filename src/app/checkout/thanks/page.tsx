import type { Metadata } from "next";
import { ThankYou } from "@/components/cart/ThankYou";

export const metadata: Metadata = {
  title: "Thank you",
  robots: { index: false },
};

export default function ThanksPage() {
  return <ThankYou />;
}
