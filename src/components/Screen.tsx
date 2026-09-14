import type { ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { OutdoGlyph } from "@/components/OutdoBrand";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { useStored } from "@/lib/store";
import outdoLogoAsset from "@/assets/outdo-logo.png.asset.json";
const outdoLogo = outdoLogoAsset.url;

export function Screen({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [name] = useStored("username", "Usuário");
  const isHome = location.pathname === "/";

  return (
    <main className="page-enter relative z-10 mx-auto min-h-screen w-full max-w-3xl px-4 pt-4 pb-28 sm:px-6 sm:pt-6">
      <div className="mb-7 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img src={outdoLogo} alt="Logo Outdo" className="h-14 w-14 object-contain" />
          <p className="font-display text-sm font-extrabold tracking-[0.18em]">OUTDO</p>
        </div>
        <span className="outdo-live-chip">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          LIVE
        </span>
      </div>

      {isHome ? (
        <div className="mb-6 flex items-center gap-3">
          <ProfileAvatar name={name} size={42} />
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-muted-foreground">Bem-vindo de volta</p>
            <p className="mt-0.5 truncate font-display text-lg font-extrabold">{name}</p>
          </div>
        </div>
      ) : null}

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
    <div className="flex rounded-2xl border border-border bg-secondary/80 p-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`relative flex-1 rounded-xl px-4 py-2.5 text-xs font-semibold transition-[transform,background-color,color,box-shadow] duration-100 active:scale-[0.985] ${
            value === o.value
              ? "bg-primary text-primary-foreground shadow-sm"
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
