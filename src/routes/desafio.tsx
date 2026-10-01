import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  Crown,
  Flame,
  LockKeyhole,
  Medal,
  Pencil,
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
  PRIORITY_OPTIONS,
  applyChallengePlans,
  buildChallengePlans,
  capitalizeFirst,
  createBlueprint,
  createChallengeState,
  detachChallenge,
  normalizeChallengeName,
  syncChallengeState,
  type ChallengeAnswers,
  type ChallengePlan,
  type ChallengePriority,
  type ChallengeState,
  type ChallengeTemplate,
  type PriorityMeasure,
  type PriorityRank,
  type StoredHabit,
} from "@/lib/challenge";
import { CHALLENGE_UPGRADE_URL } from "@/lib/external-links";
import { todayKey, useStored } from "@/lib/store";
import { CHALLENGE_IN_MAINTENANCE } from "@/lib/challenge-maintenance";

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
  return CHALLENGE_IN_MAINTENANCE ? <ChallengeMaintenance /> : <Desafio />;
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

type View = "overview" | "questions" | "review";
type CustomForm = { name: string; detail: string; measure: PriorityMeasure; rank: PriorityRank };

const DEFAULT_ANSWERS: ChallengeAnswers = {
  wakeCurrent: "07:30",
  wakeGoal: "06:30",
  sleepCurrent: "00:00",
  sleepGoal: "23:00",
  primary: [],
  secondary: [],
  freeMinutes: 60,
};

const LEVEL_MEDALS: Array<{ color: string; Icon: LucideIcon }> = [
  { color: "#E96A3A", Icon: Flame },
  { color: "#8DB7E8", Icon: ShieldCheck },
  { color: "#9A7BFF", Icon: Crown },
];

function sameState(left: ChallengeState, right: ChallengeState) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function levelTone(index: number) {
  if (index === 0) return "Comece leve. Feche sete dias.";
  if (index === 1) return "Proteja o ritmo por vinte e um dias.";
  return "Trinta dias sem negociar com o automático.";
}

function HowItWorks({ locked, onClose, onStart }: { locked: boolean; onClose: () => void; onStart: () => void }) {
  return (
    <div className="nav-overlay-enter fixed inset-0 z-[80] flex items-end bg-background/88 px-3 pb-[max(14px,env(safe-area-inset-bottom))]" onClick={onClose}>
      <section className="nav-sheet-enter no-scrollbar mx-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-[5px_22px_22px_22px] border border-primary/25 bg-card p-5 shadow-[0_18px_48px_rgba(0,0,0,0.38)]" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="outdo-eyebrow">DESAFIO / REGRAS</p>
            <h2 className="mt-2 font-display text-2xl font-extrabold">O que é o Desafio Outdo?</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="grid h-10 w-10 shrink-0 place-items-center rounded-[3px_12px_12px_12px] border border-border bg-secondary text-muted-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Você responde 5 perguntas rápidas sobre seus horários, suas prioridades e seu tempo livre. A partir disso, o Outdo monta um desafio com a sua cara, não uma lista genérica.</p>
        <ul className="mt-4 space-y-3">
          {[
            "3 níveis: WARM UP (7 dias), LOCK IN (21 dias) e MONK MODE (30 dias)",
            "As metas sobem um pouco a cada dia. Você começa leve e evolui sem perceber",
            "Falhou um dia? O nível recomeça. Completou? Ganha a medalha e libera o próximo",
            "Tudo é editável: você ajusta nomes, tempos e hábitos quando quiser",
          ].map((text) => (
            <li key={text} className="flex gap-3 rounded-[4px_14px_14px_14px] border border-border bg-background/55 p-3 text-xs leading-relaxed text-muted-foreground">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{text}</span>
            </li>
          ))}
        </ul>

        {locked ? (
          <a href={CHALLENGE_UPGRADE_URL} target="_blank" rel="noreferrer" className="outdo-primary-button mt-5 flex w-full items-center justify-center gap-2 px-4 py-3.5 text-sm">
            <LockKeyhole className="h-4 w-4" /> Desbloquear por R$ 9,90
          </a>
        ) : (
          <button type="button" onClick={onStart} className="outdo-primary-button mt-5 w-full px-4 py-3.5 text-sm">Começar meu desafio</button>
        )}
      </section>
    </div>
  );
}

