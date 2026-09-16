import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Globe2,
  Image as ImageIcon,
  LoaderCircle,
  LockKeyhole,
  MessageCircle,
  Send,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Screen, ScreenHeader, Segmented } from "@/components/Screen";
import { OutdoGlyph } from "@/components/OutdoBrand";
import { supabase } from "@/lib/supabase";
import { useStored } from "@/lib/store";

export const Route = createFileRoute("/sugestoes")({
  head: () => ({ meta: [{ title: "Sugestões — Outdo" }, { name: "description", content: "Sugira melhorias e acompanhe o que entrou no radar do Outdo." }] }),
  component: Sugestoes,
});

type SuggestionStatus = "Recebida" | "Em análise" | "Planejada" | "Implementada" | "Não planejada";
type Suggestion = {
  id: string;
  user_id: string | null;
  title: string;
  detail: string;
  status: SuggestionStatus;
  is_public: boolean;
  share_photo: boolean;
  avatar_data: string | null;
  admin_reply: string | null;
  is_seed: boolean;
  created_at: string;
  updated_at: string;
};
type View = "minhas" | "comunidade" | "admin";

const STATUSES: SuggestionStatus[] = ["Recebida", "Em análise", "Planejada", "Implementada", "Não planejada"];

async function compactAvatar(source: string) {
  if (!source.startsWith("data:image/")) return null;
  return new Promise<string | null>((resolve) => {
    const image = new Image();
    image.onload = () => {
      const size = 112;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);
      const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      ctx.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.68));
    };
    image.onerror = () => resolve(null);
    image.src = source;
  });
}

function AnonymousAvatar({ photo }: { photo?: string | null }) {
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-secondary text-muted-foreground">
      {photo ? <img src={photo} alt="Foto compartilhada pelo membro" className="h-full w-full object-cover" /> : <UserRound className="h-4 w-4" />}
    </span>
  );
}

