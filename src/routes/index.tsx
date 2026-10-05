import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from "lucide-react";
import { Screen, ScreenHeader, Segmented } from "@/components/Screen";
import { WeeklyLineChart } from "@/components/WeeklyLineChart";
import { quoteOfDay } from "@/lib/daily-quotes";
import { useAccessState } from "@/lib/access-guard";
import { useChallengeAvailable } from "@/lib/challenge-maintenance";
import { CHALLENGE_LEVELS, detachAllChallengeTags, isCurrentChallenge, syncChallengeState, type StoredChallenge, type StoredHabit } from "@/lib/challenge";
import { levelLabel } from "@/lib/challenge-copy";
import { DEFAULT_HABITS } from "@/lib/habits";
import { ALL_HABIT_DAYS, HABIT_WEEKDAYS, habitDayProgress, habitIsScheduled, habitScheduleLabel, habitStreak, habitWeekdays, withHabitWeekdays } from "@/lib/habit-schedule";
import {
  SHORT_MONTHS,
  WEEKDAYS,
  addDays,
  startOfWeek,
  todayKey,
  uid,
  useStored,
} from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Outdo App" },
      { name: "description", content: "Hábitos, foco e progresso diário no Outdo." },
    ],
  }),
  component: Habitos,
});

type Habit = StoredHabit;
type Log = Record<string, string[]>;

function habitEmojiFromName(name: string) {
  const normalized = name.trim().toLocaleLowerCase();

  if (/bike|biciclet|ciclismo/.test(normalized)) return "🚴🏽";
  if (/trein|academ|exerc|muscula/.test(normalized)) return "💪";
  if (/corr|correr|cardio/.test(normalized)) return "🏃🏽";
  if (/estud|faculdade|curso|aprender/.test(normalized)) return "📚";
  if (/água|agua|hidrata/.test(normalized)) return "💧";
  if (/ler|livro/.test(normalized)) return "📖";
  if (/quarto|casa|organiza|arruma|limpa|limpar/.test(normalized)) return "🧹";
  if (/diet|comer|refei|aliment|macro/.test(normalized)) return "🥗";
  if (/sono|dormir|dorm/.test(normalized)) return "💤";
  if (/foco|trabalho|trabalhar/.test(normalized)) return "🧠";
  if (/dinheiro|finan|econom/.test(normalized)) return "💰";
  return "✨";
}

function firstEmoji(value: string, fallback: string) {
  const trimmed = value.trim();
  if (!trimmed) return fallback;

  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const Segmenter = Intl.Segmenter;
    const segmenter = new Segmenter(undefined, { granularity: "grapheme" });
    return segmenter.segment(trimmed).containing(0)?.segment ?? fallback;
  }

  return Array.from(trimmed)[0] ?? fallback;
}

function habitSignal(pct: number) {
  if (pct <= 0) return { color: "#5E626B", label: "sem registro" };
  if (pct < 50) return { color: "#EF5350", label: "baixo" };
  if (pct < 75) return { color: "#F2B84B", label: "regular" };
  if (pct < 100) return { color: "#6FCF83", label: "bom" };
  return { color: "#2FBF71", label: "muito bom" };
}

