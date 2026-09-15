import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Bell,
  Check,
  ChevronRight,
  Download,
  Languages,
  Lightbulb,
  LogOut,
  MessageCircle,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Trophy,
} from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { ProfilePhotoEditor } from "@/components/ProfilePhotoEditor";
import { useStored } from "@/lib/store";
import { signOutAccess } from "@/lib/access-guard";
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
      { name: "description", content: "Sua conta, aparência e preferências no Outdo." },
    ],
  }),
  component: Perfil,
});

const SUPPORT_URL =
  "https://wa.me/5551994098614?text=Ol%C3%A1%2C%20preciso%20de%20ajuda%20com%20o%20Outdo.";

const MODES: { id: AppearanceMode; label: string; Icon: typeof Moon }[] = [
  { id: "dark", label: "Escuro", Icon: Moon },
  { id: "black", label: "Outdo Black", Icon: Moon },
  { id: "light", label: "Claro", Icon: Sun },
  { id: "system", label: "Sistema", Icon: Monitor },
];

const COLOR_PRESETS = [
  { label: "Preto", color: "#000000", blackTheme: true },
  ...ACCENT_PRESETS.map((preset) => ({ ...preset, blackTheme: false })),
];

const LANGUAGES = [
  { id: "pt-BR", label: "Português (Brasil)", ready: true },
  { id: "en", label: "English", ready: false },
  { id: "es", label: "Español", ready: false },
  { id: "fr", label: "Français", ready: false },
  { id: "de", label: "Deutsch", ready: false },
] as const;

