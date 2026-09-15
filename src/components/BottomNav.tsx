import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, ChevronUp, LockKeyhole, Minus, Plus, SlidersHorizontal, X } from "lucide-react";
import { OutdoGlyph, type OutdoGlyphName } from "@/components/OutdoBrand";
import { useAccessState } from "@/lib/access-guard";
import { useStored } from "@/lib/store";

type ShortcutId = "tarefas" | "sono" | "treinos" | "foco" | "financas" | "metas" | "mapa" | "recompensas";
type NavItem = { id: ShortcutId; to: string; label: string; detail: string; glyph: OutdoGlyphName };
type FixedItem = { to: string; label: string; detail: string; glyph: OutdoGlyphName };

const shortcutModules: NavItem[] = [
  { id: "tarefas", to: "/tarefas", label: "Tarefas", detail: "Hoje, futuras e atrasadas", glyph: "task" },
  { id: "sono", to: "/sono", label: "Sono", detail: "Descanso e consistência", glyph: "sleep" },
  { id: "treinos", to: "/treinos", label: "Treino", detail: "Treino e dieta", glyph: "training" },
  { id: "foco", to: "/foco", label: "Foco", detail: "Sessões e desempenho", glyph: "focus" },
  { id: "financas", to: "/financas", label: "Finanças", detail: "Controle + IA", glyph: "finance" },
  { id: "metas", to: "/metas", label: "Metas", detail: "Progresso visível", glyph: "goal" },
  { id: "mapa", to: "/mapa", label: "Mapa", detail: "Áreas da sua vida", glyph: "map" },
  { id: "recompensas", to: "/recompensas", label: "Conquistas", detail: "Marcos e recompensas", glyph: "reward" },
];

const fixedMoreItems: FixedItem[] = [
  { to: "/sugestoes", label: "Sugestões", detail: "Ajude a construir", glyph: "suggestion" },
  { to: "/perfil", label: "Perfil", detail: "Conta e preferências", glyph: "profile" },
];

const DEFAULT_SHORTCUTS: ShortcutId[] = ["tarefas", "sono", "treinos", "foco"];
const validShortcutIds = new Set(shortcutModules.map((item) => item.id));

function cleanShortcuts(value: ShortcutId[]) {
  return [...new Set(Array.isArray(value) ? value : [])]
    .filter((id): id is ShortcutId => validShortcutIds.has(id as ShortcutId))
    .slice(0, 4);
}