function Habitos() {
  const [habits, setHabits, habitsLoaded] = useStored<Habit[]>("habits", DEFAULT_HABITS);
  const [log, setLog, logLoaded] = useStored<Log>("habitLog", {});
  const [challengeState, setChallengeState, challengeLoaded] = useStored<StoredChallenge | null>("challengeState", null);
  const [view, setView] = useState<"hoje" | "semana">("hoje");
  const [weekOffset, setWeekOffset] = useState(0);
  const [novo, setNovo] = useState("");
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editingHabitName, setEditingHabitName] = useState("");
  const [editingHabitEmoji, setEditingHabitEmoji] = useState("");
  const [editingHabitDays, setEditingHabitDays] = useState<number[]>(ALL_HABIT_DAYS);

  // Refund/chargeback: challenge data becomes unreadable (RLS), so drop the stale
  // "Desafio" tags here. Links stay in challengeState, so a new purchase re-tags them.
  const access = useAccessState();
  const challengeRevoked = access.ready && access.app && !access.challenge;
  useEffect(() => {
    if (!habitsLoaded || !challengeRevoked || !habits.some((habit) => habit.challenge)) return;
    setHabits(detachAllChallengeTags(habits));
  }, [challengeRevoked, habits, habitsLoaded, setHabits]);

  const challengeAvailable = useChallengeAvailable() === true;
  const activeChallenge = isCurrentChallenge(challengeState) && challengeState.status === "active" ? challengeState : null;

  useEffect(() => {
    if (!challengeAvailable || challengeRevoked || !habitsLoaded || !challengeLoaded) return;
    // Tags left by the first version of the Desafio are removed; the habits stay.
    if (!activeChallenge) {
      if (!isCurrentChallenge(challengeState) && habits.some((habit) => habit.challenge)) setHabits(detachAllChallengeTags(habits));
      return;
    }
    if (!logLoaded) return;
    const synced = syncChallengeState(activeChallenge, habits, log);
    if (JSON.stringify(synced.state) !== JSON.stringify(activeChallenge)) setChallengeState(synced.state);
    if (synced.changed) setHabits(synced.habits);
  }, [activeChallenge, challengeAvailable, challengeLoaded, challengeRevoked, challengeState, habits, habitsLoaded, log, logLoaded, setChallengeState, setHabits]);

  const today = todayKey();
  const doneToday = log[today] ?? [];
  const todayProgress = habitDayProgress(habits, log, today);
  const todayHabits = todayProgress.scheduled;
  const doneCount = todayProgress.doneCount;
  const completion = todayProgress.completion;
  const visibleHabits = [...todayHabits, ...habits.filter((habit) => !habitIsScheduled(habit, today))];

  // Answer "Perco a vontade depois de alguns dias": keep the current day of the level in sight.
  const challengeBanner = (() => {
    if (!challengeAvailable || challengeRevoked || !activeChallenge || activeChallenge.answers.dropReason !== "motivation") return null;
    const level = CHALLENGE_LEVELS[activeChallenge.levelIndex]!;
    const tagged = habits.filter((habit) => habit.challenge?.challengeId === activeChallenge.id);
    const doneCount = tagged.filter((habit) => doneToday.includes(habit.id)).length;
    return {
      label: `Dia ${activeChallenge.day} de ${level.days} do ${levelLabel(level.name)}`,
      progress: `${doneCount} de ${tagged.length}`,
    };
  })();

  const streak = habitStreak(habits, log, new Date(`${today}T12:00:00`));

  const weekStart = addDays(startOfWeek(), weekOffset * 7);
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const performancePoints = days.map((day) => {
    const progress = habitDayProgress(habits, log, day);
    if (progress.rest) return { value: 0, color: "#5E626B", label: "descanso" };
    const signal = habitSignal(progress.completion);
    return { value: progress.completion / 100, color: signal.color, label: signal.label === "sem registro" ? "—" : signal.label };
  });

  const toggle = (id: string) => {
    if (!todayHabits.some((habit) => habit.id === id)) return;
    setLog((prev) => {
      const done = prev[today] ?? [];
      return { ...prev, [today]: done.includes(id) ? done.filter((item) => item !== id) : [...done, id] };
    });
  };

  const beginHabitEdit = (habit: Habit) => {
    setEditingHabitId(habit.id);
    setEditingHabitName(habit.name);
    setEditingHabitEmoji(habit.emoji ?? habitEmojiFromName(habit.name));
    setEditingHabitDays(habitWeekdays(habit, today));
  };

  const cancelHabitEdit = () => {
    setEditingHabitId(null);
    setEditingHabitName("");
    setEditingHabitEmoji("");
    setEditingHabitDays(ALL_HABIT_DAYS);
  };

  const saveHabitEdit = () => {
    const nextName = editingHabitName.trim();
    if (!editingHabitId || !nextName || !editingHabitDays.length) return;

    setHabits((prev) =>
      prev.map((habit) =>
        habit.id === editingHabitId
          ? {
              ...(habit.challenge ? habit : withHabitWeekdays(habit, editingHabitDays, today)),
              name: nextName,
              emoji: firstEmoji(editingHabitEmoji, habit.emoji ?? habitEmojiFromName(nextName)),
            }
          : habit,
      ),
    );
    cancelHabitEdit();
  };

  return (
    <Screen>
      <ScreenHeader eyebrow="HOME / EXECUTION" title="Home" />

      <section className="gold-card mt-5 px-3.5 py-4 min-[390px]:px-4 min-[390px]:py-5 sm:px-5">
        <div className="flex flex-col items-center text-center">
          <p className="outdo-eyebrow">SEQUÊNCIA / HOJE</p>
          <div
            className="relative mt-4 h-44 w-44 min-[390px]:h-48 min-[390px]:w-48 sm:h-52 sm:w-52"
            aria-label={completion + "% dos hábitos concluídos hoje. Sequência de " + streak + " dias."}
          >
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle cx="50" cy="50" r="45" fill="none" stroke="var(--color-secondary)" strokeOpacity="0.42" strokeWidth="6" />
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth="6"
                strokeLinecap="round"
                pathLength="283"
                strokeDasharray="283"
                strokeDashoffset={283 * (1 - completion / 100)}
                className="transition-[stroke-dashoffset,opacity] ease-out"
                style={{
                  opacity: completion > 0 ? 1 : 0,
                  transitionDuration: "280ms, 160ms",
                  transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1), ease-out",
                  willChange: completion > 0 ? "stroke-dashoffset" : "auto",
                }}
              />
            </svg>
            <div className="absolute inset-[7px] grid place-items-center rounded-full border border-border bg-background text-center shadow-[inset_0_0_28px_rgba(0,0,0,0.08)] min-[390px]:inset-[8px]">
              <div>
                <p className="font-display text-5xl font-extrabold leading-none tabular-nums min-[390px]:text-6xl">{streak}</p>
                <p className="mt-1 text-[9px] font-semibold tracking-[0.07em] text-muted-foreground uppercase min-[390px]:text-[10px] min-[390px]:tracking-[0.08em]">
                  {streak === 1 ? "dia em sequência" : "dias em sequência"}
                </p>
                <span className="mt-2.5 inline-flex whitespace-nowrap rounded-full border border-primary/20 bg-primary/[0.06] px-3 py-1 text-[9px] font-bold text-primary min-[390px]:mt-3 min-[390px]:px-3.5 min-[390px]:text-[10px]">
                  {doneCount}/{todayHabits.length} hábitos hoje
                </span>
              </div>
            </div>
          </div>

          <div className="mt-3.5 flex items-center gap-2 text-[9px] text-muted-foreground min-[390px]:mt-4 min-[390px]:text-[10px]">
            <span>{completion}% do dia</span>
            <span className="h-1 w-1 rounded-full bg-primary/60" />
            <span>{todayProgress.rest ? "dia de descanso" : completion === 100 ? "dia fechado" : `${Math.max(0, todayHabits.length - doneCount)} restantes`}</span>
          </div>

          <p className="mt-3.5 max-w-sm border-t border-border/70 px-2 pt-3.5 text-[11px] leading-relaxed text-muted-foreground min-[390px]:mt-4 min-[390px]:px-3 min-[390px]:pt-4 min-[390px]:text-xs">
            “{quoteOfDay()}”
          </p>
        </div>
      </section>

      {challengeBanner ? (
        <Link to="/desafio" preload="intent" className="mt-3 flex items-center justify-between gap-3 rounded-[4px_14px_14px_14px] border border-primary/25 bg-primary/[0.06] px-3.5 py-3 active:scale-[0.99]">
          <span className="text-xs font-semibold">{challengeBanner.label}</span>
          <span className="shrink-0 font-mono text-[10px] font-bold text-primary">{challengeBanner.progress}</span>
        </Link>
      ) : null}

      <div className="mt-5">
        <Segmented value={view} onChange={setView} options={[{ value: "hoje", label: "Hoje" }, { value: "semana", label: "Semana" }]} />
      </div>

      {view === "hoje" ? (
        <section className="mt-5 space-y-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold">Feche o dia</h2>
            <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[10px] font-semibold text-primary">{doneCount}/{todayHabits.length}</span>
          </div>

          {todayProgress.rest ? <p className="rounded-xl border border-border bg-secondary/30 px-3 py-3 text-xs leading-relaxed text-muted-foreground">Nenhum hábito previsto para hoje. Sua sequência fica preservada, sem precisar marcar algo que você não fez.</p> : null}

          {visibleHabits.map((habit) => {
            const scheduled = habitIsScheduled(habit, today);
            const done = scheduled && doneToday.includes(habit.id);
            const editing = editingHabitId === habit.id;
            return (
              <div key={habit.id} className={`card-surface flex ${editing ? "flex-col" : "items-center"} gap-3 px-3.5 py-3 transition-colors duration-100 ${done ? "border-primary/28 bg-primary/[0.04]" : ""}`}>
                {!editing ? <button
                  type="button"
                  disabled={!scheduled}
                  onClick={() => toggle(habit.id)}
                  aria-label={`${done ? "Desmarcar" : "Marcar"} ${habit.name}`}
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-[9px] border transition-all duration-100 active:scale-90 ${
                    done
                      ? "border-primary/80 bg-primary text-primary-foreground shadow-[0_0_0_1px_rgba(212,168,74,0.12)]"
                      : "border-border/90 bg-transparent text-transparent hover:border-primary/40 hover:bg-primary/[0.03]"
                  }`}
                >
                  {done ? <Check className="h-4 w-4" strokeWidth={3.1} /> : null}
                </button> : null}

                {editing ? (
                  <form className="w-full min-w-0 space-y-3" onSubmit={(event) => { event.preventDefault(); saveHabitEdit(); }}>
                    <div className="flex items-center gap-2">
                      <input autoFocus value={editingHabitEmoji} onChange={(event) => setEditingHabitEmoji(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") cancelHabitEdit(); }} aria-label="Editar emoji do hábito" className="h-10 w-11 shrink-0 rounded-xl border border-primary/35 bg-input text-center text-[20px] leading-none outline-none focus:border-primary/70" />
                      <input value={editingHabitName} onChange={(event) => setEditingHabitName(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") cancelHabitEdit(); }} aria-label={`Editar ${habit.name}`} className="min-w-0 flex-1 rounded-lg border border-primary/35 bg-input px-2.5 py-2 text-sm font-semibold outline-none focus:border-primary/70" />
                      <button type="submit" disabled={!editingHabitName.trim() || !editingHabitDays.length} aria-label="Salvar hábito" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-primary/30 bg-primary/10 text-primary disabled:opacity-35 active:scale-95"><Check className="h-3.5 w-3.5" strokeWidth={2.8} /></button>
                      <button type="button" onClick={cancelHabitEdit} aria-label="Cancelar edição" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary"><X className="h-3.5 w-3.5" /></button>
                    </div>
                    <fieldset disabled={Boolean(habit.challenge)}>
                      <legend className="mb-2 text-[10px] font-semibold text-muted-foreground">Em quais dias você faz esse hábito?</legend>
                      <div className="grid grid-cols-7 gap-1">
                        {HABIT_WEEKDAYS.map(({ day, short, label }) => (
                          <button key={day} type="button" aria-label={label} aria-pressed={editingHabitDays.includes(day)} onClick={() => setEditingHabitDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day])} className={`rounded-lg border py-2.5 text-[10px] font-semibold transition-colors ${editingHabitDays.includes(day) ? "border-primary/45 bg-primary/10 text-primary" : "border-border bg-secondary/40 text-muted-foreground"}`}>{short}</button>
                        ))}
                      </div>
                      <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">{habit.challenge ? "Os hábitos do Desafio são diários enquanto o desafio estiver ativo." : !editingHabitDays.length ? "Selecione pelo menos um dia para salvar." : "Nos outros dias, esse hábito não será cobrado na sua sequência."}</p>
                    </fieldset>
                  </form>
                ) : (
                  <>
                    <span aria-hidden="true" className="w-7 shrink-0 text-center text-[20px] leading-none">
                      {habit.emoji ?? habitEmojiFromName(habit.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      {/* Challenge names can be long ("Fazer a tarefa mais importante do dia primeiro"): wrap instead of cutting. */}
                      <span className={`block text-sm ${habit.challenge ? "line-clamp-2 break-words leading-snug" : "truncate"} ${done ? "text-muted-foreground line-through" : "font-semibold"}`}>{habit.name}</span>
                      {!habit.challenge && (habitWeekdays(habit, today).length < 7 || !scheduled) ? <span className="mt-1 block text-[9px] text-muted-foreground">{habitScheduleLabel(habit, today)}{!scheduled ? " · Não previsto hoje" : ""}</span> : null}
                      {habit.challenge ? (
                        <span className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="shrink-0 rounded-full border border-primary/20 bg-primary/[0.06] px-1.5 py-0.5 font-mono text-[7px] font-bold text-primary">DESAFIO</span>
                          {habit.challenge.target ? <span className="text-[9px] text-muted-foreground">{habit.challenge.target}</span> : null}
                          {habit.challenge.slotId === "money" && access.finance_ai ? (
                            <Link to="/financas" preload="intent" className="text-[9px] font-semibold text-primary underline-offset-2 hover:underline">Abrir Finanças</Link>
                          ) : null}
                        </span>
                      ) : null}
                    </span>
                  </>
                )}

                {!editing ? <><button
                  type="button"
                  aria-label={editing ? "Cancelar edição" : `Editar ${habit.name}`}
                  onClick={() => editing ? cancelHabitEdit() : beginHabitEdit(habit)}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-primary active:scale-95"
                >
                  {editing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                </button>
                <button type="button" aria-label="Remover hábito" onClick={() => setHabits((prev) => prev.filter((item) => item.id !== habit.id))} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive active:scale-95"><Trash2 className="h-3.5 w-3.5" /></button></> : null}
              </div>
            );
          })}

          <form className="flex gap-2 pt-1" onSubmit={(event) => {
            event.preventDefault();
            if (!novo.trim()) return;
            const name = novo.trim();
            setHabits((prev) => [...prev, { id: uid(), name, emoji: habitEmojiFromName(name), createdOn: today }]);
            setNovo("");
          }}>
            <input value={novo} onChange={(event) => setNovo(event.target.value)} placeholder="Novo hábito" className="min-w-0 flex-1 rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none transition-colors focus:border-primary/60" />
            <button type="submit" className="outdo-primary-button grid h-12 w-12 shrink-0 place-items-center rounded-xl" aria-label="Adicionar hábito"><Plus className="h-5 w-5" /></button>
          </form>
        </section>
      ) : (
        <section className="mt-5">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setWeekOffset((value) => value - 1)} aria-label="Semana anterior" className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground active:scale-95"><ChevronLeft className="h-4 w-4" /></button>
            <div className="text-center"><p className="text-sm font-bold">{weekStart.getDate()}–{addDays(weekStart, 6).getDate()} {SHORT_MONTHS[addDays(weekStart, 6).getMonth()]}</p><p className="mt-0.5 text-[10px] text-muted-foreground">Consistência da semana</p></div>
            <button type="button" onClick={() => setWeekOffset((value) => value + 1)} aria-label="Próxima semana" className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground active:scale-95"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </section>
      )}

      <section className="card-surface mt-6 p-4">
        <div className="flex items-center justify-between gap-3">
          <div><p className="outdo-eyebrow">DESEMPENHO</p><h2 className="mt-1 font-display text-lg font-extrabold">Ritmo da semana</h2></div>
          <span className="text-[10px] text-muted-foreground">7 dias</span>
        </div>
        <div className="mt-4">
          <WeeklyLineChart points={performancePoints} labels={WEEKDAYS} ariaLabel="Desempenho semanal dos hábitos" />
        </div>
      </section>
    </Screen>
  );
}
