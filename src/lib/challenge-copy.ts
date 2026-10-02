// Every user-facing sentence of the Desafio lives here, so wording can be reviewed in one place.
// Style: Brazilian Portuguese, short and concrete (a time, a duration, a habit or a reason).
import {
  CHALLENGE_LEVELS,
  SLEEP_START,
  SLEEP_TARGET,
  WAKE_START,
  WAKE_TARGET,
  clockOfDay,
  resolvePlan,
  timedTotal,
  type ChallengeAnswers,
  type ChallengeLevelName,
  type DropReason,
  type FreeMinutes,
  type Goal,
  type HabitKey,
  type Pain,
  type PlanItem,
  type ResolvedHabit,
  type RoutineLevel,
  type SleepBand,
  type WakeBand,
} from "./challenge";

// ---------------------------------------------------------------------------
// Questions (exact wording)
// ---------------------------------------------------------------------------

export type QuestionOption<T extends string | number> = { value: T; label: string };

export const QUESTIONS = {
  pain: {
    title: "O que mais te incomoda na sua rotina hoje?",
    options: [
      { value: "procrastination", label: "Deixo tudo pra depois" },
      { value: "no_routine", label: "Não tenho rotina nenhuma" },
      { value: "tired", label: "Vivo cansado" },
      { value: "money", label: "Não sei pra onde vai meu dinheiro" },
      { value: "sedentary", label: "Estou parado, sem treinar" },
      { value: "phone", label: "Passo tempo demais no celular" },
    ] as QuestionOption<Pain>[],
  },
  goals: {
    title: "Daqui a 30 dias, o que você quer ter mudado?",
    hint: "Escolha até 2.",
    options: [
      { value: "body", label: "Meu corpo" },
      { value: "money", label: "Meu dinheiro" },
      { value: "focus", label: "Meu foco" },
      { value: "mind", label: "Minha mente" },
      { value: "knowledge", label: "Meu conhecimento" },
      { value: "skill", label: "Uma habilidade" },
    ] as QuestionOption<Goal>[],
    skillLabel: "Qual?",
    skillPlaceholder: "Ex.: inglês, violão, programação",
  },
  routine: {
    title: "Como está sua rotina hoje?",
    options: [
      { value: "none", label: "Não tenho rotina" },
      { value: "drops", label: "Até começo, mas sempre largo" },
      { value: "level_up", label: "Tenho rotina e quero subir o nível" },
    ] as QuestionOption<RoutineLevel>[],
  },
  wake: {
    title: "Que horas você costuma acordar?",
    options: [
      { value: "before_6", label: "Antes das 6h" },
      { value: "6_to_7", label: "Entre 6h e 7h" },
      { value: "7_to_8", label: "Entre 7h e 8h" },
      { value: "after_8", label: "Depois das 8h" },
    ] as QuestionOption<WakeBand>[],
  },
  sleep: {
    title: "E que horas você costuma dormir?",
    options: [
      { value: "before_22", label: "Antes das 22h" },
      { value: "22_to_23", label: "Entre 22h e 23h" },
      { value: "23_to_24", label: "Entre 23h e meia-noite" },
      { value: "after_24", label: "Depois da meia-noite" },
    ] as QuestionOption<SleepBand>[],
  },
  freeMinutes: {
    title: "Quanto tempo por dia você consegue separar só pra você?",
    options: [
      { value: 15, label: "15 minutos" },
      { value: 30, label: "30 minutos" },
      { value: 60, label: "1 hora" },
      { value: 120, label: "2 horas ou mais" },
    ] as QuestionOption<FreeMinutes>[],
  },
  dropReason: {
    title: "Quando você abandona uma rotina, geralmente é porque…",
    options: [
      { value: "motivation", label: "Perco a vontade depois de alguns dias" },
      { value: "forget", label: "Esqueço de fazer" },
      { value: "no_time", label: "Não sobra tempo no dia" },
      { value: "self_pressure", label: "Me cobro demais e desanimo" },
    ] as QuestionOption<DropReason>[],
  },
};

// ---------------------------------------------------------------------------
// Screen copy
// ---------------------------------------------------------------------------

