import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import {
  EmptyState,
  Screen,
  ScreenHeader,
  Segmented,
} from "@/components/Screen";
import { todayKey, uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/metas")({
  head: () => ({
    meta: [
      { title: "Metas — Outdo" },
      {
        name: "description",
        content: "Seu alvo, seu prazo, seu progresso. Metas de qualquer natureza.",
      },
      { property: "og:title", content: "Metas — Outdo" },
      {
        property: "og:description",
        content: "Defina alvo, prazo e acompanhe o progresso de cada meta.",
      },
    ],
  }),
  component: Metas,
});

type Goal = {
  id: string;
  title: string;
  target: number;
  current: number;
  unit: string;
  due: string;
  archived: boolean;
};

function Metas() {
  const [goals, setGoals] = useStored<Goal[]>("goals", []);
  const [tab, setTab] = useState<"ativas" | "arquivadas">("ativas");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    target: "100",
    unit: "%",
    due: todayKey(),
  });

  const list = goals.filter((g) =>
    tab === "ativas" ? !g.archived : g.archived,
  );

  return (
    <Screen>
      <ScreenHeader
        title="Metas"
        subtitle="Seu alvo, seu prazo, seu progresso."
        action={
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm font-medium"
          >
            <Plus className="h-4 w-4" /> Nova meta
          </button>
        }
      />
      <p className="mt-3 text-sm italic text-muted-foreground">
        "Cada pequeno avanço é uma prova de compromisso."
      </p>

      <div className="mt-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "ativas", label: "Ativas" },
            { value: "arquivadas", label: "Arquivadas" },
          ]}
        />
      </div>

      {open ? (
        <form
          className="card-surface mt-5 space-y-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.title.trim()) return;
            setGoals((prev) => [
              ...prev,
              {
                id: uid(),
                title: form.title.trim(),
                target: Number(form.target) || 100,
                current: 0,
                unit: form.unit || "%",
                due: form.due,
                archived: false,
              },
            ]);
            setForm({ title: "", target: "100", unit: "%", due: todayKey() });
            setOpen(false);
          }}
        >
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Qual é a meta"
            className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              value={form.target}
              onChange={(e) => setForm({ ...form, target: e.target.value })}
              inputMode="numeric"
              placeholder="Alvo"
              className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none"
            />
            <input
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              placeholder="Unidade (kg, R$, %)"
              className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none"
            />
          </div>
          <input
            type="date"
            value={form.due}
            onChange={(e) => setForm({ ...form, due: e.target.value })}
            className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
          >
            Criar meta
          </button>
        </form>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          message={
            tab === "ativas"
              ? "Nenhuma meta ainda."
              : "Nada arquivado. Termine alguma coisa primeiro."
          }
          actionLabel={tab === "ativas" ? "Criar primeira meta" : undefined}
          onAction={tab === "ativas" ? () => setOpen(true) : undefined}
        />
      ) : (
        <ul className="mt-5 space-y-3">
          {list.map((g) => {
            const pct = Math.min(100, Math.round((g.current / g.target) * 100));
            return (
              <li key={g.id} className="card-surface p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{g.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Prazo {g.due.split("-").reverse().join("/")} · {g.current}/
                      {g.target} {g.unit}
                    </p>
                  </div>
                  <span className="shrink-0 font-display text-lg font-bold">
                    {pct}%
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setGoals((prev) =>
                        prev.map((x) =>
                          x.id === g.id
                            ? {
                                ...x,
                                current: Math.min(
                                  x.target,
                                  x.current + Math.ceil(x.target / 10),
                                ),
                              }
                            : x,
                        ),
                      )
                    }
                    className="rounded-full bg-secondary px-4 py-2 text-xs font-semibold"
                  >
                    Registrar avanço
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setGoals((prev) =>
                        prev.map((x) =>
                          x.id === g.id ? { ...x, archived: !x.archived } : x,
                        ),
                      )
                    }
                    className="rounded-full bg-secondary px-4 py-2 text-xs font-semibold"
                  >
                    {g.archived ? "Reativar" : "Arquivar"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Screen>
  );
}
