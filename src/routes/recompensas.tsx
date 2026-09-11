import { createFileRoute } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { addDays, todayKey, useStored } from "@/lib/store";

export const Route = createFileRoute("/recompensas")({
  head: () => ({
    meta: [
      { title: "Recompensas — Outdo" },
      {
        name: "description",
        content:
          "Loja de recompensas digitais desbloqueadas por consistência real.",
      },
      { property: "og:title", content: "Recompensas — Outdo" },
      {
        property: "og:description",
        content: "Tiers Starter, Committed, Milestone e Elite por streak.",
      },
    ],
  }),
  component: Recompensas,
});

const TIERS = [
  { name: "Starter", days: 3, items: ["Wallpaper Preto Fosco", "Badge 🔥"] },
  { name: "Committed", days: 14, items: ["Pack 3 wallpapers", "Badge 🚀", "Tema Gelo"] },
  { name: "Milestone", days: 30, items: ["Pack Milestone", "Tema Violeta", "Badge ⚔️"] },
  { name: "Elite", days: 90, items: ["Pack Elite", "Tema Ouro", "Badge 💀", "Diário Elite"] },
];

type Habit = { id: string };

function Recompensas() {
  const [habits] = useStored<Habit[]>("habits", []);
  const [log] = useStored<Record<string, string[]>>("habitLog", {});

  let streak = 0;
  for (let i = 0; i < 400; i++) {
    const done = log[todayKey(addDays(new Date(), -i))] ?? [];
    if (habits.length > 0 && habits.every((h) => done.includes(h.id))) streak++;
    else if (i > 0) break;
  }

  const next = TIERS.find((t) => streak < t.days);

  return (
    <Screen>
      <ScreenHeader
        title="Recompensas"
        subtitle="Consistência paga. Vontade não."
      />

      <div className="card-surface mt-5 p-4">
        <p className="text-xs tracking-[0.2em] uppercase text-muted-foreground">
          Sequência atual
        </p>
        <p className="font-display text-4xl font-bold">{streak} dias</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {next
            ? `Faltam ${next.days - streak} dias para desbloquear o tier ${next.name}.`
            : "Todos os tiers desbloqueados. Agora mantém."}
        </p>
      </div>

      <div className="mt-6 space-y-4">
        {TIERS.map((t) => {
          const unlocked = streak >= t.days;
          return (
            <section
              key={t.name}
              className={`card-surface p-4 ${unlocked ? "" : "opacity-60"}`}
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">{t.name}</h2>
                  <p className="text-xs text-muted-foreground">
                    {t.days} dias de sequência
                  </p>
                </div>
                {unlocked ? (
                  <span className="shrink-0 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                    Liberado
                  </span>
                ) : (
                  <Lock className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-2">
                {t.items.map((item) => (
                  <li
                    key={item}
                    className="min-w-0 truncate rounded-xl bg-secondary px-3 py-3 text-xs"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Screen>
  );
}
