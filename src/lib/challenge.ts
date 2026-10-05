import { addDays, todayKey } from "./store";
import { ALL_HABIT_DAYS, habitWeekdays, withHabitWeekdays, type HabitSchedule } from "./habit-schedule";
import {
  habitName,
  habitSubtitle,
  levelLabel,
  messageLevelDone,
  messageReset,
  messageShieldEarned,
  messageShieldUsed,
} from "./challenge-copy";

// ---------------------------------------------------------------------------
// Answers
// ---------------------------------------------------------------------------

export type Pain = "procrastination" | "no_routine" | "tired" | "money" | "sedentary" | "phone";
export type Goal = "body" | "money" | "focus" | "mind" | "knowledge" | "skill";
export type RoutineLevel = "none" | "drops" | "level_up";
export type WakeBand = "before_6" | "6_to_7" | "7_to_8" | "after_8";
export type SleepBand = "before_22" | "22_to_23" | "23_to_24" | "after_24";
export type FreeMinutes = 15 | 30 | 60 | 120;
export type DropReason = "motivation" | "forget" | "no_time" | "self_pressure";

export type ChallengeAnswers = {
  pain: Pain;
  goals: Goal[];
  skillName: string;
  routine: RoutineLevel;
  wake: WakeBand;
  sleep: SleepBand;
  freeMinutes: FreeMinutes;
  dropReason: DropReason;
};

export type ChallengeDraft = { step: number; answers: Partial<ChallengeAnswers> };

export const QUESTION_COUNT = 7;

export function isCompleteAnswers(answers: Partial<ChallengeAnswers>): answers is ChallengeAnswers {
  return Boolean(
    answers.pain
    && answers.goals?.length
    && (!answers.goals.includes("skill") || answers.skillName?.trim())
    && answers.routine
    && answers.wake
    && answers.sleep
    && answers.freeMinutes
    && answers.dropReason,
  );
}

// ---------------------------------------------------------------------------
// Habits catalog
// ---------------------------------------------------------------------------

export type HabitKey =
  | "top_task"
  | "plan_tomorrow"
  | "screens_off"
  | "sleep"
  | "money"
  | "walk"
  | "workout"
  | "no_social"
  | "focus_block"
  | "silence"
  | "reading"
  | "skill"
  | "wake"
  | "water";

export type ItemSource = "pain" | "goal" | "fill" | "level" | "system";

/** A habit chosen for the plan, before goals are adjusted to the day's time. */
export type PlanItem = {
  key: HabitKey;
  source: ItemSource;
  /** Full goal in minutes; null for check-off and clock habits. */
  baseMinutes: number | null;
  /** Set in "Editar antes de começar". */
  customName?: string;
  customMinutes?: number;
};

export type HabitMeasure = "time" | "done" | "clock";

export type ResolvedHabit = {
  key: HabitKey;
  source: ItemSource;
  name: string;
  measure: HabitMeasure;
  /** Daily goal in minutes; 0 for check-off and clock habits. */
  minutes: number;
  /** Minutes after midnight, for wake/sleep and for the suggested moment. */
  clock?: number;
  /** True when the free-time cap turned a timed habit into "feito/não feito". */
  capped: boolean;
  customName: boolean;
};

const CLOCK_KEYS: HabitKey[] = ["wake", "sleep"];
const CHECK_KEYS: HabitKey[] = ["top_task", "screens_off", "no_social", "water"];

/** Walking and "treino ou caminhada" are the same slot: never both in a plan. */
function sameSlot(a: HabitKey, b: HabitKey) {
  const body = (key: HabitKey) => key === "walk" || key === "workout";
  return a === b || (body(a) && body(b));
}

const FILL_ORDER: Array<{ key: HabitKey; baseMinutes: number }> = [
  { key: "plan_tomorrow", baseMinutes: 5 },
  { key: "silence", baseMinutes: 5 },
  { key: "reading", baseMinutes: 10 },
  { key: "walk", baseMinutes: 15 },
];