export const CHALLENGE_PRICE_LABEL = "Desbloquear por R$9,90";

export const INTRO = {
  eyebrow: "DESAFIO OUTDO",
  title: "7 perguntas. Um plano que cabe no seu dia.",
  body: "Você responde com toques e o Outdo monta de 3 a 5 hábitos, com horário e tempo definidos a partir das suas respostas.",
  start: "Montar meu desafio",
  resume: "Continuar minhas respostas",
  howItWorks: "Como funciona",
  lockedNote: "Depois da compra, volte para esta aba. O Desafio é liberado automaticamente na sua conta.",
};

export const HOW_IT_WORKS = [
  "Você responde 7 perguntas rápidas, só com toques. Leva cerca de 1 minuto.",
  "O Outdo monta de 3 a 5 hábitos, mais a água, com horário sugerido e um tempo que cabe no seu dia.",
  "São 3 níveis: Warm Up (7 dias), Lock In (21 dias) e Monk Mode (30 dias). Cada nível novo acrescenta 2 hábitos.",
  "O dia só conta quando todos os hábitos do desafio estão marcados até a meia-noite, no horário de Brasília.",
  "Se um dia ficar incompleto, o nível volta ao Dia 1. A cada 7 dias completos, você ganha 1 escudo, que salva um dia incompleto.",
  "Terminou um nível? Você ganha a medalha e passa para o próximo.",
  "Os hábitos entram na sua Home com a etiqueta DESAFIO. Antes de começar, você pode mudar nomes e metas.",
];

export const SAMPLE_NOTE = "Este é o plano de alguém que acorda por volta das 7h30 e tem 15 minutos por dia. O seu sai das suas respostas.";

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