export function BottomNav() {
  const [open, setOpen] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [shortcuts, setShortcuts] = useStored<ShortcutId[]>("navShortcuts", DEFAULT_SHORTCUTS);
  const access = useAccessState();
  const selectedIds = cleanShortcuts(shortcuts);
  const selectedItems = selectedIds
    .map((id) => shortcutModules.find((item) => item.id === id))
    .filter((item): item is NavItem => Boolean(item));
  const unselectedModules = shortcutModules.filter((item) => !selectedIds.includes(item.id));

  const closeSheet = () => {
    setOpen(false);
    setCustomizing(false);
  };

  const toggleShortcut = (id: ShortcutId) => {
    setShortcuts((current) => {
      const clean = cleanShortcuts(current);
      if (clean.includes(id)) return clean.filter((item) => item !== id);
      if (clean.length >= 4) return clean;
      return [...clean, id];
    });
  };

  const moveShortcut = (id: ShortcutId, direction: -1 | 1) => {
    setShortcuts((current) => {
      const clean = cleanShortcuts(current);
      const index = clean.indexOf(id);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= clean.length) return clean;
      const next = [...clean];
      [next[index], next[nextIndex]] = [next[nextIndex]!, next[index]!];
      return next;
    });
  };

  return (
    <>
      {open ? (
        <div
          className="nav-overlay-enter fixed inset-0 z-[60] flex items-end bg-background/88 px-3 pb-24"
          onClick={closeSheet}
        >
          <div
            className="nav-sheet-enter no-scrollbar mx-auto max-h-[80dvh] w-full max-w-lg overflow-y-auto rounded-[5px_22px_22px_22px] border border-primary/20 bg-card p-4 shadow-[0_14px_38px_rgba(0,0,0,0.28)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1 pb-3">
              <div>
                <p className="outdo-eyebrow">{customizing ? "OUTDO / SHORTCUTS" : "OUTDO / MODULES"}</p>
                <p className="mt-1 font-display text-xl font-extrabold">{customizing ? "Seus atalhos" : "Seu sistema"}</p>
              </div>
              <button
                type="button"
                onClick={closeSheet}
                aria-label="Fechar módulos"
                className="grid h-10 w-10 place-items-center rounded-[3px_12px_12px_12px] border border-border bg-secondary text-muted-foreground transition-transform duration-100 active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="outdo-divider mb-3" />

            {customizing ? (
              <div>
                <div className="rounded-[4px_15px_15px_15px] border border-primary/20 bg-primary/[0.045] p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold">Personalize sua barra</p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">Hoje e Mais ficam fixos. Escolha até 4 atalhos e organize na ordem que preferir.</p>
                    </div>
                    <span className="shrink-0 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[9px] font-bold text-primary">{selectedItems.length}/4</span>
                  </div>
                </div>

                {selectedItems.length ? (
                  <div className="mt-3 space-y-2">
                    {selectedItems.map((item, index) => {
                      const previewOnly = item.id === "financas" && access.ready && !access.finance_ai;
                      return (
                        <div key={item.id} className="flex items-center gap-3 rounded-[4px_14px_14px_14px] border border-border bg-background/65 p-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><OutdoGlyph name={item.glyph} className="h-4 w-4" /></span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-xs font-bold">{item.label}</p>
                              {previewOnly ? <LockKeyhole className="h-3 w-3 shrink-0 text-primary" /> : null}
                            </div>
                            <p className="mt-0.5 text-[9px] text-muted-foreground">posição {index + 1}</p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => moveShortcut(item.id, -1)}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground disabled:opacity-25"
                              aria-label={`Mover ${item.label} para cima`}
                              title="Mover para cima"
                            >
                              <ChevronUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={index === selectedItems.length - 1}
                              onClick={() => moveShortcut(item.id, 1)}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground disabled:opacity-25"
                              aria-label={`Mover ${item.label} para baixo`}
                              title="Mover para baixo"
                            >
                              <ChevronDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleShortcut(item.id)}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-destructive/25 bg-destructive/[0.07] text-destructive"
                              aria-label={`Remover ${item.label} dos atalhos`}
                              title="Remover atalho"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                <p className="mt-4 px-1 text-[9px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">Adicionar módulo</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {shortcutModules.filter((item) => !selectedIds.includes(item.id)).map((item) => {
                    const previewOnly = item.id === "financas" && access.ready && !access.finance_ai;
                    const full = selectedItems.length >= 4;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={full}
                        onClick={() => toggleShortcut(item.id)}
                        className="relative rounded-[4px_14px_14px_14px] border border-border bg-background/65 p-3 text-left transition-[transform,border-color,background-color] hover:border-primary/30 active:scale-[0.985] disabled:opacity-40"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <OutdoGlyph name={item.glyph} className="h-4 w-4 text-primary" />
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-success/30 bg-success/10 text-success" aria-hidden="true">
                            <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-1.5">
                          <p className="truncate text-xs font-bold">{item.label}</p>
                          {previewOnly ? <LockKeyhole className="h-3 w-3 shrink-0 text-primary" /> : null}
                        </div>
                        <p className="mt-0.5 text-[9px] text-muted-foreground">{previewOnly ? "Prévia disponível" : item.detail}</p>
                      </button>
                    );
                  })}
                </div>

                <button type="button" onClick={() => setCustomizing(false)} className="mt-4 w-full rounded-xl border border-border bg-secondary py-3 text-xs font-bold text-foreground">Concluir</button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setCustomizing(true)}
                  className="mb-3 flex w-full items-center gap-3 rounded-[4px_15px_15px_15px] border border-primary/25 bg-primary/[0.055] p-3.5 text-left"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary"><SlidersHorizontal className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">Personalizar atalhos</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">Escolha o que fica sempre à mão.</p>
                  </div>
                  <span className="font-mono text-[9px] text-primary">{selectedItems.length}/4</span>
                </button>

                {unselectedModules.length ? (
                  <div className="grid grid-cols-2 gap-2">
                    {unselectedModules.map(({ to, label, detail, glyph }, index) => {
                      const previewOnly = to === "/financas" && access.ready && !access.finance_ai;
                      return (
                        <Link
                          key={to}
                          to={to as any}
                          preload="intent"
                          onClick={closeSheet}
                          className="group relative overflow-hidden rounded-[4px_15px_15px_15px] border border-border bg-background/65 p-3.5 transition-[transform,border-color,background-color] duration-100 hover:border-primary/35 hover:bg-primary/5 active:scale-[0.985]"
                        >
                          {previewOnly ? (
                            <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-primary/10 text-primary"><LockKeyhole className="h-3 w-3" /></span>
                          ) : (
                            <span className="absolute right-2 top-2 font-mono text-[8px] text-muted-foreground/55">{String(index + 1).padStart(2, "0")}</span>
                          )}
                          <div className="outdo-glyph-box h-9 w-9 text-primary"><OutdoGlyph name={glyph} className="h-4 w-4" /></div>
                          <p className="mt-3 text-sm font-bold">{label}</p>
                          <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{previewOnly ? "Prévia do módulo" : detail}</p>
                        </Link>
                      );
                    })}
                  </div>
                ) : null}

                <div className={`${unselectedModules.length ? "mt-2" : ""} grid grid-cols-2 gap-2`}>
                  {fixedMoreItems.map(({ to, label, detail, glyph }) => (
                    <Link
                      key={to}
                      to={to as any}
                      preload="intent"
                      onClick={closeSheet}
                      className="group relative overflow-hidden rounded-[4px_15px_15px_15px] border border-border bg-background/65 p-3.5 transition-[transform,border-color,background-color] duration-100 hover:border-primary/35 hover:bg-primary/5 active:scale-[0.985]"
                    >
                      <div className="outdo-glyph-box h-9 w-9 text-primary"><OutdoGlyph name={glyph} className="h-4 w-4" /></div>
                      <p className="mt-3 text-sm font-bold">{label}</p>
                      <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{detail}</p>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      <nav className="fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(10px,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-xl items-stretch overflow-hidden rounded-[5px_20px_20px_20px] border border-border bg-card/98 p-1 shadow-[0_10px_28px_rgba(0,0,0,0.24)]">
          <Link
            to="/"
            preload="intent"
            activeOptions={{ exact: true }}
            className="group flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[3px_14px_14px_14px] py-2.5 font-mono text-muted-foreground transition-[transform,background-color,color] duration-100 active:scale-[0.97] data-[status=active]:bg-primary/10 data-[status=active]:text-primary"
          >
            <OutdoGlyph name="today" className="h-[18px] w-[18px] shrink-0" />
            <span className="truncate text-[8px] font-semibold tracking-[0.04em] uppercase">Hoje</span>
          </Link>

          {selectedItems.map(({ id, to, label, glyph }) => {
            const previewOnly = id === "financas" && access.ready && !access.finance_ai;
            return (
              <Link
                key={id}
                to={to as any}
                preload="intent"
                className="group relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[3px_14px_14px_14px] py-2.5 font-mono text-muted-foreground transition-[transform,background-color,color] duration-100 active:scale-[0.97] data-[status=active]:bg-primary/10 data-[status=active]:text-primary"
              >
                {previewOnly ? <LockKeyhole className="absolute right-[22%] top-1.5 h-2.5 w-2.5 text-primary" /> : null}
                <OutdoGlyph name={glyph} className="h-[18px] w-[18px] shrink-0" />
                <span className="truncate text-[8px] font-semibold tracking-[0.04em] uppercase">{label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[3px_14px_14px_14px] py-2.5 font-mono text-muted-foreground transition-[transform,background-color,color] duration-100 active:scale-[0.97] active:bg-primary/10 active:text-primary"
          >
            <OutdoGlyph name="more" className="h-[18px] w-[18px]" />
            <span className="text-[8px] font-semibold tracking-[0.04em] uppercase">Mais</span>
          </button>
        </div>
      </nav>
    </>
  );
}