const GOAL_HABIT: Record<Goal, { key: HabitKey; baseMinutes: number }> = {
  body: { key: "workout", baseMinutes: 30 },
  money: { key: "money", baseMinutes: 5 },
  focus: { key: "focus_block", baseMinutes: 25 },
  mind: { key: "silence", baseMinutes: 5 },
  knowledge: { key: "reading", baseMinutes: 20 },
  skill: { key: "skill", baseMinutes: 30 },
};

export const SWAP_OPTIONS: Array<{ key: HabitKey; baseMinutes: number | null }> = [
  { key: "top_task", baseMinutes: null },
  { key: "plan_tomorrow", baseMinutes: 5 },
  { key: "screens_off", baseMinutes: null },
  { key: "money", baseMinutes: 5 },
  { key: "walk", baseMinutes: 15 },
  { key: "workout", baseMinutes: 30 },
  { key: "no_social", baseMinutes: null },
  { key: "focus_block", baseMinutes: 25 },
  { key: "silence", baseMinutes: 5 },
  { key: "reading", baseMinutes: 10 },
];

export const HABITS_BY_ROUTINE: Record<RoutineLevel, number> = { none: 3, drops: 4, level_up: 5 };

/** WARM UP habits from the answers (question 1, then 2, then fill to the count of question 3). */
export function createBaseItems(answers: ChallengeAnswers): PlanItem[] {
  const items: PlanItem[] = [];
  const has = (key: HabitKey) => items.some((item) => sameSlot(item.key, key));
  const push = (key: HabitKey, source: ItemSource, baseMinutes: number | null) => {
    if (!has(key)) items.push({ key, source, baseMinutes });
  };

  switch (answers.pain) {
    case "procrastination": push("top_task", "pain", null); break;
    case "no_routine": push("plan_tomorrow", "pain", 5); break;
    case "tired": push("screens_off", "pain", null); push("sleep", "pain", null); break;
    case "money": push("money", "pain", 5); break;
    // Someone who is stopped and also wants to change the body gets one body habit, not two walks.
    case "sedentary":
      if (answers.goals.includes("body")) push("workout", "pain", 30);
      else push("walk", "pain", 15);
      break;
    case "phone": push("no_social", "pain", null); break;
  }

  answers.goals.forEach((goal) => push(GOAL_HABIT[goal].key, "goal", GOAL_HABIT[goal].baseMinutes));

  const count = HABITS_BY_ROUTINE[answers.routine];
  const chosen = items.slice(0, count);
  for (const fill of FILL_ORDER) {
    if (chosen.length >= count) break;
    if (!chosen.some((item) => sameSlot(item.key, fill.key))) chosen.push({ key: fill.key, source: "fill", baseMinutes: fill.baseMinutes });
  }
  return chosen;
}

function levelAdditions(base: PlanItem[], levelIndex: number): PlanItem[] {
  const extra: PlanItem[] = [];
  const has = (key: HabitKey) => [...base, ...extra].some((item) => sameSlot(item.key, key));
  // A habit the plan already has is not repeated: the level adds the next fill habit instead.
  const add = (key: HabitKey, baseMinutes: number | null) => {
    if (!has(key)) {
      extra.push({ key, source: "level", baseMinutes });
      return;
    }
    const next = FILL_ORDER.find((fill) => !has(fill.key));
    if (next) extra.push({ key: next.key, source: "level", baseMinutes: next.baseMinutes });
  };

  if (levelIndex >= 1) {
    add("wake", null);
    add("no_social", null);
  }
  if (levelIndex >= 2) {
    add("sleep", null);
    if (has("focus_block")) add("silence", 5);
    else add("focus_block", 25);
  }
  return extra;
}

// ---------------------------------------------------------------------------
// Goals and time cap
// ---------------------------------------------------------------------------

export function roundToFive(minutes: number) {
  return Math.max(5, Math.round(minutes / 5) * 5);
}

/** Full goal → half for light plans → 30% less when time or self-pressure is the problem. */
export function adjustedMinutes(baseMinutes: number, answers: ChallengeAnswers) {
  let minutes = baseMinutes;
  if (answers.routine !== "level_up") minutes /= 2;
  if (answers.dropReason === "no_time" || answers.dropReason === "self_pressure") minutes *= 0.7;
  return roundToFive(minutes);
}

