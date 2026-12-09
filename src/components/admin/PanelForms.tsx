"use client";

import { useActionState, useId, useState, type ReactNode } from "react";
import { changePassword, inviteAdmin, regenerateRecoveryCodes, updateOrderStatus } from "@/app/admin/(panel)/actions";
import { Alerts, Field, RecoveryCodes, Submit } from "./Form";
import { STATUS_LABEL, type FormState, type OrderStatus } from "@/lib/admin-types";

export function StatusForm({ id, from, options }: { id: string; from: OrderStatus; options: OrderStatus[] }) {
  const [state, action, pending] = useActionState(updateOrderStatus, {} as FormState);
  const selectId = useId();
  const noteId = useId();
  if (!options.length) return <p className="adm-muted">This order is complete. No further changes.</p>;
  return (
    <form
      action={action}
      className="adm-form"
      onSubmit={(e) => {
        const to = new FormData(e.currentTarget).get("to");
        if (to === "cancelled" && !window.confirm("Cancel this order? It will no longer count as a sale.")) e.preventDefault();
      }}
    >
      <Alerts state={state} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="from" value={from} />
      <div className="adm-field">
        <label htmlFor={selectId}>Change status to</label>
        <select id={selectId} name="to" defaultValue={options[0]} key={from}>
          {options.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </div>
      <div className="adm-field">
        <label htmlFor={noteId}>Note (optional)</label>
        <textarea id={noteId} name="note" rows={2} maxLength={300} placeholder="e.g. GCash ref 1234 checked, or J&T tracking number" key={`n-${from}`} />
      </div>
      <Submit pending={pending} busy="Saving…">
        Update status
      </Submit>
    </form>
  );
}

export function InviteAdminForm() {
  const [state, action, pending] = useActionState(inviteAdmin, {} as FormState);
  const [copied, setCopied] = useState(false);
  const f = state.fields ?? {};
  return (
    <form action={action} className="adm-form">
      {state.link ? (
        <div className="adm-form">
          <p className="adm-alert adm-alert--ok" role="status">
            {state.ok}
          </p>
          <p className="adm-key">{state.link}</p>
          <div className="adm-row-actions">
            <button type="button" className="adm-btn adm-btn--small" onClick={() => navigator.clipboard?.writeText(state.link!).then(() => setCopied(true))}>
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
          <p className="adm-muted">It works once and expires in 48 hours.</p>
        </div>
      ) : (
        <Alerts state={state} />
      )}
      <Field label="Their name" name="name" autoComplete="off" required defaultValue={state.link ? "" : state.values?.name} error={f.name} />
      <Field label="Their email" name="email" type="email" autoComplete="off" required defaultValue={state.link ? "" : state.values?.email} error={f.email} />
      <Submit pending={pending} busy="Creating…">
        Create invitation
      </Submit>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, {} as FormState);
  const f = state.fields ?? {};
  return (
    <form action={action} className="adm-form">
      <Alerts state={state} />
      <Field label="Current password" name="current" type="password" autoComplete="current-password" required error={f.current} />
      <Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} error={f.password} hint="At least 12 characters." />
      <Field label="Type the new password again" name="confirm" type="password" autoComplete="new-password" required error={f.confirm} />
      <Submit pending={pending} busy="Saving…">
        Change password
      </Submit>
    </form>
  );
}

export function RecoveryForm({ left }: { left: number }) {
  const [state, action, pending] = useActionState(regenerateRecoveryCodes, {} as FormState);
  if (state.codes) return <RecoveryCodes codes={state.codes} />;
  return (
    <form action={action} className="adm-form">
      <p className="adm-muted">
        You have <b>{left}</b> unused recovery code{left === 1 ? "" : "s"}. Making new ones cancels all the old ones.
      </p>
      <Field label="Current password" name="current" type="password" autoComplete="current-password" required error={state.fields?.current} />
      <Submit pending={pending} busy="Creating…" className="adm-btn">
        Make new recovery codes
      </Submit>
    </form>
  );
}

/** A one-button form for a server action, with a confirmation question. */
export function ConfirmButton({
  action,
  fields,
  confirm,
  children,
  danger,
}: {
  action: (form: FormData) => Promise<void>;
  fields: Record<string, string>;
  confirm?: string;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <form
      action={action}
      className="adm-inline-form"
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button type="submit" className={`adm-btn adm-btn--small${danger ? " adm-btn--danger" : ""}`}>
        {children}
      </button>
    </form>
  );
}
