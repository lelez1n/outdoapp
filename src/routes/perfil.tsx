import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  Download,
  HelpCircle,
  Info,
  LayoutGrid,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Bell,
  Sun,
  Trophy,
} from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { useStored } from "@/lib/store";
import {
  ACCENT_PRESETS,
  DEFAULT_ACCENT,
  applyAppearance,
  type AppearanceMode,
} from "@/lib/appearance";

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

const MODES: { id: AppearanceMode; label: string; Icon: typeof Moon }[] = [
  { id: "dark", label: "Escuro", Icon: Moon },
  { id: "light", label: "Claro", Icon: Sun },
  { id: "system", label: "Sistema", Icon: Monitor },
];

function Perfil() {
  const [name, setName] = useStored("username", "Usuário");
  const [appearanceMode, setAppearanceMode] = useStored<AppearanceMode>("appearanceMode", "dark");
  const [accentColor, setAccentColor] = useStored("accentColor", DEFAULT_ACCENT);
  const [badge, setBadge] = useStored("badge", "🔥");
  const [notif, setNotif] = useStored("notif", false);
  const [showInstall, setShowInstall] = useState(false);

  const changeMode = (mode: AppearanceMode) => {
    setAppearanceMode(mode);
    applyAppearance(mode, accentColor);
  };

  const changeAccent = (color: string) => {
    const normalized = color.toUpperCase();
    setAccentColor(normalized);
    applyAppearance(appearanceMode, normalized);
  };

  return (
    <Screen>
      <ScreenHeader
        eyebrow="SUA CONTA"
        title="Perfil"
        subtitle="Personalize o Outdo para ele parecer seu, sem comprometer contraste, leitura ou usabilidade."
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
                className={`grid h-10 w-10 place-items-center rounded-xl border text-base transition-all duration-150 active:scale-95 ${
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

      <section className="card-surface mt-5 p-4">
        <div>
          <p className="outdo-eyebrow">APARÊNCIA</p>
          <h2 className="mt-1 font-display text-lg font-bold">Do seu jeito</h2>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            Escolha o modo e a cor principal. O Outdo ajusta automaticamente contraste e leitura para as combinações continuarem coerentes.
          </p>
        </div>

        <div className="mt-5">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Modo</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {MODES.map(({ id, label, Icon }) => {
              const active = appearanceMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => changeMode(id)}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-secondary/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 border-t border-border pt-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Cor principal</p>
              <p className="mt-1 text-xs text-muted-foreground">Use uma pronta ou escolha qualquer cor.</p>
            </div>
            <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-[11px] font-semibold">
              <span>Personalizada</span>
              <input
                type="color"
                value={accentColor}
                onChange={(event) => changeAccent(event.target.value)}
                aria-label="Escolher cor personalizada"
                className="h-6 w-6 cursor-pointer appearance-none overflow-hidden rounded-lg border-0 bg-transparent p-0"
              />
            </label>
          </div>

          <div className="mt-3 grid grid-cols-6 gap-2">
            {ACCENT_PRESETS.map((preset) => {
              const active = accentColor.toUpperCase() === preset.color;
              return (
                <button
                  key={preset.color}
                  type="button"
                  title={preset.label}
                  aria-label={`Usar ${preset.label}`}
                  onClick={() => changeAccent(preset.color)}
                  className={`relative aspect-square rounded-xl border transition-transform duration-150 active:scale-90 ${
                    active ? "border-foreground ring-2 ring-primary ring-offset-2 ring-offset-background" : "border-white/10"
                  }`}
                  style={{ backgroundColor: preset.color }}
                >
                  {active ? (
                    <span className="absolute inset-0 grid place-items-center text-black/80 mix-blend-luminosity">
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-background/70 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] tracking-[0.18em] text-muted-foreground uppercase">Prévia</p>
                <p className="mt-1 font-display text-lg font-bold">Seu Outdo</p>
                <p className="mt-1 text-xs text-muted-foreground">A interface inteira acompanha essa escolha.</p>
              </div>
              <button type="button" className="rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground">
                Executar
              </button>
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary">
              <div className="h-full w-[72%] rounded-full bg-primary" />
            </div>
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
                  <Link to={to} preload="intent">{inner}</Link>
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
            className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors duration-150 ${notif ? "bg-primary" : "bg-secondary"}`}
          >
            <span className={`block h-5 w-5 rounded-full transition-transform duration-150 ${notif ? "translate-x-5 bg-primary-foreground" : "bg-muted-foreground"}`} />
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
            className="mt-4 w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-transform duration-150 active:scale-[0.98]"
          >
            Ativar notificações agora
          </button>
        </div>
      </section>

      <button
        type="button"
        onClick={() => location.reload()}
        className="card-surface mt-5 grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 text-left transition-transform duration-150 active:scale-[0.99]"
      >
        <RefreshCw className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className="truncate text-sm font-medium">Atualizar app</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>

      <button
        type="button"
        className="mt-3 grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-left text-destructive transition-transform duration-150 active:scale-[0.99]"
      >
        <LogOut className="h-5 w-5 shrink-0" />
        <span className="truncate text-sm font-medium">Sair</span>
        <ChevronRight className="h-4 w-4 shrink-0" />
      </button>

      <p className="mt-5 text-center text-xs text-muted-foreground">
        Versão 1.0.7 · Disciplina não é motivação. É sistema.
      </p>
    </Screen>
  );
}
