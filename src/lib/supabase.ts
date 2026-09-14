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
};

export async function getCurrentEntitlements(): Promise<Entitlements> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return { authenticated: false, app: false, finance_ai: false };

  const { data, error } = await supabase.rpc("current_entitlements");
  if (error || !data || typeof data !== "object") {
    return { authenticated: true, app: false, finance_ai: false };
  }

  const value = data as Record<string, unknown>;
  return {
    authenticated: value["authenticated"] === true,
    app: value["app"] === true,
    finance_ai: value["finance_ai"] === true,
  };
}
