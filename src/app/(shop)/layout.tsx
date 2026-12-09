import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { PackingOverlay } from "@/components/packing/PackingOverlay";
import { PageViews } from "@/components/site/PageViews";

// The storefront's frame. The admin area (/admin) has its own layout.
export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <PackingOverlay />
      <PageViews />
    </>
  );
}
