import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Plus, RotateCcw, TimerReset, Trash2, Zap } from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { WEEKDAYS, addDays, startOfWeek, todayKey, useStored } from "@/lib/store";

export const Route = createFileRoute("/foco")({
  head: () => ({
    meta: [
      { title: "Foco — Outdo" },
      { name: "description", content: "Sessões cronometradas para proteger seu tempo e transformar foco em progresso visível." },
    ],
  }),
  component: Foco,
});

type FocusDay = { sessions: number; minutes: number };
type FocusLog = Record<string, FocusDay>;

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function Foco() {
  const [log, setLog] = useStored<FocusLog>("focusLog", {});
  const [savedPresets, setSavedPresets] = useStored<number[]>("focusPresets", [25, 50, 90]);
  const [duration, setDuration] = useState(savedPresets[0] ?? 25);
  const [seconds, setSeconds] = useState((savedPresets[0] ?? 25) * 60);
  const [running, setRunning] = useState(false);
  const [custom, setCustom] = useState("");
  const finishedRef = useRef(false);

  const totalSeconds = duration * 60;
  const progress = totalSeconds ? Math.max(0, Math.min(100, ((totalSeconds - seconds) / totalSeconds) * 100)) : 0;
  const today = todayKey();
  const todayStats = log[today] ?? { sessions: 0, minutes: 0 };

  const weekStart = startOfWeek();
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekData = days.map((day) => log[todayKey(day)] ?? { sessions: 0, minutes: 0 });
  const weekMinutes = weekData.reduce((sum, day) => sum + day.minutes, 0);
  const maxDay = Math.max(60, ...weekData.map((day) => day.minutes));

  useEffect(() => {
    if (!running || seconds <= 0) return;
    const id = window.setInterval(() => setSeconds((prev) => Math.max(0, prev - 1)), 1000);
    return () => window.clearInterval(id);
  }, [running, seconds]);

  useEffect(() => {
    if (seconds !== 0 || !running || finishedRef.current) return;
    finishedRef.current = true;
    setRunning(false);
    setLog((prev) => {
      const current = prev[today] ?? { sessions: 0, minutes: 0 };
      return {
        ...prev,
        [today]: {
          sessions: current.sessions + 1,
          minutes: current.minutes + duration,
        },
      };
    });
  }, [seconds, running, setLog, today, duration]);

  const selectPreset = (minutes: number) => {
    if (running) return;
    setDuration(minutes);
    setSeconds(minutes * 60);
    finishedRef.current = false;
  };

  const addPreset = () => {
    const value = Math.max(1, Math.min(240, Number(custom)));
    if (!Number.isFinite(value) || !value) return;
    if (!savedPresets.includes(value)) setSavedPresets((prev) => [...prev, value].sort((a, b) => a - b));
    setCustom("");
    selectPreset(value);
  };

  const removePreset = (minutes: number) => {
    if ([25, 50, 90].includes(minutes)) return;
    setSavedPresets((prev) => prev.filter((item) => item !== minutes));
    if (duration === minutes) selectPreset(25);
  };

  const reset = () => {
    setSeconds(duration * 60);
    setRunning(false);
    finishedRef.current = false;
  };

  const status = useMemo(() => {
    if (seconds === 0) return "Sessão concluída";
    if (running) return "Proteja esse tempo. O resto espera.";
    if (seconds < totalSeconds) return "Pausado. Volte quando estiver pronto.";
    return "Escolha o tempo e comece.";
  }, [running, seconds, totalSeconds]);

  return (
    <Screen>
      <ScreenHeader
        eyebrow="FOCUS / 05"
        title="Foco"
        subtitle="Você escolhe quanto tempo quer proteger. O Outdo registra o que realmente foi executado."
      />

      <section className="gold-card mt-6 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">SESSÃO ATUAL</p>
            <p className="mt-1 text-xs text-muted-foreground">{status}</p>
          </div>
          <div className="outdo-glyph-box h-11 w-11 text-primary"><TimerReset className="h-5 w-5" /></div>
        </div>

        <div className="mt-5 flex justify-center">
          <div
            className="relative grid h-64 w-64 place-items-center rounded-full p-[8px]"
            style={{ background: `conic-gradient(var(--color-primary) ${progress}%, var(--color-secondary) ${progress}% 100%)` }}
          >
            <div className="grid h-full w-full place-items-center rounded-full border border-border bg-background">
              <div className="text-center">
                <p className="font-display text-6xl font-extrabold tracking-[-0.06em] tabular-nums">{formatTime(seconds)}</p>
                <p className="mt-3 font-mono text-[9px] font-semibold tracking-[0.2em] text-primary uppercase">sem distrações</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {savedPresets.map((minutes) => (
            <div key={minutes} className={`flex items-center overflow-hidden rounded-[3px_11px_11px_11px] border ${duration === minutes ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-muted-foreground"}`}>
              <button
                type="button"
                disabled={running}
                onClick={() => selectPreset(minutes)}
                className="px-3 py-2.5 font-mono text-[10px] font-semibold disabled:opacity-50"
              >
                {minutes} MIN
              </button>
              {![25, 50, 90].includes(minutes) ? (
                <button type="button" disabled={running} onClick={() => removePreset(minutes)} className="grid h-8 w-8 place-items-center border-l border-current/15 opacity-70" aria-label={`Remover sessão de ${minutes} minutos`}>
                  <Trash2 className="h-3 w-3" />
                </button>
              ) : null}
            </div>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            placeholder="Criar sessão personalizada (min)"
            disabled={running}
            className="min-w-0 rounded-[3px_12px_12px_12px] border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/60 disabled:opacity-50"
          />
          <button type="button" onClick={addPreset} disabled={!custom || running} className="outdo-primary-button grid h-12 w-12 place-items-center disabled:opacity-40" aria-label="Salvar tempo personalizado">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 font-mono text-[8px] tracking-[0.06em] text-muted-foreground uppercase">1–240 min · sessões salvas ficam disponíveis nos próximos acessos</p>

        <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={() => {
              if (seconds === 0) {
                setSeconds(duration * 60);
                finishedRef.current = false;
              }
              setRunning((value) => !value);
            }}
            className="outdo-primary-button flex items-center justify-center gap-2 py-3.5"
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? "Pausar sessão" : seconds === 0 ? "Nova sessão" : "Iniciar sessão"}
          </button>
          <button type="button" onClick={reset} aria-label="Resetar cronômetro" className="grid h-12 w-12 place-items-center rounded-[3px_12px_12px_12px] border border-border bg-secondary text-muted-foreground active:scale-95">
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </section>

      <section className="mt-5 grid grid-cols-3 gap-2">
        <Metric label="HOJE" value={String(todayStats.sessions)} sub="sessões" />
        <Metric label="FOCADO" value={String(todayStats.minutes)} sub="min hoje" />
        <Metric label="SEMANA" value={(weekMinutes / 60).toFixed(1)} sub="horas" />
      </section>

      <section className="card-surface mt-5 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">SIGNAL / 7D</p>
            <h2 className="mt-1 font-display text-lg font-extrabold">Tempo protegido</h2>
          </div>
          <Zap className="h-5 w-5 text-primary" />
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1.5">
          {weekData.map((day, i) => {
            const height = day.minutes ? Math.max(12, (day.minutes / maxDay) * 100) : 7;
            return (
              <div key={i} className="text-center">
                <div className="flex h-28 items-end overflow-hidden rounded-[2px_8px_8px_8px] bg-secondary/70">
                  <div className={`w-full ${day.minutes ? "bg-primary/85" : "bg-border/70"}`} style={{ height: `${height}%` }} />
                </div>
                <p className="mt-2 font-mono text-[8px] text-muted-foreground">{WEEKDAYS[i]}</p>
                <p className="mt-0.5 font-mono text-[8px] font-semibold">{day.minutes || "—"}</p>
              </div>
            );
          })}
        </div>
      </section>
    </Screen>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card-surface p-3.5">
      <p className="outdo-eyebrow">{label}</p>
      <p className="mt-2 font-display text-2xl font-extrabold">{value}</p>
      <p className="mt-1 font-mono text-[8px] text-muted-foreground uppercase">{sub}</p>
    </div>
  );
}
