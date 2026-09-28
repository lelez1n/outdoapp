import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://gruhmmfhcnraubbzxiot.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_lQ4Y4w8Tvyoz9jyyu4bfBg_70imGwM3";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: "outdo-auth",
  },
});

export type Entitlements = {
  authenticated: boolean;
  app: boolean;
  finance_ai: boolean;
  challenge: boolean;
};

const ACCESS_REQUEST_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: PromiseLike<T>, timeoutMs: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), timeoutMs);

    Promise.resolve(promise)
      .then((value) => {
        window.clearTimeout(timer);
        resolve(value);
      })
      .catch(() => {
        window.clearTimeout(timer);
        resolve(null);
      });
  });
}

export async function getCurrentEntitlements(): Promise<Entitlements> {
  const sessionResult = await withTimeout(
    supabase.auth.getSession(),
    ACCESS_REQUEST_TIMEOUT_MS,
  );

  const sessionData = sessionResult?.data;
  if (!sessionData?.session) {
    return { authenticated: false, app: false, finance_ai: false, challenge: false };
  }

  const entitlementResult = await withTimeout(
    supabase.rpc("current_entitlements"),
    ACCESS_REQUEST_TIMEOUT_MS,
  );

  if (!entitlementResult || entitlementResult.error || !entitlementResult.data || typeof entitlementResult.data !== "object") {
    return { authenticated: true, app: false, finance_ai: false, challenge: false };
  }

  const value = entitlementResult.data as Record<string, unknown>;
  return {
    authenticated: value["authenticated"] === true,
    app: value["app"] === true,
    finance_ai: value["finance_ai"] === true,
    challenge: value["challenge"] === true,
  };
}
