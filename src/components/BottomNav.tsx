import { Link } from "@tanstack/react-router";
import {
  Home,
  ListChecks,
  Target,
  Network,
  Wallet,
  Dumbbell,
  User,
} from "lucide-react";

const items: { to: string; label: string; Icon: typeof Home; exact?: boolean }[] = [
  { to: "/", label: "Hábitos", Icon: Home, exact: true },
  { to: "/tarefas", label: "Tarefas", Icon: ListChecks },
  { to: "/metas", label: "Metas", Icon: Target },
  { to: "/mapa", label: "Mapa", Icon: Network },
  { to: "/financas", label: "Finanças", Icon: Wallet },
  { to: "/treinos", label: "Treinos", Icon: Dumbbell },
  { to: "/perfil", label: "Perfil", Icon: User },
];

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 backdrop-blur">
      <ul className="mx-auto flex max-w-2xl items-stretch justify-between px-1 pb-[env(safe-area-inset-bottom)]">
        {items.map(({ to, label, Icon, exact }) => (
          <li key={to} className="min-w-0 flex-1">
            <Link
              to={to as "/"}
              activeOptions={{ exact: Boolean(exact) }}
              className="group flex flex-col items-center gap-1 py-2 text-muted-foreground data-[status=active]:text-foreground"
            >
              <Icon className="h-5 w-5 shrink-0" strokeWidth={1.8} />
              <span className="truncate text-[10px] group-data-[status=active]:font-semibold">
                {label}
              </span>
              <span className="h-1 w-1 rounded-full bg-transparent group-data-[status=active]:bg-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
