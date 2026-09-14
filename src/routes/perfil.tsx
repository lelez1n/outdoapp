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
        content: "Sua conta, aparência, conquistas, notificações e instruções de instalação do app.",
      },
      { property: "og:title", content: "Perfil — Outdo" },
      {
        property: "og:description",
        content: "Personalize sua experiência no Outdo.",
      },
    ],
  }),
  component: Perfil,
});

const THEMES = [
  { id: "", label: "Preto", background: "#050505" },
  { id: "theme-light", label: "Branco", background: "#ffffff" },
  { id: "theme-gold", label: "Ouro", background: "linear-gradient(135deg,#0d0a04,#d6ae3a)" },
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
      <ScreenHeader
        eyebrow="SUA CONTA"
        title="Perfil"
        subtitle="Deixe o Outdo com a sua cara sem perder a identidade do sistema."
      />

      <section className="gold-card mt-6 p-5">
        <div className="flex flex-col items-center">
          <div className="relative grid h-24 w-24 place-items-center rounded-[28px] border border-primary/25 bg-primary/10 font-display text-2xl font-bold text-primary">
            {name.slice(0, 2).toUpperCase()}
            <span className="absolute -right-1 -bottom-1 grid h-9 w-9 place-items-center rounded-xl border border-border bg-card text-foreground">
              <Camera className="h-4 w-4" />
            </span>
          </div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-4 w-56 bg-transparent text-center font-display text-xl font-bold outline-none focus:text-primary"
          />
          <p className="mt-1 text-[10px] text-muted-foreground">toque no nome para editar</p>
          <div className="mt-4 flex gap-2">
            {BADGES.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBadge(b)}
                className={`grid h-10 w-10 place-items-center rounded-xl border text-base transition-all ${
                  badge === b
                    ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                    : "border-border bg-secondary opacity-65"
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card-surface mt-5 overflow-hidden px-4">
        <ul className="divide-y divide-border">
          {MENU.map(({ icon: Icon, label, to }) => {
            const inner = (
              <span className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-4 text-left">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-muted-foreground">
                  <Icon className="h-4 w-4 shrink-0" />
                </span>
                <span className="truncate text-sm font-medium">{label}</span>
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
                    label === "Como instalar o app?" ? setShowInstall((s) => !s) : undefined
                  }
                >
                  {inner}
                </button>
                {label === "Como instalar o app?" && showInstall ? (
                  <div className="mb-4 rounded-2xl border border-primary/20 bg-primary/[0.055] p-4 text-xs leading-relaxed text-muted-foreground">
                    1. Abra o site no Chrome. 2. Menu ⋮ → "Instalar app / Adicionar à tela inicial". 3. Abra o Outdo pelo ícone.
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card-surface mt-5 p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="outdo-eyebrow">APARÊNCIA</p>
            <h2 className="mt-1 font-display text-lg font-bold">Preto, branco ou ouro</h2>
            <p className="mt-1 text-xs text-muted-foreground">A mesma identidade Outdo em três leituras.</p>
          </div>
          <span className="flex shrink-0 gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id || "dark"}
                type="button"
                aria-label={t.label}
                title={t.label}
                onClick={() => applyTheme(t.id)}
                className={`h-9 w-9 rounded-xl border border-border transition-all ${
                  theme === t.id ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""
                }`}
                style={{ background: t.background }}
              />
            ))}
          </span>
        </div>
      </section>

      <section className="card-surface mt-5 p-4">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-muted-foreground">
            <Bell className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-medium">Notificações</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Lembretes para o sistema não depender da memória.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notif}
            onClick={() => setNotif(!notif)}
            className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${notif ? "bg-primary" : "bg-secondary"}`}
          >
            <span className={`block h-5 w-5 rounded-full transition-transform ${notif ? "translate-x-5 bg-primary-foreground" : "bg-muted-foreground"}`} />
          </button>
        </div>

        <div className="mt-4 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">Como ativar</h3>
          <ol className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
            <li>1. No Chrome, use “Instalar app / Adicionar à tela inicial” e abra pelo ícone.</li>
            <li>2. Ligue a chave de notificações e toque em Permitir.</li>
            <li>3. No Android, evite restringir a bateria do app se quiser receber lembretes no horário.</li>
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
        </div>
      </section>

      <button
        type="button"
        onClick={() => location.reload()}
        className="card-surface mt-5 grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 text-left"
      >
        <RefreshCw className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className="truncate text-sm font-medium">Atualizar app</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>

      <button
        type="button"
        className="mt-3 grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-left text-destructive"
      >
        <LogOut className="h-5 w-5 shrink-0" />
        <span className="truncate text-sm font-medium">Sair</span>
        <ChevronRight className="h-4 w-4 shrink-0" />
      </button>

      <p className="mt-5 text-center text-xs text-muted-foreground">
        Versão 1.0.6 · Disciplina não é motivação. É sistema.
      </p>
    </Screen>
  );
}
