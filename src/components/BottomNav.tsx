import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { LockKeyhole, X } from "lucide-react";
import { OutdoGlyph, type OutdoGlyphName } from "@/components/OutdoBrand";
import { useAccessState } from "@/lib/access-guard";

const mainItems: { to: string; label: string; glyph: OutdoGlyphName; exact?: boolean }[] = [
  { to: "/", label: "Hoje", glyph: "today", exact: true },
  { to: "/sono", label: "Sono", glyph: "sleep" },
  { to: "/treinos", label: "Treino", glyph: "training" },
  { to: "/foco", label: "Foco", glyph: "focus" },
];

const moreItems: { to: string; label: string; detail: string; glyph: OutdoGlyphName }[] = [
  { to: "/tarefas", label: "Tarefas", detail: "Hoje, futuras e atrasadas", glyph: "task" },
  { to: "/metas", label: "Metas", detail: "Progresso visível", glyph: "goal" },
  { to: "/financas", label: "Finanças", detail: "Controle + IA", glyph: "finance" },
  { to: "/mapa", label: "Mapa", detail: "Áreas da sua vida", glyph: "map" },
  { to: "/sugestoes", label: "Sugestões", detail: "Ajude a construir", glyph: "suggestion" },
  { to: "/perfil", label: "Perfil", detail: "Conta e preferências", glyph: "profile" },
  { to: "/recompensas", label: "Conquistas", detail: "Marcos e recompensas", glyph: "reward" },
];

export function BottomNav() {
  const [open, setOpen] = useState(false);
  const access = useAccessState();

  return (
    <>
      {open ? (
        <div
          className="nav-overlay-enter fixed inset-0 z-[60] flex items-end bg-background/88 px-3 pb-24"
          onClick={() => setOpen(false)}
        >
          <div
            className="nav-sheet-enter mx-auto w-full max-w-lg overflow-hidden rounded-[5px_22px_22px_22px] border border-primary/20 bg-card p-4 shadow-[0_14px_38px_rgba(0,0,0,0.28)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1 pb-3">
              <div>
                <p className="outdo-eyebrow">OUTDO / MODULES</p>
                <p className="mt-1 font-display text-xl font-extrabold">Seu sistema</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar módulos"
                className="grid h-10 w-10 place-items-center rounded-[3px_12px_12px_12px] border border-border bg-secondary text-muted-foreground transition-transform duration-100 active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="outdo-divider mb-3" />

            <div className="grid grid-cols-2 gap-2">
              {moreItems.map(({ to, label, detail, glyph }, index) => {
                const previewOnly = to === "/financas" && access.ready && !access.finance_ai;
                return (
                  <Link
                    key={to}
                    to={to as any}
                    preload="intent"
                    onClick={() => setOpen(false)}
                    className="group relative overflow-hidden rounded-[4px_15px_15px_15px] border border-border bg-background/65 p-3.5 transition-[transform,border-color,background-color] duration-100 hover:border-primary/35 hover:bg-primary/5 active:scale-[0.985]"
                  >
                    {previewOnly ? (
                      <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-primary/10 text-primary">
                        <LockKeyhole className="h-3 w-3" />
                      </span>
                    ) : (
                      <span className="absolute right-2 top-2 font-mono text-[8px] text-muted-foreground/55">0{index + 1}</span>
                    )}
                    <div className="outdo-glyph-box h-9 w-9 text-primary">
                      <OutdoGlyph name={glyph} className="h-4 w-4" />
                    </div>
                    <p className="mt-3 text-sm font-bold">{label}</p>
                    <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">
                      {previewOnly ? "Prévia do módulo" : detail}
                    </p>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <nav className="fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(10px,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-xl items-stretch overflow-hidden rounded-[5px_20px_20px_20px] border border-border bg-card/98 p-1 shadow-[0_10px_28px_rgba(0,0,0,0.24)]">
          {mainItems.map(({ to, label, glyph, exact }) => (
            <Link
              key={to}
              to={to as any}
              preload="intent"
              activeOptions={{ exact: Boolean(exact) }}
              className="group flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[3px_14px_14px_14px] py-2.5 font-mono text-muted-foreground transition-[transform,background-color,color] duration-100 active:scale-[0.97] data-[status=active]:bg-primary/10 data-[status=active]:text-primary"
            >
              <OutdoGlyph name={glyph} className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate text-[8px] font-semibold tracking-[0.04em] uppercase">{label}</span>
            </Link>
          ))}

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
