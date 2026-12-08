import { LOGOMARK, LOGOTYPE } from "@/lib/brand-paths";

type Props = { className?: string; title?: string };

export function Logotype({ className, title = "ondoggo" }: Props) {
  return (
    <svg viewBox={LOGOTYPE.viewBox} className={className} role="img" aria-label={title} fill="currentColor">
      <path d={LOGOTYPE.d} fillRule="evenodd" />
    </svg>
  );
}

export function Logomark({ className, title }: Props) {
  return (
    <svg
      viewBox={LOGOMARK.viewBox}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      fill="currentColor"
    >
      <path d={LOGOMARK.d} fillRule="evenodd" />
    </svg>
  );
}
