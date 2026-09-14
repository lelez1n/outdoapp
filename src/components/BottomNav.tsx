import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Home,
  ListChecks,
  TimerReset,
  Dumbbell,
  Grid2X2,
  Target,
  Network,
  Wallet,
  MoonStar,
  User,
  Trophy,
  X,
} from "lucide-react";

const mainItems = [
  { to: "/", label: "Hoje", Icon: Home, exact: true },
  { to: "/tarefas", label: "Tarefas", Icon: ListChecks },
  { to: "/foco", label: "Foco", Icon: TimerReset },
  { to: "/treinos", label: "Treino", Icon: Dumbbell },
] as const;

const moreItems = [
  { to: "/metas", label: "Metas", detail: "Progresso visível", Icon: Target },
  { to: "/financas", label: "Finanças", detail: "Enxergue seu dinheiro", Icon: Wallet },
  { to: "/sono", label: "Sono", detail: "Consistência e rotina", Icon: MoonStar },
  { to: "/mapa", label: "Mapa", detail: "Áreas da sua vida", Icon: Network },
  { to: "/perfil", label: "Perfil", detail: "Conta e preferências", Icon: User },
  { to: "/recompensas", label: "Conquistas", detail: "Marcos e recompensas", Icon: Trophy },
] as const;

export function BottomNav() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open ? (
        <div
          className="nav-overlay-enter fixed inset-0 z-[60] flex items-end bg-background/72 px-3 pb-24 backdrop-blur-md"
          onClick={() => setOpen(false)}
        >
          <div
            className="nav-sheet-enter mx-auto w-full max-w-lg rounded-[28px] border border-primary/20 bg-card/98 p-4 shadow-[0_30px_90px_rgba(0,0,0,0.42)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1 pb-3">
              <div>
                <p className="outdo-eyebrow">Todos os módulos</p>
                <p className="mt-1 font-display text-xl font-bold">Seu sistema em um lugar</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar módulos"
                className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground transition-transform duration-150 active:scale-90"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {moreItems.map(({ to, label, detail, Icon }) => (
                <Link
                  key={to}
                  to={to as any}
                  preload="intent"
                  onClick={() => setOpen(false)}
                  className="group rounded-2xl border border-border bg-background/65 p-3.5 transition-[transform,border-color,background-color] duration-150 hover:border-primary/35 hover:bg-primary/5 active:scale-[0.98]"
                >
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary transition-transform duration-150 group-active:scale-90">
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="mt-3 text-sm font-semibold">{label}</p>
                  <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{detail}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <nav className="fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(10px,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-xl items-stretch rounded-[24px] border border-border/90 bg-card/92 p-1.5 shadow-[0_18px_55px_rgba(0,0,0,0.34)] backdrop-blur-xl">
          {mainItems.map(({ to, label, Icon, exact }) => (
            <Link
              key={to}
              to={to as any}
              preload="intent"
              activeOptions={{ exact: Boolean(exact) }}
              className="group flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[18px] py-2.5 text-muted-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.96] data-[status=active]:bg-primary/10 data-[status=active]:text-primary"
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
              <span className="truncate text-[9px] font-medium group-data-[status=active]:font-semibold">
                {label}
              </span>
            </Link>
          ))}

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[18px] py-2.5 text-muted-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.96] active:bg-primary/10 active:text-primary"
          >
            <Grid2X2 className="h-[18px] w-[18px]" strokeWidth={1.9} />
            <span className="text-[9px] font-medium">Mais</span>
          </button>
        </div>
      </nav>
    </>
  );
}