/** 450 → "7h30", 360 → "6h", 30 → "0h30", 0 → "meia-noite". */
export function formatClock(value: number) {
  const minutes = clockOfDay(value);
  if (minutes === 0) return "meia-noite";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h${String(rest).padStart(2, "0")}` : `${hours}h`;
}

/** Singular article for 0h and 1h ("à 1h", "à meia-noite"); plural for the rest ("às 7h"). */
function isSingular(value: number) {
  return Math.floor(clockOfDay(value) / 60) <= 1;
}

export function atClock(value: number) {
  return `${isSingular(value) ? "à" : "às"} ${formatClock(value)}`;
}

function fromClock(value: number) {
  return `${isSingular(value) ? "da" : "das"} ${formatClock(value)}`;
}

/** "das 8h30 às 9h30" */
export function clockRange(start: number, end: number) {
  return `${fromClock(start)} ${atClock(end)}`;
}

/** "Dormir até 23h30" / "Dormir até a meia-noite" */
function untilClock(value: number) {
  return clockOfDay(value) === 0 ? "a meia-noite" : formatClock(value);
}

/** 15 → "15 minutos", 60 → "1 hora", 90 → "1h30", 120 → "2 horas". */
export function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes} minutos`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (rest) return `${hours}h${String(rest).padStart(2, "0")}`;
  return hours === 1 ? "1 hora" : `${hours} horas`;
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

export function levelLabel(name: ChallengeLevelName) {
  return name === "WARM UP" ? "Warm Up" : name === "LOCK IN" ? "Lock In" : "Monk Mode";
}

function shortDate(date: string) {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
}

const PROPER_NOUNS = ["Excel", "Python", "JavaScript", "Java", "Photoshop", "Canva", "Figma", "Libras", "Power BI", "Instagram", "TikTok", "YouTube"];

/**
 * Skill names go in lowercase inside sentences ("inglês", "violão"). Phones capitalize the
 * first letter on their own, so only that is undone; proper nouns and acronyms stay.
 */
export function displaySkill(value: string) {
  const name = value.trim().replace(/\s+/g, " ").slice(0, 24);
  if (!name) return "";
  if (PROPER_NOUNS.some((noun) => noun.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
    return PROPER_NOUNS.find((noun) => noun.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))!;
  }
  const [first = "", ...rest] = name.split(" ");
  const restOfFirst = first.slice(1);
  const shouldLower = restOfFirst === restOfFirst.toLocaleLowerCase("pt-BR");
  const head = shouldLower ? first.charAt(0).toLocaleLowerCase("pt-BR") + restOfFirst : first;
  return [head, ...rest].join(" ");
}

// ---------------------------------------------------------------------------
// Habit names and moments
// ---------------------------------------------------------------------------

export function habitName(habit: Pick<ResolvedHabit, "key" | "minutes" | "clock">, answers: ChallengeAnswers, finance: boolean) {
  const minutes = habit.minutes || 5;
  switch (habit.key) {
    case "top_task": return "Fazer a tarefa mais importante do dia primeiro";
    case "plan_tomorrow": return "Planejar o dia seguinte";
    case "screens_off": return "Desligar as telas 30 min antes de dormir";
    case "sleep": return `Dormir até ${untilClock(habit.clock ?? SLEEP_START[answers.sleep])}`;
    case "money": return finance ? "Registrar os gastos do dia no Outdo" : "Anotar os gastos do dia";
    case "walk": return `Caminhada de ${minutes} min`;
    case "workout": return "Treino ou caminhada";
    case "no_social": return "Primeira hora do dia sem redes sociais";
    case "focus_block": return "Bloco de foco sem celular";
    case "silence": return `${minutes} min de silêncio`;
    case "reading": return "Leitura";
    case "skill": return `Praticar ${displaySkill(answers.skillName) || "uma habilidade"}`;
    case "wake": return `Acordar até ${formatClock(habit.clock ?? WAKE_START[answers.wake])}`;
    case "water": return "Beber 3L de água";
  }
}

/** Names that already say the duration ("Caminhada de 15 min") don't repeat it under the name. */
const NAME_HAS_MINUTES: HabitKey[] = ["walk", "silence"];

type Anchors = { wake: number; sleep: number };
type Moment = { clock: number | null; time: string; context: string };

function hasKey(plan: ResolvedHabit[], key: HabitKey) {
  return plan.some((habit) => habit.key === key);
}

export function habitMoment(habit: ResolvedHabit, plan: ResolvedHabit[], { wake, sleep }: Anchors): Moment {
  const body = plan.find((item) => item.key === "walk" || item.key === "workout");
  const at = (clock: number, context: string): Moment => ({ clock, time: atClock(clock), context });

  switch (habit.key) {
    case "wake": return at(wake, "");
    case "sleep": return at(sleep, "");
    case "no_social": return { clock: wake, time: clockRange(wake, wake + 60), context: "" };
    case "walk":
    case "workout": return at(wake + 15, "logo depois de acordar");
    case "silence":
      if (body) return at(wake + 15 + (body.minutes || 5), body.key === "walk" ? "depois da caminhada" : "depois do treino");
      return at(wake + 15, "logo depois de acordar");
    case "top_task": return at(wake + 60, hasKey(plan, "no_social") ? "logo depois da primeira hora sem redes" : "no começo do dia");
    case "focus_block": return at(wake + 90, hasKey(plan, "top_task") ? "depois da tarefa mais importante" : "no começo do dia de trabalho ou estudo");
    case "skill": return at(sleep - 180, "");
    case "reading": return at(sleep - 60, "antes de dormir");
    case "money": return at(sleep - 90, "");
    case "plan_tomorrow":
      return hasKey(plan, "screens_off")
        ? at(sleep - 45, "antes de desligar as telas")
        : at(sleep - 30, "30 min antes de dormir");
    case "screens_off": return { clock: sleep - 30, time: `a partir ${fromClock(sleep - 30)}`, context: "" };
    case "water": return { clock: null, time: "ao longo do dia", context: "" };
  }
}

/** Full moment line: "às 7h45, logo depois de acordar". */
export function momentText(habit: ResolvedHabit, plan: ResolvedHabit[], anchors: Anchors) {
  const moment = habitMoment(habit, plan, anchors);
  return moment.context ? `${moment.time}, ${moment.context}` : moment.time;
}

/** Short line under the name in the Home and in the active challenge. */
export function habitSubtitle(habit: ResolvedHabit, plan: ResolvedHabit[], anchors: Anchors) {
  if (habit.measure === "clock") return "";
  if (habit.measure === "time" && !NAME_HAS_MINUTES.includes(habit.key)) return `hoje ${habit.minutes} min`;
  return habitMoment(habit, plan, anchors).time;
}

export function measureLabel(habit: ResolvedHabit) {
  if (habit.measure === "time") return `${habit.minutes} min`;
  return "feito/não feito";
}

// ---------------------------------------------------------------------------
// Why each habit is in the plan
// ---------------------------------------------------------------------------

const GOAL_TERM: Record<Exclude<Goal, "skill">, { article: string; contracted: string }> = {
  body: { article: "o seu corpo", contracted: "no seu corpo" },
  money: { article: "o seu dinheiro", contracted: "no seu dinheiro" },
  focus: { article: "o seu foco", contracted: "no seu foco" },
  mind: { article: "a sua mente", contracted: "na sua mente" },
  knowledge: { article: "o seu conhecimento", contracted: "no seu conhecimento" },
};

function goalTerm(goal: Goal, answers: ChallengeAnswers, form: "article" | "contracted") {
  if (goal === "skill") {
    const skill = displaySkill(answers.skillName);
    return form === "contracted" ? `em ${skill}` : skill;
  }
  return GOAL_TERM[goal][form];
}

function joinTwo(parts: string[]) {
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}` : parts[0] ?? "";
}

/** "30 min por dia somam 15 horas em 30 dias" */
function monthTotal(minutes: number) {
  return formatDuration(minutes * 30);
}

export function habitWhy(habit: ResolvedHabit, answers: ChallengeAnswers, finance: boolean) {
  const m = habit.minutes;
  if (habit.key === "water") return "Fixo em todos os níveis do desafio.";
  if (habit.capped) return `Seus ${formatDuration(answers.freeMinutes)} por dia já estão ocupados, então aqui basta marcar quando fizer.`;

  if (habit.source === "pain") {
    switch (habit.key) {
      case "top_task": return "Você disse que deixa tudo pra depois: resolvendo o mais importante cedo, o resto do dia pesa menos.";
      case "plan_tomorrow": return `Você disse que não tem rotina nenhuma: com ${m} min de planejamento, o dia seguinte já começa com ordem.`;
      case "screens_off": return "Você disse que vive cansado: sem tela na última meia hora, fica mais fácil pegar no sono.";
      case "sleep": {
        const start = SLEEP_START[answers.sleep];
        return start > SLEEP_TARGET
          ? `Você disse que vive cansado: o horário de dormir sai ${fromClock(start)} e fica 15 min mais cedo a cada 2 dias, até as 23h.`
          : `Você disse que vive cansado: dormir sempre no mesmo horário, ${atClock(start)}, ajuda o corpo a descansar.`;
      }
      case "money": return finance
        ? "Você disse que não sabe pra onde vai o seu dinheiro: registrando cada gasto, o Finanças mostra pra onde ele foi."
        : "Você disse que não sabe pra onde vai o seu dinheiro: anotando todo dia, você vê pra onde ele foi.";
      case "walk": return `Você disse que está parado, sem treinar: começamos com ${m} min pra virar hábito.`;
      case "workout": return `Você disse que está parado e quer mudar o seu corpo: começamos com ${m} min de treino ou caminhada.`;
      case "no_social": return "Você disse que passa tempo demais no celular: essa regra já vale desde o primeiro dia.";
      default: break;
    }
  }

  if (habit.source === "goal") {
    switch (habit.key) {
      case "workout": return `Você quer mudar o seu corpo: são ${m} min por dia de treino ou caminhada, no ritmo que der.`;
      case "money": return finance
        ? `Você quer mudar o seu dinheiro: registrar no Outdo leva ${m} min e o Finanças separa tudo por categoria.`
        : `Você quer mudar o seu dinheiro: anotar leva ${m} min e mostra pra onde cada real foi.`;
      case "focus_block": return `Você quer mudar o seu foco: são ${m} min com o celular longe, sem notificação no meio.`;
      case "silence": return `Você quer mudar a sua mente: são ${m} min parado, sem tela, antes de começar o dia.`;
      case "reading": return `Você quer mudar o seu conhecimento: ${m} min por dia somam ${monthTotal(m)} de leitura em 30 dias.`;
      case "skill": return `Você escolheu ${displaySkill(answers.skillName)}: ${m} min por dia somam ${monthTotal(m)} de prática em 30 dias.`;
      default: break;
    }
  }

  switch (habit.key) {
    case "plan_tomorrow": return `Com ${m} min à noite, você acorda sabendo o que fazer primeiro.`;
    case "silence": return `São ${m} min parado, sem tela, pra começar o dia sem pressa.`;
    case "reading": return `São ${m} min de leitura antes de dormir, no lugar do celular.`;
    case "walk": return `São ${m} min de caminhada logo cedo, pra começar o dia em movimento.`;
    case "wake": return `O horário sai ${fromClock(WAKE_START[answers.wake])} e fica 15 min mais cedo a cada 2 dias, até as 6h.`;
    case "no_social": return "Na primeira hora depois de acordar, nada de redes sociais.";
    case "sleep": return "O horário de dormir fica 15 min mais cedo a cada 2 dias, até as 23h.";
    case "focus_block": return `São ${m} min com o celular longe, sem notificação no meio.`;
    // Habits picked in "Trocar por" during the edit: the reason doesn't depend on an answer.
    case "top_task": return "Resolvendo o mais importante cedo, o resto do dia pesa menos.";
    case "screens_off": return "Sem tela na última meia hora, fica mais fácil pegar no sono.";
    case "money": return finance
      ? `Registrar leva ${m} min e o Finanças separa tudo por categoria.`
      : `Anotar leva ${m} min e mostra pra onde cada real foi.`;
    case "workout": return `São ${m} min por dia de treino ou caminhada, no ritmo que der.`;
    default: return "";
  }
}

// ---------------------------------------------------------------------------
// Diagnosis and the "Montando sua rotina" screen
// ---------------------------------------------------------------------------

const PAIN_PHRASE: Record<Pain, string> = {
  procrastination: "deixa tudo pra depois",
  no_routine: "não tem rotina nenhuma",
  tired: "vive cansado",
  money: "não sabe pra onde vai o seu dinheiro",
  sedentary: "está parado, sem treinar",
  phone: "passa tempo demais no celular",
};

const ROUTINE_PHRASE: Record<RoutineLevel, string> = {
  none: "não tem rotina",
  drops: "sempre larga a rotina",
  level_up: "quer subir o nível",
};

const GOAL_KEYS: Record<Goal, HabitKey[]> = {
  body: ["workout", "walk"],
  money: ["money"],
  focus: ["focus_block"],
  mind: ["silence"],
  knowledge: ["reading"],
  skill: ["skill"],
};

/** Goals that really made it into the plan (a plan of 3 can leave the second goal out). */
function goalsInPlan(answers: ChallengeAnswers, plan: ResolvedHabit[]) {
  return answers.goals.filter((goal) => plan.some((habit) => GOAL_KEYS[goal].includes(habit.key)));
}

function focusLead(goals: Goal[]) {
  return goals.includes("focus") ? "Suas prioridades" : "Seu foco";
}

export function diagnosis(answers: ChallengeAnswers, plan: ResolvedHabit[]) {
  const pain = PAIN_PHRASE[answers.pain];
  const sameIdea = answers.pain === "no_routine" && answers.routine === "none";
  const opening = sameIdea ? `Você disse que ${pain}.` : `Você disse que ${pain} e ${ROUTINE_PHRASE[answers.routine]}.`;
  const intensity = answers.routine === "level_up" ? "puxados" : "leves";
  const habits = plan.filter((habit) => habit.key !== "water").length;
  const total = timedTotal(plan);
  const time = total > 0 ? `${formatDuration(total)} por dia` : "sem meta de tempo";
  const goals = goalsInPlan(answers, plan);
  const connector = goals.includes("focus") ? "com prioridade" : "com foco";
  const focus = goals.length ? `, ${connector} ${joinTwo(goals.map((goal) => goalTerm(goal, answers, "contracted")))}` : "";
  return `${opening} Então seus primeiros 7 dias vão ser ${intensity}: ${plural(habits, "hábito", "hábitos")}, ${time}${focus}.`;
}

export function buildingPhrases(answers: ChallengeAnswers, plan: ResolvedHabit[]) {
  const total = timedTotal(plan);
  const habits = plan.filter((habit) => habit.key !== "water").length;
  const phrases = [
    `Você acorda por volta ${fromClock(WAKE_START[answers.wake])}. Vamos começar daí.`,
    total > 0
      ? `Você tem ${formatDuration(answers.freeMinutes)} por dia. Seu plano usa ${formatDuration(total)}.`
      : `Você tem ${formatDuration(answers.freeMinutes)} por dia. Seus hábitos são de marcar, sem meta de tempo.`,
    `${focusLead(answers.goals)}: ${joinTwo(answers.goals.map((goal) => goalTerm(goal, answers, "article")))}.`,
  ];

  if (answers.routine === "level_up") {
    phrases.push(answers.dropReason === "no_time" || answers.dropReason === "self_pressure"
      ? "Você quer subir o nível, então as metas partem do nível cheio."
      : "Você quer subir o nível, então as metas já começam cheias.");
  } else {
    phrases.push(`Você ${ROUTINE_PHRASE[answers.routine]}, então vamos começar leve.`);
  }

  switch (answers.dropReason) {
    case "no_time": phrases.push("Quando falta tempo, você larga. Por isso as metas ficaram 30% menores."); break;
    case "self_pressure": phrases.push("Você se cobra demais. Por isso as metas ficaram 30% menores, e cada 7 dias completos valem 1 escudo."); break;
    case "motivation": phrases.push("Você perde a vontade depois de alguns dias. Por isso a Home vai mostrar em que dia você está."); break;
    case "forget": phrases.push("Você esquece de fazer. Por isso cada hábito vem com um horário sugerido."); break;
  }

  phrases.push(`Seus 7 primeiros dias estão prontos: ${plural(habits, "hábito", "hábitos")} e a água.`);
  return phrases;
}

export function dropReasonNote(answers: ChallengeAnswers) {
  switch (answers.dropReason) {
    case "motivation": return { title: "Seu dia na Home", body: "Uma faixa na Home vai mostrar em que dia você está, por exemplo: “Dia 1 de 7 do Warm Up”." };
    case "forget": return { title: "Pra não esquecer", body: "Deixe o Outdo na tela inicial do celular. Ver o ícone todo dia ajuda a lembrar dos hábitos nos horários sugeridos." };
    case "self_pressure": return { title: "Escudo", body: "A cada 7 dias completos, você ganha 1 escudo. Se um dia ficar incompleto, ele é usado sozinho e o nível não volta ao Dia 1." };
    case "no_time": return null;
  }
}

// ---------------------------------------------------------------------------
// Preview of the next levels
// ---------------------------------------------------------------------------

function quoted(name: string) {
  return `“${name}”`;
}

function itemDescription(habit: ResolvedHabit) {
  if (habit.measure === "time" && !NAME_HAS_MINUTES.includes(habit.key)) return `${quoted(habit.name)}, ${habit.minutes} min por dia`;
  if (habit.measure === "time") return quoted(habit.name);
  return `${quoted(habit.name)}, como feito/não feito`;
}

export function levelPreview(answers: ChallengeAnswers, base: PlanItem[], finance: boolean) {
  const context = { answers, base, finance, wakeDays: 0, sleepDays: 0 };
  const warm = resolvePlan({ ...context, levelIndex: 0 });
  const lock = resolvePlan({ ...context, levelIndex: 1 });
  const monk = resolvePlan({ ...context, levelIndex: 2 });
  const added = (from: ResolvedHabit[], to: ResolvedHabit[]) => to.filter((habit) => !from.some((item) => item.key === habit.key));

  const lockSentences: string[] = [];
  const wakeStart = WAKE_START[answers.wake];
  lockSentences.push(wakeStart > WAKE_TARGET
    ? `você passa a acordar 15 min mais cedo a cada 2 dias, saindo ${fromClock(wakeStart)} até chegar às 6h`
    : `o horário de acordar fica fixo ${atClock(wakeStart)}, porque você já acorda cedo`);
  const lockOther = added(warm, lock).find((habit) => habit.key !== "wake");
  const lockTail = !lockOther
    ? ""
    : lockOther.key === "no_social"
      ? " Também entra a primeira hora do dia sem redes sociais."
      : ` Como a primeira hora sem redes já está no seu plano, entra ${itemDescription(lockOther)}.`;

  const monkAdded = added(lock, monk);
  const monkSleep = monkAdded.find((habit) => habit.key === "sleep");
  const sleepStart = SLEEP_START[answers.sleep];
  const monkParts: string[] = [];
  if (monkSleep) {
    monkParts.push(sleepStart > SLEEP_TARGET
      ? `No Monk Mode (30 dias), você passa a dormir 15 min mais cedo a cada 2 dias, saindo ${fromClock(sleepStart)} até chegar às 23h.`
      : `No Monk Mode (30 dias), o horário de dormir fica fixo ${atClock(sleepStart)}, porque você já dorme antes das 23h.`);
  } else {
    monkParts.push("No Monk Mode (30 dias), o horário de dormir já faz parte do seu plano e continua de onde parou.");
  }

  const monkRest = monkAdded.filter((habit) => habit.key !== "sleep");
  const sleepReplacement = monkSleep ? null : monkRest.shift();
  if (sleepReplacement) monkParts.push(`No lugar dele, entra ${itemDescription(sleepReplacement)}.`);
  const focusSlot = monkRest[0];
  if (focusSlot?.key === "focus_block") {
    monkParts.push(focusSlot.measure === "time"
      ? `Também entra um bloco de foco sem celular de ${focusSlot.minutes} min.`
      : `Também entra um bloco de foco sem celular, como feito/não feito, porque seus ${formatDuration(answers.freeMinutes)} por dia já estão ocupados.`);
  } else if (focusSlot?.key === "silence") {
    monkParts.push(`Como o bloco de foco já está no seu plano, entram ${focusSlot.minutes || 5} min de silêncio.`);
  } else if (focusSlot) {
    monkParts.push(`Como o foco e o silêncio já estão no seu plano, entra ${itemDescription(focusSlot)}.`);
  }

  return {
    lockIn: `No Lock In (21 dias), ${lockSentences[0]}.${lockTail}`,
    monkMode: monkParts.join(" "),
  };
}

// ---------------------------------------------------------------------------
// Messages after the daily evaluation
// ---------------------------------------------------------------------------

export function messageShieldEarned(total: number) {
  return `Você completou 7 dias e ganhou 1 escudo. Agora você tem ${plural(total, "escudo", "escudos")}.`;
}

export function messageShieldUsed(date: string, remaining: number) {
  const rest = remaining > 0 ? `Você ainda tem ${plural(remaining, "escudo", "escudos")}.` : "Você não tem mais escudos.";
  return `O dia ${shortDate(date)} ficou incompleto, e um escudo manteve o seu progresso. ${rest}`;
}

export function messageReset(date: string, level: string) {
  return `O dia ${shortDate(date)} ficou incompleto e você não tinha escudo. O ${level} recomeçou no Dia 1.`;
}

export function messageLevelDone(level: ChallengeLevelName, next: ChallengeLevelName | null) {
  if (!next) return "Você concluiu o Monk Mode e terminou o Desafio Outdo. As 3 medalhas são suas.";
  return `Você concluiu o ${levelLabel(level)} e ganhou a medalha. O ${levelLabel(next)} já começou, com 2 hábitos novos.`;
}

export function dayClosedText(day: number, levelIndex: 0 | 1 | 2) {
  const level = CHALLENGE_LEVELS[levelIndex]!;
  if (day < level.days) return `Dia fechado. Amanhã é o Dia ${day + 1} de ${level.days}.`;
  const next = CHALLENGE_LEVELS[levelIndex + 1];
  return next ? `Dia fechado. Amanhã começa o ${levelLabel(next.name)}.` : "Dia fechado. É o último dia do Monk Mode.";
}