function PriorityPicker({ rank, selected, blocked, onToggle, onOther }: {
  rank: PriorityRank;
  selected: ChallengePriority[];
  blocked: ChallengePriority[];
  onToggle: (priority: ChallengePriority) => void;
  onOther: () => void;
}) {
  const blockedKinds = new Set(blocked.map((item) => item.kind));
  return (
    <div className="grid grid-cols-2 gap-2">
      {PRIORITY_OPTIONS.map((option) => {
        const active = selected.some((item) => item.kind === option.kind);
        const unavailable = blockedKinds.has(option.kind);
        const priority: ChallengePriority = {
          id: `${rank}-${option.kind}`,
          kind: option.kind,
          name: option.name,
          measure: option.measure,
          rank,
        };
        return (
          <button
            key={option.kind}
            type="button"
            disabled={unavailable || (!active && selected.length >= 2)}
            onClick={() => onToggle(priority)}
            className={`min-h-[88px] rounded-[4px_15px_15px_15px] border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${active ? "border-primary bg-primary/10" : "border-border bg-background/55"}`}
          >
            <span className={`text-sm font-bold ${active ? "text-primary" : "text-foreground"}`}>{option.name}</span>
            <span className="mt-1 block text-[10px] leading-snug text-muted-foreground">{option.example}</span>
          </button>
        );
      })}

      <button
        type="button"
        disabled={selected.length >= 2}
        onClick={onOther}
        className="min-h-[88px] rounded-[4px_15px_15px_15px] border border-dashed border-primary/30 bg-primary/[0.035] p-3 text-left disabled:cursor-not-allowed disabled:opacity-35"
      >
        <span className="flex items-center gap-2 text-sm font-bold"><Plus className="h-4 w-4 text-primary" /> Outro</span>
        <span className="mt-1 block text-[10px] leading-snug text-muted-foreground">Crie um hábito do seu jeito</span>
      </button>

      {selected.filter((item) => item.kind === "other").map((item) => (
        <button key={item.id} type="button" onClick={() => onToggle(item)} className="col-span-2 rounded-[4px_15px_15px_15px] border border-primary bg-primary/10 p-3 text-left">
          <span className="flex items-center justify-between gap-3 text-sm font-bold text-primary"><span className="truncate">{item.name}</span><X className="h-4 w-4" /></span>
          {item.detail ? <span className="mt-1 block truncate text-[10px] text-muted-foreground">{item.detail}</span> : null}
        </button>
      ))}
    </div>
  );
}

