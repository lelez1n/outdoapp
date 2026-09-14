import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";

export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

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
        if (!cancelled && legacyValue !== undefined) setValue(legacyValue);
        if (!cancelled) setLoaded(true);
        return;
      }

      const localKey = `outdo:${userId}:${key}`;
      try {
        const localRaw = localStorage.getItem(localKey);
        if (localRaw && !cancelled) setValue(JSON.parse(localRaw) as T);
      } catch {
        /* ignore malformed local cache */
      }

      const { data, error } = await supabase
        .from("user_kv")
        .select("value")
        .eq("user_id", userId)
        .eq("key", key)
        .maybeSingle();

      if (!error && data?.value !== undefined) {
        const remoteValue = data.value as T;
        if (!cancelled) setValue(remoteValue);
        try {
          localStorage.setItem(localKey, JSON.stringify(remoteValue));
          localStorage.removeItem(legacyKey);
        } catch {
          /* cache is best effort */
        }
      } else if (!error && legacyValue !== undefined) {
        if (!cancelled) setValue(legacyValue);
        try { localStorage.setItem(localKey, JSON.stringify(legacyValue)); } catch { /* cache is best effort */ }
        const { error: migrationError } = await supabase.from("user_kv").upsert(
          { user_id: userId, key, value: legacyValue as any },
          { onConflict: "user_id,key" },
        );
        if (!migrationError) {
          try { localStorage.removeItem(legacyKey); } catch { /* ignore */ }
        }
      }

      if (!cancelled) setLoaded(true);
    };

    void load();
    return () => { cancelled = true; };
  }, [key]);

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        const userId = userIdRef.current;

        if (userId) {
          try { localStorage.setItem(`outdo:${userId}:${key}`, JSON.stringify(resolved)); } catch { /* cache is best effort */ }
          void supabase.from("user_kv").upsert(
            { user_id: userId, key, value: resolved as any },
            { onConflict: "user_id,key" },
          );
        }

        return resolved;
      });
    },
    [key],
  );

  return [value, update, loaded] as const;
}

export const uid = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2, 10);

export const WEEKDAYS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];

export function todayKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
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
