import { createFileRoute } from "@tanstack/react-router";
import { Check, Lock, Trophy } from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { addDays, todayKey, useStored } from "@/lib/store";

export const Route = createFileRoute("/recompensas")({
  head: () => ({
    meta: [
      { title: "Conquistas — Outdo" },
      { name: "description", content: "Marcos digitais de consistência construídos pelos seus hábitos." },
    ],
  }),
  component: Conquistas,
});

const MILESTONES = [
  { days: 3, name: "Primeiro ritmo", description: "Três dias seguidos fechando todos os hábitos." },
  { days: 7, name: "Semana fechada", description: "Uma semana inteira sem quebrar a sequência." },
  { days: 14, name: "Consistência", description: "Duas semanas mostrando que não foi empolgação de começo." },
  { days: 30, name: "Marco 30", description: "Um mês de execução diária." },
  { days: 60, name: "Sistema", description: "Sessenta dias transformando rotina em padrão." },
  { days: 90, name: "Elite", description: "Noventa dias de sequência completa." },
] as const;

type Habit = { id: string };

function Conquistas() {
  const [habits] = useStored<Habit[]>("habits", []);
  const [log] = useStored<Record<string, string[]>>("habitLog", {});

  const todayDone = log[todayKey()] ?? [];
  let streak = 0;
  for (let i = 1; i < 400; i++) {
    const done = log[todayKey(addDays(new Date(), -i))] ?? [];
    if (habits.length > 0 && habits.every((habit) => done.includes(habit.id))) streak++;
    else break;
  }
  if (habits.length > 0 && habits.every((habit) => todayDone.includes(habit.id))) streak++;

  const unlockedCount = MILESTONES.filter((milestone) => streak >= milestone.days).length;
  const next = MILESTONES.find((milestone) => streak < milestone.days);
  const previousDays = [...MILESTONES].reverse().find((milestone) => streak >= milestone.days)?.days ?? 0;
  const targetSpan = next ? Math.max(1, next.days - previousDays) : 1;
  const progress = next ? Math.max(0, Math.min(100, ((streak - previousDays) / targetSpan) * 100)) : 100;

  return (
    <Screen>
      <ScreenHeader eyebrow="CONSISTENCY / MILESTONES" title="Conquistas" subtitle="Sem prêmio físico e sem promessa vazia. Aqui o que desbloqueia é a prova visual de que você sustentou o processo." />

      <section className="gold-card mt-6 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="outdo-eyebrow">SEQUÊNCIA ATUAL</p>
            <p className="mt-2 font-display text-4xl font-extrabold">{streak} dias</p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {next ? `Faltam ${Math.max(0, next.days - streak)} dias para ${next.name}.` : "Todos os marcos atuais foram desbloqueados."}
            </p>
          </div>
          <div className="outdo-glyph-box grid h-12 w-12 shrink-0 place-items-center text-primary"><Trophy className="h-5 w-5" /></div>
        </div>

        <div className="mt-5 h-2 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
          <span>{unlockedCount}/{MILESTONES.length} conquistas</span>
          <span>{next ? `${next.days} dias` : "completo"}</span>
        </div>
      </section>

      <section className="mt-5 space-y-3">
        {MILESTONES.map((milestone, index) => {
          const unlocked = streak >= milestone.days;
          return (
            <article key={milestone.days} className={`card-surface grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 ${unlocked ? "border-primary/25" : ""}`}>
              <span className={`grid h-11 w-11 place-items-center rounded-xl border ${unlocked ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}>
                {unlocked ? <Check className="h-5 w-5" strokeWidth={2.8} /> : <Lock className="h-4 w-4" />}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-bold">{milestone.name}</p>
                  <span className="font-mono text-[8px] text-muted-foreground">#{String(index + 1).padStart(2, "0")}</span>
                </div>
                <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{milestone.description}</p>
              </div>
              <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[9px] font-bold ${unlocked ? "border-primary/25 bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>
                {milestone.days}d
              </span>
            </article>
          );
        })}
      </section>

      <p className="mt-5 text-center text-[10px] leading-relaxed text-muted-foreground">Novos marcos podem entrar depois sem transformar consistência em uma loja de brindes.</p>
    </Screen>
  );
}
