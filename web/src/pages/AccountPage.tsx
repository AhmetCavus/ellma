import { useCallback, useEffect, useState } from "react";
import { toApiError, type AccountInfo } from "@ellma/shared";
import { Icon } from "../components/Icon";
import { usePreferences } from "../lib/preferences";
import type { Session } from "../lib/session";
import { updateSettings, useSettings } from "../lib/settings";
import { playSound } from "../lib/sound";
import { useStore } from "../lib/store";

/** Turns an API failure into one sentence; an expired session signs out instead. */
function useFailure(session: Session) {
  const { copy } = usePreferences();
  const { signOut } = session;
  return useCallback(
    (failure: unknown): string => {
      const error = toApiError(failure);
      if (error.isUnauthorized) {
        signOut(copy.common.sessionExpired);
        return "";
      }
      return copy.common.error;
    },
    [copy, signOut],
  );
}

/** Password, second factor and account deletion live in yappio-auth, for every yappai app. */
function SecurityCard({ session }: { session: Session }) {
  const { copy } = usePreferences();
  return (
    <section className="card">
      <h2>{copy.account.securityTitle}</h2>
      <p className="muted card-lead">{copy.account.securityLead}</p>
      <div className="form-actions">
        <a className="button ghost small" href={session.accountUrl}>
          <Icon name="shield" size={16} /> {copy.account.securityLink}
        </a>
      </div>
    </section>
  );
}

/** Default behaviours on this device: sounds, the focus soundscape and reminders. */
function BehaviourCard() {
  const { copy } = usePreferences();
  const settings = useSettings();
  const text = copy.account.behaviour;
  const rows = [
    { key: "sounds", ...text.sounds },
    { key: "ambience", ...text.ambience },
    { key: "notificationSounds", ...text.notificationSounds },
    { key: "reminders", ...text.reminders },
  ] as const;
  return (
    <section className="card">
      <h2>{text.title}</h2>
      <p className="muted card-lead">{text.lead}</p>
      <div className="behaviour-rows">
        {rows.map((row) => (
          <label key={row.key} className="storage-row behaviour-row">
            <div>
              <strong>{row.title}</strong>
              <p>{row.text}</p>
            </div>
            <span className="storage-state storage-toggle">
              <input
                type="checkbox"
                checked={settings[row.key]}
                onChange={(event) => {
                  updateSettings({ [row.key]: event.target.checked });
                  if (row.key === "sounds" && event.target.checked) {
                    playSound("complete");
                  } else if (row.key === "notificationSounds" && event.target.checked) {
                    playSound("notification");
                  }
                }}
              />
              {settings[row.key] ? copy.legal.storage.on : copy.legal.storage.off}
            </span>
          </label>
        ))}
      </div>
    </section>
  );
}

export function AccountPage({ session }: { session: Session }) {
  const { copy } = usePreferences();
  const failureText = useFailure(session);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [error, setError] = useState("");
  const { api } = session;

  const load = useCallback(() => {
    void api
      .account()
      .then((next) => {
        setAccount(next);
        setError("");
      })
      .catch((failure: unknown) => setError(failureText(failure)));
  }, [api, failureText]);

  useEffect(load, [load]);

  return (
    <div className="page page-narrow">
      <header className="page-header">
        <div>
          <h1>{copy.account.title}</h1>
          <p className="page-lead">{copy.account.lead}</p>
        </div>
      </header>
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      {!account && !error && <p className="muted">{copy.common.loading}</p>}
      {account && (
        <div className="account-sections">
          <section className="card">
            <h2>{copy.account.profileTitle}</h2>
            <dl className="account-facts">
              <div>
                <dt>{copy.account.name}</dt>
                <dd>{account.name}</dd>
              </div>
              <div>
                <dt>{copy.auth.email}</dt>
                <dd>{account.email}</dd>
              </div>
              {account.role !== "user" && (
                <div>
                  <dt>{copy.account.role}</dt>
                  <dd>{copy.account.roles[account.role]}</dd>
                </div>
              )}
            </dl>
            <div className="form-actions">
              <button
                type="button"
                className="button ghost small"
                onClick={() => session.signOut()}
              >
                <Icon name="logout" size={16} /> {copy.auth.logout}
              </button>
            </div>
          </section>
          <BehaviourCard />
          <SecurityCard session={session} />
        </div>
      )}
    </div>
  );
}
