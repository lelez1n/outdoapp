import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Screen } from "@/components/Screen";
import { useStored } from "@/lib/store";

export const Route = createFileRoute("/mapa")({
  head: () => ({
    meta: [
      { title: "Mapa — Outdo" },
      {
        name: "description",
        content: "Escolha as áreas da vida que importam agora e veja sua evolução.",
      },
      { property: "og:title", content: "Mapa — Outdo" },
      {
        property: "og:description",
        content: "Áreas, metas e ações organizadas em um mapa de evolução.",
      },
    ],
  }),
  component: Mapa,
});

const AREAS = [
  { emoji: "❤️", name: "Saúde" },
  { emoji: "💰", name: "Finanças" },
  { emoji: "💼", name: "Trabalho" },
  { emoji: "📚", name: "Estudos" },
  { emoji: "🧠", name: "Disciplina" },
  { emoji: "🤝", name: "Relacionamentos" },
  { emoji: "✨", name: "Desenvolvimento pessoal" },
];

function Mapa() {
  const [selected, setSelected] = useStored<string[]>("mapAreas", []);
  const [custom, setCustom] = useStored<string[]>("mapCustomAreas", []);
  const [configured, setConfigured] = useStored("mapConfigured", false);
  const [novo, setNovo] = useState("");
  const [step, setStep] = useState<"areas" | "metas" | "acoes">("areas");
  const [focus, setFocus] = useState<string | null>(null);

  const all = [...AREAS, ...custom.map((c) => ({ emoji: "🎯", name: c }))];

  const toggle = (name: string) =>
    setSelected((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name],
    );

  return (
    <Screen>
      <nav className="flex items-center gap-3 text-sm">
        {(["areas", "metas", "acoes"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStep(s)}
            className={`flex items-center gap-1.5 ${step === s ? "font-semibold text-foreground" : "text-muted-foreground"}`}
          >
            {s === "areas" ? "Áreas" : s === "metas" ? "Metas" : "Ações"}
            <span
              className={`h-1.5 w-1.5 rounded-full border border-muted-foreground ${step === s ? "bg-foreground" : ""}`}
            />
          </button>
        ))}
      </nav>

      {!configured ? (
        <>
          <h1 className="mt-4 text-xl font-bold">
            O que você quer desenvolver neste momento?
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Escolha as áreas que realmente importam para você agora.
          </p>

          <div className="mt-10 flex flex-col items-center">
            <div className="grid h-20 w-20 place-items-center rounded-full border border-border bg-secondary" />
            <p className="mt-2 text-sm">Minha evolução</p>
          </div>

          <section className="card-surface mt-10 p-4">
            <h2 className="font-semibold">Áreas da vida</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {all.map((a) => (
                <button
                  key={a.name}
                  type="button"
                  onClick={() => toggle(a.name)}
                  className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 py-3 text-left text-sm ${
                    selected.includes(a.name)
                      ? "border-primary bg-accent"
                      : "border-border bg-card"
                  }`}
                >
                  <span className="shrink-0">{a.emoji}</span>
                  <span className="truncate">{a.name}</span>
                </button>
              ))}
              <form
                className="col-span-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!novo.trim()) return;
                  setCustom((prev) => [...prev, novo.trim()]);
                  toggle(novo.trim());
                  setNovo("");
                }}
              >
                <input
                  value={novo}
                  onChange={(e) => setNovo(e.target.value)}
                  placeholder="Outra área"
                  className="min-w-0 flex-1 rounded-xl border border-dashed border-border bg-transparent px-3 py-3 text-sm outline-none"
                />
                <button
                  type="submit"
                  aria-label="Adicionar área"
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-secondary"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </form>
            </div>
            <button
              type="button"
              disabled={selected.length === 0}
              onClick={() => setConfigured(true)}
              className="mt-4 w-full rounded-xl bg-primary py-4 text-sm font-bold tracking-wide uppercase text-primary-foreground disabled:opacity-40"
            >
              Continuar
            </button>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Você poderá alterar tudo depois.
            </p>
            <button
              type="button"
              onClick={() => setConfigured(true)}
              className="mt-2 w-full text-center text-xs text-muted-foreground underline"
            >
              Configurar depois
            </button>
          </section>
        </>
      ) : (
        <>
          <div className="mt-8 flex flex-col items-center">
            <div className="grid h-28 w-28 place-items-center rounded-full border-2 border-border bg-secondary text-center text-xs font-semibold">
              Minha
              <br />
              evolução
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3">
            {selected.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setFocus(name);
                  setStep("metas");
                }}
                className={`card-surface min-w-0 p-4 text-left ${focus === name ? "border-primary" : ""}`}
              >
                <p className="truncate font-semibold">{name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Metas e ações
                </p>
              </button>
            ))}
          </div>

          {focus ? (
            <section className="card-surface mt-6 p-4">
              <p className="text-xs tracking-[0.2em] uppercase text-muted-foreground">
                {focus}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {step === "acoes"
                  ? "Ação define resultado. Registre a próxima em Tarefas."
                  : "Sem metas nesta área ainda. Crie uma na aba Metas."}
              </p>
            </section>
          ) : null}

          <button
            type="button"
            onClick={() => setConfigured(false)}
            className="mt-6 w-full rounded-xl bg-secondary py-3 text-sm font-semibold"
          >
            Editar áreas
          </button>
        </>
      )}
    </Screen>
  );
}
