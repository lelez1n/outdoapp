import { createFileRoute } from "@tanstack/react-router";
import { Check, Palette, Sparkles } from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { useStored } from "@/lib/store";
import { ACCENT_PRESETS, DEFAULT_ACCENT, applyAppearance, type AppearanceMode } from "@/lib/appearance";

export const Route = createFileRoute("/temas")({
  head: () => ({
    meta: [
      { title: "Temas — Outdo" },
      { name: "description", content: "Escolha a aparência do seu Outdo." },
    ],
  }),
  component: Temas,
});

const THEMES: { id: string; name: string; detail: string; mode: AppearanceMode; accent: string; background: string; card: string }[] = [
  { id: "outdo", name: "Outdo", detail: "Preto e dourado", mode: "dark", accent: "#D4AF37", background: "#070706", card: "#171510" },
  { id: "claro", name: "Claro", detail: "Limpo e direto", mode: "light", accent: "#B58A12", background: "#F7F6F2", card: "#FFFFFF" },
  { id: "sistema", name: "Sistema", detail: "Segue o aparelho", mode: "system", accent: "#D4AF37", background: "linear-gradient(135deg,#F7F6F2 0 49%,#070706 51%)", card: "linear-gradient(135deg,#FFFFFF 0 49%,#171510 51%)" },
  { id: "oceano", name: "Oceano", detail: "Azul profundo", mode: "dark", accent: "#46C7E8", background: "#06131B", card: "#0B2635" },
  { id: "nebulosa", name: "Nebulosa", detail: "Violeta noturno", mode: "dark", accent: "#9A7BFF", background: "#0D0818", card: "#21143B" },
  { id: "esmeralda", name: "Esmeralda", detail: "Verde concentrado", mode: "dark", accent: "#45C98A", background: "#06140F", card: "#0A2B20" },
];

function Temas() {
  const [storedMode, setMode] = useStored<AppearanceMode | "black">("appearanceMode", "dark");
  const mode: AppearanceMode = storedMode === "black" ? "dark" : storedMode;
  const [accentColor, setAccentColor] = useStored("accentColor", DEFAULT_ACCENT);

  const choose = (nextMode: AppearanceMode, nextAccent: string) => {
    const accent = nextAccent.toUpperCase();
    setMode(nextMode);
    setAccentColor(accent);
    applyAppearance(nextMode, accent);
  };

  return (
    <Screen>
      <ScreenHeader eyebrow="IDENTIDADE / TEMAS" title="Temas" subtitle="Mude a aparência sem perder a identidade do Outdo." />

      <section className="card-surface mt-6 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-4">
        <span className="outdo-glyph-box h-11 w-11 text-primary"><Sparkles className="h-4 w-4" /></span>
        <div><p className="text-sm font-bold">Escolha pelo visual</p><p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">Cada cartão mostra a combinação de fundo, superfície e cor principal antes de aplicar.</p></div>
      </section>

      <section className="mt-5 grid grid-cols-2 gap-3">
        {THEMES.map((theme) => {
          const active = mode === theme.mode && accentColor.toUpperCase() === theme.accent;
          return (
            <button key={theme.id} type="button" onClick={() => choose(theme.mode, theme.accent)} className={`relative overflow-hidden rounded-[5px_18px_18px_18px] border p-3 text-left transition-transform active:scale-[0.98] ${active ? "border-primary ring-1 ring-primary/40" : "border-border"}`}>
              <div className="h-24 rounded-[3px_13px_13px_13px] border border-white/10 p-3" style={{ background: theme.background }}>
                <span className="block h-2 w-12 rounded-full" style={{ backgroundColor: theme.accent }} />
                <div className="mt-4 flex items-center gap-2 rounded-xl p-2.5" style={{ background: theme.card }}>
                  <span className="h-7 flex-1 rounded-lg bg-white/8" />
                  <span className="h-7 w-7 rounded-lg" style={{ backgroundColor: theme.accent }} />
                </div>
              </div>
              <div className="mt-3 flex items-start justify-between gap-2">
                <div><p className="text-xs font-bold">{theme.name}</p><p className="mt-0.5 text-[9px] text-muted-foreground">{theme.detail}</p></div>
                {active ? <span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span> : null}
              </div>
            </button>
          );
        })}
      </section>

      <section className="card-surface mt-5 p-4">
        <div className="flex items-center justify-between gap-3">
          <div><p className="flex items-center gap-2 text-sm font-bold"><Palette className="h-4 w-4 text-primary" /> Cor personalizada</p><p className="mt-1 text-[10px] text-muted-foreground">Mantém o fundo atual e troca apenas a cor principal.</p></div>
          <label className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-xl border border-border" style={{ backgroundColor: accentColor }}>
            <input type="color" value={accentColor} onChange={(event) => choose(mode, event.target.value)} className="h-14 w-14 cursor-pointer opacity-0" aria-label="Escolher cor personalizada" />
          </label>
        </div>
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
          {ACCENT_PRESETS.map((preset) => (
            <button key={preset.color} type="button" onClick={() => choose(mode, preset.color)} aria-label={`Usar ${preset.label}`} className={`h-10 w-10 shrink-0 rounded-xl border ${accentColor.toUpperCase() === preset.color ? "border-foreground ring-2 ring-primary ring-offset-2 ring-offset-background" : "border-white/10"}`} style={{ backgroundColor: preset.color }} />
          ))}
        </div>
      </section>
    </Screen>
  );
}
