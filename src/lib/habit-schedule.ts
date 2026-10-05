export const ALL_HABIT_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const HABIT_WEEKDAYS = [
  { day: 1, short: "Seg", label: "Segunda-feira" },
  { day: 2, short: "Ter", label: "Terça-feira" },
  { day: 3, short: "Qua", label: "Quarta-feira" },
  { day: 4, short: "Qui", label: "Quinta-feira" },
  { day: 5, short: "Sex", label: "Sexta-feira" },
  { day: 6, short: "Sáb", label: "Sábado" },
  { day: 0, short: "Dom", label: "Domingo" },
];
export type HabitSchedule = {
  weekdays?: number[];
  scheduleHistory?: { from: string; weekdays: number[] }[];
  createdOn?: string;
};
type ScheduledHabit = HabitSchedule & { id: string };
const keyOf = (date: Date | string) =>
  typeof date === "string"
    ? date
    : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const dateOf = (date: Date | string) =>
  typeof date === "string" ? new Date(`${date}T12:00:00`) : date;
const validDays = (days: readonly number[]) =>
  [...new Set(days.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))].sort(
    (a, b) => a - b,
  );

export function habitWeekdays(habit: HabitSchedule, date: Date | string = new Date()) {
  const key = keyOf(date);
  const history = habit.scheduleHistory ?? [];
  if (history.length) {
    let applicable: { from: string; weekdays: number[] } | undefined;
    for (const entry of history) {
      if (entry.from <= key && (!applicable || entry.from > applicable.from)) applicable = entry;
    }
    const days = applicable ? validDays(applicable.weekdays) : [];
    // Before the first edit, legacy habits were required every day.
    return days.length ? days : ALL_HABIT_DAYS;
  }
  const days = validDays(habit.weekdays ?? ALL_HABIT_DAYS);
  return days.length ? days : ALL_HABIT_DAYS;
}

export function habitIsScheduled(habit: HabitSchedule, date: Date | string = new Date()) {
  if (habit.createdOn && keyOf(date) < habit.createdOn) return false;
  return habitWeekdays(habit, date).includes(dateOf(date).getDay());
}

export function withHabitWeekdays<T extends HabitSchedule>(
  habit: T,
  days: readonly number[],
  date: Date | string = new Date(),
): T {
  const weekdays = validDays(days);
  if (!weekdays.length) throw new RangeError("Selecione pelo menos um dia da semana.");
  if (JSON.stringify(habitWeekdays(habit, date)) === JSON.stringify(weekdays)) return habit;
  const key = keyOf(date);
  const previous = habit.scheduleHistory?.length
    ? habit.scheduleHistory
    : habit.weekdays
      ? [{ from: "0000-01-01", weekdays: validDays(habit.weekdays) }]
      : [];
  return {
    ...habit,
    weekdays,
    scheduleHistory: [...previous.filter((entry) => entry.from < key), { from: key, weekdays }],
  };
}

export function habitScheduleLabel(habit: HabitSchedule, date: Date | string = new Date()) {
  const days = habitWeekdays(habit, date);
  return days.length === 7
    ? "Todos os dias"
    : HABIT_WEEKDAYS.filter((item) => days.includes(item.day))
        .map((item) => item.short)
        .join(" · ");
}

export function habitDayProgress<T extends ScheduledHabit>(
  habits: T[],
  log: Record<string, string[]>,
  date: Date | string = new Date(),
) {
  const scheduled = habits.filter((habit) => habitIsScheduled(habit, date));
  const done = new Set(log[keyOf(date)] ?? []);
  const doneCount = scheduled.filter((habit) => done.has(habit.id)).length;
  return {
    scheduled,
    doneCount,
    completion: scheduled.length ? Math.round((doneCount / scheduled.length) * 100) : 0,
    complete: scheduled.length > 0 && doneCount === scheduled.length,
    rest: habits.length > 0 && scheduled.length === 0,
  };
}

export function habitStreak(
  habits: ScheduledHabit[],
  log: Record<string, string[]>,
  now = new Date(),
) {
  if (!habits.length) return 0;
  let streak = 0;
  for (let offset = 1; offset < 400; offset++) {
    const day = new Date(now);
    day.setDate(day.getDate() - offset);
    const progress = habitDayProgress(habits, log, day);
    if (!progress.scheduled.length) continue;
    if (!progress.complete) break;
    streak++;
  }
  return streak + (habitDayProgress(habits, log, now).complete ? 1 : 0);
}
