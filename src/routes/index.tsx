import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Screen, ScreenHeader, Segmented } from "@/components/Screen";
import { OutdoGlyph, habitGlyphFromName, type OutdoGlyphName } from "@/components/OutdoBrand";
import { WeeklyLineChart } from "@/components/WeeklyLineChart";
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
      { title: "Outdo App" },
      { name: "description", content: "Hábitos, foco e progresso diário no Outdo." },
    ],
  }),
  component: Habitos,
});

type Habit = { id: string; name: string; emoji?: string };
type Log = Record<string, string[]>;

const DEFAULT_HABITS: Habit[] = [
  { id: "h1", name: "Treinar" },
  { id: "h2", name: "Estudar" },
  { id: "h3", name: "Beber água" },
  { id: "h4", name: "Ler" },
  { id: "h5", name: "Arrumar o quarto" },
];

const shortcuts: { to: string; label: string; glyph: OutdoGlyphName; code: string }[] = [
  { to: "/foco", label: "Foco", glyph: "focus", code: "FC" },
  { to: "/sono", label: "Sono", glyph: "sleep", code: "SN" },
  { to: "/metas", label: "Metas", glyph: "goal", code: "MT" },
  { to: "/financas", label: "Finanças", glyph: "finance", code: "FN" },
];

function habitSignal(pct: number) {
  if (pct <= 0) return { color: "#5E626B", label: "sem registro" };
  if (pct < 50) return { color: "#EF5350", label: "baixo" };
  if (pct < 75) return { color: "#F2B84B", label: "regular" };
  if (pct < 100) return { color: "#6FCF83", label: "bom" };
  return { color: "#2FBF71", label: "muito bom" };
}

