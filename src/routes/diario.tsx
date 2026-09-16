import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, CalendarDays, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/diario")({
  head: () => ({
    meta: [
      { title: "Diário — Outdo" },
      { name: "description", content: "Registre pensamentos, decisões e aprendizados no seu diário privado." },
    ],
  }),
  component: Diario,
});

type JournalEntry = { id: string; title: string; body: string; createdAt: string; updatedAt: string };

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" });

function Diario() {
  const [entries, setEntries, loaded] = useStored<JournalEntry[]>("journalEntries", []);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const ordered = useMemo(() => [...entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [entries]);

  const openNew = () => {
    setEditingId(null);
    setTitle("");
    setBody("");
    setEditorOpen(true);
  };

  const openEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setBody(entry.body);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditingId(null);
    setTitle("");
    setBody("");
  };

  const save = () => {
    const cleanBody = body.trim();
    if (!cleanBody) return;
    const now = new Date().toISOString();
    const cleanTitle = title.trim() || cleanBody.split(/\n/)[0]!.slice(0, 58) || "Nota sem título";
    setEntries((current) => editingId
      ? current.map((entry) => entry.id === editingId ? { ...entry, title: cleanTitle, body: cleanBody, updatedAt: now } : entry)
      : [{ id: uid(), title: cleanTitle, body: cleanBody, createdAt: now, updatedAt: now }, ...current]);
    closeEditor();
  };

  const remove = (entry: JournalEntry) => {
    if (!window.confirm(`Excluir “${entry.title}”? Essa ação não pode ser desfeita.`)) return;
    setEntries((current) => current.filter((item) => item.id !== entry.id));
  };

  return (
    <Screen>
      <ScreenHeader eyebrow="CLAREZA / REGISTRO" title="Diário" subtitle="Um espaço privado para registrar o que você pensou, decidiu e aprendeu." />

      <section className="gold-card mt-6 p-4">
        <div className="flex items-start gap-3">
          <span className="outdo-glyph-box h-11 w-11 shrink-0 text-primary"><BookOpen className="h-4 w-4" /></span>
          <div><p className="text-sm font-bold">Só você vê</p><p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">As notas ficam vinculadas à sua conta e acompanham você quando trocar de aparelho.</p></div>
        </div>
      </section>

      <section className="mt-5 space-y-3">
        {!loaded ? (
          <div className="card-surface px-5 py-14 text-center text-xs text-muted-foreground">Carregando seu diário...</div>
        ) : ordered.length === 0 ? (
          <div className="card-surface flex min-h-72 flex-col items-center justify-center px-5 py-14 text-center">
            <span className="outdo-glyph-box grid h-14 w-14 place-items-center text-primary"><BookOpen className="h-5 w-5" /></span>
            <p className="mt-4 font-display text-lg font-extrabold">Seu diário começa aqui.</p>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted-foreground">Registre uma ideia, uma decisão ou algo que você não quer esquecer.</p>
            <button type="button" onClick={openNew} className="outdo-primary-button mt-5 flex items-center gap-2 px-5 py-3 text-xs"><Plus className="h-4 w-4" /> Criar primeira nota</button>
          </div>
        ) : ordered.map((entry) => (
          <article key={entry.id} className="card-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="truncate text-sm font-bold">{entry.title}</p><p className="mt-1 flex items-center gap-1.5 font-mono text-[8px] tracking-[0.08em] text-muted-foreground uppercase"><CalendarDays className="h-3 w-3" /> {dateFormatter.format(new Date(entry.updatedAt))}</p></div>
              <div className="flex shrink-0 gap-1.5">
                <button type="button" onClick={() => openEdit(entry)} aria-label={`Editar ${entry.title}`} className="grid h-9 w-9 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => remove(entry)} aria-label={`Excluir ${entry.title}`} className="grid h-9 w-9 place-items-center rounded-xl border border-destructive/25 bg-destructive/[0.06] text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">{entry.body.length > 260 ? `${entry.body.slice(0, 260)}…` : entry.body}</p>
          </article>
        ))}
      </section>

      {ordered.length > 0 ? <button type="button" onClick={openNew} aria-label="Criar nova nota" className="outdo-primary-button fixed right-5 bottom-[7rem] z-40 grid h-14 w-14 place-items-center rounded-full shadow-[0_12px_28px_rgba(0,0,0,0.34)]"><Plus className="h-5 w-5" /></button> : null}

      {editorOpen ? (
        <div className="fixed inset-0 z-[80] flex items-end bg-background/82 p-3 backdrop-blur-sm sm:items-center sm:justify-center" onClick={closeEditor}>
          <section role="dialog" aria-modal="true" aria-label={editingId ? "Editar nota" : "Nova nota"} className="nav-sheet-enter w-full max-w-xl rounded-[5px_22px_22px_22px] border border-primary/25 bg-card p-4 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-3"><div><p className="outdo-eyebrow">DIÁRIO / NOTA</p><h2 className="mt-1 font-display text-xl font-extrabold">{editingId ? "Editar registro" : "Novo registro"}</h2></div><button type="button" onClick={closeEditor} aria-label="Fechar editor" className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground"><X className="h-4 w-4" /></button></div>
            <input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} placeholder="Título (opcional)" className="mt-4 w-full rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/60" />
            <textarea autoFocus value={body} maxLength={6000} onChange={(event) => setBody(event.target.value)} placeholder="Escreva sem filtrar. Este espaço é seu." rows={10} className="mt-2 w-full resize-none rounded-xl border border-border bg-input px-4 py-3 text-sm leading-relaxed outline-none focus:border-primary/60" />
            <button type="button" onClick={save} disabled={!body.trim()} className="outdo-primary-button mt-3 flex w-full items-center justify-center gap-2 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"><Save className="h-4 w-4" /> Salvar nota</button>
          </section>
        </div>
      ) : null}
    </Screen>
  );
}
