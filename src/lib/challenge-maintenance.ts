import { useEffect, useState } from "react";
import { supabase } from "./supabase";

// Temporarily pause the Desafio UI and automatic level progression.
// Purchased entitlements, saved answers, history and medals remain intact.
export const CHALLENGE_IN_MAINTENANCE = false;

// While in maintenance, these accounts (lowercase e-mails) already see the new Desafio for testing.
// This is a UI switch only: access to the module is still decided by the purchase entitlement.
export const CHALLENGE_PREVIEW_EMAILS: string[] = [];

/** true when the Desafio is open for this account; null while the session is being read. */
export function useChallengeAvailable(): boolean | null {
  const needsEmail = CHALLENGE_IN_MAINTENANCE && CHALLENGE_PREVIEW_EMAILS.length > 0;
  const [available, setAvailable] = useState<boolean | null>(needsEmail ? null : !CHALLENGE_IN_MAINTENANCE);

  useEffect(() => {
    if (!needsEmail) return;
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const email = data.session?.user.email?.trim().toLowerCase() ?? "";
      setAvailable(CHALLENGE_PREVIEW_EMAILS.includes(email));
    });
    return () => { cancelled = true; };
  }, [needsEmail]);

  return available;
}
