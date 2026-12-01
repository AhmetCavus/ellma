import { useEffect } from "react";
import { EllmaDock } from "./components/EllmaDock";
import { Shell } from "./components/Shell";
import { EllmaProvider } from "./lib/ellma";
import { LEGAL_PAGES } from "./lib/legal";
import { PreferencesProvider, usePreferences } from "./lib/preferences";
import { navigate, useRoute } from "./lib/router";
import { useSession, type Session } from "./lib/session";
import { StoreProvider } from "./lib/store";
import { AccountPage } from "./pages/AccountPage";
import { AuthPage } from "./pages/AuthPage";
import { FocusPage } from "./pages/FocusPage";
import { GoalDetailPage } from "./pages/GoalDetailPage";
import { GoalsPage } from "./pages/GoalsPage";
import { LandingPage } from "./pages/LandingPage";
import { LegalPage } from "./pages/LegalPage";
import { ProgressPage } from "./pages/ProgressPage";
import { TodayPage } from "./pages/TodayPage";

const PUBLIC_PATHS = ["/", "/login", "/signup"];
const SECTIONS = ["goals", "today", "progress", "focus", "account"];
/** Goals are home: everything else in Ellma exists to move them forward. */
const HOME = "/goals";

/** The app's own pages; opening one without tokens restores the session first. */
function isSectionPath(path: string): boolean {
  return SECTIONS.includes(path.split("/")[1] ?? "");
}

function SignedIn({ session }: { session: Session }) {
  const route = useRoute();
  const [section, id] = route.segments;
  if (section === "focus") {
    return (
      <>
        <FocusPage />
        <EllmaDock solo />
      </>
    );
  }
  const page =
    section === "today" ? (
      <TodayPage session={session} />
    ) : section === "goals" && id ? (
      <GoalDetailPage goalId={id} />
    ) : section === "progress" ? (
      <ProgressPage />
    ) : section === "account" ? (
      <AccountPage session={session} />
    ) : (
      <GoalsPage />
    );
  return (
    <Shell session={session} path={route.path}>
      {page}
    </Shell>
  );
}

function Routes() {
  const { copy } = usePreferences();
  const session = useSession(copy, isSectionPath);
  const route = useRoute();
  const signedIn = Boolean(session.profile);
  const isPublic = PUBLIC_PATHS.includes(route.path);
  const known = SECTIONS.includes(route.segments[0] ?? "");
  // Legal pages are open to everyone, signed in or not.
  const legal = LEGAL_PAGES.find((page) => route.path === `/${page}`);

  useEffect(() => {
    // Nothing moves while the session is being restored or a sign-in is finishing.
    if (legal || session.starting) {
      return;
    }
    if (signedIn && (isPublic || !known)) {
      navigate(HOME, { replace: true });
    } else if (!signedIn && known) {
      navigate("/login", { replace: true });
    } else if (!signedIn && !isPublic) {
      navigate("/", { replace: true });
    }
  }, [isPublic, known, legal, session.starting, signedIn]);

  if (legal) {
    return <LegalPage page={legal} />;
  }
  if (session.starting) {
    return null;
  }

  if (signedIn) {
    return (
      <StoreProvider key={session.profile?.id} session={session}>
        <EllmaProvider session={session}>
          <SignedIn session={session} />
        </EllmaProvider>
      </StoreProvider>
    );
  }
  if (route.path === "/login" || route.path === "/signup") {
    return <AuthPage session={session} />;
  }
  return <LandingPage />;
}

export default function App() {
  return (
    <PreferencesProvider>
      <Routes />
    </PreferencesProvider>
  );
}