const REDUCTION_ORDER: ItemSource[][] = [["fill", "level"], ["goal"], ["pain"]];

/** The sum of timed goals never passes the free time. Reduce fill first, then goals, then pain; last resort: check-off. */
export function applyTimeCap<T extends { source: ItemSource; minutes: number; capped: boolean; measure: HabitMeasure }>(items: T[], cap: number) {
  const total = () => items.reduce((sum, item) => sum + item.minutes, 0);
  while (total() > cap) {
    let reduced = false;
    for (const group of REDUCTION_ORDER) {
      let candidate: T | undefined;
      items.forEach((item) => {
        if (!group.includes(item.source) || item.minutes <= 5) return;
        if (!candidate || item.minutes >= candidate.minutes) candidate = item;
      });
      if (candidate) {
        candidate.minutes -= 5;
        reduced = true;
        break;
      }
    }
    if (reduced) continue;
    const last = [...items].reverse().find((item) => item.minutes > 0);
    if (!last) break;
    last.minutes = 0;
    last.measure = "done";
    last.capped = true;
  }
  return items;
}

// ---------------------------------------------------------------------------
// Wake and sleep times
// ---------------------------------------------------------------------------

export const WAKE_START: Record<WakeBand, number> = { before_6: 330, "6_to_7": 390, "7_to_8": 450, after_8: 510 };
export const SLEEP_START: Record<SleepBand, number> = { before_22: 1290, "22_to_23": 1350, "23_to_24": 1410, after_24: 1470 };
export const WAKE_TARGET = 360;
export const SLEEP_TARGET = 1380;

/** 15 min earlier every 2 counted days, until the target. Already earlier than the target: keeps the time. */
export function progressClock(start: number, target: number, countedDays: number) {
  if (start <= target) return start;
  return Math.max(target, start - 15 * Math.floor(Math.max(0, countedDays) / 2));
}

export function clockOfDay(value: number) {
  return ((value % 1440) + 1440) % 1440;
}

// ---------------------------------------------------------------------------
// Resolving a day's plan
// ---------------------------------------------------------------------------

export type PlanContext = {
  answers: ChallengeAnswers;
  base: PlanItem[];
  finance: boolean;
  levelIndex: 0 | 1 | 2;
  wakeDays: number;
  sleepDays: number;
};

export function resolvePlan(context: PlanContext): ResolvedHabit[] {
  const { answers, finance } = context;
  const items = [...context.base, ...levelAdditions(context.base, context.levelIndex)];
  const wake = progressClock(WAKE_START[answers.wake], WAKE_TARGET, context.wakeDays);
  const sleep = progressClock(SLEEP_START[answers.sleep], SLEEP_TARGET, context.sleepDays);

  const resolved = items.map((item): ResolvedHabit => {
    const clock = item.key === "wake" ? wake : item.key === "sleep" ? sleep : undefined;
    const measure: HabitMeasure = CLOCK_KEYS.includes(item.key) ? "clock" : CHECK_KEYS.includes(item.key) || item.baseMinutes === null ? "done" : "time";
    const minutes = measure === "time"
      ? item.customMinutes ?? adjustedMinutes(item.baseMinutes ?? 5, answers)
      : 0;
    return {
      key: item.key,
      source: item.source,
      name: "",
      measure,
      minutes,
      ...(clock !== undefined ? { clock } : {}),
      capped: false,
      customName: Boolean(item.customName),
    };
  });

  applyTimeCap(resolved, answers.freeMinutes);

  resolved.push({ key: "water", source: "system", name: "", measure: "done", minutes: 0, capped: false, customName: false });

  return resolved.map((habit, index) => {
    const custom = index < items.length ? items[index]!.customName : undefined;
    return { ...habit, name: custom?.trim() || habitName(habit, answers, finance) };
  });
}

export function timedTotal(plan: ResolvedHabit[]) {
  return plan.reduce((sum, habit) => sum + habit.minutes, 0);
}

