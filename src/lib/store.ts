import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";

const userKvWriteQueues = new Map<string, Promise<void>>();
type UserKvCacheEntry = { value: unknown; fetchedAt: number };
type UserKvReadResult = { data: { value: unknown; updated_at: string } | null; error: unknown };

const USER_KV_CACHE_TTL = 45_000;
const userKvValueCache = new Map<string, UserKvCacheEntry>();
const userKvReadQueues = new Map<string, Promise<UserKvReadResult>>();
let storedSessionUserId: string | null | undefined;
let storedSessionPromise: Promise<string | null> | null = null;

function userKvCacheKey(userId: string, key: string) {
  return `${userId}:${key}`;
}

export function setStoredSessionUserId(userId: string | null) {
  if (storedSessionUserId !== userId) userKvValueCache.clear();
  storedSessionUserId = userId;
  storedSessionPromise = null;
}

async function getStoredSessionUserId() {
  if (storedSessionUserId !== undefined) return storedSessionUserId;
  if (storedSessionPromise) return storedSessionPromise;

  storedSessionPromise = supabase.auth.getSession()
    .then(({ data }) => {
      storedSessionUserId = data.session?.user.id ?? null;
      return storedSessionUserId;
    })
    .finally(() => {
      storedSessionPromise = null;
    });

  return storedSessionPromise;
}

function localValueKey(userId: string, key: string) {
  return `outdo:${userId}:${key}`;
}

function localPendingKey(userId: string, key: string) {
  return `outdo:${userId}:${key}:pending`;
}

function initialStoredValue<T>(storageKey: string, initial: T) {
  if (typeof window === "undefined" || !storedSessionUserId) return initial;
  const cacheKey = userKvCacheKey(storedSessionUserId, storageKey);
  const memory = userKvValueCache.get(cacheKey);
  if (memory) return memory.value as T;

  try {
    const raw = localStorage.getItem(localValueKey(storedSessionUserId, storageKey));
    return raw ? JSON.parse(raw) as T : initial;
  } catch {
    return initial;
  }
}

function hasInitialStoredValue(storageKey: string) {
  if (typeof window === "undefined" || !storedSessionUserId) return false;
  if (userKvValueCache.has(userKvCacheKey(storedSessionUserId, storageKey))) return true;
  try {
    return localStorage.getItem(localValueKey(storedSessionUserId, storageKey)) !== null;
  } catch {
    return false;
  }
}

async function readUserKv(userId: string, key: string): Promise<UserKvReadResult> {
  const cacheKey = userKvCacheKey(userId, key);
  const cached = userKvValueCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < USER_KV_CACHE_TTL) {
    return { data: { value: cached.value, updated_at: new Date(cached.fetchedAt).toISOString() }, error: null };
  }

  const active = userKvReadQueues.get(cacheKey);
  if (active) return active;

  const request = Promise.resolve(supabase
    .from("user_kv")
    .select("value,updated_at")
    .eq("user_id", userId)
    .eq("key", key)
    .maybeSingle())
    .then((result) => {
      if (!result.error && result.data?.value !== undefined) {
        userKvValueCache.set(cacheKey, { value: result.data.value, fetchedAt: Date.now() });
      }
      return result as UserKvReadResult;
    })
    .finally(() => {
      userKvReadQueues.delete(cacheKey);
    });

  userKvReadQueues.set(cacheKey, request);
  return request;
}

function newPendingVersion() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function writeLocalPending<T>(userId: string, key: string, value: T) {
  const version = newPendingVersion();
  userKvValueCache.set(userKvCacheKey(userId, key), { value, fetchedAt: Date.now() });
  try {
    localStorage.setItem(localValueKey(userId, key), JSON.stringify(value));
    localStorage.setItem(localPendingKey(userId, key), version);
  } catch {
    /* cache is best effort; Supabase remains canonical */
  }
  return version;
}

function enqueueUserKvWrite(userId: string, key: string, value: unknown, pendingVersion?: string) {
  const queueKey = `${userId}:${key}`;
  const previous = userKvWriteQueues.get(queueKey) ?? Promise.resolve();

  const next = previous
    .catch(() => undefined)
    .then(async () => {
      const { error } = await supabase.from("user_kv").upsert(
        { user_id: userId, key, value: value as any },
        { onConflict: "user_id,key" },
      );
      if (error) throw error;

      if (pendingVersion) {
        try {
          const pendingKey = localPendingKey(userId, key);
          if (localStorage.getItem(pendingKey) === pendingVersion) {
            localStorage.removeItem(pendingKey);
          }
        } catch {
          /* local cache cleanup is best effort */
        }
      }
    });

  userKvWriteQueues.set(queueKey, next);
  void next
    .catch((error) => {
      console.error("Outdo: não foi possível sincronizar %s", key, error);
    })
    .finally(() => {
      if (userKvWriteQueues.get(queueKey) === next) userKvWriteQueues.delete(queueKey);
    });
}

function resolvedStoredKey(key: string) {
  if (key !== "meals") return key;
  return `${key}:${todayKey(startOfWeek())}`;
}

