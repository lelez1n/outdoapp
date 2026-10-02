import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Check,
  CircleHelp,
  Clock3,
  Crown,
  Flame,
  LockKeyhole,
  Medal,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { getAccessState, useAccessState } from "@/lib/access-guard";
import {
  CHALLENGE_LEVELS,
  HABIT_EMOJI,
  QUESTION_COUNT,
  SWAP_OPTIONS,
  applyChallengePlan,
  createBaseItems,
  createChallengeState,
  dayAnchors,
  detachAllChallengeTags,
  detachChallenge,
  isCompleteAnswers,
  isCurrentChallenge,
  resolvePlan,
  stateContext,
  syncChallengeState,
  type ChallengeAnswers,
  type ChallengeDraft,
  type ChallengeState,
  type Goal,
  type HabitKey,
  type PlanItem,
  type ResolvedHabit,
  type StoredChallenge,
  type StoredHabit,
} from "@/lib/challenge";
import {
  CHALLENGE_PRICE_LABEL,
  HOW_IT_WORKS,
  INTRO,
  QUESTIONS,
  SAMPLE_NOTE,
  buildingPhrases,
  dayClosedText,
  diagnosis,
  dropReasonNote,
  habitName,
  habitSubtitle,
  habitWhy,
  levelLabel,
  levelPreview,
  measureLabel,
  momentText,
  type QuestionOption,
} from "@/lib/challenge-copy";
import { useChallengeAvailable } from "@/lib/challenge-maintenance";
import { CHALLENGE_UPGRADE_URL } from "@/lib/external-links";
import { DEFAULT_HABITS } from "@/lib/habits";
import { todayKey, useStored } from "@/lib/store";

export const Route = createFileRoute("/desafio")({
  head: () => ({
    meta: [
      { title: "Desafio Outdo" },
      { name: "description", content: "Um desafio progressivo montado para a sua rotina." },
    ],
  }),
  component: DesafioEntry,
});

function DesafioEntry() {
  const available = useChallengeAvailable();
  if (available === null) return <Screen><LoadingCard /></Screen>;
  return available ? <Desafio /> : <ChallengeMaintenance />;
}

function ChallengeMaintenance() {
  return (
    <Screen>
      <ScreenHeader
        eyebrow="OUTDO / CHALLENGE"
        title="Desafio Outdo"
        subtitle="Estamos preparando melhorias para o seu desafio."
        action={<span className="outdo-glyph-box grid h-11 w-11 place-items-center text-primary"><Wrench className="h-5 w-5" /></span>}
      />
      <section className="gold-card mt-6 px-5 py-10 text-center sm:px-8 sm:py-12" aria-labelledby="challenge-maintenance-title">
        <span className="outdo-glyph-box mx-auto grid h-16 w-16 place-items-center text-primary"><Wrench className="h-7 w-7" /></span>
        <p className="outdo-eyebrow mt-6">DESAFIO OUTDO</p>
        <h2 id="challenge-maintenance-title" className="mt-3 font-display text-3xl font-extrabold text-primary sm:text-4xl">Em manutenção</h2>
        <p className="mt-2 text-sm font-semibold text-primary">(Liberação ainda hoje)</p>
        <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">O Desafio está temporariamente indisponível enquanto fazemos alguns ajustes para melhorar sua experiência.</p>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-foreground">Seu acesso comprado e seus dados continuam salvos.</p>
        <Link to="/" className="outdo-primary-button mt-7 inline-flex min-h-12 items-center justify-center gap-2 px-6 py-3 text-sm"><ArrowLeft className="h-4 w-4" /> Voltar para a Home</Link>
      </section>
    </Screen>
  );
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

type View = "home" | "questions" | "building" | "result" | "edit";

const LEVEL_MEDALS: Array<{ color: string; Icon: LucideIcon }> = [
  { color: "#E96A3A", Icon: Flame },
  { color: "#8DB7E8", Icon: ShieldCheck },
  { color: "#9A7BFF", Icon: Crown },
];

/** Sample shown to people who didn't buy the Desafio: same engine, fixed answers. */
const SAMPLE_ANSWERS: ChallengeAnswers = {
  pain: "money",
  goals: ["money", "body"],
  skillName: "",
  routine: "drops",
  wake: "7_to_8",
  sleep: "23_to_24",
  freeMinutes: 15,
  dropReason: "no_time",
};

// Pinned to the screen bottom; the bottom padding keeps the buttons above the fixed bottom nav.
const STICKY_ACTIONS = "sticky bottom-0 z-20 -mx-4 -mb-28 mt-5 border-t border-border bg-background px-4 pt-3 pb-[calc(84px+env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6";

function capitalize(text: string) {
  return text ? text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1) : text;
}

function LoadingCard() {
  return (
    <section className="gold-card mt-6 p-6 text-center" aria-busy="true">
      <span className="mx-auto block h-1.5 w-24 overflow-hidden rounded-full bg-secondary"><span className="block h-full w-1/2 animate-pulse rounded-full bg-primary" /></span>
      <p className="mt-4 text-sm text-muted-foreground">Carregando seu desafio…</p>
    </section>
  );
}

function UnlockLink({ className = "" }: { className?: string }) {
  return (
    <a href={CHALLENGE_UPGRADE_URL} className={`outdo-primary-button flex w-full items-center justify-center gap-2 px-4 py-3.5 text-sm ${className}`}>
      <LockKeyhole className="h-4 w-4" /> {CHALLENGE_PRICE_LABEL}
    </a>
  );
}

