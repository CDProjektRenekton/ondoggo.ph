import Link from "next/link";
import { Logotype } from "./Logo";
import { SITE } from "@/lib/site";

export function Footer() {
  const { instagram, tiktok, facebook } = SITE.social;
  return (
    <footer className="site-footer">
      <div className="site-footer__mark">
        <p className="site-footer__line">let&apos;s be</p>
        <Logotype className="site-footer__logo" />
        <p className="site-footer__line site-footer__line--end">everyday.</p>
      </div>
      <div className="site-footer__cols">
        <div>
          <h2>Shop</h2>
          <ul>
            <li>
              <Link href="/leash">The all-in-one leash</Link>
            </li>
            <li>
              <Link href="/cart">Cart</Link>
            </li>
            <li>
              <Link href="/checkout">Checkout</Link>
            </li>
          </ul>
        </div>
        <div>
          <h2>Say hi</h2>
          <ul>
            <li>
              <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
            </li>
            <li>
              <a href={instagram.url} target="_blank" rel="noreferrer">
                Instagram {instagram.handle}
              </a>
            </li>
            <li>
              <a href={tiktok.url} target="_blank" rel="noreferrer">
                TikTok {tiktok.handle}
              </a>
            </li>
            {facebook.url && (
              <li>
                <a href={facebook.url} target="_blank" rel="noreferrer">
                  Facebook {facebook.handle}
                </a>
              </li>
            )}
          </ul>
        </div>
        <div>
          <h2>Find us</h2>
          <address>{SITE.address}</address>
          <p>
            <Link href="/about">Our story</Link>
          </p>
        </div>
      </div>
      <p className="site-footer__legal">
        © {new Date().getFullYear()} {SITE.legalName}. Payments by GCash and BDO bank transfer.
      </p>
    </footer>
  );
}