export function useStored<T>(key: string, initial: T) {
  const storageKey = resolvedStoredKey(key);
  const [value, setValue] = useState<T>(() => initialStoredValue(storageKey, initial));
  const [loaded, setLoaded] = useState(() => hasInitialStoredValue(storageKey));
  const userIdRef = useRef<string | null>(null);
  const changedSinceLoadStartedRef = useRef(false);
  const pendingWriteRef = useRef<T | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    changedSinceLoadStartedRef.current = false;

    const load = async () => {
      const userId = await getStoredSessionUserId();
      userIdRef.current = userId;
      const legacyKey = `outdo:${key}`;

      let legacyValue: T | undefined;
      try {
        const legacyRaw = localStorage.getItem(legacyKey);
        if (legacyRaw) legacyValue = JSON.parse(legacyRaw) as T;
      } catch {
        /* ignore malformed legacy data */
      }

      if (!userId) {
        if (!cancelled && !changedSinceLoadStartedRef.current && legacyValue !== undefined) setValue(legacyValue);
        if (!cancelled) setLoaded(true);
        return;
      }

      const localKey = localValueKey(userId, storageKey);
      const pendingKey = localPendingKey(userId, storageKey);
      let localValue: T | undefined;
      let localPendingVersion: string | null = null;

      try {
        const localRaw = localStorage.getItem(localKey);
        localPendingVersion = localStorage.getItem(pendingKey);
        if (localRaw) {
          localValue = JSON.parse(localRaw) as T;
          if (!cancelled && !changedSinceLoadStartedRef.current) setValue(localValue);
          if (!cancelled) setLoaded(true);
        }
      } catch {
        /* ignore malformed local cache */
      }

      const { data, error } = localPendingVersion && localValue !== undefined
        ? { data: null, error: null }
        : await readUserKv(userId, storageKey);

      // A pending local write means the browser changed the value but the previous
      // network sync did not finish. Never overwrite it with an older remote copy.
      if (localPendingVersion && localValue !== undefined) {
        if (!cancelled && !changedSinceLoadStartedRef.current) setValue(localValue);
        enqueueUserKvWrite(userId, storageKey, localValue, localPendingVersion);
      } else if (!error && data?.value !== undefined) {
        const remoteValue = data.value as T;
        if (!cancelled && !changedSinceLoadStartedRef.current) setValue(remoteValue);
        try {
          if (!changedSinceLoadStartedRef.current) localStorage.setItem(localKey, JSON.stringify(remoteValue));
          localStorage.removeItem(legacyKey);
        } catch {
          /* cache is best effort */
        }
      } else if (!error && key === "meals" && storageKey !== key) {
        // One-time migration from the old all-weeks diet key into the current week.
        // The old remote row is intentionally kept as a safety copy. User data is
        // never deleted by background cleanup or migration.
        const { data: oldMeals, error: oldMealsError } = await supabase
          .from("user_kv")
          .select("value")
          .eq("user_id", userId)
          .eq("key", key)
          .maybeSingle();

        if (!oldMealsError && oldMeals?.value !== undefined) {
          const migrated = oldMeals.value as T;
          if (!cancelled && !changedSinceLoadStartedRef.current) setValue(migrated);
          const version = writeLocalPending(userId, storageKey, migrated);
          enqueueUserKvWrite(userId, storageKey, migrated, version);
        } else if (legacyValue !== undefined) {
          if (!cancelled && !changedSinceLoadStartedRef.current) setValue(legacyValue);
          const version = writeLocalPending(userId, storageKey, legacyValue);
          enqueueUserKvWrite(userId, storageKey, legacyValue, version);
          try { localStorage.removeItem(legacyKey); } catch { /* ignore */ }
        } else if (!cancelled && !changedSinceLoadStartedRef.current) {
          setValue(initial);
        }
      } else if (!error && legacyValue !== undefined) {
        if (!cancelled && !changedSinceLoadStartedRef.current) setValue(legacyValue);
        const version = writeLocalPending(userId, storageKey, legacyValue);
        enqueueUserKvWrite(userId, storageKey, legacyValue, version);
        try { localStorage.removeItem(legacyKey); } catch { /* ignore */ }
      } else if (!cancelled && !changedSinceLoadStartedRef.current && localValue === undefined) {
        setValue(initial);
      }

      const pending = pendingWriteRef.current;
      if (pending !== undefined) {
        pendingWriteRef.current = undefined;
        const version = writeLocalPending(userId, storageKey, pending);
        enqueueUserKvWrite(userId, storageKey, pending, version);
      }

      if (!cancelled) setLoaded(true);
    };

    void load();
    return () => { cancelled = true; };
  }, [key, storageKey]);

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      changedSinceLoadStartedRef.current = true;
      setValue((prev) => {
        const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        const userId = userIdRef.current;

        if (userId) {
          const version = writeLocalPending(userId, storageKey, resolved);
          enqueueUserKvWrite(userId, storageKey, resolved, version);
        } else {
          pendingWriteRef.current = resolved;
        }

        return resolved;
      });
    },
    [storageKey],
  );

  return [value, update, loaded] as const;
}

export const uid = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2, 10);

export const WEEKDAYS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];

export function todayKey(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function startOfWeek(d = new Date()) {
  const date = new Date(d);
  const day = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - day);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function addDays(d: Date, n: number) {
  const date = new Date(d);
  date.setDate(date.getDate() + n);
  return date;
}

export const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export const SHORT_MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export const QUOTES = [
  "Vai desistir antes de começar? Clássico.",
  "Ninguém vem te salvar. Executa.",
  "Motivação acaba às 7h. Sistema não.",
  "Você não está cansado. Está sem disciplina.",
  "Falhar hoje é escolha, não acidente.",
  "Disciplina não é motivação. É sistema.",
  "Desculpa boa não muda resultado nenhum.",
];

export function quoteOfDay() {
  const idx = Math.floor(Date.now() / 86400000) % QUOTES.length;
  return QUOTES[idx];
}

export const currency = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
