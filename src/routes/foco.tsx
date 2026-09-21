import { createFileRoute } from "@tanstack/react-router";
import {
  CircleCheck,
  Clock3,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  TimerReset,
  Trash2,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { WeeklyLineChart } from "@/components/WeeklyLineChart";
import { WEEKDAYS, addDays, startOfWeek, todayKey, useStored } from "@/lib/store";

export const Route = createFileRoute("/foco")({
  head: () => ({
    meta: [
      { title: "Foco — Outdo" },
      {
        name: "description",
        content: "Sessões cronometradas e histórico semanal de foco.",
      },
    ],
  }),
  component: Foco,
});

type FocusDay = { sessions: number; minutes: number };
type FocusLog = Record<string, FocusDay>;

const DAILY_GOAL_MINUTES = 60;
const DEFAULT_PRESETS = [25, 50, 90];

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

function presetMeta(minutes: number) {
  if (minutes === 25) {
    return {
      label: "Sprint",
      description: "Comece sem negociar com a distração.",
      Icon: Zap,
    };
  }

  if (minutes === 50) {
    return {
      label: "Deep Work",
      description: "Para entrar no trabalho de verdade.",
      Icon: Target,
    };
  }

  if (minutes === 90) {
    return {
      label: "Imersão",
      description: "Para blocos longos de atenção.",
      Icon: Flame,
    };
  }

  return {
    label: "Personalizado",
    description: "Uma sessão no seu ritmo.",
    Icon: Clock3,
  };
}

function Foco() {
  const [log, setLog] = useStored<FocusLog>("focusLog", {});
  const [savedPresets, setSavedPresets] = useStored<number[]>(
    "focusPresets",
    DEFAULT_PRESETS,
  );
  const [duration, setDuration] = useState(savedPresets[0] ?? 25);
  const [seconds, setSeconds] = useState((savedPresets[0] ?? 25) * 60);
  const [running, setRunning] = useState(false);
  const [custom, setCustom] = useState("");
  const finishedRef = useRef(false);

  const totalSeconds = duration * 60;
  const progress = totalSeconds
    ? Math.max(0, Math.min(100, ((totalSeconds - seconds) / totalSeconds) * 100))
    : 0;
  const today = todayKey();
  const todayStats = log[today] ?? { sessions: 0, minutes: 0 };
  const weekStart = startOfWeek();
  const days = Array.from({ length: 7 }, (_, index) =>
    addDays(weekStart, index),
  );
  const weekData = days.map(
    (day) => log[todayKey(day)] ?? { sessions: 0, minutes: 0 },
  );
  const weekMinutes = weekData.reduce((sum, day) => sum + day.minutes, 0);
  const weekSessions = weekData.reduce((sum, day) => sum + day.sessions, 0);
  const maxDay = Math.max(90, ...weekData.map((day) => day.minutes));
  const focusPoints = weekData.map((day) => {
    const signal = focusSignal(day.minutes);
    return {
      value: day.minutes / maxDay,
      color: signal.color,
      label: day.minutes ? `${day.minutes}m` : "—",
    };
  });

  const dailyGoalProgress = Math.min(
    100,
    (todayStats.minutes / DAILY_GOAL_MINUTES) * 100,
  );
  const minutesToGoal = Math.max(
    0,
    DAILY_GOAL_MINUTES - todayStats.minutes,
  );

  const focusStreak = useMemo(() => {
    let streak = 0;

    for (let offset = 0; offset < 365; offset += 1) {
      const key = todayKey(addDays(new Date(), -offset));
      if ((log[key]?.minutes ?? 0) > 0) {
        streak += 1;
      } else {
        break;
      }
    }

    return streak;
  }, [log]);

  useEffect(() => {
    if (!running || seconds <= 0) return;
    const id = window.setInterval(
      () => setSeconds((prev) => Math.max(0, prev - 1)),
      1000,
    );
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
    if (!savedPresets.includes(value)) {
      setSavedPresets((prev) =>
        [...prev, value].sort((a, b) => a - b),
      );
    }
    setCustom("");
    selectPreset(value);
  };

  const removePreset = (minutes: number) => {
    if (DEFAULT_PRESETS.includes(minutes)) return;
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

      <section className="relative mt-5 overflow-hidden rounded-2xl border border-primary/20 bg-card p-4 shadow-[0_18px_50px_-32px_hsl(var(--primary)/0.65)] sm:p-6">
        <div
          className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-primary/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-primary/5 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="outdo-eyebrow">PROTEJA SEU TEMPO</p>
            <h2 className="mt-1 font-display text-xl font-extrabold tracking-tight sm:text-2xl">
              Foco é uma habilidade.
            </h2>
            <p className="mt-1.5 max-w-[270px] text-xs leading-relaxed text-muted-foreground">
              Entre na sessão, esqueça o relógio e deixe a Outdo contar o tempo.
            </p>
          </div>

          <div className="outdo-glyph-box h-11 w-11 shrink-0 text-primary">
            <TimerReset className="h-5 w-5" />
          </div>
        </div>

        <div className="relative mt-7 flex justify-center">
          {running ? (
            <div
              className="pointer-events-none absolute inset-8 animate-pulse rounded-full bg-primary/10 blur-3xl"
              aria-hidden="true"
            />
          ) : null}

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
                strokeOpacity="0.65"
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
                <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1">
                  {status === "Concluída" ? (
                    <CircleCheck className="h-3 w-3 text-primary" />
                  ) : status === "Em andamento" ? (
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                  ) : null}
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                    {status}
                  </p>
                </div>

                <p className="mt-3 whitespace-nowrap font-display text-5xl font-extrabold tracking-[-0.055em] tabular-nums sm:text-6xl">
                  {formatTime(seconds)}
                </p>

                <p className="mt-2 text-[10px] font-semibold text-muted-foreground">
                  {progress > 0
                    ? `${Math.round(progress)}% concluído`
                    : "Pronto para começar"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {seconds === 0 ? (
          <div className="relative mt-6 flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold">Sessão protegida.</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                +{duration} min adicionados ao seu foco de hoje.
              </p>
            </div>
          </div>
        ) : null}

        <div className="relative mt-6">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="outdo-eyebrow">ESCOLHA SEU BLOCO</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Quanto tempo você quer proteger agora?
              </p>
            </div>
            <span className="shrink-0 text-[9px] font-semibold text-muted-foreground">
              {savedPresets.length} opções
            </span>
          </div>

          <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
            {savedPresets.map((minutes) => {
              const meta = presetMeta(minutes);
              const PresetIcon = meta.Icon;

              return (
                <div
                  key={minutes}
                  className={`relative flex w-[148px] shrink-0 overflow-hidden rounded-xl border transition-colors ${
                    duration === minutes
                      ? "border-primary/40 bg-primary/10"
                      : "border-border bg-secondary/50"
                  }`}
                >
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => selectPreset(minutes)}
                    className="min-w-0 flex-1 px-3 py-3 text-left disabled:opacity-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-background text-primary">
                        <PresetIcon className="h-3.5 w-3.5" />
                      </span>
                      {duration === minutes ? (
                        <span className="text-[8px] font-bold uppercase tracking-[0.12em] text-primary">
                          ativo
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                      {meta.label}
                    </p>
                    <p className="mt-0.5 font-display text-lg font-extrabold tabular-nums">
                      {minutes}
                      <span className="ml-1 text-[10px] font-semibold text-muted-foreground">
                        min
                      </span>
                    </p>
                    <p className="mt-1 text-[9px] leading-relaxed text-muted-foreground">
                      {meta.description}
                    </p>
                  </button>

                  {!DEFAULT_PRESETS.includes(minutes) ? (
                    <button
                      type="button"
                      disabled={running}
                      onClick={() => removePreset(minutes)}
                      className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-md text-muted-foreground/70 hover:text-foreground disabled:opacity-40"
                      aria-label={`Remover sessão de ${minutes} minutos`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative mt-3 grid grid-cols-[1fr_auto] gap-2">
          <label className="sr-only" htmlFor="focus-custom-duration">
            Nova duração em minutos
          </label>
          <input
            id="focus-custom-duration"
            value={custom}
            onChange={(event) =>
              setCustom(event.target.value.replace(/\D/g, ""))
            }
            inputMode="numeric"
            placeholder="Criar duração personalizada"
            disabled={running}
            className="min-w-0 rounded-xl border border-dashed border-border bg-background/60 px-4 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary/60 disabled:opacity-50"
          />
          <button
            type="button"
            onClick={addPreset}
            disabled={!custom || running}
            className="outdo-primary-button grid h-12 w-12 place-items-center rounded-xl disabled:opacity-40"
            aria-label="Adicionar duração personalizada"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="relative mt-4 grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={() => {
              if (seconds === 0) {
                setSeconds(duration * 60);
                finishedRef.current = false;
              }
              setRunning((value) => !value);
            }}
            className="outdo-primary-button flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold"
          >
            {running ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            {running ? "Pausar" : seconds === 0 ? "Nova sessão" : "Iniciar foco"}
          </button>

          <button
            type="button"
            onClick={reset}
            aria-label="Resetar cronômetro"
            className="grid h-12 w-12 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground transition-transform active:scale-95"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </section>

      <section className="mt-5 grid grid-cols-3 gap-2">
        <Metric icon={Flame} label="Sequência" value={String(focusStreak)} sub="dias" />
        <Metric icon={Clock3} label="Hoje" value={String(todayStats.minutes)} sub="min" />
        <Metric icon={TimerReset} label="Semana" value={String(weekMinutes)} sub="min" />
      </section>

      <section className="card-surface mt-5 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="outdo-eyebrow">META DE HOJE</p>
            <h2 className="mt-1 font-display text-lg font-extrabold">
              Proteja 60 minutos.
            </h2>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Um bloco de foco por vez.
            </p>
          </div>

          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Target className="h-4.5 w-4.5" />
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-xl font-extrabold tabular-nums">
              {todayStats.minutes}
              <span className="ml-1 text-xs font-semibold text-muted-foreground">
                / {DAILY_GOAL_MINUTES} min
              </span>
            </span>
            <span className="text-[10px] font-bold text-primary">
              {Math.round(dailyGoalProgress)}%
            </span>
          </div>

          <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
              style={{ width: `${dailyGoalProgress}%` }}
            />
          </div>

          <p className="mt-2 text-[9px] text-muted-foreground">
            {minutesToGoal > 0
              ? `Faltam ${minutesToGoal} min para completar sua meta de hoje.`
              : "Meta de hoje concluída. Continue enquanto fizer sentido."}
          </p>
        </div>
      </section>

      <section className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="card-surface p-4">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
              <Flame className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                CONSISTÊNCIA
              </p>
              <p className="mt-0.5 font-display text-lg font-extrabold">
                {focusStreak > 0 ? `${focusStreak} dias seguidos` : "Comece hoje"}
              </p>
            </div>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
            Um pouco de foco todos os dias constrói uma sequência que fica visível.
          </p>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
              <CircleCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                ESTA SEMANA
              </p>
              <p className="mt-0.5 font-display text-lg font-extrabold">
                {weekSessions} {weekSessions === 1 ? "sessão" : "sessões"}
              </p>
            </div>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
            Você acumulou {weekMinutes} min de tempo protegido nos últimos 7 dias.
          </p>
        </div>
      </section>

      <section className="card-surface mt-5 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">DESEMPENHO</p>
            <h2 className="mt-1 font-display text-lg font-extrabold">
              Seu tempo protegido
            </h2>
          </div>
          <span className="text-[10px] text-muted-foreground">7 dias</span>
        </div>

        <div className="mt-4">
          <WeeklyLineChart
            points={focusPoints}
            labels={WEEKDAYS}
            ariaLabel="Tempo de foco nos últimos sete dias"
          />
        </div>
      </section>
    </Screen>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Flame;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="card-surface p-3.5">
      <div className="flex items-center gap-2">
        <Icon className="h-3.5 w-3.5 text-primary" />
        <p className="text-[10px] font-semibold text-muted-foreground">{label}</p>
      </div>
      <p className="mt-2 font-display text-2xl font-extrabold tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-[9px] text-muted-foreground">{sub}</p>
    </div>
  );
}
