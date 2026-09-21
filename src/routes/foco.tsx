import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Plus, RotateCcw, TimerReset, Trash2 } from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { WeeklyLineChart } from "@/components/WeeklyLineChart";
import { WEEKDAYS, addDays, startOfWeek, todayKey, useStored } from "@/lib/store";

export const Route = createFileRoute("/foco")({
  head: () => ({ meta: [{ title: "Foco — Outdo" }, { name: "description", content: "Sessões cronometradas e histórico semanal de foco." }] }),
  component: Foco,
});

type FocusDay = { sessions: number; minutes: number };
type FocusLog = Record<string, FocusDay>;

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function focusSignal(minutes: number) {
  if (minutes <= 0) return { color: "#5E626B", label: "sem registro" };
  if (minutes < 30) return { color: "#EF5350", label: "baixo" };
  if (minutes < 90) return { color: "#F2B84B", label: "regular" };
  return { color: "#43C776", label: "bom" };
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
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const weekData = days.map((day) => log[todayKey(day)] ?? { sessions: 0, minutes: 0 });
  const weekMinutes = weekData.reduce((sum, day) => sum + day.minutes, 0);
  const maxDay = Math.max(90, ...weekData.map((day) => day.minutes));
  const focusPoints = weekData.map((day) => {
    const signal = focusSignal(day.minutes);
    return {
      value: day.minutes / maxDay,
      color: signal.color,
      label: day.minutes ? `${day.minutes}m` : "—",
    };
  });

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
      return { ...prev, [today]: { sessions: current.sessions + 1, minutes: current.minutes + duration } };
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
    if (seconds === 0) return "Concluída";
    if (running) return "Em andamento";
    if (seconds < totalSeconds) return "Pausada";
    return "Pronta";
  }, [running, seconds, totalSeconds]);

  return (
    <Screen>
      <ScreenHeader eyebrow="FOCUS / SESSION" title="Foco" />

      <section className="gold-card mt-5 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Sessão atual</p>
            <p className="mt-1 text-sm font-bold">{status}</p>
          </div>
          <div className="outdo-glyph-box h-11 w-11 text-primary"><TimerReset className="h-5 w-5" /></div>
        </div>

        <div className="mt-5 flex justify-center">
          <div className="relative h-56 w-56 sm:h-64 sm:w-64">
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="var(--color-secondary)"
                strokeOpacity="0.55"
                strokeWidth="5.5"
              />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth="5.5"
                strokeLinecap="round"
                pathLength="100"
                strokeDasharray="100"
                strokeDashoffset={100 - progress}
                className="transition-[stroke-dashoffset] duration-300 ease-out"
              />
            </svg>

            <div className="absolute inset-[8px] grid place-items-center rounded-full border border-border bg-background px-4 text-center sm:inset-[9px]">
              <div className="min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {status}
                </p>
                <p className="mt-2 whitespace-nowrap font-display text-5xl font-extrabold tracking-[-0.055em] tabular-nums sm:text-6xl">
                  {formatTime(seconds)}
                </p>
                <p className="mt-2 text-[10px] font-semibold text-muted-foreground">
                  {progress > 0 ? `${Math.round(progress)}% concluído` : "Pronto para começar"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Duração</p>
            <span className="text-[9px] text-muted-foreground">{savedPresets.length} opções</span>
          </div>
          <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
            {savedPresets.map((minutes) => (
              <div key={minutes} className={`flex shrink-0 items-center overflow-hidden rounded-xl border ${duration === minutes ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-muted-foreground"}`}>
                <button type="button" disabled={running} onClick={() => selectPreset(minutes)} className="px-3.5 py-2.5 text-xs font-semibold disabled:opacity-50">{minutes} min</button>
                {![25, 50, 90].includes(minutes) ? (
                  <button type="button" disabled={running} onClick={() => removePreset(minutes)} className="grid h-8 w-8 place-items-center border-l border-current/15 opacity-70" aria-label={`Remover sessão de ${minutes} minutos`}>
                    <Trash2 className="h-3 w-3" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <label className="sr-only" htmlFor="focus-custom-duration">Nova duração em minutos</label>
          <input id="focus-custom-duration" value={custom} onChange={(event) => setCustom(event.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="Adicionar outra duração (min)" disabled={running} className="min-w-0 rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/60 disabled:opacity-50" />
          <button type="button" onClick={addPreset} disabled={!custom || running} className="outdo-primary-button grid h-12 w-12 place-items-center rounded-xl disabled:opacity-40" aria-label="Adicionar duração personalizada"><Plus className="h-4 w-4" /></button>
        </div>

        <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
          <button type="button" onClick={() => { if (seconds === 0) { setSeconds(duration * 60); finishedRef.current = false; } setRunning((value) => !value); }} className="outdo-primary-button flex items-center justify-center gap-2 rounded-xl py-3.5">
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{running ? "Pausar" : seconds === 0 ? "Nova sessão" : "Iniciar"}
          </button>
          <button type="button" onClick={reset} aria-label="Resetar cronômetro" className="grid h-12 w-12 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground active:scale-95"><RotateCcw className="h-4 w-4" /></button>
        </div>
      </section>

      <section className="mt-5 grid grid-cols-3 gap-2">
        <Metric label="Hoje" value={String(todayStats.sessions)} sub="sessões" />
        <Metric label="Focado" value={String(todayStats.minutes)} sub="min" />
        <Metric label="Semana" value={(weekMinutes / 60).toFixed(1)} sub="horas" />
      </section>

      <section className="card-surface mt-5 p-4">
        <div className="flex items-center justify-between gap-3">
          <div><p className="outdo-eyebrow">DESEMPENHO</p><h2 className="mt-1 font-display text-lg font-extrabold">Tempo protegido</h2></div>
          <span className="text-[10px] text-muted-foreground">7 dias</span>
        </div>
        <div className="mt-4">
          <WeeklyLineChart points={focusPoints} labels={WEEKDAYS} ariaLabel="Tempo de foco nos últimos sete dias" />
        </div>
      </section>
    </Screen>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub: string }) {
  return <div className="card-surface p-3.5"><p className="text-[10px] font-semibold text-muted-foreground">{label}</p><p className="mt-2 font-display text-2xl font-extrabold">{value}</p><p className="mt-1 text-[9px] text-muted-foreground">{sub}</p></div>;
}
