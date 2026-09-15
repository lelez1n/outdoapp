export type AppearanceMode = "dark" | "black" | "light" | "system";

export const DEFAULT_ACCENT = "#D4AF37";

export const ACCENT_PRESETS = [
  { label: "Dourado", color: "#D4AF37" },
  { label: "Azul", color: "#5B8CFF" },
  { label: "Esmeralda", color: "#45C98A" },
  { label: "Violeta", color: "#9A7BFF" },
  { label: "Rosa", color: "#F26B91" },
  { label: "Laranja", color: "#F59A45" },
] as const;

const HEX = /^#[0-9a-f]{6}$/i;

function sanitizeAccent(value: string | null | undefined) {
  return value && HEX.test(value) ? value.toUpperCase() : DEFAULT_ACCENT;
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

export function resolveAppearanceMode(mode: AppearanceMode): "dark" | "light" {
  if (mode === "black") return "dark";
  if (mode !== "system") return mode;
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function applyAppearance(mode: AppearanceMode, accent: string) {
  if (typeof document === "undefined") return;

  const blackMode = mode === "black";
  const resolved = resolveAppearanceMode(mode);
  const effectiveAccent = blackMode ? DEFAULT_ACCENT : accent;
  const { color, foreground } = safeAccent(effectiveAccent, resolved);
  const root = document.documentElement;

  root.classList.toggle("theme-light", resolved === "light" && !blackMode);
  root.classList.toggle("theme-black", blackMode);
  root.classList.remove("theme-gold", "theme-ice", "theme-violet");
  root.dataset["appearance"] = blackMode ? "black" : resolved;
  root.style.colorScheme = resolved;
  root.style.setProperty("--primary", color);
  root.style.setProperty("--primary-foreground", foreground);
  root.style.setProperty("--accent", color);
  root.style.setProperty("--accent-foreground", foreground);
  root.style.setProperty("--ring", color);

  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", blackMode ? "#000000" : resolved === "light" ? "#F7F6F2" : "#070706");

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("outdo:appearanceMode", JSON.stringify(mode));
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
    if (storedMode === "dark" || storedMode === "black" || storedMode === "light" || storedMode === "system") {
      mode = storedMode;
    } else {
      const legacyTheme = JSON.parse(localStorage.getItem("outdo:theme") ?? "null");
      if (legacyTheme === "theme-light") mode = "light";
    }

    const storedAccent = JSON.parse(localStorage.getItem("outdo:accentColor") ?? "null");
    accent = sanitizeAccent(storedAccent);

    // Quem já escolheu preto no seletor personalizado migra automaticamente para
    // o tema Outdo Black, em vez de receber um cinza clareado pelo contraste seguro.
    if (mode === "dark" && accent === "#000000") {
      mode = "black";
      accent = DEFAULT_ACCENT;
      localStorage.setItem("outdo:appearanceMode", JSON.stringify("black"));
      localStorage.setItem("outdo:accentColor", JSON.stringify(DEFAULT_ACCENT));
    }
  } catch {
    // Mantém os padrões se houver dados antigos inválidos no navegador.
  }

  return { mode, accent };
}
