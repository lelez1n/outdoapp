import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  BookOpen,
  Camera,
  ChevronRight,
  Download,
  HelpCircle,
  Info,
  LayoutGrid,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Palette,
  RefreshCw,
  Bell,
  Trophy,
} from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { useStored } from "@/lib/store";

export const Route = createFileRoute("/perfil")({
  head: () => ({
    meta: [
      { title: "Perfil — Outdo" },
      {
        name: "description",
        content:
          "Sua conta, temas, conquistas, notificações e instruções de instalação do app.",
      },
      { property: "og:title", content: "Perfil — Outdo" },
      {
        property: "og:description",
        content: "Personalize identidade, tema e notificações do Outdo.",
      },
    ],
  }),
  component: Perfil,
});

const THEMES = [
  { id: "", label: "Preto" },
  { id: "theme-light", label: "Branco" },
  { id: "theme-ice", label: "Gelo" },
  { id: "theme-violet", label: "Violeta" },
  { id: "theme-gold", label: "Ouro" },
];

const BADGES = ["🧗", "🚀", "🔥", "⚔️", "💀"];

const MENU = [
  { icon: Lock, label: "Conta" },
  { icon: LayoutGrid, label: "Telas" },
  { icon: Trophy, label: "Conquistas", to: "/recompensas" as const },
  { icon: Palette, label: "Pacote de Wallpapers", to: "/recompensas" as const },
  { icon: Download, label: "Como instalar o app?" },
  { icon: MessageCircle, label: "Comunidade WhatsApp" },
  { icon: BookOpen, label: "Diário" },
  { icon: Info, label: "Tutorial" },
  { icon: HelpCircle, label: "Perguntas frequentes" },
  { icon: Mail, label: "Contato" },
];

function Perfil() {
  const [name, setName] = useStored("username", "Usuário");
  const [theme, setTheme] = useStored("theme", "");
  const [badge, setBadge] = useStored("badge", "🔥");
  const [notif, setNotif] = useStored("notif", false);
  const [showInstall, setShowInstall] = useState(false);

  const applyTheme = (id: string) => {
    setTheme(id);
    document.documentElement.className = id;
  };

  return (
    <Screen>
      <ScreenHeader title="Perfil" />

      <div className="mt-6 flex flex-col items-center">
        <div className="relative grid h-28 w-28 place-items-center rounded-full bg-secondary text-2xl font-bold">
          {name.slice(0, 2).toUpperCase()}
          <span className="absolute right-1 bottom-1 grid h-8 w-8 place-items-center rounded-full bg-accent">
            <Camera className="h-4 w-4" />
          </span>
        </div>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-3 w-48 bg-transparent text-center text-lg font-semibold outline-none"
        />
        <div className="mt-3 flex gap-2">
          {BADGES.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBadge(b)}
              className={`grid h-11 w-11 place-items-center rounded-full bg-secondary text-lg ${
                badge === b ? "ring-2 ring-ring" : "opacity-60"
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-8 divide-y divide-border">
        {MENU.map(({ icon: Icon, label, to }) => {
          const inner = (
            <span className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-4 text-left">
              <Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
              <span className="truncate">{label}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </span>
          );
          if (to)
            return (
              <li key={label}>
                <Link to={to}>{inner}</Link>
              </li>
            );
          return (
            <li key={label}>
              <button
                type="button"
                className="w-full"
                onClick={() =>
                  label === "Como instalar o app?"
                    ? setShowInstall((s) => !s)
                    : undefined
                }
              >
                {inner}
              </button>
              {label === "Como instalar o app?" && showInstall ? (
                <div className="card-surface mb-4 p-4 text-sm text-muted-foreground">
                  1. Abra o site no Chrome. 2. Menu ⋮ → "Instalar app / Adicionar
                  à tela inicial". 3. Abra o Outdo pelo ícone. Sem loja, sem
                  desculpa.
                </div>
              ) : null}
            </li>
          );
        })}

        <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-4">
          <Palette className="h-5 w-5 shrink-0 text-muted-foreground" />
          <span className="truncate">Tema</span>
          <span className="flex shrink-0 gap-1.5">
            {THEMES.map((t) => (
              <button
                key={t.id || "dark"}
                type="button"
                aria-label={t.label}
                onClick={() => applyTheme(t.id)}
                className={`h-5 w-5 rounded-full border border-border ${
                  theme === t.id ? "ring-2 ring-ring" : ""
                }`}
                style={{
                  background:
                    t.id === ""
                      ? "#000"
                      : t.id === "theme-light"
                        ? "#fff"
                        : t.id === "theme-ice"
                          ? "linear-gradient(135deg,#0b1622,#63b3ed)"
                          : t.id === "theme-violet"
                            ? "linear-gradient(135deg,#150b22,#a855f7)"
                            : "linear-gradient(135deg,#1a1408,#e3b341)",
                }}
              />
            ))}
          </span>
        </li>

        <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-4">
          <Bell className="h-5 w-5 shrink-0 text-muted-foreground" />
          <span className="truncate">Notificações</span>
          <button
            type="button"
            role="switch"
            aria-checked={notif}
            onClick={() => setNotif(!notif)}
            className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${notif ? "bg-primary" : "bg-secondary"}`}
          >
            <span
              className={`block h-5 w-5 rounded-full bg-muted-foreground transition-transform ${notif ? "translate-x-5 bg-primary-foreground" : ""}`}
            />
          </button>
        </li>
      </ul>

      <section className="card-surface mt-4 p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Bell className="h-4 w-4" /> Como ativar suas notificações
        </h2>
        <ol className="mt-3 space-y-2 text-xs text-muted-foreground">
          <li>
            1. No Chrome, toque no menu ⋮ → <b>Instalar app / Adicionar à tela
            inicial</b> e abra pelo ícone.
          </li>
          <li>
            2. Ligue a chave <b>Notificações</b> acima e toque em Permitir.
          </li>
          <li>
            3. Desative a economia de bateria para o app, senão o Android atrasa
            os lembretes.
          </li>
        </ol>
        <button
          type="button"
          onClick={() => {
            if ("Notification" in window) Notification.requestPermission();
            setNotif(true);
          }}
          className="mt-4 w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
        >
          Ativar notificações agora
        </button>
      </section>

      <button
        type="button"
        onClick={() => location.reload()}
        className="mt-4 grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-4 text-left"
      >
        <RefreshCw className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className="truncate">Atualizar app</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
      <p className="text-xs text-muted-foreground">
        Sempre que possível, mantenha o app atualizado — isso pode incluir
        correções de erros e melhorias.
      </p>

      <button
        type="button"
        className="mt-4 grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-4 text-left text-destructive"
      >
        <LogOut className="h-5 w-5 shrink-0" />
        <span className="truncate">Sair</span>
        <ChevronRight className="h-4 w-4 shrink-0" />
      </button>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        Versão 1.0.5 · Disciplina não é motivação. É sistema.
      </p>
    </Screen>
  );
}
