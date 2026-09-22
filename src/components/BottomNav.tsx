import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, LockKeyhole } from "lucide-react";
import { OutdoGlyph, type OutdoGlyphName } from "@/components/OutdoBrand";
import { useAccessState } from "@/lib/access-guard";

type ShortcutItem = {
  to: string;
  label: string;
  detail: string;
  glyph: OutdoGlyphName;
};

const shortcutModules: ShortcutItem[] = [
  { to: "/tarefas", label: "Tarefas", detail: "Hoje, futuras e atrasadas", glyph: "task" },
  { to: "/sono", label: "Sono", detail: "Descanso e consistência", glyph: "sleep" },
  { to: "/treinos", label: "Treino", detail: "Treino e dieta", glyph: "training" },
  { to: "/foco", label: "Foco", detail: "Sessões e desempenho", glyph: "focus" },
  { to: "/financas", label: "Finanças", detail: "Controle + IA", glyph: "finance" },
  { to: "/metas", label: "Metas", detail: "Progresso visível", glyph: "goal" },
  { to: "/diario", label: "Diário", detail: "Notas e reflexões privadas", glyph: "journal" },
  { to: "/recompensas", label: "Recompensas", detail: "Marcos de consistência", glyph: "reward" },
  { to: "/perfil", label: "Perfil", detail: "Conta e preferências", glyph: "profile" },
  { to: "/temas", label: "Temas", detail: "Aparência do seu jeito", glyph: "theme" },
  { to: "/sugestoes", label: "Sugestões", detail: "Ajude a construir", glyph: "suggestion" },
];

const fanPositions = [
  { x: 0, y: 0 }, { x: -88, y: -4 }, { x: 88, y: -4 },
  { x: -132, y: -62 }, { x: -44, y: -74 }, { x: 44, y: -74 }, { x: 132, y: -62 },
  { x: -92, y: -138 }, { x: 0, y: -154 }, { x: 92, y: -138 },
  { x: 0, y: -216 },
];

export function BottomNav() {
  const [open, setOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const access = useAccessState();

  useEffect(() => {
    const syncCameraState = () => {
      setCameraOpen(Boolean(document.querySelector('[role="dialog"][aria-label="Câmera"]')));
    };

    syncCameraState();
    const observer = new MutationObserver(syncCameraState);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const closeFan = () => setOpen(false);

  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-[55] bg-background/20"
          aria-hidden="true"
          onClick={closeFan}
        />
      ) : null}

      {!cameraOpen ? (
        <nav className="fixed inset-x-0 bottom-0 z-50 px-2.5 pb-[max(10px,env(safe-area-inset-bottom))]">
          {open ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-[66px] mx-auto h-[245px] max-w-xl">
              {shortcutModules.map((item, index) => {
                const position = fanPositions[index];
                const previewOnly = item.to === "/financas" && access.ready && !access.finance_ai;
                return (
                  <Link
                    key={item.to}
                    to={item.to as any}
                    preload="intent"
                    onClick={closeFan}
                    aria-label={item.label}
                    className="nav-fan-enter pointer-events-auto absolute left-1/2 bottom-0 flex w-[78px] -translate-x-1/2 flex-col items-center gap-1.5 rounded-2xl border border-border bg-card/98 px-2 py-2.5 text-center shadow-[0_8px_24px_rgba(0,0,0,0.25)] active:scale-95 sm:w-[84px]"
                    style={{
                      transform: `translate(calc(-50% + ${position.x}px), ${position.y}px)`,
                      animationDelay: `${index * 18}ms`,
                    }}
                  >
                    <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                      <OutdoGlyph name={item.glyph} className="h-4 w-4" />
                      {previewOnly ? <LockKeyhole className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-card text-primary" /> : null}
                    </span>
                    <span className="w-full truncate text-[9px] font-bold leading-none">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ) : null}

          <div className="mx-auto flex max-w-xs items-stretch rounded-[5px_20px_20px_20px] border border-border bg-card/98 p-1 shadow-[0_10px_28px_rgba(0,0,0,0.24)]">
            <Link
              to="/"
              preload="intent"
              activeOptions={{ exact: true }}
              className="group flex min-w-0 flex-1 items-center justify-center gap-2 rounded-[3px_14px_14px_14px] px-4 py-3 font-mono text-muted-foreground active:scale-[0.97] data-[status=active]:bg-primary/10 data-[status=active]:text-primary"
            >
              <OutdoGlyph name="today" className="h-[18px] w-[18px] shrink-0" />
              <span className="text-[8px] font-semibold tracking-[0.04em] uppercase">Home</span>
            </Link>

            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-label={open ? "Fechar atalhos" : "Abrir atalhos"}
              aria-expanded={open}
              className="grid h-full min-w-[52px] place-items-center rounded-[3px_14px_14px_14px] text-muted-foreground transition-transform duration-150 active:scale-[0.94]"
            >
              {open ? <ChevronLeft className="h-5 w-5 text-primary" /> : <ChevronRight className="h-5 w-5" />}
            </button>
          </div>
        </nav>
      ) : null}
    </>
  );
}
