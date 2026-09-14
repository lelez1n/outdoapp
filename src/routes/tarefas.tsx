import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Archive, CalendarDays, Plus } from "lucide-react";
import { EmptyState, Screen, ScreenHeader, Segmented } from "@/components/Screen";
import { OutdoGlyph } from "@/components/OutdoBrand";
import { addDays, todayKey, uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/tarefas")({
  head: () => ({
    meta: [
      { title: "Tarefas — Outdo" },
      { name: "description", content: "Tarefas com prazo, ordem e execução rápida." },
      { property: "og:title", content: "Tarefas — Outdo" },
      { property: "og:description", content: "Organize tarefas do dia e da semana com prazo definido." },
    ],
  }),
  component: Tarefas,
});

type Task = {
  id: string;
  title: string;
  due: string;
  done: boolean;
  archived: boolean;
};

function Tarefas() {
  const [tasks, setTasks] = useStored<Task[]>("tasks", []);
  const [view, setView] = useState<"hoje" | "semana">("hoje");
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(todayKey());

  const limit = todayKey(addDays(new Date(), 7));
  const visible = tasks.filter(
    (t) => !t.archived && (view === "hoje" ? t.due === todayKey() : t.due <= limit),
  );
  const doneCount = visible.filter((t) => t.done).length;
  const progress = visible.length ? Math.round((doneCount / visible.length) * 100) : 0;
  const overdue = useMemo(
    () => tasks.filter((t) => !t.archived && !t.done && t.due < todayKey()).length,
    [tasks],
  );

  return (
    <Screen>
      <ScreenHeader
        eyebrow="QUEUE / EXECUTION"
        title="Tarefas"
        subtitle="Uma fila clara do que precisa sair da cabeça e virar ação."
        action={
          <button
            type="button"
            aria-label="Adicionar tarefa"
            onClick={() => setOpen((value) => !value)}
            className="outdo-primary-button grid h-11 w-11 place-items-center"
          >
            <Plus className="h-5 w-5" />
          </button>
        }
      />

      <section className="card-surface mt-6 grid grid-cols-[1fr_auto] gap-4 p-4">
        <div>
          <p className="outdo-eyebrow">STATUS / NOW</p>
          <div className="mt-2 flex items-end gap-2">
            <span className="font-display text-4xl font-extrabold leading-none">{doneCount}</span>
            <span className="pb-1 text-sm text-muted-foreground">de {visible.length} concluídas</span>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full bg-primary transition-[width] duration-150" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <div className="min-w-20 border-l border-border pl-4 text-right">
          <p className="font-mono text-[8px] tracking-[0.1em] text-muted-foreground uppercase">atrasadas</p>
          <p className={`mt-1 font-display text-2xl font-extrabold ${overdue ? "text-destructive" : "text-foreground"}`}>{overdue}</p>
        </div>
      </section>

      <div className="mt-5">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "hoje", label: "Hoje" },
            { value: "semana", label: "7 dias" },
          ]}
        />
      </div>

      {open ? (
        <form
          className="card-surface mt-4 space-y-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            setTasks((prev) => [
              ...prev,
              { id: uid(), title: title.trim(), due, done: false, archived: false },
            ]);
            setTitle("");
            setOpen(false);
          }}
        >
          <div className="flex items-center gap-2 text-primary">
            <OutdoGlyph name="task" className="h-4 w-4" />
            <span className="font-mono text-[9px] font-semibold tracking-[0.12em] uppercase">nova entrada</span>
          </div>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="O que precisa acontecer?"
            className="w-full rounded-[3px_12px_12px_12px] border border-border bg-input px-4 py-3.5 text-sm outline-none transition-colors focus:border-primary/60"
          />
          <label className="grid grid-cols-[auto_1fr] items-center gap-3 rounded-[3px_12px_12px_12px] border border-border bg-secondary/55 px-3 py-2.5 text-xs text-muted-foreground">
            <CalendarDays className="h-4 w-4 text-primary" />
            <input
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              className="min-w-0 bg-transparent text-foreground outline-none"
            />
          </label>
          <button type="submit" className="outdo-primary-button w-full py-3 text-sm">Adicionar à fila</button>
        </form>
      ) : null}

      {visible.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            message={view === "hoje" ? "Fila zerada por hoje." : "Nenhuma tarefa nos próximos 7 dias."}
            actionLabel="Criar tarefa"
            onAction={() => setOpen(true)}
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-2">
          {visible.map((t, index) => (
            <li
              key={t.id}
              className={`card-surface grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 px-3.5 py-3 transition-colors duration-100 ${t.done ? "border-primary/25 bg-primary/[0.035]" : ""}`}
            >
              <span className="font-mono text-[8px] text-muted-foreground/65">{String(index + 1).padStart(2, "0")}</span>
              <button
                type="button"
                aria-label={`Concluir ${t.title}`}
                onClick={() =>
                  setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))
                }
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-[2px_9px_9px_9px] border transition-all duration-100 ${
                  t.done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-primary"
                }`}
              >
                {t.done ? "✓" : <OutdoGlyph name="task" className="h-3.5 w-3.5" />}
              </button>
              <div className="min-w-0">
                <p className={`truncate text-sm ${t.done ? "line-through text-muted-foreground" : "font-semibold"}`}>{t.title}</p>
                <p className="mt-0.5 font-mono text-[8px] tracking-[0.04em] text-muted-foreground uppercase">
                  {t.due === todayKey() ? "vence hoje" : `prazo ${t.due.split("-").reverse().join("/")}`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {doneCount > 0 ? (
        <button
          type="button"
          onClick={() => setTasks((prev) => prev.map((t) => (t.done ? { ...t, archived: true } : t)))}
          className="mt-4 flex w-full items-center justify-center gap-2 py-3 font-mono text-[9px] font-semibold tracking-[0.08em] text-muted-foreground uppercase"
        >
          <Archive className="h-3.5 w-3.5" /> arquivar concluídas
        </button>
      ) : null}
    </Screen>
  );
}
