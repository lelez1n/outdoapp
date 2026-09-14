import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  MoonStar,
  Plus,
  Target,
  TimerReset,
  Trash2,
  Wallet,
} from "lucide-react";
import { Screen, ScreenHeader, Segmented } from "@/components/Screen";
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
      { title: "Hoje — Outdo" },
      {
        name: "description",
        content: "Seu painel de execução diária: hábitos, foco, sono, metas e progresso em um só lugar.",
      },
      { property: "og:title", content: "Hoje — Outdo" },
      { property: "og:description", content: "Seu sistema diário de execução e progresso." },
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

const shortcuts = [
  { to: "/foco", label: "Foco", detail: "Inicie uma sessão", Icon: TimerReset },
  { to: "/sono", label: "Sono", detail: "Registre sua noite", Icon: MoonStar },
  { to: "/metas", label: "Metas", detail: "Veja o progresso", Icon: Target },
  { to: "/financas", label: "Finanças", detail: "Controle o mês", Icon: Wallet },
] as const;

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
        [today]: done.includes(id) ? done.filter((x) => x !== id) : [...done, id],
      };
    });

  const perf = days.map((d) => {
    const done = log[todayKey(d)] ?? [];
    return habits.length ? done.length / habits.length : 0;
  });

  return (
    <Screen>
      <ScreenHeader
        eyebrow="SEU DIA"
        title="Hoje"
        subtitle="Menos coisa na cabeça. Mais clareza sobre o que precisa ser executado agora."
      />

      <section className="gold-card mt-6 overflow-hidden p-4 sm:p-5">
        <div className="grid gap-5 sm:grid-cols-[180px_1fr] sm:items-center">
          <div className="mx-auto">
            <div
              className="relative grid h-40 w-40 place-items-center rounded-full p-[8px]"
              style={{
                background: `conic-gradient(var(--color-primary) ${completion}%, var(--color-secondary) ${completion}% 100%)`,
              }}
            >
              <div className="grid h-full w-full place-items-center rounded-full border border-border bg-background text-center shadow-inner">
                <div>
                  <p className="font-display text-5xl font-bold leading-none">{streak}</p>
                  <p className="mt-1 text-[10px] font-semibold tracking-[0.28em] text-primary uppercase">dias</p>
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 text-primary">
              <Flame className="h-4 w-4" />
              <span className="text-xs font-semibold tracking-[0.14em] uppercase">Sequência ativa</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold">{doneToday.length}/{habits.length} hábitos concluídos</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              {completion === 100
                ? "Dia completo. Sua sequência avançou."
                : `Faltam ${Math.max(habits.length - doneToday.length, 0)} para fechar o dia sem deixar ponta solta.`}
            </p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${completion}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{completion}% do dia executado</p>
          </div>
        </div>
      </section>

      <section className="mt-5">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">ACESSO RÁPIDO</p>
            <h2 className="mt-1 font-display text-lg font-bold">O que você precisa agora?</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {shortcuts.map(({ to, label, detail, Icon }) => (
            <Link key={to} to={to as any} className="card-surface group p-3.5 transition-all hover:-translate-y-0.5 hover:border-primary/35">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </div>
              <p className="mt-3 text-sm font-semibold">{label}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">{detail}</p>
            </Link>
          ))}
        </div>
      </section>

      <div className="mt-6">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "hoje", label: "Hábitos de hoje" },
            { value: "semana", label: "Visão da semana" },
          ]}
        />
      </div>

      {view === "semana" ? (
        <section className="mt-5">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setWeekOffset((w) => w - 1)} aria-label="Semana anterior" className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-center">
              <p className="text-sm font-semibold">{weekStart.getDate()}–{addDays(weekStart, 6).getDate()} {SHORT_MONTHS[addDays(weekStart, 6).getMonth()]}</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">consistência da semana</p>
            </div>
            <button type="button" onClick={() => setWeekOffset((w) => w + 1)} aria-label="Próxima semana" className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="card-surface mt-3 p-4">
            <div className="grid grid-cols-7 gap-1.5">
              {days.map((d) => {
                const done = log[todayKey(d)] ?? [];
                const pct = habits.length ? Math.round((done.length / habits.length) * 100) : 0;
                return (
                  <div key={todayKey(d)} className="text-center">
                    <p className="text-[9px] text-muted-foreground">{WEEKDAYS[(d.getDay() + 6) % 7]}</p>
                    <div className="mx-auto mt-2 flex h-24 items-end overflow-hidden rounded-xl bg-secondary/75">
                      <div className="w-full rounded-xl bg-primary/85 transition-[height]" style={{ height: `${Math.max(pct, 4)}%` }} />
                    </div>
                    <p className="mt-2 text-xs font-semibold">{d.getDate()}</p>
                    <p className="text-[9px] text-muted-foreground">{pct}%</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <section className="mt-5 space-y-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="outdo-eyebrow">CHECKLIST</p>
              <h2 className="mt-1 font-display text-lg font-bold">Feche o dia</h2>
            </div>
            <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">{doneToday.length}/{habits.length}</span>
          </div>

          {habits.map((h) => {
            const done = doneToday.includes(h.id);
            return (
              <div key={h.id} className={`card-surface flex items-center gap-3 px-3.5 py-3 transition-colors ${done ? "border-primary/25 bg-primary/[0.035]" : ""}`}>
                <button
                  type="button"
                  onClick={() => toggle(h.id)}
                  aria-label={`Marcar ${h.name}`}
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border transition-all ${done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary"}`}
                >
                  {done ? "✓" : ""}
                </button>
                <span className="shrink-0 text-lg">{h.emoji}</span>
                <span className={`min-w-0 flex-1 truncate text-sm ${done ? "text-muted-foreground line-through" : "font-medium"}`}>{h.name}</span>
                <button type="button" aria-label="Remover hábito" onClick={() => setHabits((prev) => prev.filter((x) => x.id !== h.id))} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}

          <form
            className="flex gap-2 pt-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (!novo.trim()) return;
              setHabits((prev) => [...prev, { id: uid(), emoji: "🔥", name: novo.trim() }]);
              setNovo("");
            }}
          >
            <input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Adicionar novo hábito" className="min-w-0 flex-1 rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none transition-colors focus:border-primary/60" />
            <button type="submit" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition-transform active:scale-95" aria-label="Adicionar hábito">
              <Plus className="h-5 w-5" />
            </button>
          </form>

          <p className="pt-2 text-center text-xs text-muted-foreground">“{quoteOfDay()}”</p>
        </section>
      )}

      <section className="card-surface mt-6 p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="outdo-eyebrow">DESEMPENHO</p>
            <h2 className="mt-1 font-display text-lg font-bold">Últimos 7 dias</h2>
          </div>
          <span className="text-xs text-muted-foreground">progresso visível</span>
        </div>
        <div className="mt-5 flex h-28 items-end gap-2">
          {perf.map((p, i) => (
            <div key={i} className="flex flex-1 flex-col items-center justify-end gap-2">
              <div className="flex h-20 w-full items-end overflow-hidden rounded-lg bg-secondary/70">
                <div className="w-full rounded-lg bg-primary/80" style={{ height: `${Math.max(p * 100, 5)}%` }} />
              </div>
              <span className="text-[9px] text-muted-foreground">{WEEKDAYS[i]}</span>
            </div>
          ))}
        </div>
      </section>
    </Screen>
  );
}
