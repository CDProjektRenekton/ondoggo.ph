"use client";

import { useState } from "react";
import { SITE } from "@/lib/site";

type State = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string; fields?: Record<string, string> };

export function ContactForm() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const fields = state.kind === "error" ? (state.fields ?? {}) : {};

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const body = Object.fromEntries(["name", "email", "message", "company"].map((k) => [k, String(fd.get(k) ?? "")]));
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setState({ kind: "error", message: json?.error ?? "Something went wrong. Please try again.", fields: json?.fields });
        return;
      }
      form.reset();
      setState({ kind: "sent" });
    } catch {
      setState({ kind: "error", message: `We could not reach the shop. Please email ${SITE.email}.` });
    }
  };

  if (state.kind === "sent") {
    return (
      <div className="contact-form contact-form--sent" role="status">
        <p className="contact-form__done">thank woo!</p>
        <p>Your message is on its way. We usually reply within a day or two.</p>
        <button type="button" className="link-quiet" onClick={() => setState({ kind: "idle" })}>
          Send another
        </button>
      </div>
    );
  }

  return (
    <form className="contact-form" onSubmit={onSubmit} noValidate>
      {state.kind === "error" && (
        <div className="alert" role="alert">
          {state.message}
        </div>
      )}
      <div className="step__grid">
        <div className="field" data-invalid={fields.name ? true : undefined}>
          <label htmlFor="c-name">Your name</label>
          <input id="c-name" name="name" autoComplete="name" placeholder="Juan Dela Cruz" required aria-invalid={fields.name ? true : undefined} aria-describedby={fields.name ? "c-name-err" : undefined} />
          {fields.name && (
            <p id="c-name-err" className="field__error">
              {fields.name}
            </p>
          )}
        </div>
        <div className="field" data-invalid={fields.email ? true : undefined}>
          <label htmlFor="c-email">Email</label>
          <input id="c-email" name="email" type="email" autoComplete="email" placeholder="you@email.com" required aria-invalid={fields.email ? true : undefined} aria-describedby={fields.email ? "c-email-err" : undefined} />
          {fields.email && (
            <p id="c-email-err" className="field__error">
              {fields.email}
            </p>
          )}
        </div>
        <div className="field span-2" data-invalid={fields.message ? true : undefined}>
          <label htmlFor="c-message">Message</label>
          <textarea id="c-message" name="message" rows={5} placeholder="Tell us what's on your mind…" required maxLength={2000} aria-invalid={fields.message ? true : undefined} aria-describedby={fields.message ? "c-message-err" : undefined} />
          {fields.message && (
            <p id="c-message-err" className="field__error">
              {fields.message}
            </p>
          )}
        </div>
      </div>
      <div className="hp" aria-hidden="true">
        <label>
          Company
          <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <button type="submit" className="btn btn--primary" disabled={state.kind === "sending"}>
        {state.kind === "sending" ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
