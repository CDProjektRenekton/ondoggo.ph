import Link from "next/link";
import { Logotype } from "./Logo";
import { PhFlag, SocialList } from "./Social";
import { SITE } from "@/lib/site";
import { PRODUCT } from "@/lib/catalog";
import { formatPeso } from "@/lib/format";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__mark">
        <p className="site-footer__line">be</p>
        <Logotype className="site-footer__logo" />
        <p className="site-footer__line site-footer__line--end">everyday.</p>
      </div>
      <div className="site-footer__cols">
        <div className="site-footer__about">
          <p className="site-footer__brand">{SITE.legalName}</p>
          <p>
            Philippines&apos; first complete leash system. Five features, one warm walk. Built for the bond between you and
            your best friend.
          </p>
        </div>
        <div>
          <h2>Explore</h2>
          <ul>
            <li>
              <Link href="/">Home</Link>
            </li>
            <li>
              <Link href="/leash">Shop</Link>
            </li>
            <li>
              <Link href="/about">About Us</Link>
            </li>
            <li>
              <Link href="/about#contact">Contact</Link>
            </li>
          </ul>
        </div>
        <div>
          <h2>The leash</h2>
          <ul>
            <li>{formatPeso(PRODUCT.price)} flat</li>
            <li>Retractable · 5m</li>
            <li>LED flashlight built-in</li>
            <li>Philippines&apos; first complete leash system</li>
          </ul>
        </div>
        <div>
          <h2>Say hi</h2>
          <SocialList />
          <p className="site-footer__base">
            Metro Manila, Philippines <PhFlag />
            <br />
            Shipping nationwide.
          </p>
        </div>
      </div>
      <div className="site-footer__legal">
        <p>
          © {new Date().getFullYear()} {SITE.legalName}. Philippines&apos; first complete leash system.
        </p>
        <p>For every walk, rain or shine.</p>
      </div>
    </footer>
  );
}
