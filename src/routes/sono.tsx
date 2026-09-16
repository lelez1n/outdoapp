import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Check, MoonStar, Sunrise, Trash2 } from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { WeeklyLineChart } from "@/components/WeeklyLineChart";
import { WEEKDAYS, addDays, startOfWeek, todayKey, useStored } from "@/lib/store";

export const Route = createFileRoute("/sono")({
  head: () => ({
    meta: [
      { title: "Sono — Outdo" },
      {
        name: "description",
        content: "Registre seu sono, acompanhe consistência e enxergue o padrão da semana.",
      },
    ],
  }),
  component: Sono,
});

type Quality = "Mal" | "Mais ou menos" | "Bem" | "Muito bem";
type LegacyQuality = "Ruim" | "Regular" | "Boa";
type StoredQuality = Quality | LegacyQuality;
type SleepEntry = {
  bedtime: string;
  wake: string;
  minutes: number;
  quality: StoredQuality;
};
type SleepLog = Record<string, SleepEntry>;

const qualities: { value: Quality; label: string }[] = [
  { value: "Mal", label: "Mal" },
  { value: "Mais ou menos", label: "Mais ou menos" },
  { value: "Bem", label: "Bem" },
  { value: "Muito bem", label: "Muito bem" },
];

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));

function normalizeQuality(value: StoredQuality): Quality {
  if (value === "Ruim") return "Mal";
  if (value === "Regular") return "Mais ou menos";
  if (value === "Boa") return "Bem";
  return value;
}

