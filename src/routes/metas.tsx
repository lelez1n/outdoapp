import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Archive, ChevronRight, Pencil, Plus, Save, Trash2, Trophy, X } from "lucide-react";
import { BrDateInput } from "@/components/BrDateInput";
import { EmptyState, Screen, ScreenHeader, Segmented } from "@/components/Screen";
import { todayKey, uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/metas")({
  head: () => ({
    meta: [
      { title: "Metas — Outdo" },
      { name: "description", content: "Defina metas de forma simples e acompanhe o progresso real." },
      { property: "og:title", content: "Metas — Outdo" },
      { property: "og:description", content: "Escolha o que quer alcançar, como medir e acompanhe a evolução." },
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
  image?: string;
};

type UnitOption = {
  value: string;
  label: string;
  example: string;
};

const GOAL_IMAGES = [
  { id: "travel", label: "Viagem", tag: "EXPERIÊNCIA", url: "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1000&q=85" },
  { id: "car", label: "Carro", tag: "CONQUISTA", url: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1000&q=85" },
  { id: "money", label: "Dinheiro", tag: "FINANCEIRA", url: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1000&q=85" },
  { id: "body", label: "Corpo", tag: "PESSOAL", url: "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=1000&q=85" },
  { id: "home", label: "Casa", tag: "PATRIMÔNIO", url: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=85" },
  { id: "study", label: "Estudo", tag: "APRENDIZADO", url: "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1000&q=85" },
  { id: "career", label: "Carreira", tag: "TRABALHO", url: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1000&q=85" },
  { id: "lifestyle", label: "Estilo de vida", tag: "VIDA", url: "https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1000&q=85" },
] as const;

function goalImageFromTitle(title: string) {
  const normalized = title.trim().toLocaleLowerCase();
  if (/dinheiro|finan|econom|reserva|juntar|guardar|invest/.test(normalized)) return GOAL_IMAGES[2];
  if (/carro|auto|veículo|veiculo|moto/.test(normalized)) return GOAL_IMAGES[1];
  if (/viagem|viajar|férias|ferias|praia|passagem|intercâmbio|intercambio/.test(normalized)) return GOAL_IMAGES[0];
  if (/shape|corpo|peso|kg|trein|academ|muscula|corrida|correr/.test(normalized)) return GOAL_IMAGES[3];
  if (/casa|apartamento|apto|moradia|lar|móveis|moveis/.test(normalized)) return GOAL_IMAGES[4];
  if (/estud|faculdade|curso|prova|livro|aprender|certifica/.test(normalized)) return GOAL_IMAGES[5];
  if (/trabalho|trabalhar|carreira|negócio|negocio|empresa|projeto|startup|vender|vendas/.test(normalized)) return GOAL_IMAGES[6];
  return GOAL_IMAGES[7];
}

const UNITS: UnitOption[] = [
  { value: "%", label: "Percentual", example: "Ex.: concluir 100% de um projeto" },
  { value: "R$", label: "Dinheiro", example: "Ex.: juntar R$ 5.000" },
  { value: "kg", label: "Peso", example: "Ex.: chegar a 80 kg" },
  { value: "km", label: "Distância", example: "Ex.: correr 10 km" },
  { value: "dias", label: "Dias", example: "Ex.: manter 30 dias de consistência" },
  { value: "vezes", label: "Quantidade", example: "Ex.: treinar 20 vezes no mês" },
  { value: "min", label: "Tempo", example: "Ex.: estudar 600 minutos no mês" },
];

function formatValue(value: number, unit: string) {
  if (unit === "R$") return `R$ ${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`;
  if (unit === "%") return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${unit}`;
}

const emptyForm = () => ({ title: "", target: "100", unit: "%", due: todayKey(), image: GOAL_IMAGES[0].id });

function Metas() {
  const [goals, setGoals] = useStored<Goal[]>("goals", []);
  const [tab, setTab] = useState<"ativas" | "arquivadas">("ativas");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [progressDraft, setProgressDraft] = useState<Record<string, string>>({});
  const [form, setForm] = useState(emptyForm);

  const list = goals.filter((goal) => tab === "ativas" ? !goal.archived : goal.archived);
  const selectedUnit = useMemo(() => UNITS.find((option) => option.value === form.unit) ?? UNITS[0], [form.unit]);

  const startCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setOpen(true);
  };

  const startEdit = (goal: Goal) => {
    setEditingId(goal.id);
    setForm({
      title: goal.title,
      target: String(goal.target).replace(".", ","),
      unit: goal.unit,
      due: goal.due,
      image: goal.image ?? goalImageFromTitle(goal.title).id,
    });
    setOpen(true);
  };

  const closeForm = () => {
    setOpen(false);
    setEditingId(null);
    setForm(emptyForm());
  };

  const removeGoal = (goal: Goal) => {
    if (!window.confirm(`Excluir a meta “${goal.title}”?`)) return;
    setGoals((prev) => prev.filter((item) => item.id !== goal.id));
    setProgressDraft((prev) => {
      const next = { ...prev };
      delete next[goal.id];
      return next;
    });
  };

  const saveProgress = (goal: Goal) => {
    const raw = progressDraft[goal.id] ?? String(goal.current);
    const parsed = Number(raw.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const nextValue = Math.min(goal.target, parsed);
    setGoals((prev) => prev.map((item) => item.id === goal.id ? { ...item, current: nextValue } : item));
    setProgressDraft((prev) => ({ ...prev, [goal.id]: String(nextValue) }));
  };

  return (
    <Screen>
      <ScreenHeader
        title="Metas"
        subtitle="Escolhe o que você quer tirar do papel. Coloca um número. Vai."
        action={
          <button type="button" onClick={startCreate} className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm font-medium">
            <Plus className="h-4 w-4" /> Nova meta
          </button>
        }
      />

      {goals.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="card-surface flex items-center gap-2.5 px-3.5 py-3">
            <Trophy className="h-4 w-4 text-primary" />
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">EM JOGO</p>
              <p className="mt-0.5 font-display text-base font-extrabold">
                {goals.filter((goal) => !goal.archived).length} {goals.filter((goal) => !goal.archived).length === 1 ? "meta" : "metas"}
              </p>
            </div>
          </div>
          <div className="card-surface flex items-center gap-2.5 px-3.5 py-3">
            <ChevronRight className="h-4 w-4 text-primary" />
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">BATIDAS</p>
              <p className="mt-0.5 font-display text-base font-extrabold">
                {goals.filter((goal) => goal.current >= goal.target).length}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[{ value: "ativas", label: "Ativas" }, { value: "arquivadas", label: "Arquivadas" }]}
        />
      </div>

      {open ? (
        <form
          className="card-surface mt-5 space-y-4 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!form.title.trim()) return;
            const target = Number(form.target.replace(",", "."));
            if (!Number.isFinite(target) || target <= 0) return;

            if (editingId) {
              setGoals((prev) => prev.map((goal) => goal.id === editingId
                ? { ...goal, title: form.title.trim(), target, unit: form.unit, due: form.due, image: form.image, current: Math.min(goal.current, target) }
                : goal));
            } else {
              setGoals((prev) => [
                ...prev,
                { id: uid(), title: form.title.trim(), target, current: 0, unit: form.unit, due: form.due, archived: false, image: form.image },
              ]);
            }
            closeForm();
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="outdo-eyebrow">{editingId ? "AJUSTAR ALVO" : "TIRAR DO PAPEL"}</p>
              <h2 className="mt-1 font-display text-lg font-extrabold">{editingId ? "Mexe no que precisar." : "Qual é a próxima?"}</h2>
            </div>
            <button type="button" onClick={closeForm} aria-label="Fechar" className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-muted-foreground"><X className="h-4 w-4" /></button>
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Dá um nome pra meta</label>
            <input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              placeholder="Ex.: Juntar minha reserva de emergência"
              className="mt-2 w-full rounded-xl bg-input px-4 py-3 text-sm outline-none"
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Como você vai saber que chegou?</label>
            <select value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} className="mt-2 w-full rounded-xl bg-input px-4 py-3 text-sm text-foreground outline-none">
              {UNITS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">{selectedUnit.example}</p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Onde você quer chegar?</label>
              <div className="mt-2 flex items-center gap-2 rounded-xl bg-input px-4 py-3">
                {form.unit === "R$" ? <span className="text-sm text-muted-foreground">R$</span> : null}
                <input
                  value={form.target}
                  onChange={(event) => setForm({ ...form, target: event.target.value })}
                  inputMode="decimal"
                  placeholder="100"
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
                {form.unit !== "R$" ? <span className="text-xs font-semibold text-muted-foreground">{form.unit}</span> : null}
              </div>
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Até quando?</label>
              <BrDateInput value={form.due} onChange={(value) => setForm({ ...form, due: value })} className="mt-2 w-full rounded-xl bg-input px-4 py-3 text-sm" aria-label="Prazo da meta" />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Escolhe uma capa</label>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {GOAL_IMAGES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setForm({ ...form, image: option.id })}
                  className={`group overflow-hidden rounded-xl border text-left transition-all ${form.image === option.id ? "border-primary ring-2 ring-primary/20" : "border-border"}`}
                >
                  <img src={option.url} alt={option.label} className="h-20 w-full object-cover transition-transform duration-200 group-hover:scale-105" />
                  <span className={`block px-2 py-1.5 text-[9px] font-semibold ${form.image === option.id ? "text-primary" : "text-muted-foreground"}`}>{option.label}</span>
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="outdo-primary-button w-full rounded-xl py-3 text-sm">{editingId ? "Salvar meta" : "Colocar no jogo"}</button>
        </form>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          message={tab === "ativas" ? "Não deixa as coisas importantes só na cabeça. Coloca uma aqui e começa a mexer." : "Nada arquivado ainda."}
          actionLabel={tab === "ativas" ? "Colocar primeira meta no jogo" : ""}
          onAction={tab === "ativas" ? startCreate : undefined}
        />
      ) : (
        <ul className="mt-5 grid grid-cols-1 gap-3 min-[500px]:grid-cols-2">
          {list.map((goal) => {
            const pct = goal.target > 0 ? Math.min(100, Math.round((goal.current / goal.target) * 100)) : 0;
            const remaining = Math.max(0, goal.target - goal.current);
            const image = GOAL_IMAGES.find((item) => item.id === goal.image) ?? goalImageFromTitle(goal.title);
            return (
              <li key={goal.id} className="card-surface overflow-hidden p-0">
                <div className="relative h-44 w-full overflow-hidden bg-secondary min-[500px]:h-40">
                  <img src={image.url} alt="" className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.02]" loading="lazy" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <span className="rounded-full bg-black/40 px-2 py-1 text-[8px] font-bold tracking-[0.08em] text-white backdrop-blur">{image.tag}</span>
                    <p className="mt-2 break-words text-lg font-extrabold leading-tight text-white">{goal.title}</p>
                    <p className="mt-1 text-[9px] font-medium text-white/75">Prazo {goal.due.split("-").reverse().join("/")}</p>
                  </div>
                  <div className="absolute right-3 top-3 flex gap-1 rounded-xl bg-black/35 p-1 backdrop-blur">
                    <button type="button" onClick={() => startEdit(goal)} aria-label={`Editar ${goal.title}`} className="grid h-8 w-8 place-items-center rounded-lg text-white hover:bg-white/15"><Pencil className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => removeGoal(goal)} aria-label={`Excluir ${goal.title}`} className="grid h-8 w-8 place-items-center rounded-lg text-white hover:bg-white/15"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>

                <div className="p-4">
                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold text-muted-foreground">ANDAMENTO</p>
                      <p className="mt-1 break-words font-display text-xl font-extrabold">{formatValue(goal.current, goal.unit)} <span className="text-xs font-semibold text-muted-foreground">/ {formatValue(goal.target, goal.unit)}</span></p>
                    </div>
                    <span className="shrink-0 rounded-full border border-primary/20 bg-primary/5 px-2.5 py-1 text-[10px] font-bold text-primary">{pct}%</span>
                  </div>

                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
                  </div>

                  {!goal.archived ? (
                    <div className="mt-3 rounded-xl border border-border bg-background/45 p-3">
                      <label className="text-[10px] font-semibold text-muted-foreground">Quanto já andou?</label>
                      <div className="mt-2 flex gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-input px-3">
                          {goal.unit === "R$" ? <span className="text-xs text-muted-foreground">R$</span> : null}
                          <input
                            value={progressDraft[goal.id] ?? String(goal.current)}
                            onChange={(event) => setProgressDraft((prev) => ({ ...prev, [goal.id]: event.target.value }))}
                            inputMode="decimal"
                            aria-label={`Progresso atual de ${goal.title}`}
                            className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none"
                          />
                          {goal.unit !== "R$" ? <span className="text-[10px] font-semibold text-muted-foreground">{goal.unit}</span> : null}
                        </div>
                        <button type="button" onClick={() => saveProgress(goal)} className="outdo-primary-button grid h-11 w-11 shrink-0 place-items-center rounded-xl" aria-label="Salvar progresso">
                          <Save className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => setGoals((prev) => prev.map((item) => item.id === goal.id ? { ...item, archived: !item.archived } : item))}
                    className="mt-3 inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-xs font-semibold"
                  >
                    <Archive className="h-3.5 w-3.5" /> {goal.archived ? "Reativar meta" : "Arquivar meta"}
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
