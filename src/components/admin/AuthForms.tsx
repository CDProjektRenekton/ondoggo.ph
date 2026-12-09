"use client";

import { useActionState } from "react";
import { acceptInvite, confirmEnroll, finishEnroll, setupFirstAdmin, signIn, verifyCode } from "@/app/admin/auth-actions";
import { Alerts, Field, RecoveryCodes, Submit } from "./Form";
import type { FormState } from "@/lib/admin-types";

const PASSWORD_HINT = "At least 12 characters. A short sentence is easy to remember and hard to guess.";

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signIn, {} as FormState);
  return (
    <form action={action} className="adm-form">
      <Alerts state={state} />
      <input type="hidden" name="next" value={next} />
      <Field label="Email" name="email" type="email" autoComplete="username" required autoFocus defaultValue={state.values?.email} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required maxLength={200} />
      <Submit pending={pending} busy="Checking…" className="adm-btn adm-btn--primary adm-btn--block">
        Continue
      </Submit>
    </form>
  );
}

export function CodeForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(verifyCode, {} as FormState);
  return (
    <form action={action} className="adm-form">
      <Alerts state={state} />
      <input type="hidden" name="next" value={next} />
      <Field
        label="6-digit code"
        name="code"
        className="adm-code-input"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={20}
        required
        autoFocus
        hint="Lost your phone? Type one of your recovery codes here instead."
      />
      <Submit pending={pending} busy="Checking…" className="adm-btn adm-btn--primary adm-btn--block">
        Sign in
      </Submit>
    </form>
  );
}

export function SetupForm() {
  const [state, action, pending] = useActionState(setupFirstAdmin, {} as FormState);
  const f = state.fields ?? {};
  return (
    <form action={action} className="adm-form">
      <Alerts state={state} />
      <Field label="Setup key" name="token" type="password" autoComplete="off" required error={f.token} hint="The ADMIN_SETUP_TOKEN value from Vercel → Settings → Environment Variables." />
      <Field label="Your name" name="name" autoComplete="name" required defaultValue={state.values?.name} error={f.name} />
      <Field label="Email" name="email" type="email" autoComplete="username" required defaultValue={state.values?.email} error={f.email} />
      <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} error={f.password} hint={PASSWORD_HINT} />
      <Field label="Type the password again" name="confirm" type="password" autoComplete="new-password" required error={f.confirm} />
      <Submit pending={pending} busy="Creating…" className="adm-btn adm-btn--primary adm-btn--block">
        Create account
      </Submit>
    </form>
  );
}

export function InviteForm({ token, email, name }: { token: string; email: string; name: string }) {
  const [state, action, pending] = useActionState(acceptInvite, {} as FormState);
  const f = state.fields ?? {};
  return (
    <form action={action} className="adm-form">
      <Alerts state={state} />
      <input type="hidden" name="token" value={token} />
      <Field label="Email" type="email" value={email} readOnly autoComplete="username" />
      <Field label="Your name" name="name" autoComplete="name" required defaultValue={state.values?.name ?? name} error={f.name} />
      <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} error={f.password} hint={PASSWORD_HINT} />
      <Field label="Type the password again" name="confirm" type="password" autoComplete="new-password" required error={f.confirm} />
      <Submit pending={pending} busy="Creating…" className="adm-btn adm-btn--primary adm-btn--block">
        Create account
      </Submit>
    </form>
  );
}

function Continue() {
  return (
    <form action={finishEnroll}>
      <button type="submit" className="adm-btn adm-btn--primary adm-btn--block">
        Go to the dashboard
      </button>
    </form>
  );
}

/** QR code and key until the first code is confirmed; then the one-time recovery codes. */
export function EnrollForm({ confirmed, qr, manualKey }: { confirmed?: boolean; qr?: string; manualKey?: string }) {
  const [state, action, pending] = useActionState(confirmEnroll, {} as FormState);
  if (state.codes) return <RecoveryCodes codes={state.codes} onDone={<Continue />} />;
  if (confirmed)
    return (
      <div className="adm-form">
        <p className="adm-alert adm-alert--ok" role="status">
          2-step sign-in is on. If you didn&apos;t save your recovery codes, make new ones under Team &amp; security.
        </p>
        <Continue />
      </div>
    );
  return (
    <form action={action} className="adm-form">
      <ol className="adm-steps">
        <li>Install an authenticator app: Google Authenticator, Microsoft Authenticator, 1Password or similar.</li>
        <li>In the app, add an account and scan this QR code.</li>
        <li>Type the 6-digit code the app shows.</li>
      </ol>
      {qr && (
        <div className="adm-qr">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code for your authenticator app" width={168} height={168} />
          <div>
            <p className="adm-muted" style={{ marginBottom: 6 }}>
              Can&apos;t scan? Enter this key in the app instead (time-based):
            </p>
            <p className="adm-key">{manualKey}</p>
          </div>
        </div>
      )}
      <Alerts state={state} />
      <Field
        label="Code from the app"
        name="code"
        className="adm-code-input"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        required
      />
      <Submit pending={pending} busy="Checking…" className="adm-btn adm-btn--primary adm-btn--block">
        Turn on 2-step sign-in
      </Submit>
    </form>
  );
}
