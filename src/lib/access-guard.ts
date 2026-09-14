import { getCurrentEntitlements, supabase, type Entitlements } from "./supabase";

export async function getAccessState(): Promise<Entitlements> {
  return getCurrentEntitlements();
}

export async function signOutAccess() {
  await supabase.auth.signOut();
}
