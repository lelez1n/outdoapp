import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Archive, CalendarDays, Check, Clock3, Pencil, Plus, Trash2, X } from "lucide-react";
import { EmptyState, Screen, ScreenHeader, Segmented } from "@/components/Screen";
import { OutdoGlyph } from "@/components/OutdoBrand";
import { todayKey, uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/tarefas")({
  head: () => ({
    meta: [
      { title: "Tarefas — Outdo" },
      { name: "description", content: "Tarefas de hoje, futuras e histórico de execução." },
    ],
  }),
  component: Tarefas,
});

type Task = { id: string; title: string; due: string; time?: string; done: boolean; archived: boolean };
type View = "hoje" | "proximas" | "todas";

function Tarefas() {
  const [tasks, setTasks] = useStored<Task[]>("tasks", []);
  const [view, setView] = useState<View>("hoje");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(todayKey());
  const [time, setTime] = useState("");

  const visible = useMemo(() => {
    return tasks
      .filter((task) => {
        if (task.archived) return false;
        if (view === "hoje") return task.due === todayKey();
        if (view === "proximas") return task.due > todayKey();
        return true;
      })
      .sort((a, b) => `${a.due} ${a.time || "23:59"}`.localeCompare(`${b.due} ${b.time || "23:59"}`));
  }, [tasks, view]);

  const doneCount = visible.filter((task) => task.done).length;
  const progress = visible.length ? Math.round((doneCount / visible.length) * 100) : 0;
  const overdue = useMemo(() => tasks.filter((task) => !task.archived && !task.done && task.due < todayKey()).length, [tasks]);

  const startCreate = () => {
    setEditing(null);
    setTitle("");
    setDue(todayKey());
    setTime("");
    setOpen(true);
  };

  const startEdit = (task: Task) => {
    setEditing(task);
    setTitle(task.title);
    setDue(task.due);
    setTime(task.time || "");
    setOpen(true);
  };

  const saveTask = () => {
    if (!title.trim()) return;
    if (editing) {
      setTasks((prev) => prev.map((task) => task.id === editing.id ? { ...task, title: title.trim(), due, time: time || undefined } : task));
    } else {
      setTasks((prev) => [...prev, { id: uid(), title: title.trim(), due, time: time || undefined, done: false, archived: false }]);
    }
    setEditing(null);
    setTitle("");
    setTime("");
    setOpen(false);
  };

  const taskWhen = (task: Task) => {
    const dateLabel = task.due === todayKey() ? "Hoje" : task.due.split("-").reverse().join("/");
    return task.time ? `${dateLabel} · ${task.time}` : dateLabel;
  };

  return (
    <Screen>
      <ScreenHeader
        eyebrow="TASKS / EXECUTION"
        title="Tarefas"
        subtitle="O que tem data não precisa ficar ocupando espaço na cabeça."
        action={<button type="button" aria-label="Adicionar tarefa" onClick={startCreate} className="outdo-primary-button grid h-11 w-11 place-items-center"><Plus className="h-5 w-5" /></button>}
      />

      <section className="card-surface mt-6 grid grid-cols-[1fr_auto] gap-4 p-4">
        <div>
          <p className="outdo-eyebrow">AGORA</p>
          <div className="mt-2 flex items-end gap-2"><span className="font-display text-4xl font-extrabold leading-none">{doneCount}</span><span className="pb-1 text-sm text-muted-foreground">de {visible.length} concluídas</span></div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary transition-[width] duration-150" style={{ width: `${progress}%` }} /></div>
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
          options={[{ value: "hoje", label: "Hoje" }, { value: "proximas", label: "Futuras" }, { value: "todas", label: "Todas" }]}
        />
      </div>

      {open ? (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-background/88 p-4" onClick={() => setOpen(false)}>
          <form className="card-surface w-full max-w-md space-y-3 p-4" onClick={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); saveTask(); }}>
            <div className="flex items-center justify-between gap-3">
              <div><p className="outdo-eyebrow">{editing ? "EDITAR TAREFA" : "NOVA TAREFA"}</p><h2 className="mt-1 font-display text-lg font-extrabold">{editing ? "Editar tarefa" : "Nova tarefa"}</h2></div>
              <button type="button" onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-muted-foreground"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex items-center gap-2 text-primary"><OutdoGlyph name="task" className="h-4 w-4" /><span className="font-mono text-[9px] font-semibold tracking-[0.12em] uppercase">defina e tire da cabeça</span></div>
            <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="O que precisa acontecer?" className="w-full rounded-[3px_12px_12px_12px] border border-border bg-input px-4 py-3.5 text-sm outline-none transition-colors focus:border-primary/60" />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="grid grid-cols-[auto_1fr] items-center gap-3 rounded-[3px_12px_12px_12px] border border-border bg-secondary/55 px-3 py-2.5 text-xs text-muted-foreground"><CalendarDays className="h-4 w-4 text-primary" /><input type="date" value={due} onChange={(event) => setDue(event.target.value)} className="min-w-0 bg-transparent text-foreground outline-none" /></label>
              <label className="grid grid-cols-[auto_1fr] items-center gap-3 rounded-[3px_12px_12px_12px] border border-border bg-secondary/55 px-3 py-2.5 text-xs text-muted-foreground"><Clock3 className="h-4 w-4 text-primary" /><input type="time" value={time} onChange={(event) => setTime(event.target.value)} className="min-w-0 bg-transparent text-foreground outline-none" aria-label="Horário da tarefa" /></label>
            </div>
            <p className="text-[10px] leading-relaxed text-muted-foreground">O horário é opcional. Use quando a tarefa tiver hora marcada, como consulta, reunião ou treino.</p>
            <button type="submit" className="outdo-primary-button w-full py-3 text-sm">{editing ? "Salvar alterações" : "Adicionar à fila"}</button>
          </form>
        </div>
      ) : null}

      {visible.length === 0 ? (
        <div className="mt-5"><EmptyState message={view === "hoje" ? "Nada pendente para hoje." : view === "proximas" ? "Nenhuma tarefa futura cadastrada." : "Sua fila está vazia."} actionLabel="Criar tarefa" onAction={startCreate} /></div>
      ) : (
        <ul className="mt-5 space-y-2">
          {visible.map((task, index) => (
            <li key={task.id} className={`card-surface grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 px-3.5 py-3 transition-colors duration-100 ${task.done ? "border-primary/25 bg-primary/[0.035]" : ""}`}>
              <span className="font-mono text-[8px] text-muted-foreground/65">{String(index + 1).padStart(2, "0")}</span>
              <button
                type="button"
                aria-label={`${task.done ? "Reabrir" : "Concluir"} ${task.title}`}
                onClick={() => setTasks((prev) => prev.map((item) => item.id === task.id ? { ...item, done: !item.done } : item))}
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border transition-all duration-100 active:scale-90 ${
                  task.done
                    ? "border-primary/70 bg-primary text-primary-foreground ring-2 ring-primary/15"
                    : "border-border/80 bg-secondary/75 text-primary hover:border-primary/35 hover:bg-primary/5"
                }`}
              >
                {task.done ? <Check className="h-4 w-4" strokeWidth={3.2} /> : <OutdoGlyph name="task" className="h-3.5 w-3.5" />}
              </button>
              <div className="min-w-0">
                <p className={`truncate text-sm ${task.done ? "line-through text-muted-foreground" : "font-semibold"}`}>{task.title}</p>
                <p className="mt-0.5 text-[9px] text-muted-foreground">{taskWhen(task)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => startEdit(task)} aria-label="Editar tarefa" className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setTasks((prev) => prev.filter((item) => item.id !== task.id))} aria-label="Remover tarefa" className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {doneCount > 0 ? (
        <button type="button" onClick={() => setTasks((prev) => prev.map((task) => task.done ? { ...task, archived: true } : task))} className="mt-4 flex w-full items-center justify-center gap-2 py-3 font-mono text-[9px] font-semibold tracking-[0.08em] text-muted-foreground uppercase"><Archive className="h-3.5 w-3.5" /> arquivar concluídas</button>
      ) : null}
    </Screen>
  );
}
