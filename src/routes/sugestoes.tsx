import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CheckCircle2, Globe2, Lightbulb, LockKeyhole, MessageCircle, Send, Sparkles } from "lucide-react";
import { Screen, ScreenHeader, Segmented } from "@/components/Screen";
import { uid, useStored } from "@/lib/store";
import { ProfileAvatar } from "@/components/ProfileAvatar";

export const Route = createFileRoute("/sugestoes")({
  head: () => ({
    meta: [
      { title: "Sugestões — Outdo" },
      { name: "description", content: "Sugira melhorias para o Outdo e acompanhe o que entrou no roadmap." },
    ],
  }),
  component: Sugestoes,
});

type SuggestionStatus = "Recebida" | "Em análise" | "Planejada" | "Implementada";
type Suggestion = {
  id: string;
  title: string;
  detail: string;
  status: SuggestionStatus;
  public: boolean;
  createdAt: number;
  reply?: string;
};

const communitySeed: Suggestion[] = [
  {
    id: "seed-1",
    title: "Atalho para copiar treino anterior",
    detail: "Seria bom reaproveitar a última sessão e só ajustar carga e repetições.",
    status: "Planejada",
    public: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 29,
    reply: "Entrou no nosso próximo ciclo de treino. A ideia faz sentido e já está no radar.",
  },
  {
    id: "seed-2",
    title: "Tempo personalizado no foco",
    detail: "Queria salvar um tempo meu além dos presets.",
    status: "Implementada",
    public: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 52,
    reply: "Implementado. Agora você pode criar e salvar suas próprias sessões.",
  },
];

function Sugestoes() {
  const [name] = useStored("username", "Usuário");
  const [items, setItems] = useStored<Suggestion[]>("suggestions", []);
  const [view, setView] = useState<"minhas" | "comunidade">("minhas");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [isPublic, setIsPublic] = useState(false);

  const publicItems = useMemo(
    () => [...communitySeed, ...items.filter((item) => item.public)].sort((a, b) => b.createdAt - a.createdAt),
    [items],
  );

  const submit = () => {
    if (!title.trim() || !detail.trim()) return;
    setItems((prev) => [
      {
        id: uid(),
        title: title.trim(),
        detail: detail.trim(),
        status: "Recebida",
        public: isPublic,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    setTitle("");
    setDetail("");
    setIsPublic(false);
    setView("minhas");
  };

  const list = view === "minhas" ? items : publicItems;

  return (
    <Screen>
      <ScreenHeader
        eyebrow="BUILD WITH US / 07"
        title="Sugestões"
        subtitle="Se algo estiver faltando, fala. O Outdo evolui com quem usa de verdade."
      />

      <section className="gold-card mt-6 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="outdo-glyph-box h-11 w-11 shrink-0 text-primary"><Lightbulb className="h-5 w-5" /></div>
          <div>
            <p className="font-display text-lg font-extrabold">Sua ideia pode virar atualização.</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Sugestões entram numa fila real de análise. Quando houver resposta ou implementação, isso aparecerá aqui e poderá gerar uma notificação.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Resuma sua sugestão"
            className="w-full rounded-[3px_12px_12px_12px] border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/60"
          />
          <textarea
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="O que você gostaria que tivesse? Como isso te ajudaria?"
            rows={4}
            className="w-full resize-none rounded-[3px_12px_12px_12px] border border-border bg-input px-4 py-3 text-sm leading-relaxed outline-none focus:border-primary/60"
          />
        </div>

        <button
          type="button"
          onClick={() => setIsPublic((value) => !value)}
          className={`mt-3 flex w-full items-center justify-between gap-3 rounded-[3px_12px_12px_12px] border p-3 text-left ${
            isPublic ? "border-primary/35 bg-primary/[0.06]" : "border-border bg-background/45"
          }`}
        >
          <div className="flex items-center gap-3">
            <span className={`grid h-9 w-9 place-items-center rounded-[3px_10px_10px_10px] ${isPublic ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}>
              {isPublic ? <Globe2 className="h-4 w-4" /> : <LockKeyhole className="h-4 w-4" />}
            </span>
            <div>
              <p className="text-xs font-semibold">{isPublic ? "Visível para a comunidade" : "Privada para a equipe Outdo"}</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">{isPublic ? "Outros usuários poderão ver sua ideia." : "Só você e a equipe verão essa sugestão."}</p>
            </div>
          </div>
          <span className={`h-5 w-9 rounded-full p-0.5 ${isPublic ? "bg-primary" : "bg-secondary"}`}>
            <span className={`block h-4 w-4 rounded-full ${isPublic ? "translate-x-4 bg-primary-foreground" : "bg-muted-foreground"}`} />
          </span>
        </button>

        <button
          type="button"
          onClick={submit}
          disabled={!title.trim() || !detail.trim()}
          className="outdo-primary-button mt-3 flex w-full items-center justify-center gap-2 py-3.5 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send className="h-4 w-4" /> Enviar sugestão
        </button>
      </section>

      <div className="mt-6">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "minhas", label: "Minhas" },
            { value: "comunidade", label: "Comunidade" },
          ]}
        />
      </div>

      <section className="mt-5 space-y-3">
        {list.length === 0 ? (
          <div className="card-surface px-5 py-12 text-center">
            <Sparkles className="mx-auto h-5 w-5 text-primary" />
            <p className="mt-3 text-sm font-semibold">Nenhuma sugestão enviada ainda.</p>
            <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">Quando você enviar uma, o andamento fica registrado aqui.</p>
          </div>
        ) : (
          list.map((item) => (
            <article key={item.id} className="card-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <ProfileAvatar name={item.id.startsWith("seed") ? "Outdo" : name} size={36} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{item.title}</p>
                    <p className="mt-0.5 font-mono text-[8px] tracking-[0.08em] text-muted-foreground uppercase">
                      {item.public ? "PÚBLICA" : "PRIVADA"} / {new Date(item.createdAt).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                </div>
                <Status status={item.status} />
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
              {item.reply ? (
                <div className="mt-3 rounded-[3px_12px_12px_12px] border border-primary/20 bg-primary/[0.05] p-3">
                  <p className="flex items-center gap-2 font-mono text-[9px] font-semibold tracking-[0.1em] text-primary uppercase"><MessageCircle className="h-3.5 w-3.5" /> Resposta Outdo</p>
                  <p className="mt-2 text-xs leading-relaxed">{item.reply}</p>
                </div>
              ) : null}
            </article>
          ))
        )}
      </section>
    </Screen>
  );
}

function Status({ status }: { status: SuggestionStatus }) {
  const done = status === "Implementada";
  return (
    <span className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[8px] font-semibold uppercase ${
      done ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"
    }`}>
      {done ? <CheckCircle2 className="h-3 w-3" /> : null}
      {status}
    </span>
  );
}