function Sugestoes() {
  const [profilePhoto] = useStored<string>("profilePhoto", "");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [view, setView] = useState<View>("minhas");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [sharePhoto, setSharePhoto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [adminDrafts, setAdminDrafts] = useState<Record<string, { status: SuggestionStatus; reply: string }>>({});
  const [savingAdminId, setSavingAdminId] = useState<string | null>(null);

  const loadSuggestions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const id = sessionData.session?.user.id ?? null;
      setUserId(id);
      if (!id) {
        setItems([]);
        setIsAdmin(false);
        return;
      }

      const [{ data: adminData }, { data, error: queryError }] = await Promise.all([
        supabase.rpc("is_outdo_admin"),
        supabase.from("community_suggestions").select("*").order("created_at", { ascending: false }),
      ]);
      if (queryError) throw queryError;

      const nextItems = (Array.isArray(data) ? data : []) as Suggestion[];
      setItems(nextItems);
      setIsAdmin(adminData === true);
      setAdminDrafts(Object.fromEntries(nextItems.map((item) => [item.id, {
        status: item.status,
        reply: item.admin_reply ?? "",
      }])));
    } catch (loadError) {
      console.error("Outdo: sugestões não carregaram", loadError);
      setError("Não consegui carregar o mural agora. Tente novamente em instantes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSuggestions();
  }, [loadSuggestions]);

  useEffect(() => {
    if (!isAdmin && view === "admin") setView("comunidade");
  }, [isAdmin, view]);

  const mine = useMemo(() => items.filter((item) => item.user_id === userId && !item.is_seed), [items, userId]);
  const community = useMemo(() => items.filter((item) => item.is_public), [items]);
  const list = view === "minhas" ? mine : view === "comunidade" ? community : items;

  const submit = async () => {
    if (!title.trim() || !detail.trim() || !userId || submitting) return;
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const avatar = isPublic && sharePhoto && profilePhoto ? await compactAvatar(profilePhoto) : null;
      const { error: insertError } = await supabase.from("community_suggestions").insert({
        user_id: userId,
        title: title.trim(),
        detail: detail.trim(),
        status: "Recebida",
        is_public: isPublic,
        share_photo: Boolean(avatar),
        avatar_data: avatar,
        admin_reply: null,
        is_seed: false,
      });
      if (insertError) throw insertError;

      setTitle("");
      setDetail("");
      setIsPublic(false);
      setSharePhoto(false);
      setView("minhas");
      setNotice("Sugestão enviada para o radar.");
      await loadSuggestions();
    } catch (submitError) {
      console.error("Outdo: sugestão não enviada", submitError);
      setError("Não consegui enviar sua sugestão agora. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const saveAdminResponse = async (item: Suggestion) => {
    const draft = adminDrafts[item.id] ?? { status: item.status, reply: item.admin_reply ?? "" };
    setSavingAdminId(item.id);
    setError("");
    try {
      const { error: rpcError } = await supabase.rpc("admin_update_suggestion", {
        p_id: item.id,
        p_status: draft.status,
        p_reply: draft.reply,
      });
      if (rpcError) throw rpcError;
      setNotice("Resposta da equipe atualizada.");
      await loadSuggestions();
    } catch (adminError) {
      console.error("Outdo: resposta admin não salva", adminError);
      setError("Não consegui salvar a resposta administrativa.");
    } finally {
      setSavingAdminId(null);
    }
  };

  const tabs: { value: View; label: string }[] = [
    { value: "minhas", label: "Minhas" },
    { value: "comunidade", label: "Comunidade" },
    ...(isAdmin ? [{ value: "admin" as View, label: "Admin" }] : []),
  ];

  return (
    <Screen>
      <ScreenHeader eyebrow="YOUR VOICE / ROADMAP" title="Sugestões" subtitle="Tem algo faltando? Coloca na mesa. Ideias úteis entram no radar e você acompanha o retorno por aqui." />

      <section className="gold-card mt-6 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="outdo-glyph-box h-11 w-11 shrink-0 text-primary"><OutdoGlyph name="suggestion" className="h-5 w-5" /></div>
          <div><p className="font-display text-lg font-extrabold">Você usa. Você percebe. Você sugere.</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Escolha se a ideia fica privada ou entra no mural da comunidade.</p></div>
        </div>

        <div className="mt-4 space-y-2">
          <input value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} placeholder="O que está faltando?" className="w-full rounded-[3px_12px_12px_12px] border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/60" />
          <textarea value={detail} maxLength={1500} onChange={(event) => setDetail(event.target.value)} placeholder="Conta como você usaria isso na prática." rows={4} className="w-full resize-none rounded-[3px_12px_12px_12px] border border-border bg-input px-4 py-3 text-sm leading-relaxed outline-none focus:border-primary/60" />
        </div>

        <div className="mt-3">
          <p className="px-1 font-mono text-[9px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">Quem pode ver?</p>
          <div className="mt-2 grid gap-2" role="radiogroup" aria-label="Visibilidade da sugestão">
            <button
              type="button"
              role="radio"
              aria-checked={!isPublic}
              onClick={() => {
                setIsPublic(false);
                setSharePhoto(false);
              }}
              className={`flex w-full items-center justify-between gap-3 rounded-[3px_12px_12px_12px] border p-3 text-left ${!isPublic ? "border-primary/35 bg-primary/[0.06]" : "border-border bg-background/45"}`}
            >
              <div className="flex items-center gap-3">
                <span className={`grid h-9 w-9 place-items-center rounded-[3px_10px_10px_10px] ${!isPublic ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}><LockKeyhole className="h-4 w-4" /></span>
                <div><p className="text-xs font-semibold">Só eu + equipe Outdo</p><p className="mt-0.5 text-[10px] text-muted-foreground">A sugestão fica privada.</p></div>
              </div>
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${!isPublic ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary"}`}>{!isPublic ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}</span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={isPublic}
              onClick={() => setIsPublic(true)}
              className={`flex w-full items-center justify-between gap-3 rounded-[3px_12px_12px_12px] border p-3 text-left ${isPublic ? "border-primary/35 bg-primary/[0.06]" : "border-border bg-background/45"}`}
            >
              <div className="flex items-center gap-3">
                <span className={`grid h-9 w-9 place-items-center rounded-[3px_10px_10px_10px] ${isPublic ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}><Globe2 className="h-4 w-4" /></span>
                <div><p className="text-xs font-semibold">Comunidade</p><p className="mt-0.5 text-[10px] text-muted-foreground">Sua ideia aparece no mural público.</p></div>
              </div>
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${isPublic ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary"}`}>{isPublic ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}</span>
            </button>
          </div>
        </div>

        {isPublic ? (
          <div className="mt-3">
            <p className="px-1 font-mono text-[9px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">Como publicar?</p>
            <div className="mt-2 grid gap-2" role="radiogroup" aria-label="Uso da foto no mural">
              <button
                type="button"
                role="radio"
                aria-checked={!sharePhoto}
                onClick={() => setSharePhoto(false)}
                className={`flex w-full items-center justify-between gap-3 rounded-[3px_12px_12px_12px] border p-3 text-left ${!sharePhoto ? "border-primary/35 bg-primary/[0.06]" : "border-border bg-background/45"}`}
              >
                <div className="flex items-center gap-3">
                  <span className={`grid h-9 w-9 place-items-center rounded-[3px_10px_10px_10px] ${!sharePhoto ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}><UserRound className="h-4 w-4" /></span>
                  <div><p className="text-xs font-semibold">Publicar sem foto</p><p className="mt-0.5 text-[10px] text-muted-foreground">Seu nome e sua foto não aparecem no mural.</p></div>
                </div>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${!sharePhoto ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary"}`}>{!sharePhoto ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={sharePhoto}
                disabled={!profilePhoto}
                onClick={() => setSharePhoto(true)}
                className={`flex w-full items-center justify-between gap-3 rounded-[3px_12px_12px_12px] border p-3 text-left disabled:cursor-not-allowed disabled:opacity-45 ${sharePhoto ? "border-primary/35 bg-primary/[0.06]" : "border-border bg-background/45"}`}
              >
                <div className="flex items-center gap-3">
                  <span className={`grid h-9 w-9 place-items-center rounded-[3px_10px_10px_10px] ${sharePhoto ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}><ImageIcon className="h-4 w-4" /></span>
                  <div><p className="text-xs font-semibold">Publicar com foto</p><p className="mt-0.5 text-[10px] text-muted-foreground">{profilePhoto ? "Usa a foto do seu Perfil, sem exibir seu nome." : "Adicione uma foto no Perfil para escolher esta opção."}</p></div>
                </div>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${sharePhoto ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary"}`}>{sharePhoto ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}</span>
              </button>
            </div>
          </div>
        ) : null}

        <button type="button" onClick={() => void submit()} disabled={!title.trim() || !detail.trim() || submitting} className="outdo-primary-button mt-3 flex w-full items-center justify-center gap-2 py-3.5 disabled:cursor-not-allowed disabled:opacity-40">
          {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {submitting ? "Enviando..." : "Enviar para o radar"}
        </button>
      </section>

      {notice ? <div role="status" className="mt-3 rounded-xl border border-success/25 bg-success/[0.07] px-3 py-3 text-xs font-semibold text-success">{notice}</div> : null}
      {error ? <div role="alert" className="mt-3 rounded-xl border border-destructive/25 bg-destructive/[0.07] px-3 py-3 text-xs font-semibold text-destructive">{error}</div> : null}

      <div className="mt-6"><Segmented value={view} onChange={setView} options={tabs} /></div>

      <section className="mt-5 space-y-3">
        {loading ? (
          <div className="card-surface flex items-center justify-center gap-2 px-5 py-12 text-xs text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" /> Carregando mural...</div>
        ) : list.length === 0 ? (
          <div className="card-surface px-5 py-12 text-center">
            <div className="outdo-glyph-box mx-auto h-12 w-12 text-primary"><OutdoGlyph name="suggestion" className="h-5 w-5" /></div>
            <p className="mt-3 text-sm font-semibold">Nada por aqui ainda.</p>
            <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">Sua próxima ideia pode ser a primeira desta área.</p>
          </div>
        ) : list.map((item) => {
          const isMine = item.user_id === userId && !item.is_seed;
          const draft = adminDrafts[item.id] ?? { status: item.status, reply: item.admin_reply ?? "" };
          return (
            <article key={item.id} className="card-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <AnonymousAvatar photo={item.share_photo ? item.avatar_data : null} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{item.title}</p>
                    <p className="mt-0.5 font-mono text-[8px] tracking-[0.08em] text-muted-foreground uppercase">
                      {item.is_seed ? "COMUNIDADE" : isMine ? "SUA SUGESTÃO" : "MEMBRO OUTDO"} / {item.is_public ? "PÚBLICA" : "PRIVADA"} / {new Date(item.created_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                </div>
                <Status status={item.status} />
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{item.detail}</p>

              {item.admin_reply ? (
                <div className="mt-3 rounded-[3px_12px_12px_12px] border border-primary/20 bg-primary/[0.05] p-3">
                  <p className="flex items-center gap-2 font-mono text-[9px] font-semibold tracking-[0.1em] text-primary uppercase"><MessageCircle className="h-3.5 w-3.5" /> OUTDO / RESPOSTA</p>
                  <p className="mt-2 text-xs leading-relaxed">{item.admin_reply}</p>
                </div>
              ) : null}

              {isAdmin && view === "admin" ? (
                <div className="mt-4 border-t border-border pt-4">
                  <p className="flex items-center gap-2 text-[10px] font-bold text-primary"><ShieldCheck className="h-4 w-4" /> Controle administrativo</p>
                  <select
                    value={draft.status}
                    onChange={(event) => setAdminDrafts((current) => ({ ...current, [item.id]: { ...draft, status: event.target.value as SuggestionStatus } }))}
                    className="mt-3 w-full rounded-xl border border-border bg-input px-3 py-3 text-sm text-foreground outline-none"
                  >
                    {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                  <textarea
                    value={draft.reply}
                    onChange={(event) => setAdminDrafts((current) => ({ ...current, [item.id]: { ...draft, reply: event.target.value } }))}
                    maxLength={1800}
                    rows={3}
                    placeholder="Resposta da equipe Outdo"
                    className="mt-2 w-full resize-none rounded-xl border border-border bg-input px-3 py-3 text-sm leading-relaxed outline-none focus:border-primary/60"
                  />
                  <button type="button" onClick={() => void saveAdminResponse(item)} disabled={savingAdminId === item.id} className="outdo-primary-button mt-2 flex w-full items-center justify-center gap-2 py-3 text-xs disabled:opacity-50">
                    {savingAdminId === item.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Salvar resposta
                  </button>
                </div>
              ) : null}
            </article>
          );
        })}
      </section>
    </Screen>
  );
}

function Status({ status }: { status: SuggestionStatus }) {
  const done = status === "Implementada";
  return <span className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[8px] font-semibold uppercase ${done ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}>{done ? <CheckCircle2 className="h-3 w-3" /> : null}{status}</span>;
}
