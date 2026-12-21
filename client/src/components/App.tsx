import { useCallback, useState } from "react";
import type { Session } from "../../../shared/types.ts";
import { clearSession, loadSession, saveSession } from "../lib/session.ts";
import { AuthPage } from "./AuthPage.tsx";
import { Workspace } from "./Workspace.tsx";

export function App() {
  const [session, setSession] = useState(loadSession);

  function signIn(next: Session) {
    saveSession(next);
    setSession(next);
  }

  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  if (!session) return <AuthPage onSession={signIn} />;
  return <Workspace key={session.user.id} session={session} onSignedOut={signOut} />;
}
