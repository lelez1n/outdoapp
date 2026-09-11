import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Archive, Plus } from "lucide-react";
import {
  EmptyState,
  Screen,
  ScreenHeader,
  Segmented,
} from "@/components/Screen";
import { addDays, todayKey, uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/tarefas")({
  head: () => ({
    meta: [
      { title: "Tarefas — Outdo" },
      {
        name: "description",
        content: "Tarefas com prazo. Não contam no streak, mas cobram você.",
      },
      { property: "og:title", content: "Tarefas — Outdo" },
      {
        property: "og:description",
        content: "Organize tarefas do dia e da semana com prazo definido.",
      },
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
    (t) =>
      !t.archived && (view === "hoje" ? t.due === todayKey() : t.due <= limit),
  );

  return (
    <Screen>
      <ScreenHeader
        title="Tarefas"
        subtitle="Com prazo. Não contam no streak."
        action={
          <>
            <button
              type="button"
              aria-label="Arquivar concluídas"
              onClick={() =>
                setTasks((prev) =>
                  prev.map((t) => (t.done ? { ...t, archived: true } : t)),
                )
              }
              className="grid h-11 w-11 place-items-center rounded-xl bg-secondary"
            >
              <Archive className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Adicionar tarefa"
              onClick={() => setOpen(true)}
              className="grid h-11 w-11 place-items-center rounded-xl bg-secondary"
            >
              <Plus className="h-5 w-5" />
            </button>
          </>
        }
      />

      <div className="mt-5">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "hoje", label: "Hoje" },
            { value: "semana", label: "Semana" },
          ]}
        />
      </div>

      {open ? (
        <form
          className="card-surface mt-5 space-y-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            setTasks((prev) => [
              ...prev,
              {
                id: uid(),
                title: title.trim(),
                due,
                done: false,
                archived: false,
              },
            ]);
            setTitle("");
            setOpen(false);
          }}
        >
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="O que precisa ser feito"
            className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none"
          />
          <input
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
          >
            Salvar tarefa
          </button>
        </form>
      ) : null}

      {visible.length === 0 ? (
        <EmptyState
          message={
            view === "hoje"
              ? "Nenhuma tarefa para hoje."
              : "Semana vazia. Ou você é rápido, ou está fugindo."
          }
          actionLabel="Adicionar tarefa"
          onAction={() => setOpen(true)}
        />
      ) : (
        <ul className="mt-5 space-y-2">
          {visible.map((t) => (
            <li
              key={t.id}
              className="card-surface flex items-center gap-3 px-4 py-3"
            >
              <button
                type="button"
                aria-label={`Concluir ${t.title}`}
                onClick={() =>
                  setTasks((prev) =>
                    prev.map((x) =>
                      x.id === t.id ? { ...x, done: !x.done } : x,
                    ),
                  )
                }
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border ${
                  t.done
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border"
                }`}
              >
                {t.done ? "✓" : ""}
              </button>
              <div className="min-w-0 flex-1">
                <p className={`truncate ${t.done ? "line-through text-muted-foreground" : ""}`}>
                  {t.title}
                </p>
                <p className="text-xs text-muted-foreground">
                  Prazo: {t.due.split("-").reverse().join("/")}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