function CustomPrioritySheet({ form, onChange, onCancel, onSave }: {
  form: CustomForm;
  onChange: (form: CustomForm) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <div className="nav-overlay-enter fixed inset-0 z-[90] flex items-end bg-background/90 px-3 pb-[max(14px,env(safe-area-inset-bottom))]" onClick={onCancel}>
      <section className="nav-sheet-enter mx-auto w-full max-w-lg rounded-[5px_22px_22px_22px] border border-primary/25 bg-card p-5" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <div><p className="outdo-eyebrow">HÁBITO PERSONALIZADO</p><h3 className="mt-1 font-display text-xl font-extrabold">Dê um nome ao hábito</h3></div>
          <button type="button" onClick={onCancel} aria-label="Fechar" className="grid h-9 w-9 place-items-center rounded-xl border border-border bg-secondary"><X className="h-4 w-4" /></button>
        </div>

        <label className="mt-4 block text-[10px] font-bold text-muted-foreground">Nome do hábito</label>
        <div className="relative mt-1">
          <input
            autoFocus
            value={form.name}
            maxLength={24}
            onChange={(event) => onChange({ ...form, name: capitalizeFirst(event.target.value) })}
            placeholder="Ex: Guitarra, Concurso, Violão"
            className="w-full rounded-xl border border-border bg-input px-4 py-3 pr-14 text-sm outline-none focus:border-primary/60"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[9px] text-muted-foreground">{form.name.length}/24</span>
        </div>
        <p className="mt-1 text-[9px] leading-relaxed text-muted-foreground">Use 1 a 3 palavras. É assim que vai aparecer nos seus hábitos.</p>

        <label className="mt-4 block text-[10px] font-bold text-muted-foreground">Detalhe (opcional)</label>
        <div className="relative mt-1">
          <input value={form.detail} maxLength={40} onChange={(event) => onChange({ ...form, detail: event.target.value.slice(0, 40) })} placeholder="Ex: Praticar acordes básicos" className="w-full rounded-xl border border-border bg-input px-4 py-3 pr-14 text-sm outline-none focus:border-primary/60" />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[9px] text-muted-foreground">{form.detail.length}/40</span>
        </div>

        <p className="mt-4 text-[10px] font-bold text-muted-foreground">Como você quer medir isso?</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["time", "done"] as const).map((measure) => (
            <button key={measure} type="button" onClick={() => onChange({ ...form, measure })} className={`rounded-xl border py-3 text-xs font-bold ${form.measure === measure ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}>
              {measure === "time" ? "Por tempo" : "Feito / não feito"}
            </button>
          ))}
        </div>

        <button type="button" disabled={!form.name.trim()} onClick={onSave} className="outdo-primary-button mt-5 w-full py-3.5 text-sm disabled:opacity-35">Adicionar prioridade</button>
      </section>
    </div>
  );
}

function Questions({ initial, onCancel, onReview }: { initial: ChallengeAnswers | null; onCancel: () => void; onReview: (answers: ChallengeAnswers) => void }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<ChallengeAnswers>(initial ?? DEFAULT_ANSWERS);
  const [custom, setCustom] = useState<CustomForm | null>(null);
  const progress = ((step + 1) / 5) * 100;

  const togglePriority = (priority: ChallengePriority) => {
    const key = priority.rank === "primary" ? "primary" : "secondary";
    const other = priority.rank === "primary" ? "secondary" : "primary";
    // Built-in kinds match by kind; each custom "Outro" is its own item.
    const sameItem = (item: ChallengePriority) => priority.kind === "other"
      ? item.kind === "other" && (item.id === priority.id || normalizeChallengeName(item.name) === normalizeChallengeName(priority.name))
      : item.kind === priority.kind;
    setAnswers((current) => {
      const list = current[key];
      const active = list.some(sameItem);
      if (active) return { ...current, [key]: list.filter((item) => !sameItem(item)) };
      if (list.length >= 2) return current;
      // A priority can't be both primary and secondary.
      return { ...current, [key]: [...list, priority], [other]: current[other].filter((item) => !sameItem(item)) };
    });
  };

  const canContinue = step < 2 || (step === 2 ? answers.primary.length === 2 : step === 3 ? answers.secondary.length === 2 : true);
  const finish = () => onReview(answers);

  return (
    <>
      <section className="mx-auto mt-5 max-w-lg">
        <div className="flex items-center justify-between text-[9px] font-bold text-muted-foreground"><span>PERGUNTA {step + 1} DE 5</span><span>{Math.round(progress)}%</span></div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${progress}%` }} /></div>

        <div className="gold-card mt-5 p-4 min-[390px]:p-5">
          {step === 0 ? (
            <>
              <p className="outdo-eyebrow">SEU RITMO / MANHÃ</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold">Seu horário de acordar</h2>
              <div className="mt-5 grid gap-3">
                <label className="text-xs font-semibold text-muted-foreground">Que horas você acorda hoje?<input type="time" value={answers.wakeCurrent} onChange={(event) => setAnswers({ ...answers, wakeCurrent: event.target.value })} className="mt-1 w-full rounded-xl border border-border bg-input px-3 py-3 text-base font-bold text-foreground outline-none focus:border-primary/60" /></label>
                <label className="text-xs font-semibold text-muted-foreground">Que horas você quer acordar?<input type="time" value={answers.wakeGoal} onChange={(event) => setAnswers({ ...answers, wakeGoal: event.target.value })} className="mt-1 w-full rounded-xl border border-border bg-input px-3 py-3 text-base font-bold text-foreground outline-none focus:border-primary/60" /></label>
              </div>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <p className="outdo-eyebrow">SEU RITMO / NOITE</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold">Seu horário de dormir</h2>
              <div className="mt-5 grid gap-3">
                <label className="text-xs font-semibold text-muted-foreground">Que horas você dorme hoje?<input type="time" value={answers.sleepCurrent} onChange={(event) => setAnswers({ ...answers, sleepCurrent: event.target.value })} className="mt-1 w-full rounded-xl border border-border bg-input px-3 py-3 text-base font-bold text-foreground outline-none focus:border-primary/60" /></label>
                <label className="text-xs font-semibold text-muted-foreground">Que horas você quer dormir?<input type="time" value={answers.sleepGoal} onChange={(event) => setAnswers({ ...answers, sleepGoal: event.target.value })} className="mt-1 w-full rounded-xl border border-border bg-input px-3 py-3 text-base font-bold text-foreground outline-none focus:border-primary/60" /></label>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <p className="outdo-eyebrow">PRIORIDADES / PRINCIPAIS</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold">Suas 2 prioridades principais</h2>
              <p className="mt-2 text-xs text-muted-foreground">Escolha exatamente duas. Elas recebem as metas mais fortes.</p>
              <div className="mt-4"><PriorityPicker rank="primary" selected={answers.primary} blocked={[]} onToggle={togglePriority} onOther={() => setCustom({ name: "", detail: "", measure: "time", rank: "primary" })} /></div>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <p className="outdo-eyebrow">PRIORIDADES / SECUNDÁRIAS</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold">Suas 2 prioridades secundárias</h2>
              <p className="mt-2 text-xs text-muted-foreground">Elas complementam o desafio sem repetir as principais.</p>
              <div className="mt-4"><PriorityPicker rank="secondary" selected={answers.secondary} blocked={answers.primary} onToggle={togglePriority} onOther={() => setCustom({ name: "", detail: "", measure: "time", rank: "secondary" })} /></div>
            </>
          ) : null}

          {step === 4 ? (
            <>
              <p className="outdo-eyebrow">TEMPO / LIMITE REAL</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold">Quanto tempo livre você tem por dia?</h2>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">O Outdo limita a soma das metas para o desafio caber na sua rotina.</p>
              <div className="mt-5 grid gap-2">
                {([30, 60, 120] as const).map((minutes) => (
                  <button key={minutes} type="button" onClick={() => setAnswers({ ...answers, freeMinutes: minutes })} className={`flex items-center justify-between rounded-[4px_15px_15px_15px] border p-4 text-left ${answers.freeMinutes === minutes ? "border-primary bg-primary/10" : "border-border bg-background/55"}`}>
                    <span className="font-display text-lg font-extrabold">{minutes === 30 ? "30 min" : minutes === 60 ? "1h" : "2h ou mais"}</span>
                    {answers.freeMinutes === minutes ? <Check className="h-5 w-5 text-primary" /> : <Clock3 className="h-5 w-5 text-muted-foreground" />}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
          <button type="button" onClick={() => step === 0 ? onCancel() : setStep((value) => value - 1)} className="grid h-12 w-12 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground"><ArrowLeft className="h-4 w-4" /></button>
          <button type="button" disabled={!canContinue} onClick={() => step === 4 ? finish() : setStep((value) => value + 1)} className="outdo-primary-button h-12 px-4 text-sm disabled:opacity-35">{step === 4 ? "Montar meu desafio" : "Continuar"}</button>
        </div>
      </section>

      {custom ? (
        <CustomPrioritySheet
          form={custom}
          onChange={setCustom}
          onCancel={() => setCustom(null)}
          onSave={() => {
            const priority: ChallengePriority = {
              id: `other-${custom.rank}-${Date.now()}`,
              kind: "other",
              name: capitalizeFirst(custom.name.trim()),
              measure: custom.measure,
              rank: custom.rank,
              ...(custom.detail.trim() ? { detail: custom.detail.trim() } : {}),
            };
            const name = normalizeChallengeName(priority.name);
            const duplicate = [...answers.primary, ...answers.secondary].some((item) => normalizeChallengeName(item.name) === name);
            if (!duplicate) togglePriority(priority);
            setCustom(null);
          }}
        />
      ) : null}
    </>
  );
}

function Review({ answers, initialBlueprint, onBack, onStart }: {
  answers: ChallengeAnswers;
  initialBlueprint: ChallengeTemplate[];
  onBack: () => void;
  onStart: (blueprint: ChallengeTemplate[]) => void;
}) {
  const [blueprint, setBlueprint] = useState(initialBlueprint);
  const previewState = useMemo(() => ({ answers, blueprint, levelIndex: 0 as const, day: 1 }), [answers, blueprint]);
  const plans = buildChallengePlans(previewState);
  const selectedKinds = new Set(blueprint.filter((item) => item.slotId !== "water").map((item) => item.kind));

  const updateTemplate = (slotId: string, updater: (template: ChallengeTemplate) => ChallengeTemplate) => {
    setBlueprint((current) => current.map((template) => template.slotId === slotId ? updater(template) : template));
  };

  return (
    <section className="mx-auto mt-5 max-w-lg">
      <div className="gold-card p-5">
        <p className="outdo-eyebrow">REVISÃO / WARM UP</p>
        <h2 className="mt-2 font-display text-2xl font-extrabold">Seu desafio</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Ajuste antes de começar. As metas continuam subindo aos poucos durante o nível.</p>
      </div>

      <div className="mt-4 space-y-2">
        {plans.map((plan, index) => {
          const template = blueprint.find((item) => item.slotId === plan.slotId);
          if (!template) return null;
          const fixed = template.slotId === "water";
          return (
            <article key={template.slotId} className="card-surface p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[3px_11px_11px_11px] border border-primary/20 bg-primary/8 font-mono text-[10px] font-bold text-primary">{String(index + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1">
                  <input value={template.name} maxLength={24} onChange={(event) => updateTemplate(template.slotId, (item) => ({ ...item, name: capitalizeFirst(event.target.value) }))} className="w-full bg-transparent text-sm font-bold outline-none focus:text-primary" />
                  {template.measure === "time" ? (
                    <label className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">Meta inicial<input type="number" min="1" max="180" value={template.startOverrideMinutes ?? plan.minutes} onChange={(event) => updateTemplate(template.slotId, (item) => ({ ...item, startOverrideMinutes: Math.max(1, Number(event.target.value) || 1) }))} className="w-20 rounded-lg border border-border bg-input px-2 py-1.5 text-xs font-bold text-foreground outline-none focus:border-primary/60" /> min</label>
                  ) : plan.detail ? (
                    <p className="mt-2 truncate text-[10px] text-muted-foreground">{plan.detail}</p>
                  ) : null}
                </div>
                {fixed ? <span className="rounded-full border border-primary/20 bg-primary/5 px-2 py-1 font-mono text-[8px] font-bold text-primary">FIXO</span> : (
                  <button type="button" onClick={() => setBlueprint((current) => current.filter((item) => item.slotId !== template.slotId))} aria-label={`Remover ${template.name}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                )}
              </div>

              {!fixed ? (
                <label className="mt-3 block text-[9px] text-muted-foreground">Trocar por
                  <select
                    value={template.kind}
                    onChange={(event) => {
                      const option = PRIORITY_OPTIONS.find((item) => item.kind === event.target.value);
                      if (!option) return;
                      updateTemplate(template.slotId, (item) => {
                        const { startOverrideMinutes: _start, targetOverride: _target, ...rest } = item;
                        return { ...rest, id: `${item.rank}-${option.kind}`, kind: option.kind, name: option.name, measure: option.measure };
                      });
                    }}
                    className="mt-1 w-full rounded-xl border border-border bg-input px-3 py-2.5 text-xs text-foreground outline-none focus:border-primary/60"
                  >
                    {PRIORITY_OPTIONS.map((option) => <option key={option.kind} value={option.kind} disabled={selectedKinds.has(option.kind) && option.kind !== template.kind}>{option.name}</option>)}
                    {template.kind === "other" ? <option value="other">{template.name}</option> : null}
                  </select>
                </label>
              ) : null}
            </article>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
        <button type="button" onClick={onBack} className="grid h-12 w-12 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground"><ArrowLeft className="h-4 w-4" /></button>
        <button type="button" disabled={blueprint.length < 2} onClick={() => onStart(blueprint)} className="outdo-primary-button h-12 px-4 text-sm disabled:opacity-35">Começar WARM UP</button>
      </div>
    </section>
  );
}

function LockedPreview() {
  return (
    <>
      <div className="mt-5 rounded-[4px_16px_16px_16px] border border-primary/20 bg-primary/[0.05] p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[3px_11px_11px_11px] bg-primary/10 text-primary"><LockKeyhole className="h-4 w-4" /></span>
          <div><p className="text-sm font-bold">Explore o desafio antes de liberar</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Você pode ver toda a estrutura. As perguntas e os hábitos são liberados depois da compra.</p></div>
        </div>
      </div>

      <div className="pointer-events-none select-none opacity-75" aria-hidden="true">
        <section className="gold-card mt-5 p-5">
          <div className="flex items-center justify-between gap-3"><div><p className="outdo-eyebrow">NÍVEL 01</p><h2 className="mt-1 font-display text-2xl font-extrabold">WARM UP</h2></div><span className="grid h-12 w-12 place-items-center rounded-[4px_15px_15px_15px] border border-primary/25 bg-primary/10 text-primary"><Trophy className="h-5 w-5" /></span></div>
          <p className="mt-3 text-xs text-muted-foreground">7 dias · 5 hábitos ajustados à sua rotina.</p>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full w-[18%] rounded-full bg-primary" /></div>
        </section>
        <div className="mt-3 space-y-2">
          {["Sua prioridade principal · hoje 10 min", "Sua segunda prioridade · hoje 15 min", "Beber 3L de água"].map((item, index) => (
            <div key={item} className="card-surface flex items-center gap-3 p-4"><span className="grid h-8 w-8 place-items-center rounded-lg border border-border font-mono text-[9px] text-muted-foreground">0{index + 1}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold">{item}</span><div className="h-6 w-6 rounded-lg border border-border" /></div>
          ))}
        </div>
      </div>

      <a href={CHALLENGE_UPGRADE_URL} target="_blank" rel="noreferrer" className="outdo-primary-button mt-5 flex w-full items-center justify-center gap-2 px-4 py-3.5 text-sm"><LockKeyhole className="h-4 w-4" /> Desbloquear por R$ 9,90</a>
    </>
  );
}

function ActiveChallenge({ state, habits, log, onToggle, onAbandon, onRedo }: {
  state: ChallengeState;
  habits: StoredHabit[];
  log: Record<string, string[]>;
  onToggle: (habitId: string) => void;
  onAbandon: () => void;
  onRedo: () => void;
}) {
  const level = CHALLENGE_LEVELS[state.levelIndex]!;
  const plans = buildChallengePlans(state);
  const done = log[todayKey()] ?? [];
  const linked = plans.map((plan) => ({ plan, habit: habits.find((habit) => habit.id === state.links[plan.slotId]) })).filter((item): item is { plan: ChallengePlan; habit: StoredHabit } => Boolean(item.habit));
  const completed = linked.filter((item) => done.includes(item.habit.id)).length;
  const dayProgress = linked.length ? Math.round((completed / linked.length) * 100) : 0;
  const levelProgress = Math.min(100, Math.round(((state.day - 1 + dayProgress / 100) / level.days) * 100));

  return (
    <>
      {state.message ? <div className="mt-5 rounded-[4px_15px_15px_15px] border border-primary/20 bg-primary/[0.06] p-4 text-xs leading-relaxed text-muted-foreground">{state.message}</div> : null}
      <section className="gold-card mt-5 p-5">
        <div className="flex items-start justify-between gap-3">
          <div><p className="outdo-eyebrow">NÍVEL ATUAL</p><h2 className="mt-1 font-display text-3xl font-extrabold">{level.name}</h2><p className="mt-2 text-xs text-muted-foreground">{levelTone(state.levelIndex)}</p></div>
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[4px_17px_17px_17px] border border-primary/30 bg-primary/10 text-primary"><Trophy className="h-6 w-6" /></span>
        </div>
        <div className="mt-5 flex items-end justify-between gap-3"><div><p className="font-display text-2xl font-extrabold">Dia {state.day} de {level.days}</p><p className="mt-1 text-[10px] text-muted-foreground">{completed}/{linked.length} hábitos concluídos hoje</p></div><span className="font-mono text-xs font-bold text-primary">{levelProgress}%</span></div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${levelProgress}%` }} /></div>
      </section>

      <section className="mt-6">
        <div className="flex items-center justify-between"><div><p className="outdo-eyebrow">HOJE</p><h2 className="mt-1 font-display text-xl font-extrabold">Feche o desafio</h2></div><span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[10px] font-bold text-primary">{completed}/{linked.length}</span></div>
        <div className="mt-3 space-y-2">
          {linked.map(({ plan, habit }, index) => {
            const checked = done.includes(habit.id);
            return (
              <button key={habit.id} type="button" onClick={() => onToggle(habit.id)} className={`card-surface flex w-full items-center gap-3 p-3.5 text-left ${checked ? "border-primary/30 bg-primary/[0.045]" : ""}`}>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border font-mono text-[9px] text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1"><span className={`block truncate text-sm font-semibold ${checked ? "text-muted-foreground line-through" : ""}`}>{habit.name}</span>{plan.target || plan.detail ? <span className="mt-0.5 block truncate text-[9px] text-muted-foreground">{[plan.target ? `hoje ${plan.target}` : "", plan.detail ?? ""].filter(Boolean).join(" · ")}</span> : null}</span>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border ${checked ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{checked ? <Check className="h-4 w-4" strokeWidth={3} /> : null}</span>
              </button>
            );
          })}
        </div>
        {dayProgress === 100 ? <div className="mt-3 rounded-[4px_14px_14px_14px] border border-success/25 bg-success/[0.07] p-3 text-center text-xs font-bold text-success">Dia fechado. O nível continua amanhã.</div> : null}
      </section>

      <section className="card-surface mt-6 p-4">
        <div className="flex items-center justify-between"><div><p className="outdo-eyebrow">MEDALHAS</p><h2 className="mt-1 font-display text-lg font-extrabold">Níveis concluídos</h2></div><Medal className="h-5 w-5 text-primary" /></div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {CHALLENGE_LEVELS.map((item, index) => {
            const earned = state.medals.some((medal) => medal.level === item.name);
            const { color, Icon } = LEVEL_MEDALS[index]!;
            // Same diamond medal as Recompensas.
            return (
              <div key={item.name} className={`rounded-[4px_13px_13px_13px] border p-3 text-center ${earned ? "border-primary/25" : "border-border bg-background/45 opacity-75"}`}>
                <div className="relative mx-auto mt-1 grid h-11 w-11 rotate-45 place-items-center rounded-[14px] border" style={{ borderColor: earned ? color : "var(--color-border)", background: earned ? `linear-gradient(135deg, color-mix(in oklab, ${color} 24%, var(--color-card)), var(--color-card))` : "var(--color-secondary)", color: earned ? color : "var(--color-muted-foreground)" }}>
                  {earned ? <Icon className="h-4 w-4 -rotate-45" /> : <LockKeyhole className="h-3.5 w-3.5 -rotate-45" />}
                </div>
                <p className="mt-3 truncate font-mono text-[8px] font-bold">{item.name}</p>
                <p className="mt-1 text-[8px] text-muted-foreground">{earned ? "Liberada" : `${item.days}D`}</p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={onRedo} className="flex items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-4 py-3 text-xs font-bold"><RefreshCw className="h-4 w-4" /> Refazer perguntas</button>
        <button type="button" onClick={onAbandon} className="rounded-xl border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-xs font-bold text-destructive">Abandonar desafio</button>
      </div>
    </>
  );
}

function Confirmation({ mode, onCancel, onConfirm }: { mode: "abandon" | "redo"; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-background/90 p-4" onClick={onCancel}>
      <section className="card-surface w-full max-w-sm p-5" onClick={(event) => event.stopPropagation()}>
        <p className="outdo-eyebrow">CONFIRMAÇÃO</p>
        <h3 className="mt-2 font-display text-xl font-extrabold">{mode === "abandon" ? "Abandonar este desafio?" : "Montar um novo desafio?"}</h3>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{mode === "abandon" ? "Seu histórico e suas medalhas permanecem salvos. Os hábitos continuam na Home, mas perdem a etiqueta Desafio." : "O desafio atual continua até você começar o novo. Histórico e medalhas permanecem salvos."}</p>
        <div className="mt-5 grid grid-cols-2 gap-2"><button type="button" onClick={onCancel} className="rounded-xl border border-border bg-secondary py-3 text-xs font-bold">Cancelar</button><button type="button" onClick={onConfirm} className="outdo-primary-button py-3 text-xs">Confirmar</button></div>
      </section>
    </div>
  );
}

function Desafio() {
  const access = useAccessState();
  const locked = access.ready && !access.challenge;
  const unlocked = access.ready && access.challenge;
  const [view, setView] = useState<View>("overview");
  const [showInfo, setShowInfo] = useState(false);
  const [confirmMode, setConfirmMode] = useState<"abandon" | "redo" | null>(null);
  const [reviewAnswers, setReviewAnswers] = useState<ChallengeAnswers | null>(null);
  const [reviewBlueprint, setReviewBlueprint] = useState<ChallengeTemplate[]>([]);
  const [savedAnswers, setSavedAnswers, answersLoaded] = useStored<ChallengeAnswers | null>("challengeAnswers", null);
  const [state, setState, stateLoaded] = useStored<ChallengeState | null>("challengeState", null);
  const [habits, setHabits, habitsLoaded] = useStored<StoredHabit[]>("habits", []);
  const [log, setLog, logLoaded] = useStored<Record<string, string[]>>("habitLog", {});

  useEffect(() => { void getAccessState(); }, []);

  useEffect(() => {
    if (!stateLoaded || !habitsLoaded || !logLoaded || !state || state.status !== "active") return;
    const synced = syncChallengeState(state, habits, log);
    if (!sameState(state, synced.state)) setState(synced.state);
    if (synced.changed) setHabits(synced.habits);
  }, [habits, habitsLoaded, log, logLoaded, setHabits, setState, state, stateLoaded]);

  const beginQuestions = () => {
    if (!unlocked) return;
    setReviewAnswers(null);
    setReviewBlueprint([]);
    setView("questions");
  };

  const review = (answers: ChallengeAnswers) => {
    setReviewAnswers(answers);
    setReviewBlueprint(createBlueprint(answers));
    setView("review");
  };

  const start = (blueprint: ChallengeTemplate[]) => {
    if (!unlocked || !reviewAnswers || !habitsLoaded) return;
    const created = createChallengeState(reviewAnswers, blueprint);
    // "Refazer perguntas" keeps the current challenge running until the new one starts.
    const replacing = state?.status === "active" ? state : null;
    const previousHistory = replacing
      ? [...replacing.history, { id: crypto.randomUUID(), type: "abandoned" as const, level: CHALLENGE_LEVELS[replacing.levelIndex]!.name, date: todayKey(), note: "Desafio refeito com novas respostas." }]
      : state?.history ?? [];
    const nextState: ChallengeState = state
      ? {
          ...created,
          medals: [...state.medals],
          history: [...previousHistory, ...created.history],
        }
      : created;
    const baseHabits = replacing ? detachChallenge(habits, replacing.id) : habits;
    const applied = applyChallengePlans(baseHabits, nextState);
    setSavedAnswers(reviewAnswers);
    setHabits(applied.habits);
    setState({ ...nextState, links: applied.links });
    setView("overview");
  };

  const confirm = (mode: "abandon" | "redo") => {
    setConfirmMode(null);
    if (mode === "redo") beginQuestions();
    else archiveCurrent();
  };

  const archiveCurrent = () => {
    if (!state) return;
    const level = CHALLENGE_LEVELS[state.levelIndex]!.name;
    setHabits(detachChallenge(habits, state.id));
    const { message: _message, ...archived } = state;
    setState({
      ...archived,
      status: "abandoned",
      history: [...state.history, { id: crypto.randomUUID(), type: "abandoned", level, date: todayKey(), note: "Desafio abandonado." }],
    });
  };

  const toggle = (habitId: string) => {
    const today = todayKey();
    setLog((current) => {
      const done = current[today] ?? [];
      return { ...current, [today]: done.includes(habitId) ? done.filter((id) => id !== habitId) : [...done, habitId] };
    });
  };

  const active = state?.status === "active" ? state : null;
  const complete = state?.status === "completed" ? state : null;

  return (
    <Screen>
      <ScreenHeader
        eyebrow="OUTDO / CHALLENGE"
        title="Desafio Outdo"
        subtitle="Um desafio montado pra sua rotina, que começa leve e sobe de nível até o Monk Mode."
        action={<span className={`grid h-11 w-11 place-items-center rounded-[3px_13px_13px_13px] border ${locked ? "border-border bg-secondary text-muted-foreground" : "border-primary/30 bg-primary/10 text-primary"}`}>{locked ? <LockKeyhole className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}</span>}
      />
      <button type="button" onClick={() => setShowInfo(true)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary"><CircleHelp className="h-3.5 w-3.5" /> Como funciona?</button>

      {locked ? <LockedPreview /> : null}

      {!locked && view === "overview" && active ? (
        <ActiveChallenge state={active} habits={habits} log={log} onToggle={toggle} onAbandon={() => setConfirmMode("abandon")} onRedo={() => setConfirmMode("redo")} />
      ) : null}

      {!locked && view === "overview" && !active ? (
        <section className="gold-card mt-5 p-5 text-center">
          <span className="outdo-glyph-box mx-auto grid h-14 w-14 place-items-center text-primary"><Trophy className="h-6 w-6" /></span>
          <p className="outdo-eyebrow mt-4">{complete ? "DESAFIO CONCLUÍDO" : "PRONTO PARA COMEÇAR"}</p>
          <h2 className="mt-2 font-display text-2xl font-extrabold">{complete ? "Você chegou ao Monk Mode." : "Sua rotina vira um plano."}</h2>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-muted-foreground">{complete ? "As medalhas e o histórico continuam salvos. Quando quiser, monte um novo desafio." : "Responda cinco perguntas. O Outdo ajusta os hábitos, o tempo e a dificuldade."}</p>
          <button type="button" onClick={beginQuestions} disabled={!unlocked || !answersLoaded || !stateLoaded || !habitsLoaded} className="outdo-primary-button mt-5 w-full py-3.5 text-sm disabled:opacity-35">{savedAnswers || state ? "Refazer perguntas" : "Começar meu desafio"}</button>
        </section>
      ) : null}

      {!locked && view === "questions" ? <Questions initial={savedAnswers} onCancel={() => setView("overview")} onReview={review} /> : null}
      {!locked && view === "review" && reviewAnswers ? <Review answers={reviewAnswers} initialBlueprint={reviewBlueprint} onBack={() => setView("questions")} onStart={start} /> : null}

      {showInfo ? <HowItWorks locked={locked} onClose={() => setShowInfo(false)} onStart={() => { setShowInfo(false); beginQuestions(); }} /> : null}
      {confirmMode ? <Confirmation mode={confirmMode} onCancel={() => setConfirmMode(null)} onConfirm={() => confirm(confirmMode)} /> : null}
    </Screen>
  );
}