function Perfil() {
  const [name, setName] = useStored("username", "Usuário");
  const [appearanceMode, setAppearanceMode] = useStored<AppearanceMode>("appearanceMode", "dark");
  const [accentColor, setAccentColor] = useStored("accentColor", DEFAULT_ACCENT);
  const [appLanguage, setAppLanguage] = useStored("appLanguage", "pt-BR");
  const [notif, setNotif] = useStored("notif", false);
  const [showInstall, setShowInstall] = useState(false);
  const blackMode = appearanceMode === "black";

  const changeMode = (mode: AppearanceMode) => {
    setAppearanceMode(mode);
    applyAppearance(mode, accentColor);
  };

  const changeAccent = (color: string) => {
    const normalized = color.toUpperCase();

    if (normalized === "#000000") {
      setAppearanceMode("black");
      setAccentColor(DEFAULT_ACCENT);
      applyAppearance("black", DEFAULT_ACCENT);
      return;
    }

    const nextMode: AppearanceMode = blackMode ? "dark" : appearanceMode;
    if (blackMode) setAppearanceMode(nextMode);
    setAccentColor(normalized);
    applyAppearance(nextMode, normalized);
  };

  return (
    <Screen>
      <ScreenHeader
        eyebrow="IDENTIDADE / 01"
        title="Perfil"
        subtitle="Sua conta, aparência e preferências."
      />

      <section className="gold-card mt-6 p-5">
        <div className="flex flex-col items-center">
          <ProfilePhotoEditor name={name} />
          <label className="mt-4 w-full max-w-sm text-center">
            <span className="font-mono text-[9px] tracking-[0.16em] text-muted-foreground uppercase">nome exibido</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full bg-transparent text-center font-display text-2xl font-extrabold outline-none focus:text-primary"
            />
          </label>
          <p className="mt-1 text-[10px] text-muted-foreground">Esse nome aparece na sua Home.</p>
        </div>
      </section>

      <section className="card-surface mt-5 p-4">
        <p className="outdo-eyebrow">APARÊNCIA / 02</p>
        <h2 className="mt-1 font-display text-lg font-extrabold">Do seu jeito</h2>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MODES.map(({ id, label, Icon }) => {
            const active = appearanceMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => changeMode(id)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold transition-all duration-100 active:scale-[0.98] ${
                  active ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary/60 text-muted-foreground"
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            );
          })}
        </div>

        {blackMode ? (
          <div className="mt-3 rounded-xl border border-primary/25 bg-primary/[0.055] px-3 py-2.5">
            <p className="text-xs font-semibold text-foreground">Preto, branco e dourado.</p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">Outdo Black usa preto profundo, superfícies quentes e o dourado oficial nos detalhes.</p>
          </div>
        ) : null}

        <div className="mt-5 border-t border-border pt-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">cor principal</p>
              <p className="mt-1 text-xs text-muted-foreground">Deslize para ver as opções ou escolha a sua.</p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-[11px] font-semibold">
              Personalizada
              <input
                type="color"
                value={blackMode ? "#000000" : accentColor}
                onChange={(event) => changeAccent(event.target.value)}
                className="h-6 w-6 cursor-pointer appearance-none overflow-hidden rounded-lg border-0 bg-transparent p-0"
              />
            </label>
          </div>

          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-0.5 pb-2 pt-0.5">
            {COLOR_PRESETS.map((preset) => {
              const active = preset.blackTheme ? blackMode : !blackMode && accentColor.toUpperCase() === preset.color;
              return (
                <button
                  key={preset.color}
                  type="button"
                  aria-label={`Usar ${preset.label}`}
                  title={preset.label}
                  onClick={() => changeAccent(preset.color)}
                  className={`relative h-11 w-11 shrink-0 rounded-xl border transition-transform duration-100 active:scale-90 ${
                    active ? "border-foreground ring-2 ring-primary ring-offset-2 ring-offset-background" : "border-white/10"
                  }`}
                  style={{ backgroundColor: preset.color }}
                >
                  {preset.blackTheme ? <span className="absolute inset-[5px] rounded-lg border border-white/15" /> : null}
                  {active ? (
                    <span className={`absolute inset-0 grid place-items-center ${preset.blackTheme ? "text-white" : "text-black/75"}`}>
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="card-surface mt-5 p-4">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-muted-foreground"><Languages className="h-4 w-4" /></span>
          <div>
            <p className="text-sm font-semibold">Idioma</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Português está ativo. Os próximos idiomas já ficam previstos aqui.</p>
          </div>
        </div>
        <select
          value={appLanguage}
          onChange={(event) => setAppLanguage(event.target.value)}
          className="mt-3 w-full rounded-xl border border-border bg-input px-3 py-3 text-sm text-foreground outline-none focus:border-primary/60"
        >
          {LANGUAGES.map((language) => (
            <option key={language.id} value={language.id} disabled={!language.ready}>
              {language.label}{language.ready ? "" : " · em breve"}
            </option>
          ))}
        </select>
      </section>

      <section className="card-surface mt-5 overflow-hidden px-4">
        <Link to="/sugestoes" preload="intent" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><Lightbulb className="h-4 w-4" /></span>
          <div>
            <p className="text-sm font-semibold">Sugestões</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Peça melhorias e acompanhe o andamento.</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>

        <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-muted-foreground"><MessageCircle className="h-4 w-4" /></span>
          <div>
            <p className="text-sm font-semibold">Suporte</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Fale com a equipe pelo WhatsApp.</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </a>

        <button type="button" onClick={() => setShowInstall((s) => !s)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-4 text-left">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-muted-foreground"><Download className="h-4 w-4" /></span>
          <div>
            <p className="text-sm font-semibold">Como instalar o app</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Adicione o Outdo à tela inicial.</p>
          </div>
          <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${showInstall ? "rotate-90" : ""}`} />
        </button>
        {showInstall ? (
          <div className="border-b border-border py-4 text-xs leading-relaxed text-muted-foreground">
            Abra no Chrome, toque no menu ⋮, escolha “Instalar app” ou “Adicionar à tela inicial” e abra pelo ícone.
          </div>
        ) : null}

        <Link to="/recompensas" preload="intent" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-muted-foreground"><Trophy className="h-4 w-4" /></span>
          <div>
            <p className="text-sm font-semibold">Conquistas</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Marcos, progresso e recompensas.</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      </section>

      <section className="card-surface mt-5 p-4">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-muted-foreground"><Bell className="h-4 w-4" /></span>
          <div>
            <p className="text-sm font-semibold">Notificações</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Lembretes e respostas às suas sugestões.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notif}
            onClick={() => setNotif(!notif)}
            className={`h-7 w-12 rounded-full p-1 transition-colors duration-100 ${notif ? "bg-primary" : "bg-secondary"}`}
          >
            <span className={`block h-5 w-5 rounded-full transition-transform duration-100 ${notif ? "translate-x-5 bg-primary-foreground" : "bg-muted-foreground"}`} />
          </button>
        </div>
      </section>

      <button type="button" onClick={() => location.reload()} className="card-surface mt-5 grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 text-left active:scale-[0.995]">
        <RefreshCw className="h-5 w-5 text-muted-foreground" />
        <span className="text-sm font-semibold">Atualizar app</span>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </button>

      <button
        type="button"
        onClick={() => {
          void signOutAccess();
          window.location.href = "/acesso";
        }}
        className="mt-3 grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-left text-destructive"
      >
        <LogOut className="h-5 w-5" />
        <span className="text-sm font-semibold">Sair</span>
        <ChevronRight className="h-4 w-4" />
      </button>

      <p className="mt-5 text-center font-mono text-[9px] tracking-[0.08em] text-muted-foreground">OUTDO / BUILD 1.0.9</p>
    </Screen>
  );
}
