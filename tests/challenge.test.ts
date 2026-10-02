// Run with: bun test tests/challenge.test.ts
import { describe, expect, test } from "bun:test";
import {
  applyChallengePlan,
  createBaseItems,
  createChallengeState,
  dayAnchors,
  progressClock,
  resolvePlan,
  syncChallengeState,
  timedTotal,
  type ChallengeAnswers,
  type StoredHabit,
} from "../src/lib/challenge";
import {
  buildingPhrases,
  diagnosis,
  displaySkill,
  habitWhy,
  levelPreview,
  measureLabel,
  momentText,
} from "../src/lib/challenge-copy";

const profileA: ChallengeAnswers = { pain: "money", goals: ["money", "body"], skillName: "", routine: "drops", wake: "7_to_8", sleep: "23_to_24", freeMinutes: 15, dropReason: "no_time" };
const profileB: ChallengeAnswers = { pain: "procrastination", goals: ["focus", "skill"], skillName: "Inglês", routine: "level_up", wake: "6_to_7", sleep: "22_to_23", freeMinutes: 60, dropReason: "self_pressure" };
const profileC: ChallengeAnswers = { pain: "phone", goals: ["money", "mind"], skillName: "", routine: "none", wake: "after_8", sleep: "after_24", freeMinutes: 30, dropReason: "forget" };

const FORBIDDEN = [/jornada/i, /transforma/i, /potencial/i, /desbloqueie/i, /explore/i, /—/, /undefined/, /null/, /NaN/, /vamos juntos/i];

function render(answers: ChallengeAnswers, finance: boolean) {
  const base = createBaseItems(answers);
  const plan = resolvePlan({ answers, base, finance, levelIndex: 0, wakeDays: 0, sleepDays: 0 });
  const anchors = dayAnchors(plan, answers);
  const lines = [
    ...buildingPhrases(answers, plan),
    diagnosis(answers, plan),
    ...plan.map((habit) => `${habit.name} · ${measureLabel(habit)} · ${momentText(habit, plan, anchors)}. ${habitWhy(habit, answers, finance)}`),
    levelPreview(answers, base, finance).lockIn,
    levelPreview(answers, base, finance).monkMode,
  ];
  return { plan, lines };
}

describe("3 perfis", () => {
  for (const [label, answers, finance] of [["A", profileA, false], ["B", profileB, true], ["C", profileC, true]] as const) {
    test(`perfil ${label}`, () => {
      const { plan, lines } = render(answers, finance);
      console.log(`\n=== PERFIL ${label} ===\n${lines.join("\n")}`);
      expect(timedTotal(plan)).toBeLessThanOrEqual(answers.freeMinutes);
      plan.forEach((habit) => {
        if (habit.measure === "time") {
          expect(habit.minutes % 5).toBe(0);
          expect(habit.minutes).toBeGreaterThanOrEqual(5);
        }
      });
      lines.forEach((line) => FORBIDDEN.forEach((pattern) => expect(line).not.toMatch(pattern)));
      for (const level of [1, 2] as const) {
        const next = resolvePlan({ answers, base: createBaseItems(answers), finance, levelIndex: level, wakeDays: 0, sleepDays: 0 });
        expect(timedTotal(next)).toBeLessThanOrEqual(answers.freeMinutes);
        expect(new Set(next.map((habit) => habit.key)).size).toBe(next.length);
      }
    });
  }
});

test("quantidade de hábitos pela pergunta 3 e sem duplicar", () => {
  expect(createBaseItems(profileA).length).toBe(4);
  expect(createBaseItems(profileB).length).toBe(5);
  expect(createBaseItems(profileC).length).toBe(3);
  const tired: ChallengeAnswers = { ...profileC, pain: "tired", goals: ["mind", "knowledge"], routine: "none" };
  expect(createBaseItems(tired).map((item) => item.key)).toEqual(["screens_off", "sleep", "silence"]);
  const stopped: ChallengeAnswers = { ...profileA, pain: "sedentary", goals: ["body"] };
  expect(createBaseItems(stopped).filter((item) => item.key === "walk" || item.key === "workout").length).toBe(1);
});

