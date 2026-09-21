import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, CalendarDays, Heart, Pencil, Plus, Save, Search, Sparkles, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/diario")({
  head: () => ({
    meta: [
      { title: "Diário — Outdo" },
      { name: "description", content: "Registre pensamentos, decisões e aprendizados no seu diário." },
    ],
  }),
  component: Diario,
});

type JournalMood = "leve" | "focado" | "neutro" | "pesado";
type JournalEntry = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  mood?: JournalMood;
  gratitudes?: string[];
};

const MOODS: { id: JournalMood; label: string; symbol: string }[] = [
  { id: "leve", label: "Leve", symbol: "○" },
  { id: "focado", label: "Focado", symbol: "◎" },
  { id: "neutro", label: "Neutro", symbol: "—" },
  { id: "pesado", label: "Pesado", symbol: "●" },
];

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
const timeFormatter = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

function Diario() {
  const [entries, setEntries, loaded] = useStored<JournalEntry[]>("journalEntries", []);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [mood, setMood] = useState<JournalMood>("focado");
  const [gratitudes, setGratitudes] = useState<string[]>(["", "", ""]);
  const [search, setSearch] = useState("");

  const ordered = useMemo(() => [...entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [entries]);
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR");
    if (!query) return ordered;
    return ordered.filter((entry) => `${entry.title} ${entry.body}`.toLocaleLowerCase("pt-BR").includes(query));
  }, [ordered, search]);
  const now = new Date();
  const monthCount = entries.filter((entry) => {
    const date = new Date(entry.createdAt);
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  }).length;

  const openNew = () => {
    setEditingId(null);
    setTitle("");
    setBody("");
    setMood("focado");
    setGratitudes(["", "", ""]);
    setEditorOpen(true);
  };

  const openEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setBody(entry.body);
    setMood(entry.mood ?? "neutro");
    setGratitudes(entry.gratitudes ?? ["", "", ""]);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditingId(null);
    setTitle("");
    setBody("");
    setGratitudes(["", "", ""]);
  };

  const save = () => {
    const cleanBody = body.trim();
    if (!cleanBody) return;
    const timestamp = new Date().toISOString();
    const cleanTitle = title.trim() || cleanBody.split(/\n/)[0]!.slice(0, 58) || "Nota sem título";
    setEntries((current) => editingId
      ? current.map((entry) => entry.id === editingId ? { ...entry, title: cleanTitle, body: cleanBody, mood, gratitudes, updatedAt: timestamp } : entry)
      : [{ id: uid(), title: cleanTitle, body: cleanBody, mood, gratitudes, createdAt: timestamp, updatedAt: timestamp }, ...current]);
    closeEditor();
  };

  const remove = (entry: JournalEntry) => {
    setEntries((current) => current.filter((item) => item.id !== entry.id));
  };

  const updateGratitude = (index: number, value: string) => {
    setGratitudes((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  return (
    <Screen>
      <ScreenHeader eyebrow="CLAREZA / REGISTRO" title="Diário" subtitle="Coloque no papel o que precisa ficar claro." />

      <section className="mt-6 grid grid-cols-2 gap-3">
        <div className="card-surface p-4"><p className="font-mono text-[8px] tracking-[0.12em] text-muted-foreground uppercase">Registros</p><p className="mt-2 font-display text-2xl font-extrabold">{entries.length}</p><p className="mt-1 text-[9px] text-muted-foreground">no total</p></div>
        <div className="card-surface p-4"><p className="font-mono text-[8px] tracking-[0.12em] text-muted-foreground uppercase">Este mês</p><p className="mt-2 font-display text-2xl font-extrabold">{monthCount}</p><p className="mt-1 text-[9px] text-muted-foreground">novos registros</p></div>
      </section>

      {entries.length > 0 ? (
        <label className="card-surface mt-5 flex items-center gap-3 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar no diário" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          {search ? <button type="button" onClick={() => setSearch("")} aria-label="Limpar busca" className="grid h-7 w-7 place-items-center rounded-lg bg-secondary text-muted-foreground"><X className="h-3.5 w-3.5" /></button> : null}
        </label>
      ) : null}

      <div className="mt-6 flex items-end justify-between gap-3 px-1"><div><p className="outdo-eyebrow">SEUS REGISTROS</p><h2 className="mt-1 font-display text-lg font-extrabold">O que ficou marcado</h2></div>{entries.length > 0 ? <button type="button" onClick={() => openNew()} className="flex items-center gap-1.5 text-[10px] font-bold text-primary"><Plus className="h-3.5 w-3.5" /> Nova nota</button> : null}</div>

      <section className="mt-3 space-y-3">
        {!loaded ? (
          <div className="card-surface px-5 py-14 text-center text-xs text-muted-foreground">Carregando registros...</div>
        ) : entries.length === 0 ? (
          <div className="card-surface flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="outdo-glyph-box grid h-14 w-14 place-items-center text-primary"><BookOpen className="h-5 w-5" /></span>
            <p className="mt-4 font-display text-lg font-extrabold">Ainda não há registros.</p>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted-foreground">Comece por uma decisão, um aprendizado ou algo que não quer levar para amanhã.</p>
            <button type="button" onClick={() => openNew()} className="mt-5 flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/10 px-5 py-3 text-xs font-bold text-primary"><Plus className="h-4 w-4" /> Criar primeiro registro</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="card-surface px-5 py-12 text-center"><p className="text-sm font-bold">Nenhum registro encontrado.</p><p className="mt-2 text-xs text-muted-foreground">Tente buscar por outra palavra.</p></div>
        ) : filtered.map((entry) => {
          const moodInfo = MOODS.find((item) => item.id === entry.mood);
          return (
            <article key={entry.id} className="card-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><div className="flex items-center gap-2"><p className="truncate text-sm font-bold">{entry.title}</p>{moodInfo ? <span className="shrink-0 rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[8px] text-muted-foreground">{moodInfo.symbol} {moodInfo.label}</span> : null}</div><p className="mt-1 flex items-center gap-1.5 font-mono text-[8px] tracking-[0.08em] text-muted-foreground uppercase"><CalendarDays className="h-3 w-3" /> {dateFormatter.format(new Date(entry.updatedAt))} · {timeFormatter.format(new Date(entry.updatedAt))}</p></div>
                <div className="flex shrink-0 gap-1.5"><button type="button" onClick={() => openEdit(entry)} aria-label={`Editar ${entry.title}`} className="grid h-9 w-9 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground"><Pencil className="h-3.5 w-3.5" /></button><button type="button" onClick={() => remove(entry)} aria-label={`Excluir ${entry.title}`} className="grid h-9 w-9 place-items-center rounded-xl border border-destructive/25 bg-destructive/[0.06] text-destructive"><Trash2 className="h-3.5 w-3.5" /></button></div>
              </div>
              {entry.gratitudes && entry.gratitudes.some(g => g.trim()) ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {entry.gratitudes.filter(g => g.trim()).map((g, i) => (
                    <span key={i} className="flex items-center gap-1 rounded-md bg-secondary/50 px-2 py-1 text-[10px] text-muted-foreground">
                      <Sparkles className="h-2.5 w-2.5 text-primary" /> {g}
                    </span>
                  ))}
                </div>
              ) : null}
              <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">{entry.body.length > 280 ? `${entry.body.slice(0, 280)}…` : entry.body}</p>
            </article>
          );
        })}
      </section>

      {editorOpen ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-background/82 p-3 backdrop-blur-sm sm:items-center sm:justify-center" onClick={closeEditor}>
          <section role="dialog" aria-modal="true" aria-label={editingId ? "Editar registro" : "Novo registro"} className="nav-sheet-enter max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-[22px] border border-primary/25 bg-card p-4 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-3"><div><p className="outdo-eyebrow">DIÁRIO / NOTA</p><h2 className="mt-1 font-display text-xl font-extrabold">{editingId ? "Editar registro" : "Novo registro"}</h2></div><button type="button" onClick={closeEditor} aria-label="Fechar editor" className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground"><X className="h-4 w-4" /></button></div>
            <input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} placeholder="Dê um título (opcional)" className="mt-4 w-full rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/60" />
            <textarea autoFocus value={body} maxLength={6000} onChange={(event) => setBody(event.target.value)} placeholder="O que precisa ficar registrado?" rows={9} className="mt-2 w-full resize-none rounded-xl border border-border bg-input px-4 py-3 text-sm leading-relaxed outline-none focus:border-primary/60" />

            <div className="mt-4">
              <p className="font-mono text-[8px] tracking-[0.12em] text-muted-foreground uppercase">Ritual de Gratidão</p>
              <div className="mt-2 space-y-2">
                {gratitudes.map((g, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Heart className="h-3 w-3 shrink-0 text-primary/60" />
                    <input
                      value={g}
                      onChange={(e) => updateGratitude(i, e.target.value)}
                      placeholder={`Coisa ${i + 1} pela qual sou grato(a)...`}
                      className="w-full rounded-xl border border-border bg-input px-4 py-2 text-xs outline-none focus:border-primary/60"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3"><p className="font-mono text-[8px] tracking-[0.12em] text-muted-foreground uppercase">Como você está?</p><div className="mt-2 grid grid-cols-4 gap-2">{MOODS.map((item) => <button key={item.id} type="button" onClick={() => setMood(item.id)} className={`rounded-xl border px-2 py-2.5 text-[10px] font-semibold ${mood === item.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}><span className="mr-1 font-mono">{item.symbol}</span>{item.label}</button>)}</div></div>
            <button type="button" onClick={save} disabled={!body.trim()} className="outdo-primary-button mt-4 flex w-full items-center justify-center gap-2 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"><Save className="h-4 w-4" /> Salvar registro</button>
          </section>
        </div>
      ) : null}
    </Screen>
  );
}