/** Wake and sleep used to suggest the moment of each habit. */
export function dayAnchors(plan: ResolvedHabit[], answers: ChallengeAnswers) {
  const wake = plan.find((habit) => habit.key === "wake")?.clock ?? WAKE_START[answers.wake];
  const sleep = plan.find((habit) => habit.key === "sleep")?.clock ?? SLEEP_START[answers.sleep];
  return { wake, sleep };
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export type ChallengeLevelName = "WARM UP" | "LOCK IN" | "MONK MODE";

export const CHALLENGE_LEVELS = [
  { name: "WARM UP" as const, days: 7 },
  { name: "LOCK IN" as const, days: 21 },
  { name: "MONK MODE" as const, days: 30 },
];

export type ChallengeMedal = { level: ChallengeLevelName; earnedAt: string };

export type ChallengeHistoryItem = {
  id: string;
  type: "started" | "reset" | "level_completed" | "abandoned" | "completed" | "shield_used" | "shield_earned";
  level: ChallengeLevelName;
  date: string;
  note: string;
};

export type ChallengeState = {
  version: 2;
  id: string;
  status: "active" | "abandoned" | "completed";
  levelIndex: 0 | 1 | 2;
  day: number;
  dayDate: string;
  answers: ChallengeAnswers;
  base: PlanItem[];
  finance: boolean;
  links: Partial<Record<HabitKey, string>>;
  medals: ChallengeMedal[];
  history: ChallengeHistoryItem[];
  message?: string;
  shields: number;
  shieldProgress: number;
  wakeDays: number;
  sleepDays: number;
};

/** Anything stored under "challengeState": the current shape or the first version of the module. */
export type StoredChallenge = ChallengeState | { version?: undefined; id?: string; status?: string; medals?: ChallengeMedal[]; history?: ChallengeHistoryItem[] };

export function isCurrentChallenge(value: StoredChallenge | null | undefined): value is ChallengeState {
  return Boolean(value && (value as ChallengeState).version === 2);
}

export type ChallengeHabitMeta = {
  challengeId: string;
  slotId: HabitKey | string;
  level: ChallengeLevelName;
  /** Short line under the name in the Home ("hoje 20 min", "às 8h45"). */
  target: string;
  /** Last name the challenge wrote; if the user renamed the habit, the name is kept. */
  autoName?: string;
  detail?: string;
  /** Restore the user's weekly routine when this challenge habit is detached. */
  previousWeekdays?: number[];
};

export type StoredHabit = HabitSchedule & {
  id: string;
  name: string;
  emoji?: string;
  challenge?: ChallengeHabitMeta;
};

function eventId() {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createChallengeState(input: {
  answers: ChallengeAnswers;
  base: PlanItem[];
  finance: boolean;
  previous?: StoredChallenge | null;
  date?: string;
}): ChallengeState {
  const date = input.date ?? challengeToday();
  const previousHistory = input.previous?.history ?? [];
  const replacing = input.previous && input.previous.status === "active";
  const history: ChallengeHistoryItem[] = [
    ...previousHistory,
    ...(replacing ? [{ id: eventId(), type: "abandoned" as const, level: isCurrentChallenge(input.previous) ? CHALLENGE_LEVELS[input.previous.levelIndex]!.name : "WARM UP" as const, date, note: "Desafio refeito com novas respostas." }] : []),
    { id: eventId(), type: "started", level: "WARM UP", date, note: "Desafio iniciado." },
  ];
  return {
    version: 2,
    id: eventId(),
    status: "active",
    levelIndex: 0,
    day: 1,
    dayDate: date,
    answers: input.answers,
    base: input.base,
    finance: input.finance,
    links: {},
    medals: [...(input.previous?.medals ?? [])],
    history,
    shields: 0,
    shieldProgress: 0,
    wakeDays: 0,
    sleepDays: 0,
  };
}

export function stateContext(state: ChallengeState): PlanContext {
  return {
    answers: state.answers,
    base: state.base,
    finance: state.finance,
    levelIndex: state.levelIndex,
    wakeDays: state.wakeDays,
    sleepDays: state.sleepDays,
  };
}

// ---------------------------------------------------------------------------
// Day key: Brasília time
// ---------------------------------------------------------------------------

const BRASILIA_DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });

export function brasiliaDayKey(date = new Date()) {
  return BRASILIA_DATE.format(date);
}

