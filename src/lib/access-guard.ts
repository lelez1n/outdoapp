import { useSyncExternalStore } from "react";
import { getCurrentEntitlements, supabase, type Entitlements } from "./supabase";
import { setStoredSessionUserId } from "./store";

export type AccessState = Entitlements & { ready: boolean };

const EMPTY_ACCESS: AccessState = Object.freeze({
  ready: false,
  authenticated: false,
  app: false,
  finance_ai: false,
  challenge: false,
});

let snapshot: AccessState = EMPTY_ACCESS;
const listeners = new Set<() => void>();

function publish(access: Entitlements) {
  snapshot = { ...access, ready: true };
  listeners.forEach((listener) => listener());
}

function reset() {
  snapshot = EMPTY_ACCESS;
  listeners.forEach((listener) => listener());
}

export async function getAccessState(): Promise<Entitlements> {
  const access = await getCurrentEntitlements();
  publish(access);
  return access;
}

export function useAccessState() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
    () => EMPTY_ACCESS,
  );
}

export async function signOutAccess() {
  await supabase.auth.signOut();
  setStoredSessionUserId(null);
  reset();
}
