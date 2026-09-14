import type { ReactNode } from "react";
import { OutdoGlyph } from "@/components/OutdoBrand";
import outdoLogo from "@/assets/outdo-logo.png";

export function Screen({ children }: { children: ReactNode }) {
  return (
    <main className="page-enter relative z-10 mx-auto min-h-screen w-full max-w-3xl px-4 pt-4 pb-28 sm:px-6 sm:pt-6">
      <div className="mb-7 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="outdo-mark-shell grid h-10 w-10 place-items-center text-primary">
            <img src={outdoLogo} alt="Logo Outdo" className="h-7 w-7 object-contain" />
          </div>
          <div className="leading-none">
            <p className="font-display text-[13px] font-extrabold tracking-[0.18em]">OUTDO</p>
            <p className="mt-1 font-mono text-[8px] tracking-[0.18em] text-muted-foreground uppercase">SYSTEM / 01</p>
          </div>
        </div>
        <span className="outdo-live-chip">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          LIVE
        </span>
      </div>
      {children}
    </main>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  action,
  eyebrow,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
      <div className="min-w-0">
        <p className="outdo-eyebrow">{eyebrow ?? "OUTDO / MODULE"}</p>
        <h1 className="screen-title mt-2">{title}</h1>
        {subtitle ? (
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 gap-2">{action}</div> : null}
    </header>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="outdo-switch flex p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`relative flex-1 px-4 py-2.5 font-mono text-[10px] font-semibold tracking-[0.08em] uppercase transition-[transform,background-color,color] duration-100 active:scale-[0.985] ${
            value === o.value
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({
  message,
  actionLabel,
  onAction,
}: {
  message: string;
  actionLabel?: string | undefined;
  onAction?: (() => void) | undefined;
}) {
  return (
    <div className="card-surface flex flex-col items-center gap-4 px-5 py-14 text-center">
      <div className="outdo-glyph-box h-12 w-12 text-primary">
        <OutdoGlyph name="task" className="h-5 w-5" />
      </div>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{message}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="outdo-primary-button px-6 py-3 text-sm"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
