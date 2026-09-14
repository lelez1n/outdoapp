import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Screen, ScreenHeader, Segmented } from "@/components/Screen";
import { OutdoGlyph, habitGlyphFromName, type OutdoGlyphName } from "@/components/OutdoBrand";
import { ProfileAvatar } from "@/components/ProfileAvatar";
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

const shortcuts: { to: string; label: string; detail: string; glyph: OutdoGlyphName; code: string }[] = [
  { to: "/foco", label: "Foco", detail: "Proteja um bloco de tempo", glyph: "focus", code: "FC" },
  { to: "/sono", label: "Sono", detail: "Registre como a noite foi", glyph: "sleep", code: "SN" },
  { to: "/metas", label: "Metas", detail: "Veja o que realmente andou", glyph: "goal", code: "MT" },
  { to: "/financas", label: "Finanças", detail: "Enxergue o mês sem chute", glyph: "finance", code: "FN" },
];

function signalColor(pct: number) {
  if (pct <= 0) return "#5E626B";
  if (pct < 40) return "#EF5350";
  if (pct < 80) return "#F2B84B";
  return "#43C776";
}

function Habitos() {
  const [name] = useStored("username", "Usuário");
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

  const toggle = (id: string) =>
    setLog((prev) => {
      const done = prev[today] ?? [];
      return { ...prev, [today]: done.includes(id) ? done.filter((item) => item !== id) : [...done, id] };
    });

  return (
    <Screen>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[9px] font-semibold tracking-[0.14em] text-primary uppercase">WELCOME BACK / BEM-VINDO DE VOLTA</p>
          <p className="mt-1 truncate font-display text-lg font-extrabold">{name}</p>
        </div>
        <ProfileAvatar name={name} size={44} />
      </div>

      <ScreenHeader
        eyebrow="TODAY / EXECUTION"
        title="Hoje"
        subtitle="Seu dia não precisa de mais motivação. Precisa deixar claro o que ainda falta fechar."
      />

      <section className="gold-card mt-6 p-4 sm:p-5">
        <div className="absolute right-4 top-4 font-mono text-[9px] tracking-[0.14em] text-primary/55">STREAK / {String(streak).padStart(3, "0")}</div>
        <div className="grid gap-5 sm:grid-cols-[180px_1fr] sm:items-center">
          <div className="mx-auto pt-3 sm:pt-0">
            <div className="relative grid h-40 w-40 place-items-center rounded-full p-[7px]" style={{ background: `conic-gradient(var(--color-primary) ${completion}%, var(--color-secondary) ${completion}% 100%)` }}>
              <div className="grid h-full w-full place-items-center rounded-full border border-border bg-background text-center">
                <div>
                  <p className="font-display text-5xl font-extrabold leading-none">{streak}</p>
                  <p className="mt-1 font-mono text-[9px] font-semibold tracking-[0.22em] text-primary uppercase">active days / dias</p>
                </div>
              </div>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2 text-primary">
              <OutdoGlyph name="today" className="h-4 w-4" />
              <span className="font-mono text-[10px] font-semibold tracking-[0.12em] uppercase">day signal / agora</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-extrabold">{doneToday.length}/{habits.length} hábitos concluídos</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              {completion === 100 ? "Dia fechado. Amanhã começa do zero, mas você não." : `Ainda faltam ${Math.max(habits.length - doneToday.length, 0)}. Sem julgamento, só o placar real.`}
            </p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary transition-[width] duration-150" style={{ width: `${completion}%` }} /></div>
            <div className="mt-2 flex items-center justify-between font-mono text-[9px] text-muted-foreground"><span>EXECUTION</span><span>{completion}%</span></div>
          </div>
        </div>
      </section>

      <div className="mt-6">
        <Segmented value={view} onChange={setView} options={[{ value: "hoje", label: "Hoje" }, { value: "semana", label: "Semana" }]} />
      </div>

      {view === "hoje" ? (
        <section className="mt-5 space-y-2">
          <div className="mb-3 flex items-center justify-between">
            <div><p className="outdo-eyebrow">CLOSE THE DAY / FECHAR</p><h2 className="mt-1 font-display text-lg font-extrabold">Feche o dia</h2></div>
            <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 font-mono text-[10px] font-semibold text-primary">{doneToday.length}/{habits.length}</span>
          </div>

          {habits.map((habit, index) => {
            const done = doneToday.includes(habit.id);
            return (
              <div key={habit.id} className={`card-surface flex items-center gap-3 px-3.5 py-3 transition-colors duration-100 ${done ? "border-primary/28 bg-primary/[0.04]" : ""}`}>
                <button type="button" onClick={() => toggle(habit.id)} aria-label={`Marcar ${habit.name}`} className={`grid h-7 w-7 shrink-0 place-items-center rounded-[2px_8px_8px_8px] border transition-all duration-100 ${done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary"}`}>
                  {done ? "✓" : <span className="font-mono text-[8px] text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>}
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
            <input value={novo} onChange={(event) => setNovo(event.target.value)} placeholder="Novo hábito" className="min-w-0 flex-1 rounded-[3px_12px_12px_12px] border border-border bg-input px-4 py-3 text-sm outline-none transition-colors focus:border-primary/60" />
            <button type="submit" className="outdo-primary-button grid h-12 w-12 shrink-0 place-items-center" aria-label="Adicionar hábito"><Plus className="h-5 w-5" /></button>
          </form>
          <p className="pt-2 text-center text-xs text-muted-foreground">“{quoteOfDay()}”</p>
        </section>
      ) : (
        <section className="mt-5">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setWeekOffset((value) => value - 1)} aria-label="Semana anterior" className="grid h-10 w-10 place-items-center rounded-[3px_12px_12px_12px] border border-border bg-secondary text-muted-foreground active:scale-95"><ChevronLeft className="h-4 w-4" /></button>
            <div className="text-center"><p className="text-sm font-bold">{weekStart.getDate()}–{addDays(weekStart, 6).getDate()} {SHORT_MONTHS[addDays(weekStart, 6).getMonth()]}</p><p className="mt-0.5 font-mono text-[9px] tracking-[0.08em] text-muted-foreground uppercase">weekly consistency / consistência</p></div>
            <button type="button" onClick={() => setWeekOffset((value) => value + 1)} aria-label="Próxima semana" className="grid h-10 w-10 place-items-center rounded-[3px_12px_12px_12px] border border-border bg-secondary text-muted-foreground active:scale-95"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </section>
      )}

      <section className="card-surface mt-6 p-4">
        <div className="flex items-center justify-between"><div><p className="outdo-eyebrow">WEEK SIGNAL / 7D</p><h2 className="mt-1 font-display text-lg font-extrabold">Ritmo da semana</h2></div><span className="font-mono text-[9px] text-muted-foreground">STATUS</span></div>
        <div className="mt-5 flex h-28 items-end gap-2">
          {perf.map((value, index) => {
            const pct = Math.round(value * 100);
            return (
              <div key={index} className="flex flex-1 flex-col items-center justify-end gap-2">
                <div className="flex h-20 w-full items-end overflow-hidden rounded-[2px_7px_7px_7px] bg-secondary/70"><div className="w-full transition-[height] duration-150" style={{ height: `${Math.max(value * 100, 5)}%`, backgroundColor: signalColor(pct) }} /></div>
                <span className="font-mono text-[8px] text-muted-foreground">{WEEKDAYS[index]}</span><span className="font-mono text-[8px] font-semibold" style={{ color: signalColor(pct) }}>{pct}%</span>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex items-center justify-center gap-4 font-mono text-[8px] uppercase text-muted-foreground"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#EF5350]" />baixo</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#F2B84B]" />regular</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#43C776]" />forte</span></div>
      </section>

      <section className="mt-5">
        <div className="mb-3"><p className="outdo-eyebrow">QUICK ACCESS / ATALHOS</p><h2 className="mt-1 font-display text-lg font-extrabold">Continue de onde precisa</h2></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {shortcuts.map(({ to, label, detail, glyph, code }) => (
            <Link key={to} to={to as any} preload="intent" className="card-surface group p-3.5 transition-[transform,border-color] duration-100 active:scale-[0.985]">
              <div className="flex items-start justify-between gap-2"><div className="outdo-glyph-box h-9 w-9 text-primary"><OutdoGlyph name={glyph} className="h-4 w-4" /></div><span className="font-mono text-[8px] text-muted-foreground/60">{code}</span></div>
              <p className="mt-3 text-sm font-bold">{label}</p><p className="mt-1 text-[10px] text-muted-foreground">{detail}</p>
            </Link>
          ))}
        </div>
      </section>
    </Screen>
  );
}
