export type AppearanceMode = "dark" | "light" | "system";

export const DEFAULT_ACCENT = "#D4AF37";
export const FONT_SCALE_MIN = -10;
export const FONT_SCALE_MAX = 10;
export const FONT_SCALE_STEP = 0.015;

export const ACCENT_PRESETS = [
  { label: "Dourado", color: "#D4AF37" },
  { label: "Azul", color: "#5B8CFF" },
  { label: "Esmeralda", color: "#45C98A" },
  { label: "Violeta", color: "#9A7BFF" },
  { label: "Rosa", color: "#F26B91" },
  { label: "Laranja", color: "#F59A45" },
  { label: "Ciano", color: "#46C7E8" },
  { label: "Rubi", color: "#E25568" },
  { label: "Lima", color: "#9CCC65" },
] as const;

const HEX = /^#[0-9a-f]{6}$/i;

function sanitizeAccent(value: string | null | undefined) {
  return value && HEX.test(value) ? value.toUpperCase() : DEFAULT_ACCENT;
}

function normalizeMode(value: AppearanceMode | string): AppearanceMode {
  if (value === "light" || value === "system") return value;
  return "dark";
}

export function clampFontScaleStep(value: number) {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return Math.max(FONT_SCALE_MIN, Math.min(FONT_SCALE_MAX, safe));
}

export function applyFontScale(step: number) {
  if (typeof document === "undefined") return;
  const safeStep = clampFontScaleStep(step);
  const scale = 1 + safeStep * FONT_SCALE_STEP;
  const root = document.documentElement;

  root.dataset["fontScale"] = String(safeStep);
  root.style.setProperty("--outdo-font-scale", String(scale));
  root.style.fontSize = `${16 * scale}px`;

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("outdo:fontScaleStep", JSON.stringify(safeStep));
    } catch {
      // A preferência continua aplicada mesmo se o cache local estiver indisponível.
    }
  }
}

export function getStoredFontScale() {
  if (typeof window === "undefined") return 0;
  try {
    const stored = JSON.parse(localStorage.getItem("outdo:fontScaleStep") ?? "0");
    return clampFontScaleStep(Number(stored));
  } catch {
    return 0;
  }
}

function hexToRgb(hex: string) {
  const safe = sanitizeAccent(hex).slice(1);
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16),
  };
}

function luminance({ r, g, b }: ReturnType<typeof hexToRgb>) {
  const channels = [r, g, b].map((value) => {
    const n = value / 255;
    return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function mix(hex: string, target: 0 | 255, amount: number) {
  const rgb = hexToRgb(hex);
  const channel = (value: number) => Math.round(value + (target - value) * amount);
  return `#${[channel(rgb.r), channel(rgb.g), channel(rgb.b)]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();
}

function safeAccent(hex: string, mode: "dark" | "light") {
  let color = sanitizeAccent(hex);
  let l = luminance(hexToRgb(color));

  if (mode === "dark" && l < 0.24) {
    color = mix(color, 255, 0.42);
    l = luminance(hexToRgb(color));
  }

  if (mode === "light" && l > 0.72) {
    color = mix(color, 0, 0.28);
    l = luminance(hexToRgb(color));
  }

  return { color, foreground: l > 0.43 ? "#080808" : "#FFFFFF" };
}

export function resolveAppearanceMode(mode: AppearanceMode | string): "dark" | "light" {
  const safeMode = normalizeMode(mode);
  if (safeMode !== "system") return safeMode;
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function applyAppearance(mode: AppearanceMode | string, accent: string) {
  if (typeof document === "undefined") return;

  const safeMode = normalizeMode(mode);
  const resolved = resolveAppearanceMode(safeMode);
  const { color, foreground } = safeAccent(accent, resolved);
  const root = document.documentElement;

  root.classList.toggle("theme-light", resolved === "light");
  root.classList.remove("theme-black", "theme-gold", "theme-ice", "theme-violet");
  root.dataset["appearance"] = resolved;
  root.style.colorScheme = resolved;
  root.style.setProperty("--primary", color);
  root.style.setProperty("--primary-foreground", foreground);
  root.style.setProperty("--accent", color);
  root.style.setProperty("--accent-foreground", foreground);
  root.style.setProperty("--ring", color);

  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", resolved === "light" ? "#F7F6F2" : "#070706");

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("outdo:appearanceMode", JSON.stringify(safeMode));
      localStorage.setItem("outdo:accentColor", JSON.stringify(sanitizeAccent(accent)));
    } catch {
      // Preferência visual continua aplicada mesmo se o cache local estiver indisponível.
    }
  }
}

export function getStoredAppearance() {
  if (typeof window === "undefined") {
    return { mode: "dark" as AppearanceMode, accent: DEFAULT_ACCENT };
  }

  let mode: AppearanceMode = "dark";
  let accent = DEFAULT_ACCENT;

  try {
    const storedMode = JSON.parse(localStorage.getItem("outdo:appearanceMode") ?? "null");
    if (storedMode === "light" || storedMode === "system") {
      mode = storedMode;
    } else if (storedMode === "dark" || storedMode === "black") {
      // O antigo Outdo Black volta para o tema padrão escuro.
      mode = "dark";
      if (storedMode === "black") localStorage.setItem("outdo:appearanceMode", JSON.stringify("dark"));
    } else {
      const legacyTheme = JSON.parse(localStorage.getItem("outdo:theme") ?? "null");
      if (legacyTheme === "theme-light") mode = "light";
    }

    const storedAccent = JSON.parse(localStorage.getItem("outdo:accentColor") ?? "null");
    accent = sanitizeAccent(storedAccent);
  } catch {
    // Mantém os padrões se houver dados antigos inválidos no navegador.
  }

  return { mode, accent };
}
