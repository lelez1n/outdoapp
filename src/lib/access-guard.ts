import { useStored } from "./store";

const ACCESS_KEY = "access-granted";

export function grantAccess() {
  if (typeof window === "undefined") return;
  localStorage.setItem(`outdo:${ACCESS_KEY}`, JSON.stringify(true));
}

export function revokeAccess() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(`outdo:${ACCESS_KEY}`);
}

export function hasAccess(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(`outdo:${ACCESS_KEY}`);
    return raw ? (JSON.parse(raw) as boolean) === true : false;
  } catch {
    return false;
  }
}

export function useAccessGranted() {
  const [granted] = useStored(ACCESS_KEY, false);
  return granted === true;
}