function timeToMinutes(value: string) {
  const [h, m] = value.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function sleepMinutes(bedtime: string, wake: string) {
  const start = timeToMinutes(bedtime);
  let end = timeToMinutes(wake);
  if (end <= start) end += 24 * 60;
  return Math.max(0, Math.min(end - start, 18 * 60));
}

function formatDuration(total: number) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}h ${String(m).padStart(2, "0")}min`;
}

function durationSignal(totalMinutes: number) {
  const hours = totalMinutes / 60;
  if (hours < 5) return { color: "#EF5350", label: "Ruim", detail: "4h ou menos" };
  if (hours < 7) return { color: "#F2B84B", label: "Regular", detail: "5 a 6h" };
  return { color: "#2FBF71", label: "Excelente", detail: "7h ou mais" };
}

function sleepSignal(entry?: SleepEntry) {
  if (!entry) return { color: "#5E626B", label: "—" };
  const quality = normalizeQuality(entry.quality);
  if (quality === "Mal") return { color: "#EF5350", label: "mal" };
  if (quality === "Mais ou menos") return { color: "#F2B84B", label: "mais ou menos" };
  if (quality === "Muito bem") return { color: "#2FBF71", label: "muito bem" };
  return { color: "#43C776", label: "bem" };
}

function TimeValueSelect({
  value,
  items,
  label,
  onChange,
}: {
  value: string;
  items: string[];
  label: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative h-10 min-w-0 overflow-hidden rounded-xl border border-border/80 bg-secondary/75 transition-colors focus-within:border-primary/60 min-[390px]:h-11">
      <span className="pointer-events-none absolute inset-0 grid place-items-center text-center font-sans text-base font-semibold tabular-nums text-foreground min-[390px]:text-lg">
        {value}
      </span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none border-0 bg-transparent opacity-0 outline-none"
      >
        {items.map((item) => (
          <option key={item} value={item}>{item}</option>
        ))}
      </select>
    </div>
  );
}

function Time24Field({
  value,
  onChange,
  hourLabel,
  minuteLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  hourLabel: string;
  minuteLabel: string;
}) {
  const [hour = "00", minute = "00"] = value.split(":");

  return (
    <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
      <TimeValueSelect
        value={hour}
        items={HOURS}
        label={hourLabel}
        onChange={(nextHour) => onChange(`${nextHour}:${minute}`)}
      />
      <span className="font-sans text-base font-bold text-muted-foreground min-[390px]:text-lg">:</span>
      <TimeValueSelect
        value={minute}
        items={MINUTES}
        label={minuteLabel}
        onChange={(nextMinute) => onChange(`${hour}:${nextMinute}`)}
      />
    </div>
  );
}

function Sono() {
  const [log, setLog, loaded] = useStored<SleepLog>("sleepLog", {});
  const [bedtime, setBedtime] = useState("23:00");
  const [wake, setWake] = useState("06:30");
  const [quality, setQuality] = useState<Quality>("Mais ou menos");
  const [saved, setSaved] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState(false);
  const [showIosFontHint, setShowIosFontHint] = useState(false);

  const today = todayKey();
  const minutes = useMemo(() => sleepMinutes(bedtime, wake), [bedtime, wake]);
  const automaticQuality = durationSignal(minutes);
  const weekStart = startOfWeek();
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const ua = navigator.userAgent;
    const isiOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setShowIosFontHint(isiOS);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const current = log[today];
    if (!current) return;
    setBedtime(current.bedtime);
    setWake(current.wake);
    setQuality(normalizeQuality(current.quality));
    setSaved(true);
  }, [loaded, log, today]);

  const weekEntries = days.map((day) => log[todayKey(day)]);
  const registered = weekEntries.filter(Boolean).length;
  const average = registered
    ? Math.round(weekEntries.reduce((sum, entry) => sum + (entry?.minutes ?? 0), 0) / registered)
    : 0;
  const sleepPoints = weekEntries.map((entry) => {
    const signal = sleepSignal(entry);
    return {
      value: entry ? Math.min(1, entry.minutes / (10 * 60)) : 0,
      color: signal.color,
      label: entry ? `${(entry.minutes / 60).toFixed(1)}h` : signal.label,
    };
  });

  const save = () => {
    setLog((prev) => ({
      ...prev,
      [today]: { bedtime, wake, minutes, quality },
    }));
    setSaved(true);
  };

  const deleteEntry = (key: string) => {
    setLog((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (key === today) setSaved(false);
    setDeleteNotice(true);
    window.setTimeout(() => setDeleteNotice(false), 2200);
  };

  const weekRecords = days
    .map((day, index) => ({ day, index, key: todayKey(day), entry: log[todayKey(day)] }))
    .filter((item): item is { day: Date; index: number; key: string; entry: SleepEntry } => Boolean(item.entry));

  return (
    <Screen>
      <ScreenHeader eyebrow="SLEEP / RECOVERY" title="Sono" />

      <section className="gold-card mt-6 p-3.5 min-[390px]:p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 min-[390px]:gap-4">
          <div className="min-w-0">
            <p className="outdo-eyebrow">NOITE DE HOJE</p>
            <h2 className="mt-2 font-display text-[1.7rem] font-bold leading-none min-[390px]:text-3xl">{formatDuration(minutes)}</h2>
          </div>
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-primary/25 bg-primary/10 text-primary min-[390px]:h-14 min-[390px]:w-14">
            <MoonStar className="h-5 w-5 min-[390px]:h-6 min-[390px]:w-6" />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-1.5 min-[390px]:mt-5 min-[390px]:gap-2">
          <div className="min-w-0 rounded-2xl border border-border bg-background/60 p-2 min-[390px]:p-3">
            <span className="flex items-center gap-1.5 text-[9px] font-semibold tracking-[0.08em] text-muted-foreground uppercase min-[390px]:gap-2 min-[390px]:text-[10px] min-[390px]:tracking-[0.1em]">
              <MoonStar className="h-3 w-3 min-[390px]:h-3.5 min-[390px]:w-3.5" /> Deitei
            </span>
            <Time24Field
              value={bedtime}
              hourLabel="Hora em que deitou"
              minuteLabel="Minutos em que deitou"
              onChange={(value) => {
                setBedtime(value);
                setSaved(false);
              }}
            />
          </div>

          <div className="min-w-0 rounded-2xl border border-border bg-background/60 p-2 min-[390px]:p-3">
            <span className="flex items-center gap-1.5 text-[9px] font-semibold tracking-[0.08em] text-muted-foreground uppercase min-[390px]:gap-2 min-[390px]:text-[10px] min-[390px]:tracking-[0.1em]">
              <Sunrise className="h-3 w-3 min-[390px]:h-3.5 min-[390px]:w-3.5" /> Acordei
            </span>
            <Time24Field
              value={wake}
              hourLabel="Hora em que acordou"
              minuteLabel="Minutos em que acordou"
              onChange={(value) => {
                setWake(value);
                setSaved(false);
              }}
            />
          </div>
        </div>

        {showIosFontHint ? (
          <p className="mt-2 px-1 text-center text-[8px] leading-relaxed text-muted-foreground/75 min-[390px]:text-[9px]">
            No iPhone, se algum texto ficar apertado, ajuste em Perfil → Tamanho do texto.
          </p>
        ) : null}

        <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-border bg-background/45 px-3 py-3 min-[390px]:gap-3 min-[390px]:px-3.5">
          <div className="min-w-0">
            <p className="text-[8px] font-semibold tracking-[0.08em] text-muted-foreground uppercase min-[390px]:text-[9px] min-[390px]:tracking-[0.1em]">Qualidade por duração</p>
            <p className="mt-1 text-sm font-bold" style={{ color: automaticQuality.color }}>{automaticQuality.label}</p>
          </div>
          <span className="shrink-0 rounded-full border px-2 py-1 text-[8px] font-semibold min-[390px]:px-2.5 min-[390px]:text-[9px]" style={{ borderColor: `${automaticQuality.color}55`, color: automaticQuality.color, backgroundColor: `${automaticQuality.color}12` }}>{automaticQuality.detail}</span>
        </div>

        <div className="mt-4">
          <div className="flex items-end justify-between gap-3">
            <p className="text-[9px] font-semibold tracking-[0.08em] text-muted-foreground uppercase min-[390px]:text-[10px] min-[390px]:tracking-[0.1em]">Como você dormiu?</p>
            <span className="text-[8px] text-muted-foreground/70 min-[390px]:text-[9px]">sua percepção</span>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1 min-[390px]:gap-1.5">
            {qualities.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setQuality(item.value);
                  setSaved(false);
                }}
                className={`min-w-0 rounded-xl border px-1 py-2.5 text-[9px] font-semibold leading-tight transition-all min-[390px]:px-1.5 min-[390px]:text-[10px] ${
                  quality === item.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-secondary text-muted-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={save}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
        >
          {saved ? <Check className="h-4 w-4" /> : null}
          {saved ? "Noite registrada" : "Registrar noite"}
        </button>
      </section>

      <section className="mt-5 grid grid-cols-2 gap-2">
        <div className="card-surface p-4">
          <p className="outdo-eyebrow">MÉDIA</p>
          <p className="mt-2 font-display text-2xl font-bold">{average ? formatDuration(average) : "—"}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">nesta semana</p>
        </div>
        <div className="card-surface p-4">
          <p className="outdo-eyebrow">CONSISTÊNCIA</p>
          <p className="mt-2 font-display text-2xl font-bold">{registered}/7</p>
          <p className="mt-1 text-[11px] text-muted-foreground">noites registradas</p>
        </div>
      </section>

      <section className="card-surface mt-5 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">DESEMPENHO</p>
            <h2 className="mt-1 font-display text-lg font-bold">Seu padrão de sono</h2>
          </div>
          <span className="text-[10px] text-muted-foreground">7 noites</span>
        </div>
        <div className="mt-4">
          <WeeklyLineChart points={sleepPoints} labels={WEEKDAYS} ariaLabel="Padrão de sono da semana" />
        </div>
      </section>

      {weekRecords.length > 0 ? (
        <section className="mt-5">
          <div className="mb-2 flex items-center justify-between gap-3 px-1">
            <div>
              <p className="outdo-eyebrow">REGISTROS</p>
              <h2 className="mt-1 font-display text-base font-bold">Esta semana</h2>
            </div>
            <span className="text-[9px] text-muted-foreground">toque na lixeira para excluir</span>
          </div>

          <div className="space-y-2">
            {weekRecords.map(({ day, index, key, entry }) => {
              const signal = sleepSignal(entry);
              return (
                <div key={key} className="card-surface flex items-center gap-3 px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold">{WEEKDAYS[index]}</p>
                      <span className="text-[10px] text-muted-foreground">
                        {String(day.getDate()).padStart(2, "0")}/{String(day.getMonth() + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {entry.bedtime} → {entry.wake} · {formatDuration(entry.minutes)} · <span style={{ color: signal.color }}>{normalizeQuality(entry.quality)}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteEntry(key)}
                    aria-label={`Excluir registro de ${WEEKDAYS[index]}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive active:scale-95"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {deleteNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-4 py-2.5 text-xs font-semibold shadow-[0_10px_28px_rgba(0,0,0,0.22)]"
        >
          <Check className="h-3.5 w-3.5 text-success" />
          Registro de sono excluído
        </div>
      ) : null}
    </Screen>
  );
}
