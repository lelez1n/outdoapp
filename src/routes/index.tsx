import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Screen, Segmented } from "@/components/Screen";
import {
  SHORT_MONTHS,
  WEEKDAYS,
  addDays,
  quoteOfDay,
  startOfWeek,
  todayKey,
  uid,
  useStored,
} from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Hábitos — Outdo" },
      {
        name: "description",
        content:
          "Acompanhe sua sequência diária de hábitos. Disciplina não é motivação. É sistema.",
      },
      { property: "og:title", content: "Hábitos — Outdo" },
      {
        property: "og:description",
        content: "Sequência, hábitos do dia e desempenho da semana.",
      },
    ],
  }),
  component: Habitos,
});

type Habit = { id: string; emoji: string; name: string };
type Log = Record<string, string[]>;

const DEFAULT_HABITS: Habit[] = [
  { id: "h1", emoji: "🏋️", name: "Treinar" },
  { id: "h2", emoji: "📚", name: "Estudar" },
  { id: "h3", emoji: "💧", name: "Beber água" },
  { id: "h4", emoji: "📖", name: "Ler" },
  { id: "h5", emoji: "🛏️", name: "Arrumar o quarto" },
];

function Habitos() {
  const [habits, setHabits] = useStored<Habit[]>("habits", DEFAULT_HABITS);
  const [log, setLog] = useStored<Log>("habitLog", {});
  const [view, setView] = useState<"hoje" | "semana">("hoje");
  const [weekOffset, setWeekOffset] = useState(0);
  const [novo, setNovo] = useState("");

  const today = todayKey();
  const doneToday = log[today] ?? [];

  const streak = useMemo(() => {
    if (habits.length === 0) return 0;
    let count = 0;
    for (let i = 1; i < 400; i++) {
      const key = todayKey(addDays(new Date(), -i));
      const done = log[key] ?? [];
      if (habits.every((h) => done.includes(h.id))) count++;
      else break;
    }
    if (habits.every((h) => doneToday.includes(h.id))) count++;
    return count;
  }, [habits, log, doneToday]);

  const weekStart = addDays(startOfWeek(), weekOffset * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const toggle = (id: string) =>
    setLog((prev) => {
      const done = prev[today] ?? [];
      return {
        ...prev,
        [today]: done.includes(id)
          ? done.filter((x) => x !== id)
          : [...done, id],
      };
    });

  const perf = days.map((d) => {
    const done = log[todayKey(d)] ?? [];
    return habits.length ? done.length / habits.length : 0;
  });

  return (
    <Screen>
      <div className="flex flex-col items-center pt-6">
        <div className="relative grid h-56 w-56 place-items-center rounded-full border-2 border-border">
          <div className="text-center">
            <div className="font-display text-7xl font-bold">{streak}</div>
            <div className="mt-1 text-sm tracking-[0.3em] text-muted-foreground">
              DIAS
            </div>
          </div>
        </div>
        <p className="mt-8 px-6 text-center text-sm italic text-muted-foreground">
          "{quoteOfDay()}"
        </p>
      </div>

      <div className="mt-6">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "hoje", label: "Hoje" },
            { value: "semana", label: "Semana" },
          ]}
        />
      </div>

      {view === "semana" ? (
        <section className="mt-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              aria-label="Semana anterior"
              className="p-2 text-muted-foreground"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold">
              {weekStart.getDate()}–{addDays(weekStart, 6).getDate()}{" "}
              {SHORT_MONTHS[addDays(weekStart, 6).getMonth()]}
            </span>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              aria-label="Próxima semana"
              className="p-2 text-muted-foreground"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="card-surface mt-3 p-4">
            <p className="text-center text-xs text-muted-foreground">
              Arraste para o lado para ver a semana
            </p>
            <div className="no-scrollbar mt-3 flex gap-6 overflow-x-auto">
              {days.map((d) => {
                const done = log[todayKey(d)] ?? [];
                return (
                  <div key={todayKey(d)} className="min-w-24 flex-1 text-center">
                    <div className="text-xs text-muted-foreground">
                      {WEEKDAYS[(d.getDay() + 6) % 7]}
                    </div>
                    <div className="mt-1 text-xl font-semibold">
                      {d.getDate()}
                    </div>
                    <div className="my-2 h-px bg-border" />
                    <div className="text-xs text-muted-foreground">
                      {habits.length === 0
                        ? "Sem hábitos"
                        : `${done.length}/${habits.length}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <section className="mt-6 space-y-2">
          {habits.map((h) => {
            const done = doneToday.includes(h.id);
            return (
              <div
                key={h.id}
                className="card-surface flex items-center gap-3 px-4 py-3"
              >
                <button
                  type="button"
                  onClick={() => toggle(h.id)}
                  aria-label={`Marcar ${h.name}`}
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border ${
                    done
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border"
                  }`}
                >
                  {done ? "✓" : ""}
                </button>
                <span className="shrink-0 text-lg">{h.emoji}</span>
                <span
                  className={`min-w-0 flex-1 truncate ${done ? "text-muted-foreground line-through" : ""}`}
                >
                  {h.name}
                </span>
                <button
                  type="button"
                  aria-label="Remover hábito"
                  onClick={() =>
                    setHabits((prev) => prev.filter((x) => x.id !== h.id))
                  }
                  className="shrink-0 text-muted-foreground"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}

          <form
            className="flex gap-2 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!novo.trim()) return;
              setHabits((prev) => [
                ...prev,
                { id: uid(), emoji: "🔥", name: novo.trim() },
              ]);
              setNovo("");
            }}
          >
            <input
              value={novo}
              onChange={(e) => setNovo(e.target.value)}
              placeholder="Novo hábito"
              className="min-w-0 flex-1 rounded-xl bg-input px-4 py-3 text-sm outline-none"
            />
            <button
              type="submit"
              className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"
              aria-label="Adicionar hábito"
            >
              <Plus className="h-5 w-5" />
            </button>
          </form>

          <p className="pt-3 text-center text-xs text-muted-foreground">
            Faltou 1 hábito no dia? A sequência zera. Sem exceção.
          </p>
        </section>
      )}

      <section className="card-surface mt-6 p-4">
        <h2 className="text-xs font-semibold tracking-[0.2em] uppercase">
          Desempenho
        </h2>
        <svg viewBox="0 0 300 90" className="mt-4 w-full" role="img" aria-label="Desempenho da semana">
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-foreground"
            points={perf
              .map((p, i) => `${i * 48 + 6},${80 - p * 68}`)
              .join(" ")}
          />
          {perf.map((p, i) => (
            <circle
              key={i}
              cx={i * 48 + 6}
              cy={80 - p * 68}
              r="3"
              className="fill-foreground"
            />
          ))}
        </svg>
        <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
          {WEEKDAYS.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
      </section>
    </Screen>
  );
}
