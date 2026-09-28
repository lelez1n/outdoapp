import { addDays, todayKey } from "./store";

export type PriorityKind = "money" | "skill" | "body" | "knowledge" | "mind" | "focus" | "other";
export type PriorityRank = "primary" | "secondary";
export type PriorityMeasure = "time" | "done";
export type ChallengeLevelName = "WARM UP" | "LOCK IN" | "MONK MODE";

export type ChallengePriority = {
  id: string;
  kind: PriorityKind;
  name: string;
  detail?: string;
  measure: PriorityMeasure;
  rank: PriorityRank;
};

export type ChallengeAnswers = {
  wakeCurrent: string;
  wakeGoal: string;
  sleepCurrent: string;
  sleepGoal: string;
  primary: ChallengePriority[];
  secondary: ChallengePriority[];
  freeMinutes: 30 | 60 | 120;
};

export type ChallengeTemplate = ChallengePriority & {
  slotId: string;
  startOverrideMinutes?: number;
  targetOverride?: string;
};

export type ChallengePlan = {
  slotId: string;
  name: string;
  detail?: string;
  target: string;
  minutes: number;
  rank: PriorityRank | "system";
  kind: PriorityKind | "water" | "wake" | "sleep" | "social" | "extra_focus";
  measure: PriorityMeasure | "clock" | "liters";
};

export type ChallengeMedal = {
  level: ChallengeLevelName;
  earnedAt: string;
};

export type ChallengeHistoryItem = {
  id: string;
  type: "started" | "reset" | "level_completed" | "abandoned" | "completed";
  level: ChallengeLevelName;
  date: string;
  note: string;
};

export type ChallengeState = {
  id: string;
  status: "active" | "abandoned" | "completed";
  levelIndex: 0 | 1 | 2;
  day: number;
  dayDate: string;
  answers: ChallengeAnswers;
  blueprint: ChallengeTemplate[];
  links: Record<string, string>;
  medals: ChallengeMedal[];
  history: ChallengeHistoryItem[];
  message?: string;
};

export type ChallengeHabitMeta = {
  challengeId: string;
  slotId: string;
  level: ChallengeLevelName;
  target: string;
  detail?: string;
};

export type StoredHabit = {
  id: string;
  name: string;
  emoji?: string;
  challenge?: ChallengeHabitMeta;
};

export const CHALLENGE_LEVELS = [
  { name: "WARM UP" as const, days: 7, habits: 5 },
  { name: "LOCK IN" as const, days: 21, habits: 7 },
  { name: "MONK MODE" as const, days: 30, habits: 9 },
];

export const PRIORITY_OPTIONS: Array<{ kind: Exclude<PriorityKind, "other">; name: string; example: string; measure: PriorityMeasure }> = [
  { kind: "money", name: "Dinheiro", example: "controlar gastos", measure: "done" },
  { kind: "skill", name: "Habilidade", example: "inglês, programação, violão", measure: "time" },
  { kind: "body", name: "Corpo", example: "treino, caminhada, alongamento", measure: "time" },
  { kind: "knowledge", name: "Conhecimento", example: "leitura", measure: "time" },
  { kind: "mind", name: "Mente", example: "meditar, respirar, orar", measure: "time" },
  { kind: "focus", name: "Foco", example: "trabalho ou estudo sem celular", measure: "time" },
];

export function normalizeChallengeName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

