import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, CalendarDays, Pencil, Plus, Save, Search, Sparkles, Trash2, X } from "lucide-react";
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
  prompt?: string;
};

const MOODS: { id: JournalMood; label: string; symbol: string }[] = [
  { id: "leve", label: "Leve", symbol: "○" },
  { id: "focado", label: "Focado", symbol: "◎" },
  { id: "neutro", label: "Neutro", symbol: "—" },
  { id: "pesado", label: "Pesado", symbol: "●" },
];

const PROMPTS = [
  "O que merece continuar amanhã?",
  "Qual decisão você está adiando?",
  "O que funcionou melhor do que você esperava?",
  "O que drenou sua energia hoje?",
  "Qual foi a escolha mais importante do seu dia?",
  "O que você precisa parar de carregar?",
  "Onde você poderia ter sido mais intencional?",
];

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
const timeFormatter = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const DAILY_PROMPT = PROMPTS[Math.floor(Date.now() / 86_400_000) % PROMPTS.length]!;

function Diario() {
  const [entries, setEntries, loaded] = useStored<JournalEntry[]>("journalEntries", []);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [mood, setMood] = useState<JournalMood>("focado");
  const [prompt, setPrompt] = useState("");
  const [search, setSearch] = useState("");

  const dailyPrompt = DAILY_PROMPT;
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

  const openNew = (suggestedPrompt = "") => {
    setEditingId(null);
    setTitle("");
    setBody("");
    setMood("focado");
    setPrompt(suggestedPrompt);
    setEditorOpen(true);
  };

  const openEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setBody(entry.body);
    setMood(entry.mood ?? "neutro");
    setPrompt(entry.prompt ?? "");
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditingId(null);
    setTitle("");
    setBody("");
    setPrompt("");
  };

  const save = () => {
    const cleanBody = body.trim();
    if (!cleanBody) return;
    const timestamp = new Date().toISOString();
    const cleanTitle = title.trim() || cleanBody.split(/\n/)[0]!.slice(0, 58) || "Nota sem título";
    setEntries((current) => editingId
      ? current.map((entry) => entry.id === editingId ? { ...entry, title: cleanTitle, body: cleanBody, mood, prompt, updatedAt: timestamp } : entry)
      : [{ id: uid(), title: cleanTitle, body: cleanBody, mood, prompt, createdAt: timestamp, updatedAt: timestamp }, ...current]);
    closeEditor();
  };

  const remove = (entry: JournalEntry) => {
    if (!window.confirm(`Excluir “${entry.title}”? Essa ação não pode ser desfeita.`)) return;
    setEntries((current) => current.filter((item) => item.id !== entry.id));
  };

  return (
    <Screen>
      <ScreenHeader eyebrow="CLAREZA / REGISTRO" title="Diário" subtitle="Coloque no papel o que precisa ficar claro." />

      <section className="gold-card mt-6 p-5">
        <div className="flex items-start gap-3">
          <span className="outdo-glyph-box h-11 w-11 shrink-0 text-primary"><Sparkles className="h-4 w-4" /></span>
          <div className="min-w-0"><p className="outdo-eyebrow">PERGUNTA DO DIA</p><h2 className="mt-2 font-display text-xl font-extrabold leading-tight">{dailyPrompt}</h2></div>
        </div>
        <button type="button" onClick={() => openNew(dailyPrompt)} className="outdo-primary-button mt-5 flex w-full items-center justify-center gap-2 py-3 text-xs"><Pencil className="h-4 w-4" /> Escrever sobre isso</button>
      </section>

      <section className="mt-3 grid grid-cols-2 gap-3">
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
              {entry.prompt ? <p className="mt-3 border-l-2 border-primary/40 pl-3 text-[10px] italic text-muted-foreground">{entry.prompt}</p> : null}
              <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">{entry.body.length > 280 ? `${entry.body.slice(0, 280)}…` : entry.body}</p>
            </article>
          );
        })}
      </section>

      {editorOpen ? (
        <div className="fixed inset-0 z-[80] flex items-end bg-background/82 p-3 backdrop-blur-sm sm:items-center sm:justify-center" onClick={closeEditor}>
          <section role="dialog" aria-modal="true" aria-label={editingId ? "Editar registro" : "Novo registro"} className="nav-sheet-enter max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-[5px_22px_22px_22px] border border-primary/25 bg-card p-4 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-3"><div><p className="outdo-eyebrow">DIÁRIO / NOTA</p><h2 className="mt-1 font-display text-xl font-extrabold">{editingId ? "Editar registro" : "Novo registro"}</h2></div><button type="button" onClick={closeEditor} aria-label="Fechar editor" className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground"><X className="h-4 w-4" /></button></div>
            {prompt ? <div className="mt-4 rounded-[3px_12px_12px_12px] border border-primary/20 bg-primary/[0.05] p-3"><p className="font-mono text-[8px] tracking-[0.12em] text-primary uppercase">PONTO DE PARTIDA</p><p className="mt-1.5 text-xs font-semibold">{prompt}</p></div> : null}
            <input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} placeholder="Dê um título (opcional)" className="mt-3 w-full rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/60" />
            <textarea autoFocus value={body} maxLength={6000} onChange={(event) => setBody(event.target.value)} placeholder="O que precisa ficar registrado?" rows={9} className="mt-2 w-full resize-none rounded-xl border border-border bg-input px-4 py-3 text-sm leading-relaxed outline-none focus:border-primary/60" />
            <div className="mt-3"><p className="font-mono text-[8px] tracking-[0.12em] text-muted-foreground uppercase">Como você está?</p><div className="mt-2 grid grid-cols-4 gap-2">{MOODS.map((item) => <button key={item.id} type="button" onClick={() => setMood(item.id)} className={`rounded-xl border px-2 py-2.5 text-[10px] font-semibold ${mood === item.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}><span className="mr-1 font-mono">{item.symbol}</span>{item.label}</button>)}</div></div>
            <button type="button" onClick={save} disabled={!body.trim()} className="outdo-primary-button mt-4 flex w-full items-center justify-center gap-2 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"><Save className="h-4 w-4" /> Salvar registro</button>
          </section>
        </div>
      ) : null}
    </Screen>
  );
}
