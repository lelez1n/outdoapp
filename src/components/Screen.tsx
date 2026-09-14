import type { ReactNode } from "react";

export function Screen({ children }: { children: ReactNode }) {
  return (
    <main className="page-enter relative z-10 mx-auto min-h-screen w-full max-w-3xl px-4 pt-4 pb-28 sm:px-6 sm:pt-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-xl border border-primary/35 bg-primary/10 font-display text-sm font-bold text-primary">
            O
          </div>
          <div>
            <p className="font-display text-[13px] font-bold tracking-[0.24em]">OUTDO</p>
            <p className="text-[9px] tracking-[0.2em] text-muted-foreground uppercase">Seu sistema</p>
          </div>
        </div>
        <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[9px] font-semibold tracking-[0.18em] text-primary uppercase">
          EXECUÇÃO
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
        <p className="outdo-eyebrow">{eyebrow ?? "OUTDO SYSTEM"}</p>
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
    <div className="flex rounded-2xl border border-border bg-secondary/70 p-1.5 shadow-inner">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-xl px-4 py-2.5 text-xs font-semibold tracking-[0.08em] uppercase transition-[transform,background-color,color] duration-150 active:scale-[0.98] ${
            value === o.value
              ? "bg-primary text-primary-foreground shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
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
      <div className="grid h-12 w-12 place-items-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
        +
      </div>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{message}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-transform duration-150 active:scale-[0.98]"
        >
          + {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