export function capitalizeFirst(value: string) {
  const cleaned = value.slice(0, 24);
  return cleaned ? cleaned[0]!.toLocaleUpperCase("pt-BR") + cleaned.slice(1) : cleaned;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function lerp(start: number, end: number, position: number) {
  return Math.round(start + (end - start) * clamp(position, 0, 1));
}

function levelProgress(levelIndex: number, day: number) {
  const duration = CHALLENGE_LEVELS[levelIndex]?.days ?? 1;
  return duration <= 1 ? 1 : clamp((day - 1) / (duration - 1), 0, 1);
}

function timeAnchors(kind: PriorityKind, rank: PriorityRank): [number, number, number, number] {
  const values: Record<Exclude<PriorityKind, "money" | "focus" | "other">, Record<PriorityRank, [number, number, number, number]>> = {
    skill: { primary: [10, 20, 30, 40], secondary: [5, 10, 15, 20] },
    body: { primary: [15, 30, 45, 60], secondary: [10, 20, 30, 30] },
    knowledge: { primary: [5, 15, 25, 30], secondary: [5, 10, 15, 20] },
    mind: { primary: [3, 5, 10, 15], secondary: [2, 5, 5, 10] },
  };

  if (kind === "other") return rank === "primary" ? [10, 20, 30, 40] : [5, 10, 15, 20];
  // Primary focus is counted in 25-min sessions (1 → 2 → 3); see minutesFor.
  if (kind === "focus") return rank === "primary" ? [1, 1, 2, 3] : [15, 20, 25, 25];
  if (kind === "money") return [0, 0, 0, 0];
  return values[kind][rank];
}

const FOCUS_SESSION_MINUTES = 25;

function minutesFor(template: ChallengeTemplate, levelIndex: number, day: number) {
  const anchors = timeAnchors(template.kind, template.rank);
  const focusSessions = template.kind === "focus" && template.rank === "primary";
  if (template.startOverrideMinutes && anchors[0] > 0 && !focusSessions) anchors[0] = template.startOverrideMinutes;
  const progress = levelProgress(levelIndex, day);
  const value = levelIndex === 0
    ? lerp(anchors[0], anchors[1], progress)
    : levelIndex === 1
      ? lerp(anchors[1], anchors[2], progress)
      : lerp(anchors[2], anchors[3], progress);
  if (!focusSessions) return value;
  const sessionMinutes = template.startOverrideMinutes ?? FOCUS_SESSION_MINUTES;
  return value * sessionMinutes;
}

function titleForPriority(priority: Pick<ChallengePriority, "kind" | "name">) {
  if (priority.kind === "money") return "Anotar todo gasto do dia";
  if (priority.kind === "knowledge") return "Ler";
  if (priority.kind === "body" && priority.name === "Corpo") return "Treinar";
  if (priority.kind === "mind" && priority.name === "Mente") return "Mente";
  if (priority.kind === "focus" && priority.name === "Foco") return "Foco";
  if (priority.kind === "skill" && priority.name === "Habilidade") return "Praticar uma habilidade";
  return priority.name;
}

function focusTarget(minutes: number, rank: PriorityRank) {
  if (rank === "secondary") return `1 sessão de ${minutes} min`;
  const sessions = clamp(Math.round(minutes / FOCUS_SESSION_MINUTES), 1, 3);
  const perSession = Math.max(1, Math.round(minutes / sessions));
  return sessions === 1 ? `1 sessão de ${perSession} min` : `${sessions} sessões de ${perSession} min`;
}

function priorityPlan(template: ChallengeTemplate, levelIndex: number, day: number): ChallengePlan {
  const minutes = template.measure === "time" ? minutesFor(template, levelIndex, day) : 0;
  // Check-off habits have no daily target, so the habit list shows only the name.
  const target = template.targetOverride
    ?? (template.measure === "done"
      ? ""
      : template.kind === "focus"
        ? focusTarget(minutes, template.rank)
        : `${minutes} min`);

  const detail = template.kind === "money" && levelIndex >= 1
    ? "e revisar a semana no domingo"
    : template.detail;

  return {
    slotId: template.slotId,
    name: titleForPriority(template),
    ...(detail ? { detail } : {}),
    target,
    minutes,
    rank: template.rank,
    kind: template.kind,
    measure: template.measure,
  };
}

function toClockMinutes(value: string) {
  const [hours = "0", minutes = "0"] = value.split(":");
  return (Number(hours) * 60 + Number(minutes)) % 1440;
}

function fromClockMinutes(value: number) {
  const normalized = ((value % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

export function progressiveClock(current: string, goal: string, day: number) {
  const start = toClockMinutes(current);
  const end = toClockMinutes(goal);
  const steps = Math.floor(Math.max(0, day - 1) / 2);
  if (start === end || steps === 0) return current;

  let direct = end - start;
  if (direct > 720) direct -= 1440;
  if (direct < -720) direct += 1440;
  const moved = Math.sign(direct) * Math.min(Math.abs(direct), steps * 15);
  return fromClockMinutes(start + moved);
}

function capTimedPlans(plans: ChallengePlan[], capMinutes: number) {
  const result = plans.map((plan) => ({ ...plan }));
  let total = result.reduce((sum, plan) => sum + plan.minutes, 0);
  if (total <= capMinutes) return result;

  const reduceGroup = (ranks: Array<ChallengePlan["rank"]>) => {
    const group = result.filter((plan) => plan.minutes > 0 && ranks.includes(plan.rank));
    if (!group.length || total <= capMinutes) return;
    const groupTotal = group.reduce((sum, plan) => sum + plan.minutes, 0);
    const reducible = group.reduce((sum, plan) => sum + Math.max(0, plan.minutes - 1), 0);
    const needed = Math.min(total - capMinutes, reducible);
    if (needed <= 0) return;

    group.forEach((plan) => {
      const share = groupTotal ? (plan.minutes / groupTotal) * needed : 0;
      plan.minutes = Math.max(1, Math.round(plan.minutes - share));
    });
    total = result.reduce((sum, plan) => sum + plan.minutes, 0);
  };

  reduceGroup(["secondary"]);
  reduceGroup(["primary", "system"]);

  while (total > capMinutes) {
    const candidate = [...result]
      .filter((plan) => plan.minutes > 1)
      .sort((a, b) => b.minutes - a.minutes)[0];
    if (!candidate) break;
    candidate.minutes -= 1;
    total -= 1;
  }

  return result.map((plan) => {
    if (plan.measure !== "time" || plan.minutes <= 0) return plan;
    return {
      ...plan,
      target: plan.kind === "focus" || plan.kind === "extra_focus"
        ? focusTarget(plan.minutes, plan.rank === "secondary" ? "secondary" : "primary")
        : `${plan.minutes} min`,
    };
  });
}

export function createBlueprint(answers: ChallengeAnswers): ChallengeTemplate[] {
  const chosen = [...answers.primary, ...answers.secondary];
  return [
    ...chosen.map((priority, index) => ({ ...priority, slotId: `priority-${index + 1}` })),
    {
      id: "water",
      slotId: "water",
      kind: "other" as const,
      name: "Beber 3L de água",
      measure: "done" as const,
      rank: "secondary" as const,
    },
  ];
}

export function buildChallengePlans(state: Pick<ChallengeState, "answers" | "blueprint" | "levelIndex" | "day">) {
  const plans = state.blueprint.map((template) => {
    if (template.slotId === "water") {
      return {
        slotId: "water",
        name: template.name,
        ...(template.detail ? { detail: template.detail } : {}),
        target: "",
        minutes: 0,
        rank: "system" as const,
        kind: "water" as const,
        measure: "liters" as const,
      };
    }
    return priorityPlan(template, state.levelIndex, state.day);
  });

  if (state.levelIndex >= 1) {
    plans.push(
      {
        slotId: "wake",
        name: `Acordar até ${progressiveClock(state.answers.wakeCurrent, state.answers.wakeGoal, state.day)}`,
        target: "",
        minutes: 0,
        rank: "system",
        kind: "wake",
        measure: "clock",
      },
      {
        slotId: "social",
        name: "Sem redes sociais na 1ª hora do dia",
        target: "",
        minutes: 0,
        rank: "system",
        kind: "social",
        measure: "done",
      },
    );
  }

  if (state.levelIndex >= 2) {
    const focusChosen = state.answers.primary.concat(state.answers.secondary).some((item) => item.kind === "focus");
    plans.push(
      {
        slotId: "sleep",
        name: `Dormir até ${progressiveClock(state.answers.sleepCurrent, state.answers.sleepGoal, state.day)}`,
        target: "",
        minutes: 0,
        rank: "system",
        kind: "sleep",
        measure: "clock",
      },
      focusChosen
        ? {
            slotId: "extra-mind",
            name: "Mente: 5 min de silêncio",
            target: "5 min",
            minutes: 5,
            rank: "system",
            kind: "mind",
            measure: "time",
          }
        : {
            slotId: "extra-focus",
            name: "1 sessão de foco extra",
            target: "1 sessão de 25 min",
            minutes: 25,
            rank: "system",
            kind: "extra_focus",
            measure: "time",
          },
    );
  }

  return capTimedPlans(plans, state.answers.freeMinutes);
}

function emojiForPlan(plan: ChallengePlan) {
  if (plan.kind === "water") return "💧";
  if (plan.kind === "body") return "💪";
  if (plan.kind === "knowledge") return "📖";
  if (plan.kind === "money") return "💰";
  if (plan.kind === "mind") return "🧘";
  if (plan.kind === "focus" || plan.kind === "extra_focus") return "🎯";
  if (plan.kind === "wake") return "☀️";
  if (plan.kind === "sleep") return "🌙";
  if (plan.kind === "social") return "📵";
  return "⚡";
}

const CLOCK_NAME = /^(Acordar|Dormir) até \d{2}:\d{2}$/;

export function applyChallengePlans(
  habits: StoredHabit[],
  state: ChallengeState,
  plans = buildChallengePlans(state),
) {
  const next = habits.map((habit) => ({ ...habit }));
  const links = { ...state.links };
  const activeSlots = new Set(plans.map((plan) => plan.slotId));

  next.forEach((habit) => {
    if (habit.challenge?.challengeId === state.id && !activeSlots.has(habit.challenge.slotId)) {
      delete habit.challenge;
    }
  });

  plans.forEach((plan) => {
    const linkedId = links[plan.slotId];
    let index = linkedId ? next.findIndex((habit) => habit.id === linkedId) : -1;
    if (index < 0) index = next.findIndex((habit) => normalizeChallengeName(habit.name) === normalizeChallengeName(plan.name));

    const meta: ChallengeHabitMeta = {
      challengeId: state.id,
      slotId: plan.slotId,
      level: CHALLENGE_LEVELS[state.levelIndex]!.name,
      target: plan.target,
      ...(plan.detail ? { detail: plan.detail } : {}),
    };

    if (index >= 0) {
      const existing = next[index]!;
      // Wake/sleep names carry today's time ("Acordar até 06:45"), so they follow the
      // plan unless the user renamed the habit to something else.
      const autoClockName = CLOCK_NAME.test(existing.name) && (plan.kind === "wake" || plan.kind === "sleep");
      const keepEditedName = existing.challenge?.challengeId === state.id
        && existing.challenge.slotId === plan.slotId
        && !autoClockName;
      next[index] = { ...existing, name: keepEditedName ? existing.name : plan.name, challenge: meta };
      links[plan.slotId] = existing.id;
    } else {
      const id = `challenge-${state.id}-${plan.slotId}`;
      next.push({ id, name: plan.name, emoji: emojiForPlan(plan), challenge: meta });
      links[plan.slotId] = id;
    }
  });

  return {
    habits: next,
    links,
    changed: JSON.stringify(next) !== JSON.stringify(habits) || JSON.stringify(links) !== JSON.stringify(state.links),
  };
}

export function detachChallenge(habits: StoredHabit[], challengeId: string) {
  return habits.map((habit) => {
    if (habit.challenge?.challengeId !== challengeId) return habit;
    const next = { ...habit };
    delete next.challenge;
    return next;
  });
}

export function detachAllChallengeTags(habits: StoredHabit[]) {
  return habits.map((habit) => {
    if (!habit.challenge) return habit;
    const next = { ...habit };
    delete next.challenge;
    return next;
  });
}

function nextDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return todayKey(addDays(new Date(year!, month! - 1, day!), 1));
}

function eventId() {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function syncChallengeState(
  original: ChallengeState,
  habits: StoredHabit[],
  log: Record<string, string[]>,
  now = todayKey(),
) {
  if (original.status !== "active" || original.dayDate >= now) {
    const applied = original.status === "active"
      ? applyChallengePlans(habits, original)
      : { habits, links: original.links, changed: false };
    return { state: { ...original, links: applied.links }, habits: applied.habits, changed: applied.changed };
  }

  const state: ChallengeState = { ...original, links: { ...original.links }, history: [...original.history], medals: [...original.medals] };
  let nextHabits = habits;
  let changed = false;

  while (state.status === "active" && state.dayDate < now) {
    const requiredIds = Object.entries(state.links)
      .filter(([slotId]) => buildChallengePlans(state).some((plan) => plan.slotId === slotId))
      .map(([, habitId]) => habitId);
    const done = log[state.dayDate] ?? [];
    const complete = requiredIds.length > 0 && requiredIds.every((id) => done.includes(id));
    const level = CHALLENGE_LEVELS[state.levelIndex]!;

    if (!complete) {
      state.day = 1;
      state.message = "Um dia ficou incompleto. Sem drama: o nível recomeçou no Dia 1.";
      state.history.push({ id: eventId(), type: "reset", level: level.name, date: state.dayDate, note: "Nível reiniciado após um dia incompleto." });
    } else if (state.day >= level.days) {
      if (!state.medals.some((medal) => medal.level === level.name)) {
        state.medals.push({ level: level.name, earnedAt: state.dayDate });
      }
      state.history.push({ id: eventId(), type: "level_completed", level: level.name, date: state.dayDate, note: `${level.name} concluído.` });

      if (state.levelIndex === 2) {
        state.status = "completed";
        state.message = "MONK MODE concluído. Você terminou o Desafio Outdo.";
        state.history.push({ id: eventId(), type: "completed", level: level.name, date: state.dayDate, note: "Desafio concluído." });
      } else {
        state.levelIndex = (state.levelIndex + 1) as 1 | 2;
        state.day = 1;
        state.message = `${level.name} concluído. ${CHALLENGE_LEVELS[state.levelIndex]!.name} liberado.`;
      }
    } else {
      state.day += 1;
      delete state.message;
    }

    state.dayDate = nextDate(state.dayDate);
    if (state.status === "active") {
      const applied = applyChallengePlans(nextHabits, state);
      nextHabits = applied.habits;
      state.links = applied.links;
    }
    changed = true;
  }

  return { state, habits: nextHabits, changed };
}

export function createChallengeState(answers: ChallengeAnswers, blueprint: ChallengeTemplate[], date = todayKey()): ChallengeState {
  const state: ChallengeState = {
    id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    status: "active",
    levelIndex: 0,
    day: 1,
    dayDate: date,
    answers,
    blueprint,
    links: {},
    medals: [],
    history: [],
  };
  state.history.push({ id: eventId(), type: "started", level: "WARM UP", date, note: "Desafio iniciado." });
  return state;
}