function Habitos() {
  const [habits, setHabits] = useStored<Habit[]>("habits", DEFAULT_HABITS);
  const [log, setLog] = useStored<Log>("habitLog", {});
  const [view, setView] = useState<"hoje" | "semana">("hoje");
  const [weekOffset, setWeekOffset] = useState(0);
  const [novo, setNovo] = useState("");

  const today = todayKey();
  const doneToday = log[today] ?? [];
  const completion = habits.length ? Math.round((doneToday.length / habits.length) * 100) : 0;

  const streak = useMemo(() => {
    if (habits.length === 0) return 0;
    let count = 0;
    for (let i = 1; i < 400; i++) {
      const key = todayKey(addDays(new Date(), -i));
      const done = log[key] ?? [];
      if (habits.every((habit) => done.includes(habit.id))) count++;
      else break;
    }
    if (habits.every((habit) => doneToday.includes(habit.id))) count++;
    return count;
  }, [habits, log, doneToday]);

  const weekStart = addDays(startOfWeek(), weekOffset * 7);
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const perf = days.map((day) => {
    const done = log[todayKey(day)] ?? [];
    return habits.length ? done.length / habits.length : 0;
  });
  const performancePoints = perf.map((value) => {
    const signal = habitSignal(Math.round(value * 100));
    return { value, color: signal.color, label: signal.label === "sem registro" ? "—" : signal.label };
  });

  const toggle = (id: string) =>
    setLog((prev) => {
      const done = prev[today] ?? [];
      return { ...prev, [today]: done.includes(id) ? done.filter((item) => item !== id) : [...done, id] };
    });

  return (
    <Screen>
      <ScreenHeader eyebrow="TODAY / EXECUTION" title="Hoje" />

      <section className="gold-card mt-5 p-4 sm:p-5">
        <div className="grid gap-5 sm:grid-cols-[160px_1fr] sm:items-center">
          <div className="mx-auto">
            <div className="relative grid h-36 w-36 place-items-center rounded-full p-[7px]" style={{ background: `conic-gradient(var(--color-primary) ${completion}%, var(--color-secondary) ${completion}% 100%)` }}>
              <div className="grid h-full w-full place-items-center rounded-full border border-border bg-background text-center">
                <div>
                  <p className="font-display text-5xl font-extrabold leading-none">{streak}</p>
                  <p className="mt-1 text-[10px] font-semibold text-muted-foreground">dias</p>
                </div>
              </div>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Hábitos hoje</p>
            <h2 className="mt-1 font-display text-2xl font-extrabold">{doneToday.length}/{habits.length}</h2>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-primary transition-[width] duration-150" style={{ width: `${completion}%` }} />
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground"><span>Progresso</span><span>{completion}%</span></div>
          </div>
        </div>
      </section>

      <div className="mt-5">
        <Segmented value={view} onChange={setView} options={[{ value: "hoje", label: "Hoje" }, { value: "semana", label: "Semana" }]} />
      </div>

      {view === "hoje" ? (
        <section className="mt-5 space-y-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold">Feche o dia</h2>
            <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[10px] font-semibold text-primary">{doneToday.length}/{habits.length}</span>
          </div>

          {habits.map((habit, index) => {
            const done = doneToday.includes(habit.id);
            return (
              <div key={habit.id} className={`card-surface flex items-center gap-3 px-3.5 py-3 transition-colors duration-100 ${done ? "border-primary/28 bg-primary/[0.04]" : ""}`}>
                <button
                  type="button"
                  onClick={() => toggle(habit.id)}
                  aria-label={`${done ? "Desmarcar" : "Marcar"} ${habit.name}`}
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border transition-all duration-100 active:scale-90 ${
                    done
                      ? "border-primary/70 bg-primary text-primary-foreground ring-2 ring-primary/15"
                      : "border-border/80 bg-secondary/75 text-muted-foreground hover:border-primary/35 hover:bg-primary/5"
                  }`}
                >
                  {done ? <Check className="h-4 w-4" strokeWidth={3.2} /> : <span className="text-[9px] font-bold">{index + 1}</span>}
                </button>
                <div className="outdo-glyph-box h-8 w-8 shrink-0 text-primary"><OutdoGlyph name={habitGlyphFromName(habit.name)} className="h-3.5 w-3.5" /></div>
                <span className={`min-w-0 flex-1 truncate text-sm ${done ? "text-muted-foreground line-through" : "font-semibold"}`}>{habit.name}</span>
                <button type="button" aria-label="Remover hábito" onClick={() => setHabits((prev) => prev.filter((item) => item.id !== habit.id))} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive active:scale-95"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            );
          })}

          <form className="flex gap-2 pt-1" onSubmit={(event) => {
            event.preventDefault();
            if (!novo.trim()) return;
            setHabits((prev) => [...prev, { id: uid(), name: novo.trim() }]);
            setNovo("");
          }}>
            <input value={novo} onChange={(event) => setNovo(event.target.value)} placeholder="Novo hábito" className="min-w-0 flex-1 rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none transition-colors focus:border-primary/60" />
            <button type="submit" className="outdo-primary-button grid h-12 w-12 shrink-0 place-items-center rounded-xl" aria-label="Adicionar hábito"><Plus className="h-5 w-5" /></button>
          </form>
          <p className="pt-2 text-center text-xs text-muted-foreground">“{quoteOfDay()}”</p>
        </section>
      ) : (
        <section className="mt-5">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setWeekOffset((value) => value - 1)} aria-label="Semana anterior" className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground active:scale-95"><ChevronLeft className="h-4 w-4" /></button>
            <div className="text-center"><p className="text-sm font-bold">{weekStart.getDate()}–{addDays(weekStart, 6).getDate()} {SHORT_MONTHS[addDays(weekStart, 6).getMonth()]}</p><p className="mt-0.5 text-[10px] text-muted-foreground">Consistência da semana</p></div>
            <button type="button" onClick={() => setWeekOffset((value) => value + 1)} aria-label="Próxima semana" className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground active:scale-95"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </section>
      )}

      <section className="card-surface mt-6 p-4">
        <div className="flex items-center justify-between gap-3">
          <div><p className="outdo-eyebrow">DESEMPENHO</p><h2 className="mt-1 font-display text-lg font-extrabold">Ritmo da semana</h2></div>
          <span className="text-[10px] text-muted-foreground">7 dias</span>
        </div>
        <div className="mt-4">
          <WeeklyLineChart points={performancePoints} labels={WEEKDAYS} ariaLabel="Desempenho semanal dos hábitos" />
        </div>
      </section>

      <section className="mt-5">
        <h2 className="mb-3 font-display text-lg font-extrabold">Atalhos</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {shortcuts.map(({ to, label, glyph, code }) => (
            <Link key={to} to={to as any} preload="intent" className="card-surface group p-3.5 transition-[transform,border-color] duration-100 active:scale-[0.985]">
              <div className="flex items-start justify-between gap-2"><div className="outdo-glyph-box h-9 w-9 text-primary"><OutdoGlyph name={glyph} className="h-4 w-4" /></div><span className="font-mono text-[8px] text-muted-foreground/60">{code}</span></div>
              <p className="mt-3 text-sm font-bold">{label}</p>
            </Link>
          ))}
        </div>
      </section>
    </Screen>
  );
}