test("todas as combinações respeitam tempo, múltiplos de 5 e textos", () => {
  const pains = ["procrastination", "no_routine", "tired", "money", "sedentary", "phone"] as const;
  const goalSets = [["body"], ["money"], ["focus"], ["mind"], ["knowledge"], ["skill"], ["body", "money"], ["focus", "mind"], ["knowledge", "skill"], ["focus", "skill"]] as const;
  const routines = ["none", "drops", "level_up"] as const;
  const times = [15, 30, 60, 120] as const;
  const reasons = ["motivation", "forget", "no_time", "self_pressure"] as const;
  let count = 0;
  for (const pain of pains) for (const goals of goalSets) for (const routine of routines) for (const freeMinutes of times) for (const dropReason of reasons) {
    const answers: ChallengeAnswers = { pain, goals: [...goals], skillName: "Violão", routine, wake: "after_8", sleep: "after_24", freeMinutes, dropReason };
    for (const finance of [true, false]) {
      const base = createBaseItems(answers);
      for (const levelIndex of [0, 1, 2] as const) {
        const plan = resolvePlan({ answers, base, finance, levelIndex, wakeDays: 40, sleepDays: 40 });
        expect(timedTotal(plan)).toBeLessThanOrEqual(freeMinutes);
        expect(new Set(plan.map((habit) => habit.key)).size).toBe(plan.length);
        const anchors = dayAnchors(plan, answers);
        const text = [diagnosis(answers, plan), ...buildingPhrases(answers, plan), ...plan.map((habit) => `${habit.name} ${momentText(habit, plan, anchors)} ${habitWhy(habit, answers, finance)}`)].join(" ");
        FORBIDDEN.forEach((pattern) => expect(text).not.toMatch(pattern));
        count += 1;
      }
    }
  }
  expect(count).toBeGreaterThan(1000);
});

test("horários andam 15 min a cada 2 dias e param no alvo", () => {
  expect([0, 1, 2, 3, 4].map((days) => progressClock(450, 360, days))).toEqual([450, 450, 435, 435, 420]);
  expect(progressClock(450, 360, 100)).toBe(360);
  expect(progressClock(330, 360, 10)).toBe(330);
  expect(progressClock(1470, 1380, 12)).toBe(1380);
});

test("nome da habilidade em minúsculas, exceto nomes próprios", () => {
  expect(displaySkill("Inglês")).toBe("inglês");
  expect(displaySkill("Violão clássico")).toBe("violão clássico");
  expect(displaySkill("excel")).toBe("Excel");
  expect(displaySkill("UX design")).toBe("UX design");
});

describe("avaliação do dia", () => {
  function setup() {
    const base = createBaseItems(profileA);
    const state = createChallengeState({ answers: profileA, base, finance: false, date: "2026-10-01" });
    const applied = applyChallengePlan([], state);
    return { state: { ...state, links: applied.links }, habits: applied.habits as StoredHabit[] };
  }
  const allDone = (state: ReturnType<typeof setup>["state"]) => Object.values(state.links) as string[];

  test("Home vazia recebe todos os hábitos, com água e etiqueta", () => {
    const { habits } = setup();
    expect(habits.length).toBe(5);
    expect(habits.every((habit) => habit.challenge)).toBe(true);
    expect(habits.some((habit) => habit.name === "Beber 3L de água")).toBe(true);
  });

  test("vincula hábitos existentes em vez de duplicar", () => {
    const state = createChallengeState({ answers: profileA, base: createBaseItems(profileA), finance: false, date: "2026-10-01" });
    const applied = applyChallengePlan([{ id: "h3", name: "Beber água" }, { id: "h9", name: "Planejar o dia seguinte" }], state);
    expect(applied.habits.length).toBe(5);
    expect(applied.habits.find((habit) => habit.id === "h3")?.name).toBe("Beber 3L de água");
    expect(applied.links.plan_tomorrow).toBe("h9");
  });

  test("7 dias completos: medalha, Lock In e 1 escudo", () => {
    const { state, habits } = setup();
    const log: Record<string, string[]> = {};
    for (let day = 1; day <= 7; day += 1) log[`2026-10-0${day}`] = allDone(state);
    const result = syncChallengeState(state, habits, log, "2026-10-08");
    expect(result.state.levelIndex).toBe(1);
    expect(result.state.day).toBe(1);
    expect(result.state.shields).toBe(1);
    expect(result.state.medals.map((medal) => medal.level)).toEqual(["WARM UP"]);
    expect(result.habits.filter((habit) => habit.challenge).length).toBe(7);
    console.log("\nMensagem:", result.state.message);
  });

  test("dia incompleto com escudo: dia salvo e escudo consumido", () => {
    const { state, habits } = setup();
    const withShield = { ...state, shields: 1, day: 3, dayDate: "2026-10-03" };
    const result = syncChallengeState(withShield, habits, {}, "2026-10-04");
    expect(result.state.day).toBe(4);
    expect(result.state.shields).toBe(0);
    console.log("Mensagem:", result.state.message);
  });

  test("dia incompleto sem escudo: volta ao Dia 1", () => {
    const { state, habits } = setup();
    const result = syncChallengeState({ ...state, day: 5, dayDate: "2026-10-05" }, habits, {}, "2026-10-06");
    expect(result.state.day).toBe(1);
    console.log("Mensagem:", result.state.message);
  });

  test("vários dias sem abrir o app são avaliados um a um", () => {
    const { state, habits } = setup();
    const log = { "2026-10-01": allDone(state), "2026-10-02": allDone(state) };
    const result = syncChallengeState(state, habits, log, "2026-10-05");
    expect(result.state.day).toBe(1);
    expect(result.state.dayDate).toBe("2026-10-05");
  });
});
