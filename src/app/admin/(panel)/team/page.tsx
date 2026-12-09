import type { Metadata } from "next";
import { PageHead, Time } from "@/components/admin/bits";
import { ConfirmButton, InviteAdminForm, PasswordForm, RecoveryForm } from "@/components/admin/PanelForms";
import { team } from "@/lib/server/admin-data";
import { LIMITS, SESSION } from "@/lib/server/auth";
import { resetAdminMfa, revokeInvite, revokeSession, setAdminDisabled } from "../actions";

export const metadata: Metadata = { title: "Team & security" };

export default async function TeamPage() {
  const t = await team();
  const me = t.admins.find((a) => a.id === t.me.id);
  const others = t.sessions.filter((s) => s.id !== t.currentSession);

  return (
    <>
      <PageHead title="Team & security" sub="Who can sign in, and how your own account is protected." />

      <section className="adm-card">
        <div className="adm-card__head">
          <h2>Admins</h2>
          <p>Everyone has their own account. Never share a password.</p>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>2-step sign-in</th>
                <th>Last sign-in</th>
                <th>Status</th>
                <th>
                  <span className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                    Actions
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {t.admins.map((a) => (
                <tr key={a.id}>
                  <td>
                    {a.name} {a.id === t.me.id && <span className="adm-pill adm-pill--neutral">You</span>}
                    <div className="adm-muted">{a.email}</div>
                  </td>
                  <td>{a.mfa ? "On" : <span className="adm-pill adm-pill--pending">Not set up</span>}</td>
                  <td>{a.lastLogin ? <Time iso={a.lastLogin} relative /> : <span className="adm-muted">Never</span>}</td>
                  <td>
                    {a.disabled ? (
                      <span className="adm-pill adm-pill--cancelled">Disabled</span>
                    ) : a.locked ? (
                      <span className="adm-pill adm-pill--pending">Locked for now</span>
                    ) : (
                      <span className="adm-pill adm-pill--completed">Active</span>
                    )}
                  </td>
                  <td>
                    {a.id !== t.me.id && (
                      <div className="adm-row-actions">
                        {a.disabled ? (
                          <ConfirmButton action={setAdminDisabled} fields={{ id: String(a.id), disable: "0" }} confirm={`Let ${a.name} sign in again?`}>
                            Re-enable
                          </ConfirmButton>
                        ) : (
                          <ConfirmButton
                            action={setAdminDisabled}
                            fields={{ id: String(a.id), disable: "1" }}
                            confirm={`Disable ${a.name}? They are signed out right away and can't sign in until re-enabled.`}
                            danger
                          >
                            Disable
                          </ConfirmButton>
                        )}
                        {a.mfa && !a.disabled && (
                          <ConfirmButton
                            action={resetAdminMfa}
                            fields={{ id: String(a.id) }}
                            confirm={`Reset 2-step sign-in for ${a.name}? Only do this if they lost their phone and recovery codes. They'll set it up again at their next sign-in.`}
                          >
                            Reset 2FA
                          </ConfirmButton>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="adm-grid adm-section">
        <section className="adm-card">
          <div className="adm-card__head">
            <h2>Invite an admin</h2>
            <p>They get a one-time link to set a password and 2FA.</p>
          </div>
          <InviteAdminForm />
          {t.invites.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <h3 style={{ fontSize: "0.95rem", marginBottom: 8 }}>Waiting to be accepted</h3>
              <ul className="adm-feed">
                {t.invites.map((i) => (
                  <li key={i.id} style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
                    <div>
                      <b>{i.name}</b> <span className="adm-muted">{i.email}</span>
                      <div className="adm-feed__meta">
                        Expires <Time iso={i.expiresAt} />
                      </div>
                    </div>
                    <ConfirmButton action={revokeInvite} fields={{ id: i.id }} confirm={`Cancel the invitation for ${i.email}?`}>
                      Cancel
                    </ConfirmButton>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="adm-card">
          <div className="adm-card__head">
            <h2>Where you&apos;re signed in</h2>
            {others.length > 0 && (
              <ConfirmButton action={revokeSession} fields={{ all: "1" }} confirm="Sign out of every other device?">
                Sign out everywhere else
              </ConfirmButton>
            )}
          </div>
          <ul className="adm-feed">
            {t.sessions.map((s) => (
              <li key={s.id} style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
                <div>
                  <b>{s.device ?? "Unknown browser"}</b> {s.id === t.currentSession && <span className="adm-pill adm-pill--neutral">This device</span>}
                  <div className="adm-feed__meta">
                    Network {s.ip ?? "unknown"} · signed in <Time iso={s.createdAt} /> · active <Time iso={s.lastSeen} relative />
                  </div>
                </div>
                {s.id !== t.currentSession && (
                  <ConfirmButton action={revokeSession} fields={{ id: s.id }} confirm="Sign out this device?">
                    Sign out
                  </ConfirmButton>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="adm-card">
          <h2>Change your password</h2>
          <PasswordForm />
        </section>

        <section className="adm-card">
          <h2>Recovery codes</h2>
          <RecoveryForm left={me?.codesLeft ?? 0} />
        </section>
      </div>

      <section className="adm-card adm-section">
        <h2>How the admin is protected</h2>
        <ul className="adm-steps" style={{ marginBottom: 0 }}>
          <li>Every admin signs in with their own password and a code from an authenticator app (2-step sign-in is required).</li>
          <li>
            After {LIMITS.accountAttempts} wrong attempts an account is locked for {LIMITS.lockMinutes} minutes and its owner is emailed; a network with{" "}
            {LIMITS.networkAttempts} failed attempts in 15 minutes is paused.
          </li>
          <li>
            You&apos;re signed out after {SESSION.idleMinutes} minutes without activity, and after {SESSION.maxHours} hours at most.
          </li>
          <li>Passwords are stored only as scrypt hashes; 2FA keys are encrypted; session cookies are httpOnly, Secure and same-site only.</li>
          <li>Every sign-in, failed attempt, order change and opened order is written to the Activity log, which can&apos;t be edited.</li>
          <li>Admin pages are hidden from search engines and can&apos;t be embedded in other sites.</li>
        </ul>
      </section>
    </>
  );
}
