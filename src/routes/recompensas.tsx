import { createFileRoute } from "@tanstack/react-router";
import { Crown, Diamond, Flame, LockKeyhole, ShieldCheck, Sparkles, Target, Trophy, Zap, type LucideIcon } from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { addDays, todayKey, useStored } from "@/lib/store";

export const Route = createFileRoute("/recompensas")({
  head: () => ({
    meta: [
      { title: "Recompensas — Outdo" },
      { name: "description", content: "Marcos digitais conquistados pela sua consistência." },
    ],
  }),
  component: Recompensas,
});

type Milestone = { days: number; name: string; description: string; color: string; Icon: LucideIcon };

const MILESTONES: Milestone[] = [
  { days: 3, name: "Partida dada", description: "Você saiu da intenção e começou a executar.", color: "#E0A93A", Icon: Zap },
  { days: 7, name: "Ritmo fechado", description: "Uma semana inteira protegendo a sequência.", color: "#C9D1D9", Icon: Target },
  { days: 14, name: "Sem desculpas", description: "Duas semanas provando que não foi empolgação.", color: "#E96A3A", Icon: Flame },
  { days: 30, name: "Fora da curva", description: "Um mês transformando intenção em padrão.", color: "#D4AF37", Icon: Sparkles },
  { days: 60, name: "Sistema vivo", description: "A rotina já trabalha a favor de quem você quer ser.", color: "#55C58A", Icon: ShieldCheck },
  { days: 90, name: "Modo elite", description: "Noventa dias no nível que poucos sustentam.", color: "#8DB7E8", Icon: Crown },
  { days: 180, name: "Inabalável", description: "Seis meses acumulando prova, não promessa.", color: "#9A7BFF", Icon: Diamond },
  { days: 365, name: "Mente de aço", description: "Um ano inteiro vivendo o sistema Outdo.", color: "#E7E9ED", Icon: Trophy },
];

type Habit = { id: string };

function Recompensas() {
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
  const nextIndex = MILESTONES.findIndex((milestone) => streak < milestone.days);
  const next = nextIndex >= 0 ? MILESTONES[nextIndex] : null;
  const previousDays = nextIndex > 0 ? MILESTONES[nextIndex - 1]!.days : 0;
  const targetSpan = next ? Math.max(1, next.days - previousDays) : 1;
  const progress = next ? Math.max(0, Math.min(100, ((streak - previousDays) / targetSpan) * 100)) : 100;

  return (
    <Screen>
      <ScreenHeader eyebrow="CONSISTÊNCIA / RECOMPENSAS" title="Recompensas" subtitle="Cada medalha é uma prova visível de que você sustentou o processo." />

      <section className="gold-card mt-6 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="outdo-eyebrow">SEQUÊNCIA ATUAL</p>
            <p className="mt-2 font-display text-4xl font-extrabold">{streak} dias</p>
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-muted-foreground">{next ? `Mais ${Math.max(0, next.days - streak)} dias para desbloquear “${next.name}”.` : "Você desbloqueou todas as recompensas atuais."}</p>
          </div>
          <div className="relative grid h-16 w-16 shrink-0 rotate-45 place-items-center rounded-[19px] border border-primary/40 bg-primary/10 text-primary"><Trophy className="h-6 w-6 -rotate-45" /></div>
        </div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${progress}%` }} /></div>
        <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground"><span>{unlockedCount}/{MILESTONES.length} medalhas</span><span>{next ? `meta: ${next.days} dias` : "coleção completa"}</span></div>
        <p className="mt-4 border-t border-primary/15 pt-4 text-center text-xs italic text-muted-foreground">“Você não coleciona dias. Você prova quem está se tornando.”</p>
      </section>

      <section className="mt-5 space-y-3">
        {MILESTONES.map((milestone, index) => {
          const unlocked = streak >= milestone.days;
          const current = !unlocked && index === nextIndex;
          const Icon = milestone.Icon;
          return (
            <article key={milestone.days} className={`card-surface p-4 ${unlocked ? "border-primary/25" : current ? "border-primary/18" : "opacity-75"}`}>
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4">
                <div className="relative grid h-14 w-14 rotate-45 place-items-center rounded-[17px] border" style={{ borderColor: unlocked || current ? milestone.color : "var(--color-border)", background: unlocked ? `linear-gradient(135deg, color-mix(in oklab, ${milestone.color} 24%, var(--color-card)), var(--color-card))` : "var(--color-secondary)", color: unlocked || current ? milestone.color : "var(--color-muted-foreground)" }}>
                  {unlocked || current ? <Icon className="h-5 w-5 -rotate-45" /> : <LockKeyhole className="h-4 w-4 -rotate-45" />}
                  <span className="absolute -right-1.5 -bottom-1.5 grid h-5 w-5 -rotate-45 place-items-center rounded-full border border-border bg-card font-mono text-[7px] text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                </div>
                <div className="min-w-0"><p className="truncate text-sm font-extrabold uppercase tracking-[-0.02em]">{milestone.name}</p><p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{milestone.description}</p></div>
                <span className={`shrink-0 rounded-full border px-2.5 py-1 font-mono text-[8px] font-semibold uppercase ${unlocked ? "border-success/30 bg-success/10 text-success" : current ? "border-primary/25 bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}>{unlocked ? "Liberada" : current ? "Em curso" : `${milestone.days}d`}</span>
              </div>
              {current ? <div className="mt-4"><div className="h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: milestone.color }} /></div><p className="mt-2 text-[9px] text-muted-foreground">{streak} de {milestone.days} dias concluídos</p></div> : null}
            </article>
          );
        })}
      </section>

      <p className="mt-5 text-center text-[10px] leading-relaxed text-muted-foreground">Recompensas digitais. Sem sorteio, sem promessa vazia: o desbloqueio depende da sua sequência real.</p>
    </Screen>
  );
}
