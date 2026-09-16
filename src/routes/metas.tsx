import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Archive, Pencil, Plus, Save, Trash2, X } from "lucide-react";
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
};

type UnitOption = {
  value: string;
  label: string;
  example: string;
};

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

const emptyForm = () => ({ title: "", target: "100", unit: "%", due: todayKey() });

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
        subtitle="Defina o alvo, escolha como medir e acompanhe o que já avançou."
        action={
          <button type="button" onClick={startCreate} className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm font-medium">
            <Plus className="h-4 w-4" /> Nova meta
          </button>
        }
      />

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
                ? { ...goal, title: form.title.trim(), target, unit: form.unit, due: form.due, current: Math.min(goal.current, target) }
                : goal));
            } else {
              setGoals((prev) => [
                ...prev,
                { id: uid(), title: form.title.trim(), target, current: 0, unit: form.unit, due: form.due, archived: false },
              ]);
            }
            closeForm();
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="outdo-eyebrow">{editingId ? "AJUSTAR META" : "NOVA META"}</p>
              <h2 className="mt-1 font-display text-lg font-extrabold">{editingId ? "Editar meta" : "Defina seu próximo alvo"}</h2>
            </div>
            <button type="button" onClick={closeForm} aria-label="Fechar" className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-muted-foreground"><X className="h-4 w-4" /></button>
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">O que você quer alcançar?</label>
            <input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              placeholder="Ex.: Juntar minha reserva de emergência"
              className="mt-2 w-full rounded-xl bg-input px-4 py-3 text-sm outline-none"
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Como você vai medir essa meta?</label>
            <select value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} className="mt-2 w-full rounded-xl bg-input px-4 py-3 text-sm text-foreground outline-none">
              {UNITS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">{selectedUnit.example}</p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Meta final</label>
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
              <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Prazo</label>
              <input type="date" value={form.due} onChange={(event) => setForm({ ...form, due: event.target.value })} className="mt-2 w-full rounded-xl bg-input px-4 py-3 text-sm outline-none" />
            </div>
          </div>

          <button type="submit" className="outdo-primary-button w-full rounded-xl py-3 text-sm">{editingId ? "Salvar alterações" : "Criar meta"}</button>
        </form>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          message={tab === "ativas" ? "Nenhuma meta ainda. Crie uma e acompanhe o progresso por um número que faça sentido para você." : "Nada arquivado ainda."}
          actionLabel={tab === "ativas" ? "Criar primeira meta" : ""}
          onAction={tab === "ativas" ? startCreate : undefined}
        />
      ) : (
        <ul className="mt-5 space-y-3">
          {list.map((goal) => {
            const pct = goal.target > 0 ? Math.min(100, Math.round((goal.current / goal.target) * 100)) : 0;
            const remaining = Math.max(0, goal.target - goal.current);
            return (
              <li key={goal.id} className="card-surface p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{goal.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Prazo {goal.due.split("-").reverse().join("/")}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="mr-1 shrink-0 font-display text-lg font-bold">{pct}%</span>
                    <button type="button" onClick={() => startEdit(goal)} aria-label={`Editar ${goal.title}`} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => removeGoal(goal)} aria-label={`Excluir ${goal.title}`} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>

                <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${pct}%` }} />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                  <div className="rounded-xl bg-secondary/60 px-3 py-2.5">
                    <p className="text-muted-foreground">Já alcançou</p>
                    <p className="mt-1 font-bold text-foreground">{formatValue(goal.current, goal.unit)}</p>
                  </div>
                  <div className="rounded-xl bg-secondary/60 px-3 py-2.5">
                    <p className="text-muted-foreground">Falta</p>
                    <p className="mt-1 font-bold text-foreground">{formatValue(remaining, goal.unit)}</p>
                  </div>
                </div>

                {!goal.archived ? (
                  <div className="mt-3 rounded-xl border border-border bg-background/45 p-3">
                    <label className="text-[10px] font-semibold text-muted-foreground">Atualize seu progresso</label>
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
              </li>
            );
          })}
        </ul>
      )}
    </Screen>
  );
}
