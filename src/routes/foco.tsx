import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, TimerReset, Zap } from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { WEEKDAYS, addDays, startOfWeek, todayKey, useStored } from "@/lib/store";

export const Route = createFileRoute("/foco")({
  head: () => ({
    meta: [
      { title: "Foco — Outdo" },
      {
        name: "description",
        content: "Sessões cronometradas para proteger seu tempo e transformar foco em progresso visível.",
      },
    ],
  }),
  component: Foco,
});

type FocusDay = { sessions: number; minutes: number };
type FocusLog = Record<string, FocusDay>;

const presets = [25, 50, 90];

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function Foco() {
  const [log, setLog] = useStored<FocusLog>("focusLog", {});
  const [duration, setDuration] = useState(25);
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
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
    const id = window.setInterval(() => {
      setSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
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
    setDuration(minutes);
    setSeconds(minutes * 60);
    setRunning(false);
    finishedRef.current = false;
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
    return "Escolha o tempo e comece. Sem complicar.";
  }, [running, seconds, totalSeconds]);

  return (
    <Screen>
      <ScreenHeader
        eyebrow="EXECUÇÃO PROFUNDA"
        title="Foco"
        subtitle="Sessões cronometradas para treinar sua capacidade de ficar em uma coisa até terminar."
      />

      <section className="gold-card mt-6 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">SESSÃO ATUAL</p>
            <p className="mt-1 text-xs text-muted-foreground">{status}</p>
          </div>
          <div className="grid h-11 w-11 place-items-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <TimerReset className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-5 flex justify-center">
          <div
            className="relative grid h-64 w-64 place-items-center rounded-full p-[9px]"
            style={{
              background: `conic-gradient(var(--color-primary) ${progress}%, var(--color-secondary) ${progress}% 100%)`,
            }}
          >
            <div className="grid h-full w-full place-items-center rounded-full border border-border bg-background shadow-[inset_0_0_50px_rgba(0,0,0,0.5)]">
              <div className="text-center">
                <p className="font-display text-6xl font-bold tracking-[-0.06em] tabular-nums">{formatTime(seconds)}</p>
                <p className="mt-3 text-[10px] font-semibold tracking-[0.22em] text-primary uppercase">sem distrações</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          {presets.map((minutes) => (
            <button
              key={minutes}
              type="button"
              onClick={() => selectPreset(minutes)}
              className={`rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                duration === minutes
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-secondary text-muted-foreground"
              }`}
            >
              {minutes} min
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={() => {
              if (seconds === 0) {
                setSeconds(duration * 60);
                finishedRef.current = false;
              }
              setRunning((value) => !value);
            }}
            className="flex items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? "Pausar sessão" : seconds === 0 ? "Nova sessão" : "Iniciar sessão"}
          </button>
          <button
            type="button"
            onClick={reset}
            aria-label="Resetar cronômetro"
            className="grid h-12 w-12 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </section>

      <section className="mt-5 grid grid-cols-3 gap-2">
        <div className="card-surface p-3.5">
          <p className="outdo-eyebrow">HOJE</p>
          <p className="mt-2 font-display text-2xl font-bold">{todayStats.sessions}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">sessões</p>
        </div>
        <div className="card-surface p-3.5">
          <p className="outdo-eyebrow">FOCADO</p>
          <p className="mt-2 font-display text-2xl font-bold">{todayStats.minutes}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">min hoje</p>
        </div>
        <div className="card-surface p-3.5">
          <p className="outdo-eyebrow">SEMANA</p>
          <p className="mt-2 font-display text-2xl font-bold">{(weekMinutes / 60).toFixed(1)}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">horas</p>
        </div>
      </section>

      <section className="card-surface mt-5 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">PROGRESSO</p>
            <h2 className="mt-1 font-display text-lg font-bold">Tempo protegido na semana</h2>
          </div>
          <Zap className="h-5 w-5 text-primary" />
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1.5">
          {weekData.map((day, i) => {
            const height = day.minutes ? Math.max(12, (day.minutes / maxDay) * 100) : 7;
            return (
              <div key={i} className="text-center">
                <div className="flex h-28 items-end overflow-hidden rounded-xl bg-secondary/70">
                  <div className={`w-full rounded-xl ${day.minutes ? "bg-primary/85" : "bg-border/70"}`} style={{ height: `${height}%` }} />
                </div>
                <p className="mt-2 text-[9px] text-muted-foreground">{WEEKDAYS[i]}</p>
                <p className="mt-0.5 text-[9px] font-semibold">{day.minutes || "—"}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-primary/20 bg-primary/[0.055] p-4">
        <p className="text-sm font-semibold">O cronômetro não serve para te pressionar.</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Ele tira a negociação da frente. Durante a sessão, sua única tarefa é continuar no que você decidiu fazer.
        </p>
      </section>
    </Screen>
  );
}
