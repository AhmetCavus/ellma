import { useEffect, useRef } from "react";
import { SiteFooter } from "../components/SiteFooter";
import { AppleMark } from "../components/AppleMark";
import { usePreferences } from "../lib/preferences";
import { linkHandler } from "../lib/router";
import type { Session } from "../lib/session";

/**
 * Signing in and registering happen on yappio-auth, in ellma's look, so this page sends the
 * person there right away. It shows itself only when a sign-in came back without success (an
 * error, or "Back to ellma" on yappio-auth), so that cannot loop.
 */
export function AuthPage({ session }: { session: Session }) {
  const { copy } = usePreferences();
  const leaving = !session.error;
  const sent = useRef(false);

  useEffect(() => {
    if (leaving && !sent.current) {
      sent.current = true;
      session.signIn("/goals");
    }
  }, [leaving, session]);

  if (leaving) {
    return null;
  }
  return (
    <main className="auth">
      <a className="brand" href="/" onClick={linkHandler("/")}>
        <AppleMark size={34} />
        <span>ellma</span>
      </a>
      <section className="auth-card">
        <h1>{copy.auth.loginTitle}</h1>
        <p className="alert error" role="alert">
          {session.error}
        </p>
        <button className="button large" type="button" onClick={() => session.signIn("/goals")}>
          {copy.auth.login}
        </button>
      </section>
      <SiteFooter />
    </main>
  );
}
