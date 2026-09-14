import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Check, MoonStar, Sunrise } from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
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

type Quality = "Ruim" | "Regular" | "Boa";
type SleepEntry = {
  bedtime: string;
  wake: string;
  minutes: number;
  quality: Quality;
};
type SleepLog = Record<string, SleepEntry>;

const qualities: Quality[] = ["Ruim", "Regular", "Boa"];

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

function Sono() {
  const [log, setLog, loaded] = useStored<SleepLog>("sleepLog", {});
  const [bedtime, setBedtime] = useState("23:00");
  const [wake, setWake] = useState("06:30");
  const [quality, setQuality] = useState<Quality>("Regular");
  const [saved, setSaved] = useState(false);

  const today = todayKey();
  const minutes = useMemo(() => sleepMinutes(bedtime, wake), [bedtime, wake]);
  const weekStart = startOfWeek();
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  useEffect(() => {
    if (!loaded) return;
    const current = log[today];
    if (!current) return;
    setBedtime(current.bedtime);
    setWake(current.wake);
    setQuality(current.quality);
    setSaved(true);
  }, [loaded, log, today]);

  const weekEntries = days.map((day) => log[todayKey(day)]);
  const registered = weekEntries.filter(Boolean).length;
  const average = registered
    ? Math.round(weekEntries.reduce((sum, entry) => sum + (entry?.minutes ?? 0), 0) / registered)
    : 0;

  const save = () => {
    setLog((prev) => ({
      ...prev,
      [today]: { bedtime, wake, minutes, quality },
    }));
    setSaved(true);
  };

  return (
    <Screen>
      <ScreenHeader
        eyebrow="RECUPERAÇÃO"
        title="Sono"
        subtitle="Registre sua noite e transforme cansaço em um padrão que você consegue enxergar e ajustar."
      />

      <section className="gold-card mt-6 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="outdo-eyebrow">NOITE DE HOJE</p>
            <h2 className="mt-2 font-display text-3xl font-bold">{formatDuration(minutes)}</h2>
            <p className="mt-1 text-sm text-muted-foreground">tempo calculado entre deitar e acordar</p>
          </div>
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
            <MoonStar className="h-6 w-6" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <label className="rounded-2xl border border-border bg-background/60 p-3">
            <span className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              <MoonStar className="h-3.5 w-3.5" /> Deitei
            </span>
            <input
              type="time"
              value={bedtime}
              onChange={(e) => {
                setBedtime(e.target.value);
                setSaved(false);
              }}
              className="mt-2 w-full bg-transparent font-display text-2xl font-bold outline-none"
            />
          </label>

          <label className="rounded-2xl border border-border bg-background/60 p-3">
            <span className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              <Sunrise className="h-3.5 w-3.5" /> Acordei
            </span>
            <input
              type="time"
              value={wake}
              onChange={(e) => {
                setWake(e.target.value);
                setSaved(false);
              }}
              className="mt-2 w-full bg-transparent font-display text-2xl font-bold outline-none"
            />
          </label>
        </div>

        <div className="mt-4">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Como você acordou?</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {qualities.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setQuality(item);
                  setSaved(false);
                }}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                  quality === item
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-secondary text-muted-foreground"
                }`}
              >
                {item}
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
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">SEMANA</p>
            <h2 className="mt-1 font-display text-lg font-bold">Seu padrão de sono</h2>
          </div>
          <span className="text-[10px] text-muted-foreground">toque no hábito, ajuste a rotina</span>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1.5">
          {weekEntries.map((entry, i) => {
            const hours = (entry?.minutes ?? 0) / 60;
            const height = entry ? Math.max(12, Math.min(100, (hours / 10) * 100)) : 7;
            return (
              <div key={i} className="text-center">
                <div className="flex h-28 items-end overflow-hidden rounded-xl bg-secondary/70">
                  <div className={`w-full rounded-xl ${entry ? "bg-primary/85" : "bg-border/70"}`} style={{ height: `${height}%` }} />
                </div>
                <p className="mt-2 text-[9px] text-muted-foreground">{WEEKDAYS[i]}</p>
                <p className="mt-0.5 text-[9px] font-semibold">{entry ? `${hours.toFixed(1)}h` : "—"}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-primary/20 bg-primary/[0.055] p-4">
        <p className="text-sm font-semibold">O objetivo aqui não é perfeição.</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          É parar de adivinhar. Quando você registra a semana, fica muito mais fácil perceber quando sua rotina começou a sair do eixo.
        </p>
      </section>
    </Screen>
  );
}