function Sheet({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  // Portal: the page lives inside <main className="z-10">, so an overlay there would sit under the bottom nav.
  return createPortal(
    <div className="nav-overlay-enter fixed inset-0 z-[80] flex items-end bg-background/88 px-3 pb-[max(14px,env(safe-area-inset-bottom))]" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-label={label} className="nav-sheet-enter no-scrollbar mx-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-[5px_22px_22px_22px] border border-primary/25 bg-card p-5 shadow-[0_18px_48px_rgba(0,0,0,0.38)]" onClick={(event) => event.stopPropagation()}>
        {children}
      </section>
    </div>,
    document.body,
  );
}

function HowItWorks({ locked, action, onClose }: { locked: boolean; action: { label: string; onClick: () => void } | null; onClose: () => void }) {
  return (
    <Sheet onClose={onClose} label="Como funciona">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="outdo-eyebrow">DESAFIO OUTDO</p>
          <h2 className="mt-2 font-display text-2xl font-extrabold">Como funciona</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Fechar" className="grid h-10 w-10 shrink-0 place-items-center rounded-[3px_12px_12px_12px] border border-border bg-secondary text-muted-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      <ol className="mt-4 space-y-2.5">
        {HOW_IT_WORKS.map((text, index) => (
          <li key={text} className="flex gap-3 rounded-[4px_14px_14px_14px] border border-border bg-background/55 p-3 text-xs leading-relaxed text-muted-foreground">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 font-mono text-[10px] font-bold text-primary">{index + 1}</span>
            <span className="pt-0.5">{text}</span>
          </li>
        ))}
      </ol>
      {locked ? <UnlockLink className="mt-5" /> : action ? (
        <button type="button" onClick={action.onClick} className="outdo-primary-button mt-5 w-full px-4 py-3.5 text-sm">{action.label}</button>
      ) : null}
    </Sheet>
  );
}

function LevelMedals({ medals }: { medals: ChallengeState["medals"] }) {
  return (
    <section className="card-surface mt-6 p-4">
      <div className="flex items-center justify-between"><div><p className="outdo-eyebrow">MEDALHAS</p><h2 className="mt-1 font-display text-lg font-extrabold">Níveis concluídos</h2></div><Medal className="h-5 w-5 text-primary" /></div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {CHALLENGE_LEVELS.map((item, index) => {
          const earned = medals.some((medal) => medal.level === item.name);
          const { color, Icon } = LEVEL_MEDALS[index]!;
          // Same diamond medal as Recompensas.
          return (
            <div key={item.name} className={`rounded-[4px_13px_13px_13px] border p-3 text-center ${earned ? "border-primary/25" : "border-border bg-background/45 opacity-75"}`}>
              <div className="relative mx-auto mt-1 grid h-11 w-11 rotate-45 place-items-center rounded-[14px] border" style={{ borderColor: earned ? color : "var(--color-border)", background: earned ? `linear-gradient(135deg, color-mix(in oklab, ${color} 24%, var(--color-card)), var(--color-card))` : "var(--color-secondary)", color: earned ? color : "var(--color-muted-foreground)" }}>
                {earned ? <Icon className="h-4 w-4 -rotate-45" /> : <LockKeyhole className="h-3.5 w-3.5 -rotate-45" />}
              </div>
              <p className="mt-3 truncate font-mono text-[8px] font-bold">{item.name}</p>
              <p className="mt-1 text-[9px] text-muted-foreground">{earned ? "Conquistada" : `${item.days} dias`}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function PlanHabitCard({ habit, plan, answers, finance, index }: { habit: ResolvedHabit; plan: ResolvedHabit[]; answers: ChallengeAnswers; finance: boolean; index: number }) {
  const anchors = dayAnchors(plan, answers);
  const why = habitWhy(habit, answers, finance);
  return (
    <article className="card-surface p-4">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-[3px_11px_11px_11px] border border-primary/20 bg-primary/[0.06] text-lg leading-none">{HABIT_EMOJI[habit.key]}</span>
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-sm font-bold leading-snug"><span className="sr-only">{index + 1}. </span>{habit.name}</h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="rounded-full border border-primary/25 bg-primary/[0.07] px-2 py-0.5 font-mono text-[9px] font-bold text-primary">{measureLabel(habit)}</span>
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Clock3 className="h-3 w-3 shrink-0" />{capitalize(momentText(habit, plan, anchors))}</span>
          </div>
          {why ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{why}</p> : null}
        </div>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Intro card (with "Como funciona")
// ---------------------------------------------------------------------------

function IntroCard({ locked, draftStep, onStart, onHow }: { locked: boolean; draftStep: number | null; onStart: () => void; onHow: () => void }) {
  return (
    <section className="gold-card mt-6 p-5 text-center min-[390px]:p-6">
      <span className="outdo-glyph-box mx-auto grid h-14 w-14 place-items-center text-primary"><Trophy className="h-6 w-6" /></span>
      <p className="outdo-eyebrow mt-4">{INTRO.eyebrow}</p>
      <h2 className="mx-auto mt-2 max-w-sm font-display text-2xl font-extrabold leading-tight">{INTRO.title}</h2>
      <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">{INTRO.body}</p>
      <div className="mt-5 grid grid-cols-3 gap-1.5">
        {CHALLENGE_LEVELS.map((level) => (
          <div key={level.name} className="rounded-[4px_12px_12px_12px] border border-border bg-background/55 px-1.5 py-2.5">
            <p className="font-mono text-[8px] font-bold text-primary min-[390px]:text-[9px]">{level.name}</p>
            <p className="mt-1 text-[10px] text-muted-foreground">{level.days} dias</p>
          </div>
        ))}
      </div>
      {locked ? (
        <>
          <UnlockLink className="mt-5" />
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{INTRO.lockedNote}</p>
        </>
      ) : (
        <>
          <button type="button" onClick={onStart} className="outdo-primary-button mt-5 w-full px-4 py-3.5 text-sm">{draftStep !== null ? INTRO.resume : INTRO.start}</button>
          {draftStep !== null ? <p className="mt-2 text-[11px] text-muted-foreground">Você parou na pergunta {draftStep + 1} de {QUESTION_COUNT}.</p> : null}
        </>
      )}
      <button type="button" onClick={onHow} className="mt-3 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-primary">
        <CircleHelp className="h-4 w-4" /> {INTRO.howItWorks}
      </button>
    </section>
  );
}

function SamplePlan() {
  const base = useMemo(() => createBaseItems(SAMPLE_ANSWERS), []);
  const plan = useMemo(() => resolvePlan({ answers: SAMPLE_ANSWERS, base, finance: false, levelIndex: 0, wakeDays: 0, sleepDays: 0 }), [base]);
  const anchors = dayAnchors(plan, SAMPLE_ANSWERS);
  return (
    <section className="mt-6" aria-label="Exemplo de plano">
      <p className="outdo-eyebrow">EXEMPLO DE PLANO</p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{SAMPLE_NOTE}</p>
      <div className="pointer-events-none mt-3 select-none" aria-hidden="true">
        <div className="card-surface p-4 text-xs leading-relaxed text-muted-foreground">{diagnosis(SAMPLE_ANSWERS, plan)}</div>
        <div className="mt-2 space-y-2">
          {plan.map((habit) => (
            <div key={habit.key} className="card-surface flex items-start gap-3 p-3.5">
              <span className="w-6 shrink-0 text-center text-lg leading-none">{HABIT_EMOJI[habit.key]}</span>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold leading-snug">{habit.name}</span>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">{measureLabel(habit)} · {capitalize(momentText(habit, plan, anchors))}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Questions (same screen, one at a time)
// ---------------------------------------------------------------------------

type SingleKey = "pain" | "routine" | "wake" | "sleep" | "freeMinutes" | "dropReason";
const STEP_KEYS: Array<SingleKey | "goals"> = ["pain", "goals", "routine", "wake", "sleep", "freeMinutes", "dropReason"];
const ADVANCE_DELAY = 220;

function OptionButton({ label, selected, onClick, disabled = false }: { label: string; selected: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[4px_15px_15px_15px] border px-4 py-3 text-left text-sm font-semibold transition-colors duration-150 disabled:opacity-40 ${selected ? "border-primary bg-primary/10 text-primary" : "border-border bg-background/55 text-foreground active:bg-primary/[0.06]"}`}
    >
      <span className="min-w-0 break-words">{label}</span>
      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
        {selected ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
      </span>
    </button>
  );
}

function Questions({ draft, onChange, onExit, onDone }: {
  draft: ChallengeDraft;
  onChange: (draft: ChallengeDraft) => void;
  onExit: () => void;
  onDone: (answers: ChallengeAnswers) => void;
}) {
  const step = Math.min(Math.max(draft.step, 0), QUESTION_COUNT - 1);
  const answers = draft.answers;
  const key = STEP_KEYS[step]!;
  const progress = ((step + 1) / QUESTION_COUNT) * 100;
  // Answers waiting to move on: a short pause so the tap is seen before the next question.
  const [pending, setPending] = useState<Partial<ChallengeAnswers> | null>(null);

  const goTo = (nextStep: number, nextAnswers: Partial<ChallengeAnswers>) => {
    if (nextStep >= QUESTION_COUNT) {
      if (isCompleteAnswers(nextAnswers)) onDone(nextAnswers);
      return;
    }
    onChange({ step: nextStep, answers: nextAnswers });
  };

  const advance = useEffectEvent((nextAnswers: Partial<ChallengeAnswers>) => goTo(step + 1, nextAnswers));

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => {
      setPending(null);
      advance(pending);
    }, ADVANCE_DELAY);
    return () => window.clearTimeout(timer);
  }, [pending]);

  const choose = (patch: Partial<ChallengeAnswers>) => {
    const nextAnswers = { ...answers, ...patch };
    onChange({ step, answers: nextAnswers });
    setPending(nextAnswers);
  };

  const back = () => {
    setPending(null);
    if (step === 0) onExit();
    else onChange({ step: step - 1, answers });
  };

  const goals = answers.goals ?? [];
  const skillName = answers.skillName ?? "";
  const goalsValid = goals.length > 0 && (!goals.includes("skill") || skillName.trim().length > 0);

  const toggleGoal = (goal: Goal) => {
    const next = goals.includes(goal) ? goals.filter((item) => item !== goal) : goals.length < 2 ? [...goals, goal] : goals;
    onChange({ step, answers: { ...answers, goals: next } });
  };

  const single = <T extends string | number>(options: QuestionOption<T>[], current: T | undefined, field: SingleKey) => (
    <div className="mt-5 grid gap-2">
      {options.map((option) => (
        <OptionButton key={String(option.value)} label={option.label} selected={current === option.value} onClick={() => choose({ [field]: option.value } as Partial<ChallengeAnswers>)} />
      ))}
    </div>
  );

  return (
    <section className="mt-6" aria-live="polite">
      <div className="flex items-center gap-3">
        <button type="button" onClick={back} aria-label={step === 0 ? "Sair das perguntas" : "Voltar para a pergunta anterior"} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground active:scale-95">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between font-mono text-[10px] font-bold text-muted-foreground"><span>PERGUNTA {step + 1} DE {QUESTION_COUNT}</span><span>{Math.round(progress)}%</span></div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${progress}%` }} /></div>
        </div>
      </div>

      <div key={step} className="gold-card animate-in fade-in slide-in-from-bottom-1 mt-4 p-4 duration-300 min-[390px]:p-5">
        <h2 className="font-display text-xl font-extrabold leading-snug min-[390px]:text-2xl">{QUESTIONS[key].title}</h2>

        {key === "pain" ? single(QUESTIONS.pain.options, answers.pain, "pain") : null}
        {key === "routine" ? single(QUESTIONS.routine.options, answers.routine, "routine") : null}
        {key === "wake" ? single(QUESTIONS.wake.options, answers.wake, "wake") : null}
        {key === "sleep" ? single(QUESTIONS.sleep.options, answers.sleep, "sleep") : null}
        {key === "freeMinutes" ? single(QUESTIONS.freeMinutes.options, answers.freeMinutes, "freeMinutes") : null}
        {key === "dropReason" ? single(QUESTIONS.dropReason.options, answers.dropReason, "dropReason") : null}

        {key === "goals" ? (
          <>
            <p className="mt-1.5 text-xs text-muted-foreground">{QUESTIONS.goals.hint}</p>
            <div className="mt-4 grid gap-2">
              {QUESTIONS.goals.options.map((option) => {
                const selected = goals.includes(option.value);
                return <OptionButton key={option.value} label={option.label} selected={selected} disabled={!selected && goals.length >= 2} onClick={() => toggleGoal(option.value)} />;
              })}
            </div>
            {goals.includes("skill") ? (
              <label className="mt-4 block">
                <span className="text-xs font-semibold text-muted-foreground">{QUESTIONS.goals.skillLabel}</span>
                <span className="relative mt-1.5 block">
                  <input
                    autoFocus
                    value={skillName}
                    maxLength={24}
                    autoCapitalize="none"
                    onChange={(event) => onChange({ step, answers: { ...answers, skillName: event.target.value.slice(0, 24) } })}
                    placeholder={QUESTIONS.goals.skillPlaceholder}
                    className="w-full rounded-xl border border-border bg-input px-4 py-3 pr-14 text-base outline-none focus:border-primary/60"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-muted-foreground">{skillName.length}/24</span>
                </span>
              </label>
            ) : null}
            <button type="button" disabled={!goalsValid} onClick={() => goTo(step + 1, answers)} className="outdo-primary-button mt-5 w-full px-4 py-3.5 text-sm disabled:opacity-40">Continuar</button>
            {!goalsValid ? <p className="mt-2 text-center text-[11px] text-muted-foreground">{goals.includes("skill") && goals.length ? "Escreva qual habilidade você quer praticar." : "Escolha pelo menos 1 opção."}</p> : null}
          </>
        ) : null}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// "Montando sua rotina"
// ---------------------------------------------------------------------------

const PHRASE_MS = 1800;

function Building({ phrases, onDone }: { phrases: string[]; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [filled, setFilled] = useState(false);
  const total = phrases.length * PHRASE_MS;

  useEffect(() => {
    // Two frames: the empty bar has to be painted once, or the width jumps straight to 100%.
    let second = 0;
    const start = window.requestAnimationFrame(() => { second = window.requestAnimationFrame(() => setFilled(true)); });
    const timers = phrases.map((_, i) => window.setTimeout(() => setIndex(i), i * PHRASE_MS));
    const done = window.setTimeout(onDone, total);
    return () => {
      window.cancelAnimationFrame(start);
      window.cancelAnimationFrame(second);
      timers.forEach((timer) => window.clearTimeout(timer));
      window.clearTimeout(done);
    };
  }, [onDone, phrases, total]);

  return (
    <section className="gold-card mt-6 flex min-h-[300px] flex-col justify-between p-5 min-[390px]:p-6" aria-live="polite">
      <div>
        <p className="outdo-eyebrow">MONTANDO SUA ROTINA</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-primary ease-linear" style={{ width: filled ? "100%" : "0%", transitionProperty: "width", transitionDuration: `${total}ms` }} />
        </div>
      </div>
      <p key={index} className="animate-in fade-in slide-in-from-bottom-2 py-8 font-display text-xl font-extrabold leading-snug duration-500 min-[390px]:text-2xl">{phrases[index]}</p>
      <p className="font-mono text-[10px] text-muted-foreground">{index + 1} de {phrases.length}</p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Result and edit
// ---------------------------------------------------------------------------

function Result({ answers, base, finance, canStart, onStart, onEdit }: {
  answers: ChallengeAnswers;
  base: PlanItem[];
  finance: boolean;
  canStart: boolean;
  onStart: () => void;
  onEdit: () => void;
}) {
  const plan = useMemo(() => resolvePlan({ answers, base, finance, levelIndex: 0, wakeDays: 0, sleepDays: 0 }), [answers, base, finance]);
  const preview = useMemo(() => levelPreview(answers, base, finance), [answers, base, finance]);
  const note = dropReasonNote(answers);

  return (
    <section className="mt-6">
      <div className="gold-card p-5">
        <p className="outdo-eyebrow">SEU DESAFIO DE 7 DIAS</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold">Warm Up</h2>
        <p className="mt-3 text-sm leading-relaxed">{diagnosis(answers, plan)}</p>
      </div>

      <div className="mt-4 space-y-2">
        {plan.map((habit, index) => <PlanHabitCard key={habit.key} habit={habit} plan={plan} answers={answers} finance={finance} index={index} />)}
      </div>

      {note ? (
        <div className="mt-4 rounded-[4px_15px_15px_15px] border border-primary/20 bg-primary/[0.05] p-4">
          <p className="flex items-center gap-2 text-sm font-bold">{answers.dropReason === "self_pressure" ? <ShieldCheck className="h-4 w-4 text-primary" /> : <Sparkles className="h-4 w-4 text-primary" />}{note.title}</p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{note.body}</p>
        </div>
      ) : null}

      <div className="card-surface mt-4 p-4">
        <p className="outdo-eyebrow">PRÓXIMOS NÍVEIS</p>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground"><span className="font-bold text-foreground">Lock In. </span>{preview.lockIn.replace(/^No Lock In \(21 dias\), /, "Por 21 dias, ")}</p>
        <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground"><span className="font-bold text-foreground">Monk Mode. </span>{preview.monkMode.replace(/^No Monk Mode \(30 dias\), /, "Por 30 dias, ")}</p>
      </div>

      <div className={STICKY_ACTIONS}>
        <button type="button" disabled={!canStart} onClick={onStart} className="outdo-primary-button w-full px-4 py-3.5 text-sm disabled:opacity-40">Começar e adicionar aos meus hábitos</button>
        <button type="button" onClick={onEdit} className="mt-2 w-full rounded-xl border border-border bg-secondary px-4 py-3 text-xs font-bold">Editar antes de começar</button>
      </div>
    </section>
  );
}

type EditRow = { item: PlanItem; name: string; minutes: number };

function EditPlan({ answers, base, finance, onCancel, onSave }: {
  answers: ChallengeAnswers;
  base: PlanItem[];
  finance: boolean;
  onCancel: () => void;
  onSave: (base: PlanItem[]) => void;
}) {
  const initialPlan = useMemo(() => resolvePlan({ answers, base, finance, levelIndex: 0, wakeDays: 0, sleepDays: 0 }), [answers, base, finance]);
  const [rows, setRows] = useState<EditRow[]>(() => base.map((item, index) => ({ item, name: initialPlan[index]!.name, minutes: initialPlan[index]!.minutes })));

  const autoName = (row: EditRow) => habitName({ key: row.item.key, minutes: row.minutes }, answers, finance);
  const timed = (row: EditRow) => row.minutes > 0;
  const total = rows.reduce((sum, row) => sum + row.minutes, 0);
  const overTime = total > answers.freeMinutes;
  const emptyName = rows.some((row) => !row.name.trim());

  const update = (index: number, patch: Partial<EditRow>) => setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const swap = (index: number, key: HabitKey) => {
    const option = SWAP_OPTIONS.find((item) => item.key === key);
    if (!option) return;
    const minutes = option.baseMinutes === null ? 0 : resolvePlan({ answers, base: [{ key, source: "fill", baseMinutes: option.baseMinutes }], finance, levelIndex: 0, wakeDays: 0, sleepDays: 0 })[0]!.minutes;
    const item: PlanItem = { key, source: "fill", baseMinutes: option.baseMinutes };
    update(index, { item, minutes, name: habitName({ key, minutes }, answers, finance) });
  };

  const save = () => {
    if (overTime || emptyName || !rows.length) return;
    onSave(rows.map((row) => {
      const { customName: _name, customMinutes: _minutes, ...item } = row.item;
      const name = row.name.trim();
      return {
        ...item,
        ...(name !== autoName(row) ? { customName: name } : {}),
        ...(timed(row) ? { customMinutes: row.minutes } : {}),
      };
    }));
  };

  const usedKeys = rows.map((row) => row.item.key);

  return (
    <section className="mt-6">
      <div className="gold-card p-5">
        <p className="outdo-eyebrow">WARM UP / EDIÇÃO</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold">Editar antes de começar</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Mude nomes e metas, troque ou remova hábitos. A água é fixa em todos os níveis.</p>
      </div>

      <div className="mt-4 space-y-2">
        {rows.map((row, index) => (
          <article key={`${row.item.key}-${index}`} className="card-surface p-4">
            <div className="flex items-start gap-2">
              <label className="min-w-0 flex-1">
                <span className="sr-only">Nome do hábito</span>
                <textarea value={row.name} maxLength={48} rows={row.name.length > 30 ? 2 : 1} onChange={(event) => update(index, { name: event.target.value.replace(/\s*\n\s*/g, " ") })} className="block w-full resize-none rounded-xl border border-border bg-input px-3 py-2.5 text-sm font-semibold leading-snug outline-none focus:border-primary/60" />
              </label>
              <button type="button" disabled={rows.length <= 1} onClick={() => setRows((current) => current.filter((_, i) => i !== index))} aria-label={`Remover ${row.name}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              {timed(row) ? (
                <div className="flex items-center gap-2" role="group" aria-label="Meta em minutos">
                  <button type="button" disabled={row.minutes <= 5} onClick={() => update(index, { minutes: row.minutes - 5, name: row.name === autoName(row) ? habitName({ key: row.item.key, minutes: row.minutes - 5 }, answers, finance) : row.name })} aria-label="Diminuir 5 minutos" className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-secondary disabled:opacity-30"><Minus className="h-3.5 w-3.5" /></button>
                  <span className="min-w-[56px] text-center font-mono text-sm font-bold">{row.minutes} min</span>
                  <button type="button" disabled={row.minutes >= 120} onClick={() => update(index, { minutes: row.minutes + 5, name: row.name === autoName(row) ? habitName({ key: row.item.key, minutes: row.minutes + 5 }, answers, finance) : row.name })} aria-label="Aumentar 5 minutos" className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-secondary disabled:opacity-30"><Plus className="h-3.5 w-3.5" /></button>
                </div>
              ) : (
                <span className="rounded-full border border-primary/25 bg-primary/[0.07] px-2 py-1 font-mono text-[10px] font-bold text-primary">feito/não feito</span>
              )}
              {row.item.key !== "sleep" && row.item.key !== "skill" ? (
                <label className="min-w-[150px] flex-1 sm:max-w-[240px]">
                  <span className="sr-only">Trocar por outro hábito</span>
                  <select value={row.item.key} onChange={(event) => swap(index, event.target.value as HabitKey)} className="w-full rounded-xl border border-border bg-input px-3 py-2.5 text-xs text-foreground outline-none focus:border-primary/60">
                    {SWAP_OPTIONS.filter((option) => option.key === row.item.key || !usedKeys.some((key) => key === option.key || (["walk", "workout"].includes(key) && ["walk", "workout"].includes(option.key)))).map((option) => (
                      <option key={option.key} value={option.key}>{option.key === row.item.key ? "Trocar por outro hábito" : habitName({ key: option.key, minutes: option.baseMinutes ?? 5 }, answers, finance)}</option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          </article>
        ))}

        <article className="card-surface flex items-center gap-3 p-4 opacity-80">
          <span aria-hidden="true" className="text-lg leading-none">{HABIT_EMOJI.water}</span>
          <span className="min-w-0 flex-1 text-sm font-semibold">Beber 3L de água</span>
          <span className="rounded-full border border-border bg-secondary px-2 py-1 font-mono text-[10px] font-bold text-muted-foreground">FIXO</span>
        </article>
      </div>

      <div className={STICKY_ACTIONS}>
        <p className={`mb-2 text-center text-xs ${overTime ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
          {overTime ? `Passou do seu tempo livre: ${total} de ${answers.freeMinutes} min. Diminua alguma meta.` : `Total: ${total} de ${answers.freeMinutes} min por dia.`}
        </p>
        {emptyName ? <p className="mb-2 text-center text-xs font-semibold text-destructive">Dê um nome para cada hábito.</p> : null}
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button type="button" onClick={onCancel} className="rounded-xl border border-border bg-secondary px-4 py-3 text-xs font-bold">Cancelar</button>
          <button type="button" disabled={overTime || emptyName} onClick={save} className="outdo-primary-button px-4 py-3 text-sm disabled:opacity-40">Salvar alterações</button>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Challenge in progress
// ---------------------------------------------------------------------------

function ActiveChallenge({ state, habits, log, finance, onToggle, onDismissMessage, onAbandon, onRedo }: {
  state: ChallengeState;
  habits: StoredHabit[];
  log: Record<string, string[]>;
  finance: boolean;
  onToggle: (habitId: string) => void;
  onDismissMessage: () => void;
  onAbandon: () => void;
  onRedo: () => void;
}) {
  const level = CHALLENGE_LEVELS[state.levelIndex]!;
  const plan = resolvePlan(stateContext(state));
  const anchors = dayAnchors(plan, state.answers);
  const done = log[todayKey()] ?? [];
  const rows = plan
    .map((habit) => ({ habit, stored: habits.find((item) => item.id === state.links[habit.key]) }))
    .filter((row): row is { habit: ResolvedHabit; stored: StoredHabit } => Boolean(row.stored));
  const completed = rows.filter((row) => done.includes(row.stored.id)).length;
  const dayComplete = rows.length > 0 && completed === rows.length;
  const levelProgress = Math.min(100, Math.round(((state.day - 1 + (rows.length ? completed / rows.length : 0)) / level.days) * 100));

  return (
    <>
      {state.message ? (
        <div className="mt-5 flex items-start gap-3 rounded-[4px_15px_15px_15px] border border-primary/20 bg-primary/[0.06] p-4">
          <p className="min-w-0 flex-1 text-xs leading-relaxed">{state.message}</p>
          <button type="button" onClick={onDismissMessage} aria-label="Fechar aviso" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
        </div>
      ) : null}

      <section className="gold-card mt-5 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><p className="outdo-eyebrow">NÍVEL ATUAL</p><h2 className="mt-1 font-display text-3xl font-extrabold">{level.name}</h2></div>
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[4px_17px_17px_17px] border border-primary/30 bg-primary/10 text-primary"><Trophy className="h-6 w-6" /></span>
        </div>
        <div className="mt-5 flex items-end justify-between gap-3">
          <div><p className="font-display text-2xl font-extrabold">Dia {state.day} de {level.days}</p><p className="mt-1 text-[11px] text-muted-foreground">{completed} de {rows.length} hábitos marcados hoje</p></div>
          <span className="font-mono text-xs font-bold text-primary">{levelProgress}%</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${levelProgress}%` }} /></div>
        <div className="mt-4 flex items-center gap-3 border-t border-primary/15 pt-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[3px_11px_11px_11px] border border-primary/25 bg-primary/10 text-primary"><ShieldCheck className="h-4 w-4" /></span>
          <div className="min-w-0">
            <p className="text-sm font-bold">{state.shields === 1 ? "1 escudo" : `${state.shields} escudos`}</p>
            <p className="text-[11px] leading-relaxed text-muted-foreground">Faltam {7 - state.shieldProgress} {7 - state.shieldProgress === 1 ? "dia completo" : "dias completos"} para ganhar {state.shields === 0 ? "o primeiro" : "o próximo"}.</p>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <div className="flex items-center justify-between"><div><p className="outdo-eyebrow">HOJE</p><h2 className="mt-1 font-display text-xl font-extrabold">Feche o dia do desafio</h2></div><span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 font-mono text-[10px] font-bold text-primary">{completed}/{rows.length}</span></div>
        <div className="mt-3 space-y-2">
          {rows.map(({ habit, stored }) => {
            const checked = done.includes(stored.id);
            const subtitle = habitSubtitle(habit, plan, anchors);
            return (
              <div key={stored.id} className={`card-surface flex items-center gap-3 p-3.5 ${checked ? "border-primary/30 bg-primary/[0.045]" : ""}`}>
                <button type="button" onClick={() => onToggle(stored.id)} aria-label={`${checked ? "Desmarcar" : "Marcar"} ${stored.name}`} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span aria-hidden="true" className="w-6 shrink-0 text-center text-lg leading-none">{stored.emoji ?? HABIT_EMOJI[habit.key]}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block break-words text-sm font-semibold leading-snug ${checked ? "text-muted-foreground line-through" : ""}`}>{stored.name}</span>
                    {subtitle ? <span className="mt-0.5 block text-[10px] text-muted-foreground">{subtitle}</span> : null}
                  </span>
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border ${checked ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{checked ? <Check className="h-4 w-4" strokeWidth={3} /> : null}</span>
                </button>
              </div>
            );
          })}
        </div>
        {rows.some((row) => row.habit.key === "money") && finance ? (
          <Link to="/financas" preload="intent" className="mt-2 inline-flex min-h-10 items-center text-xs font-semibold text-primary">Abrir Finanças para registrar os gastos</Link>
        ) : null}
        {dayComplete ? <div className="mt-3 rounded-[4px_14px_14px_14px] border border-success/25 bg-success/[0.07] p-3 text-center text-xs font-bold text-success">{dayClosedText(state.day, state.levelIndex)}</div> : null}
      </section>

      <LevelMedals medals={state.medals} />

      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={onRedo} className="flex items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-4 py-3 text-xs font-bold"><RefreshCw className="h-4 w-4" /> Refazer perguntas</button>
        <button type="button" onClick={onAbandon} className="rounded-xl border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-xs font-bold text-destructive">Abandonar desafio</button>
      </div>
    </>
  );
}

function Confirmation({ mode, onCancel, onConfirm }: { mode: "abandon" | "redo"; onCancel: () => void; onConfirm: () => void }) {
  return createPortal(
    <div className="nav-overlay-enter fixed inset-0 z-[90] grid place-items-center bg-background/90 p-4" onClick={onCancel}>
      <section role="dialog" aria-modal="true" className="nav-sheet-enter card-surface w-full max-w-sm p-5" onClick={(event) => event.stopPropagation()}>
        <p className="outdo-eyebrow">CONFIRMAÇÃO</p>
        <h3 className="mt-2 font-display text-xl font-extrabold">{mode === "abandon" ? "Abandonar este desafio?" : "Refazer as perguntas?"}</h3>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {mode === "abandon"
            ? "Os hábitos continuam na sua Home, sem a etiqueta DESAFIO. O histórico e as medalhas ficam salvos."
            : "O desafio atual continua valendo até você começar o novo. O histórico e as medalhas ficam salvos."}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2"><button type="button" onClick={onCancel} className="rounded-xl border border-border bg-secondary py-3 text-xs font-bold">Cancelar</button><button type="button" onClick={onConfirm} className="outdo-primary-button py-3 text-xs">{mode === "abandon" ? "Abandonar" : "Refazer"}</button></div>
      </section>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

function Desafio() {
  const access = useAccessState();
  const locked = access.ready && !access.challenge;
  const unlocked = access.ready && access.challenge;
  const finance = access.finance_ai;

  const [stored, setStored, stateLoaded] = useStored<StoredChallenge | null>("challengeState", null);
  const [draft, setDraft, draftLoaded] = useStored<ChallengeDraft | null>("challengeDraft", null);
  const [habits, setHabits, habitsLoaded] = useStored<StoredHabit[]>("habits", DEFAULT_HABITS);
  const [log, setLog, logLoaded] = useStored<Record<string, string[]>>("habitLog", {});

  const [viewChoice, setView] = useState<View | null>(null);
  const [answers, setAnswers] = useState<ChallengeAnswers | null>(null);
  const [base, setBase] = useState<PlanItem[]>([]);
  const [showHow, setShowHow] = useState(false);
  const [confirmMode, setConfirmMode] = useState<"abandon" | "redo" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const active = isCurrentChallenge(stored) && stored.status === "active" ? stored : null;
  const completed = isCurrentChallenge(stored) && stored.status === "completed" ? stored : null;

  // Revalidate the purchase every time the tab opens (a purchase may have just been approved).
  useEffect(() => { void getAccessState(); }, []);

  // Closed the app in the middle of the questions: continue where it stopped.
  const view: View = viewChoice ?? (unlocked && draft && !active ? "questions" : "home");

  useEffect(() => {
    if (!unlocked || !active || !habitsLoaded || !logLoaded) return;
    const synced = syncChallengeState(active, habits, log);
    if (JSON.stringify(synced.state) !== JSON.stringify(active)) setStored(synced.state);
    if (synced.changed) setHabits(synced.habits);
  }, [active, habits, habitsLoaded, log, logLoaded, setHabits, setStored, unlocked]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [view]);

  const phrases = useMemo(() => {
    if (!answers) return [];
    return buildingPhrases(answers, resolvePlan({ answers, base, finance, levelIndex: 0, wakeDays: 0, sleepDays: 0 }));
  }, [answers, base, finance]);

  const showResult = useMemo(() => () => setView("result"), []);

  const beginQuestions = (fromCurrent: boolean) => {
    if (!unlocked) return;
    if (!draft || fromCurrent) setDraft({ step: 0, answers: fromCurrent && active ? { ...active.answers } : {} });
    setView("questions");
  };

  const finishQuestions = (finalAnswers: ChallengeAnswers) => {
    const cleaned: ChallengeAnswers = { ...finalAnswers, skillName: finalAnswers.goals.includes("skill") ? finalAnswers.skillName.trim() : "" };
    setAnswers(cleaned);
    setBase(createBaseItems(cleaned));
    setView("building");
  };

  const start = () => {
    if (!unlocked || !answers || !habitsLoaded) return;
    const state = createChallengeState({ answers, base, finance, previous: stored });
    const cleanHabits = isCurrentChallenge(stored) ? detachChallenge(habits, stored.id) : detachAllChallengeTags(habits);
    const applied = applyChallengePlan(cleanHabits, state);
    setHabits(applied.habits);
    setStored({ ...state, links: applied.links });
    setDraft(null);
    setAnswers(null);
    setView("home");
    setNotice(typeof navigator !== "undefined" && navigator.onLine === false
      ? "Sem internet agora. Seu desafio ficou salvo neste aparelho e vai para a sua conta quando a conexão voltar."
      : null);
  };

  const abandon = () => {
    if (!active) return;
    setHabits(detachChallenge(habits, active.id));
    const { message: _message, ...rest } = active;
    setStored({
      ...rest,
      status: "abandoned",
      history: [...active.history, { id: crypto.randomUUID(), type: "abandoned", level: CHALLENGE_LEVELS[active.levelIndex]!.name, date: todayKey(), note: "Desafio abandonado." }],
    });
    setConfirmMode(null);
  };

  const toggle = (habitId: string) => {
    const today = todayKey();
    setLog((current) => {
      const doneToday = current[today] ?? [];
      return { ...current, [today]: doneToday.includes(habitId) ? doneToday.filter((id) => id !== habitId) : [...doneToday, habitId] };
    });
  };

  const dismissMessage = () => {
    if (!active) return;
    const { message: _message, ...rest } = active;
    setStored(rest);
  };

  const loading = !access.ready || (unlocked && (!stateLoaded || !draftLoaded));
  const howAction = locked || active ? null : { label: draft ? INTRO.resume : INTRO.start, onClick: () => { setShowHow(false); beginQuestions(false); } };

  return (
    <Screen>
      <ScreenHeader
        eyebrow="OUTDO / CHALLENGE"
        title="Desafio Outdo"
        subtitle="Um desafio montado pra sua rotina, que começa leve e sobe de nível até o Monk Mode."
        action={<span className={`grid h-11 w-11 place-items-center rounded-[3px_13px_13px_13px] border ${locked ? "border-border bg-secondary text-muted-foreground" : "border-primary/30 bg-primary/10 text-primary"}`}>{locked ? <LockKeyhole className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}</span>}
      />

      {notice ? <div role="status" className="mt-5 rounded-[4px_15px_15px_15px] border border-primary/20 bg-primary/[0.06] p-4 text-xs leading-relaxed">{notice}</div> : null}

      {loading ? <LoadingCard /> : null}

      {!loading && locked ? (
        <>
          <IntroCard locked draftStep={null} onStart={() => undefined} onHow={() => setShowHow(true)} />
          <SamplePlan />
        </>
      ) : null}

      {!loading && unlocked && view === "home" && active ? (
        <ActiveChallenge state={active} habits={habits} log={log} finance={finance} onToggle={toggle} onDismissMessage={dismissMessage} onAbandon={() => setConfirmMode("abandon")} onRedo={() => setConfirmMode("redo")} />
      ) : null}

      {!loading && unlocked && view === "home" && !active ? (
        <>
          {completed ? (
            <div className="mt-6 rounded-[4px_15px_15px_15px] border border-success/25 bg-success/[0.07] p-4 text-sm leading-relaxed">
              <p className="font-bold text-success">Você terminou o Monk Mode.</p>
              <p className="mt-1 text-xs text-muted-foreground">As 3 medalhas estão salvas. Quando quiser, monte um desafio novo.</p>
            </div>
          ) : null}
          <IntroCard locked={false} draftStep={draft ? Math.min(draft.step, QUESTION_COUNT - 1) : null} onStart={() => beginQuestions(false)} onHow={() => setShowHow(true)} />
          {completed ? <LevelMedals medals={completed.medals} /> : null}
        </>
      ) : null}

      {!loading && unlocked && view === "questions" && draft ? (
        <Questions draft={draft} onChange={setDraft} onExit={() => setView("home")} onDone={finishQuestions} />
      ) : null}

      {!loading && unlocked && view === "building" && answers ? <Building phrases={phrases} onDone={showResult} /> : null}

      {!loading && unlocked && view === "result" && answers ? (
        <Result answers={answers} base={base} finance={finance} canStart={habitsLoaded} onStart={start} onEdit={() => setView("edit")} />
      ) : null}

      {!loading && unlocked && view === "edit" && answers ? (
        <EditPlan answers={answers} base={base} finance={finance} onCancel={() => setView("result")} onSave={(next) => { setBase(next); setView("result"); }} />
      ) : null}

      {showHow ? <HowItWorks locked={locked} action={howAction} onClose={() => setShowHow(false)} /> : null}
      {confirmMode ? (
        <Confirmation
          mode={confirmMode}
          onCancel={() => setConfirmMode(null)}
          onConfirm={() => {
            if (confirmMode === "abandon") abandon();
            else { setConfirmMode(null); beginQuestions(true); }
          }}
        />
      ) : null}
    </Screen>
  );
}
