import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";

const userKvWriteQueues = new Map<string, Promise<void>>();

function enqueueUserKvWrite(userId: string, key: string, value: unknown) {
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
    });

  userKvWriteQueues.set(queueKey, next);
  void next
    .catch((error) => {
      console.error(`Outdo: não foi possível sincronizar ${key}`, error);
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
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  const userIdRef = useRef<string | null>(null);
  const changedSinceLoadStartedRef = useRef(false);
  const pendingWriteRef = useRef<T | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    changedSinceLoadStartedRef.current = false;
    setLoaded(false);

    const load = async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id ?? null;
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

      const localKey = `outdo:${userId}:${storageKey}`;
      try {
        const localRaw = localStorage.getItem(localKey);
        if (localRaw && !cancelled && !changedSinceLoadStartedRef.current) {
          setValue(JSON.parse(localRaw) as T);
        }
      } catch {
        /* ignore malformed local cache */
      }

      const { data, error } = await supabase
        .from("user_kv")
        .select("value")
        .eq("user_id", userId)
        .eq("key", storageKey)
        .maybeSingle();

      if (!error && data?.value !== undefined) {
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
        const { data: oldMeals, error: oldMealsError } = await supabase
          .from("user_kv")
          .select("value")
          .eq("user_id", userId)
          .eq("key", key)
          .maybeSingle();

        if (!oldMealsError && oldMeals?.value !== undefined) {
          const migrated = oldMeals.value as T;
          if (!cancelled && !changedSinceLoadStartedRef.current) setValue(migrated);
          try { localStorage.setItem(localKey, JSON.stringify(migrated)); } catch { /* best effort */ }
          enqueueUserKvWrite(userId, storageKey, migrated);
          void supabase.from("user_kv").delete().eq("user_id", userId).eq("key", key);
        } else if (legacyValue !== undefined) {
          if (!cancelled && !changedSinceLoadStartedRef.current) setValue(legacyValue);
          try { localStorage.setItem(localKey, JSON.stringify(legacyValue)); } catch { /* best effort */ }
          enqueueUserKvWrite(userId, storageKey, legacyValue);
          try { localStorage.removeItem(legacyKey); } catch { /* ignore */ }
        } else if (!cancelled && !changedSinceLoadStartedRef.current) {
          setValue(initial);
        }
      } else if (!error && legacyValue !== undefined) {
        if (!cancelled && !changedSinceLoadStartedRef.current) setValue(legacyValue);
        try {
          if (!changedSinceLoadStartedRef.current) localStorage.setItem(localKey, JSON.stringify(legacyValue));
        } catch {
          /* cache is best effort */
        }
        if (!changedSinceLoadStartedRef.current) enqueueUserKvWrite(userId, storageKey, legacyValue);
        try { localStorage.removeItem(legacyKey); } catch { /* ignore */ }
      } else if (!cancelled && !changedSinceLoadStartedRef.current) {
        setValue(initial);
      }

      const pending = pendingWriteRef.current;
      if (pending !== undefined) {
        pendingWriteRef.current = undefined;
        try { localStorage.setItem(localKey, JSON.stringify(pending)); } catch { /* cache is best effort */ }
        enqueueUserKvWrite(userId, storageKey, pending);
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
          try {
            localStorage.setItem(`outdo:${userId}:${storageKey}`, JSON.stringify(resolved));
          } catch {
            /* cache is best effort */
          }
          enqueueUserKvWrite(userId, storageKey, resolved);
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
