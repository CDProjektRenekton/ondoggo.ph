import { SITE } from "@/lib/site";

type IconProps = { className?: string };

const base = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  "aria-hidden": true,
  focusable: false,
} as const;

export function InstagramIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} fill="none" stroke="currentColor" strokeWidth={1.9}>
      <rect x="3" y="3" width="18" height="18" rx="5.2" />
      <circle cx="12" cy="12" r="4.1" />
      <circle cx="17.4" cy="6.6" r="1.15" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TikTokIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} fill="currentColor">
      <path d="M16.6 3c.35 2.35 1.95 3.95 4.4 4.15v3.2a7.6 7.6 0 0 1-4.4-1.4v6.55a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6.02.9.07v3.25A2.45 2.45 0 1 0 13.4 15.5V3h3.2Z" />
    </svg>
  );
}

export function MailIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="3.2" />
      <path d="m4.5 7.5 7.5 5.6 7.5-5.6" strokeLinecap="round" />
    </svg>
  );
}

export function FacebookIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} fill="currentColor">
      <path d="M13.6 21v-7.6h2.6l.4-3.1h-3V8.4c0-.9.25-1.5 1.5-1.5h1.6V4.15A21 21 0 0 0 14.4 4c-2.3 0-3.9 1.4-3.9 4v2.3H7.9v3.1h2.6V21h3.1Z" />
    </svg>
  );
}

/** The Philippine flag, drawn: Windows shows the 🇵🇭 emoji as the letters "PH". */
export function PhFlag({ className }: IconProps) {
  return (
    <svg className={`ph-flag ${className ?? ""}`} width="21" height="12" viewBox="0 0 21 12" role="img" aria-label="Philippine flag">
      <rect width="21" height="6" fill="#0038a8" />
      <rect y="6" width="21" height="6" fill="#ce1126" />
      <path d="M0 0 10.4 6 0 12Z" fill="#fff" />
      <circle cx="3.6" cy="6" r="1.5" fill="#fcd116" />
      <circle cx="1.2" cy="1.5" r="0.55" fill="#fcd116" />
      <circle cx="1.2" cy="10.5" r="0.55" fill="#fcd116" />
      <circle cx="8.3" cy="6" r="0.55" fill="#fcd116" />
    </svg>
  );
}

/** Every way to reach OnDogGo, for lists with icons. */
export function socialLinks() {
  const { instagram, tiktok, facebook } = SITE.social;
  return [
    { id: "instagram", name: "Instagram", handle: instagram.handle, href: instagram.url, Icon: InstagramIcon, external: true },
    { id: "tiktok", name: "TikTok", handle: tiktok.handle, href: tiktok.url, Icon: TikTokIcon, external: true },
    ...(facebook.url
      ? [{ id: "facebook", name: "Facebook", handle: facebook.handle, href: facebook.url, Icon: FacebookIcon, external: true }]
      : []),
    { id: "email", name: "Email", handle: SITE.email, href: `mailto:${SITE.email}`, Icon: MailIcon, external: false },
  ];
}

/**
 * The social accounts and the email address as a list of links, each with its
 * icon. `cards` shows the network name over the handle.
 */
export function SocialList({ variant = "rows", className }: { variant?: "rows" | "cards"; className?: string }) {
  return (
    <ul className={`social social--${variant} ${className ?? ""}`}>
      {socialLinks().map(({ id, name, handle, href, Icon, external }) => (
        <li key={id}>
          <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>
            <span className="social__icon">
              <Icon />
            </span>
            {variant === "cards" ? (
              <span className="social__text">
                <span className="social__name">{name}</span>
                <span className="social__handle">{handle}</span>
              </span>
            ) : (
              <span className="social__text">
                <span className="sr-only">{name} </span>
                {handle}
              </span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}
