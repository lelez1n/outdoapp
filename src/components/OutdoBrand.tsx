import type { SVGProps } from "react";

export type OutdoGlyphName =
  | "today"
  | "task"
  | "focus"
  | "training"
  | "goal"
  | "finance"
  | "sleep"
  | "map"
  | "profile"
  | "reward"
  | "study"
  | "water"
  | "read"
  | "reset"
  | "journal"
  | "challenge"
  | "theme"
  | "suggestion"
  | "more";

type IconProps = SVGProps<SVGSVGElement> & { name: OutdoGlyphName };

const common = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function OutdoMark({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className} {...props}>
      <path d="M16 3.5c7 0 12.5 5.2 12.5 12.5S23 28.5 16 28.5 3.5 23.2 3.5 16 9 3.5 16 3.5Z" {...common} />
      <path d="M9 21.8 22.8 8" {...common} strokeWidth={2.2} />
      <path d="M9.4 12.3h5.4M17.3 20h5.3" {...common} opacity={0.62} />
    </svg>
  );
}

export function OutdoGlyph({ name, className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...props}>
      {name === "today" ? <><path d="M4 12.2 12 5l8 7.2" {...common} /><path d="M6.5 10.5v8h11v-8" {...common} /><path d="M9.2 18.5v-5h5.6v5" {...common} /></> : null}
      {name === "task" ? <><path d="m5 7 1.8 1.8L10 5.6" {...common} /><path d="M12.5 7H20" {...common} /><path d="m5 13 1.8 1.8 3.2-3.2" {...common} /><path d="M12.5 13H20" {...common} /><path d="m5 19 1.8 1.8 3.2-3.2" {...common} /><path d="M12.5 19H20" {...common} /></> : null}
      {name === "focus" ? <><circle cx="12" cy="12" r="7.4" {...common} /><circle cx="12" cy="12" r="2.6" {...common} /><path d="M12 2.5V5M21.5 12H19M12 21.5V19M2.5 12H5" {...common} /></> : null}
      {name === "training" ? <><path d="M4 9v6M7 7.2v9.6M17 7.2v9.6M20 9v6M7 12h10" {...common} /></> : null}
      {name === "goal" ? <><circle cx="10.3" cy="13.7" r="6.6" {...common} /><circle cx="10.3" cy="13.7" r="2.5" {...common} /><path d="m14.8 9.2 5-5M16.9 4.2h3v3" {...common} /></> : null}
      {name === "finance" ? <><path d="M4 7.5h16v10H4z" {...common} /><path d="M7 10h5M7 13h3M15.5 12.5h1.5" {...common} /><path d="M6 5h12" {...common} opacity={0.6} /></> : null}
      {name === "sleep" ? <><path d="M15.6 4.2a7.8 7.8 0 1 0 4.2 12.9A7.1 7.1 0 0 1 15.6 4.2Z" {...common} /><path d="M17.8 6.5h2.8l-2.8 3h2.8" {...common} opacity={0.68} /></> : null}
      {name === "map" ? <><path d="m4 6 5-2 6 2 5-2v14l-5 2-6-2-5 2Z" {...common} /><path d="M9 4v14M15 6v14" {...common} opacity={0.68} /></> : null}
      {name === "profile" ? <><circle cx="12" cy="8" r="3.5" {...common} /><path d="M5.5 20c.7-4 3-6 6.5-6s5.8 2 6.5 6" {...common} /></> : null}
      {name === "reward" ? <><path d="M8 4h8v5a4 4 0 0 1-8 0Z" {...common} /><path d="M8 6H4.5v1.2A4.3 4.3 0 0 0 8 11M16 6h3.5v1.2A4.3 4.3 0 0 1 16 11" {...common} /><path d="M12 13v4M8.5 20h7" {...common} /></> : null}
      {name === "study" ? <><path d="m4 7.2 8-3.2 8 3.2-8 3.2Z" {...common} /><path d="M7 9.1v4.2c2.9 2 7.1 2 10 0V9.1M20 7.2v5" {...common} /></> : null}
      {name === "water" ? <path d="M12 3.5S6.5 9.6 6.5 14a5.5 5.5 0 0 0 11 0C17.5 9.6 12 3.5 12 3.5Z" {...common} /> : null}
      {name === "read" ? <><path d="M4 5.5c3-.8 5.7-.2 8 1.7v12c-2.3-1.9-5-2.5-8-1.7Z" {...common} /><path d="M20 5.5c-3-.8-5.7-.2-8 1.7v12c2.3-1.9 5-2.5 8-1.7Z" {...common} /></> : null}
      {name === "reset" ? <><path d="M5.5 8.5A7 7 0 1 1 5 15" {...common} /><path d="M4.8 4.8v4h4" {...common} /></> : null}
      {name === "journal" ? <><path d="M5 4.5h10.5A2.5 2.5 0 0 1 18 7v12.5H7A2 2 0 0 1 5 17.5Z" {...common} /><path d="M8 4.5v15M11 9h4M11 12.5h4" {...common} /></> : null}
      {name === "challenge" ? <><path d="M8 4h8v5a4 4 0 0 1-8 0Z" {...common} /><path d="M8 6H4.5v1.2A4.3 4.3 0 0 0 8 11M16 6h3.5v1.2A4.3 4.3 0 0 1 16 11" {...common} /><path d="M12 13v3.5M8.5 20h7" {...common} /><path d="m10.2 9 1.2 1.2L14 7.6" {...common} /></> : null}
      {name === "theme" ? <><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.1 0 1.7-.6 1.7-1.4 0-.5-.2-.8-.2-1.2 0-.9.7-1.6 1.6-1.6h1.7c2.1 0 3.7-1.7 3.7-3.8A9 9 0 0 0 12 3.5Z" {...common} /><circle cx="7.8" cy="10" r=".8" fill="currentColor" /><circle cx="10.2" cy="6.9" r=".8" fill="currentColor" /><circle cx="14" cy="7" r=".8" fill="currentColor" /><circle cx="16.8" cy="10" r=".8" fill="currentColor" /></> : null}
      {name === "suggestion" ? <><path d="M5 18.5h4.3l2.7 2.2v-2.2h7a2 2 0 0 0 2-2V6.5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2Z" {...common} /><path d="M7.3 9.2h9.4M7.3 13h6.2" {...common} /><path d="m17 12.8 1.4 1.4 2.4-2.8" {...common} /></> : null}
      {name === "more" ? <><rect x="4" y="4" width="6" height="6" rx="1.2" {...common} /><rect x="14" y="4" width="6" height="6" rx="1.2" {...common} /><rect x="4" y="14" width="6" height="6" rx="1.2" {...common} /><rect x="14" y="14" width="6" height="6" rx="1.2" {...common} /></> : null}
    </svg>
  );
}

export function habitGlyphFromName(name: string): OutdoGlyphName {
  const normalized = name.toLocaleLowerCase("pt-BR");
  if (/trein|academ|corr|caminh/.test(normalized)) return "training";
  if (/estud|curso|aula/.test(normalized)) return "study";
  if (/água|agua|hidr/.test(normalized)) return "water";
  if (/ler|leitura|livro/.test(normalized)) return "read";
  if (/dorm|sono|cama/.test(normalized)) return "sleep";
  return "task";
}