/**
 * The challenge day follows Brasília. A day is only judged after it ended both in
 * Brasília and on the phone, so habits ticked late at night in another time zone
 * still count for the right day (the habit log uses the phone's date).
 */
export function challengeToday(date = new Date()) {
  const brasilia = brasiliaDayKey(date);
  const device = todayKey(date);
  return brasilia < device ? brasilia : device;
}

function nextDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return todayKey(addDays(new Date(year!, month! - 1, day!), 1));
}

// ---------------------------------------------------------------------------
// Habits in the Home
// ---------------------------------------------------------------------------

const ALIASES: Partial<Record<HabitKey, string[]>> = {
  water: ["beber agua", "agua", "beber 3l de agua", "beber 3 litros de agua"],
  reading: ["ler", "leitura", "ler um livro"],
  workout: ["treinar", "treino", "academia", "treino ou caminhada"],
  walk: ["caminhar", "caminhada"],
  silence: ["meditar", "meditacao", "silencio"],
  plan_tomorrow: ["planejar o dia", "planejar o dia seguinte"],
};

export function normalizeHabitName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function matchesKey(habit: StoredHabit, key: HabitKey, name: string) {
  const normalized = normalizeHabitName(habit.name);
  return normalized === normalizeHabitName(name) || Boolean(ALIASES[key]?.includes(normalized));
}

export const HABIT_EMOJI: Record<HabitKey, string> = {
  top_task: "🎯",
  plan_tomorrow: "📝",
  screens_off: "📴",
  sleep: "🌙",
  money: "💰",
  walk: "🚶",
  workout: "💪",
  no_social: "📵",
  focus_block: "⏱️",
  silence: "🧘",
  reading: "📖",
  skill: "⚡",
  wake: "☀️",
  water: "💧",
};

export function applyChallengePlan(habits: StoredHabit[], state: ChallengeState, plan = resolvePlan(stateContext(state))) {
  const next = habits.map((habit) => ({ ...habit }));
  const links = { ...state.links };
  const activeKeys = new Set(plan.map((habit) => habit.key));
  const { wake, sleep } = dayAnchors(plan, state.answers);
  const level = CHALLENGE_LEVELS[state.levelIndex]!.name;

  next.forEach((habit) => {
    if (habit.challenge?.challengeId === state.id && !activeKeys.has(habit.challenge.slotId as HabitKey)) {
      const restored = restoreHabitSchedule(habit);
      Object.assign(habit, restored);
      delete habit.challenge;
    }
  });

  plan.forEach((resolved) => {
    const linkedId = links[resolved.key];
    let index = linkedId ? next.findIndex((habit) => habit.id === linkedId) : -1;
    if (index < 0) index = next.findIndex((habit) => !habit.challenge && matchesKey(habit, resolved.key, resolved.name));

    const meta: ChallengeHabitMeta = {
      challengeId: state.id,
      slotId: resolved.key,
      level,
      target: habitSubtitle(resolved, plan, { wake, sleep }),
      autoName: resolved.name,
    };

    if (index >= 0) {
      const existing = next[index]!;
      const previousAuto = existing.challenge?.challengeId === state.id ? existing.challenge.autoName : undefined;
      // Rename only names the challenge wrote itself (or a habit just linked); keep the user's own renames.
      const rename = previousAuto === undefined || existing.name === previousAuto;
      const previousWeekdays = existing.challenge?.previousWeekdays ?? habitWeekdays(existing, state.dayDate);
      next[index] = { ...withHabitWeekdays(existing, ALL_HABIT_DAYS, state.dayDate), name: rename ? resolved.name : existing.name, challenge: { ...meta, previousWeekdays } };
      links[resolved.key] = existing.id;
    } else {
      const id = `challenge-${state.id}-${resolved.key}`;
      next.push({ id, name: resolved.name, emoji: HABIT_EMOJI[resolved.key], createdOn: state.dayDate, challenge: { ...meta, previousWeekdays: ALL_HABIT_DAYS } });
      links[resolved.key] = id;
    }
  });

  return {
    habits: next,
    links,
    changed: JSON.stringify(next) !== JSON.stringify(habits) || JSON.stringify(links) !== JSON.stringify(state.links),
  };
}

