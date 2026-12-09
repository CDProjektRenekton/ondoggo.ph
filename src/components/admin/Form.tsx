"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import type { FormState } from "@/lib/admin-types";

export function Field({
  label,
  hint,
  error,
  className,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const id = useId();
  return (
    <div className="adm-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className={className}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? `${id}-hint` : "", error ? `${id}-err` : ""].filter(Boolean).join(" ") || undefined}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="adm-field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="adm-field__error">
          {error}
        </p>
      )}
    </div>
  );
}

export function Alerts({ state }: { state: FormState }) {
  return (
    <>
      {state.error && (
        <p className="adm-alert adm-alert--error" role="alert">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="adm-alert adm-alert--ok" role="status">
          {state.ok}
        </p>
      )}
    </>
  );
}

export function Submit({ pending, children, busy, className = "adm-btn adm-btn--primary" }: { pending: boolean; children: string; busy?: string; className?: string }) {
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending || undefined}>
      {pending ? (busy ?? "Working…") : children}
    </button>
  );
}

/** Shows one-time recovery codes with copy and download, and asks the admin to confirm they saved them. */
export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone?: React.ReactNode }) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = `OnDogGo admin recovery codes\nEach code works once. Keep them somewhere safe, like a password manager.\n\n${codes.join("\n")}\n`;
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "ondoggo-admin-recovery-codes.txt" });
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="adm-form">
      <p className="adm-alert adm-alert--info" role="status">
        Save these recovery codes now. Each one lets you sign in once if you lose your phone. They won&apos;t be shown again.
      </p>
      <ul className="adm-codes" aria-label="Recovery codes">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="adm-row-actions">
        <button
          type="button"
          className="adm-btn adm-btn--small"
          onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false))}
        >
          {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" className="adm-btn adm-btn--small" onClick={download}>
          Download .txt
        </button>
      </div>
      {onDone && (
        <>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I&apos;ve saved my recovery codes
          </label>
          {saved && onDone}
        </>
      )}
    </div>
  );
}