function restoreHabitSchedule(habit: StoredHabit) {
  const next = { ...habit };
  delete next.challenge;
  return habit.challenge?.previousWeekdays
    ? withHabitWeekdays(next, habit.challenge.previousWeekdays, challengeToday())
    : next;
}

export function detachChallenge(habits: StoredHabit[], challengeId?: string) {
  return habits.map((habit) => {
    if (!habit.challenge || (challengeId && habit.challenge.challengeId !== challengeId)) return habit;
    return restoreHabitSchedule(habit);
  });
}

export function detachAllChallengeTags(habits: StoredHabit[]) {
  return detachChallenge(habits);
}

// ---------------------------------------------------------------------------
// Daily evaluation (retroactive)
// ---------------------------------------------------------------------------

export function syncChallengeState(original: ChallengeState, habits: StoredHabit[], log: Record<string, string[]>, now = challengeToday()) {
  if (original.status !== "active" || original.dayDate >= now) {
    if (original.status !== "active") return { state: original, habits, changed: false };
    const applied = applyChallengePlan(habits, original);
    return { state: { ...original, links: applied.links }, habits: applied.habits, changed: applied.changed };
  }

  const state: ChallengeState = { ...original, links: { ...original.links }, history: [...original.history], medals: [...original.medals] };
  let nextHabits = habits;
  const messages: string[] = [];

  while (state.status === "active" && state.dayDate < now) {
    const plan = resolvePlan(stateContext(state));
    const required = plan.map((habit) => state.links[habit.key]).filter((id): id is string => Boolean(id));
    const done = log[state.dayDate] ?? [];
    const complete = required.length > 0 && required.every((id) => done.includes(id));
    const level = CHALLENGE_LEVELS[state.levelIndex]!;
    let counted = false;
    messages.length = 0;

    if (complete) {
      counted = true;
      state.shieldProgress += 1;
      if (state.shieldProgress >= 7) {
        state.shields += 1;
        state.shieldProgress = 0;
        messages.push(messageShieldEarned(state.shields));
        state.history.push({ id: eventId(), type: "shield_earned", level: level.name, date: state.dayDate, note: "Escudo ganho após 7 dias completos." });
      }
    } else if (state.shields > 0) {
      counted = true;
      state.shields -= 1;
      messages.push(messageShieldUsed(state.dayDate, state.shields));
      state.history.push({ id: eventId(), type: "shield_used", level: level.name, date: state.dayDate, note: "Escudo usado em um dia incompleto." });
    } else {
      state.day = 1;
      messages.push(messageReset(state.dayDate, levelLabel(level.name)));
      state.history.push({ id: eventId(), type: "reset", level: level.name, date: state.dayDate, note: "Nível reiniciado após um dia incompleto." });
    }

    if (counted) {
      if (plan.some((habit) => habit.key === "wake")) state.wakeDays += 1;
      if (plan.some((habit) => habit.key === "sleep")) state.sleepDays += 1;

      if (state.day >= level.days) {
        if (!state.medals.some((medal) => medal.level === level.name)) state.medals.push({ level: level.name, earnedAt: state.dayDate });
        state.history.push({ id: eventId(), type: "level_completed", level: level.name, date: state.dayDate, note: `${level.name} concluído.` });
        if (state.levelIndex === 2) {
          state.status = "completed";
          state.history.push({ id: eventId(), type: "completed", level: level.name, date: state.dayDate, note: "Desafio concluído." });
        } else {
          state.levelIndex = (state.levelIndex + 1) as 1 | 2;
          state.day = 1;
        }
        messages.push(messageLevelDone(level.name, state.status === "completed" ? null : CHALLENGE_LEVELS[state.levelIndex]!.name));
      } else {
        state.day += 1;
      }
    }

    state.dayDate = nextDate(state.dayDate);
    if (state.status === "active") {
      const applied = applyChallengePlan(nextHabits, state);
      nextHabits = applied.habits;
      state.links = applied.links;
    } else {
      nextHabits = detachChallenge(nextHabits, state.id);
    }
  }

  if (messages.length) state.message = messages.join(" ");
  else delete state.message;

  return { state, habits: nextHabits, changed: true };
}
