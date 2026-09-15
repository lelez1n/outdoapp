import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  Dumbbell,
  ImageUp,
  LoaderCircle,
  Maximize2,
  Plus,
  RotateCcw,
  TimerReset,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import { DietTab } from "@/components/DietTab";
import { Screen, ScreenHeader, Segmented } from "@/components/Screen";
import { WEEKDAYS, uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/treinos")({
  head: () => ({
    meta: [
      { title: "Treinos e Dieta — Outdo" },
      { name: "description", content: "Treinos com séries, máquinas, descanso e acompanhamento de dieta." },
    ],
  }),
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as { action?: string; image?: string };
          if (body.action !== "analyze-meal") return Response.json({ error: "Ação inválida." }, { status: 400 });
          if (!body.image?.startsWith("data:image/")) return Response.json({ error: "Imagem inválida." }, { status: 400 });
          if (body.image.length > 5_500_000) return Response.json({ error: "Imagem muito grande. Envie uma foto menor." }, { status: 413 });

          const env = (globalThis as typeof globalThis & {
            process?: { env?: Record<string, string | undefined> };
          }).process?.env;
          const apiKey = env?.["OPENAI_API_KEY"];
          if (!apiKey) {
            return Response.json(
              { error: "A análise por foto ainda não está conectada no servidor." },
              { status: 503 },
            );
          }

          const model = env?.["OPENAI_MEAL_MODEL"] || "gpt-5.6-terra";
          const response = await fetch("https://api.openai.com/v1/responses", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model,
              reasoning: { effort: "medium" },
              input: [
                {
                  role: "user",
                  content: [
                    {
                      type: "input_text",
                      text:
                        "Analise esta foto como um estimador visual de refeição. Rejeite a imagem somente quando a comida realmente não puder ser identificada. Se os alimentos principais estiverem visíveis, marque usable=true e faça a melhor estimativa prática possível. Identifique os alimentos e preparo provável, estime porções cozidas em gramas usando área do prato, espessura, volume aparente e tamanho típico do prato como referências, estime proteína, carboidratos e gordura e confira coerência calórica usando aproximadamente 4 kcal/g para proteína, 4 kcal/g para carboidratos e 9 kcal/g para gordura. Evite erros grosseiros principalmente em carnes, ovos, laticínios e outras fontes claras de proteína. Se houver dúvida de 20 a 30 gramas na porção, use o ponto médio e reduza confidence em vez de pedir outra foto. Considere óleo, molhos e fritura quando visualmente plausíveis. O nome e quality_reason devem ser curtos e naturais em português.",
                    },
                    { type: "input_image", image_url: body.image, detail: "high" },
                  ],
                },
              ],
              text: {
                format: {
                  type: "json_schema",
                  name: "meal_macro_estimate",
                  strict: true,
                  schema: {
                    type: "object",
                    additionalProperties: false,
                    properties: {
                      usable: { type: "boolean" },
                      quality_reason: { type: "string" },
                      name: { type: "string" },
                      calories: { type: "number" },
                      protein: { type: "number" },
                      carbs: { type: "number" },
                      fat: { type: "number" },
                      confidence: { type: "number", minimum: 0, maximum: 1 },
                      foods: {
                        type: "array",
                        items: {
                          type: "object",
                          additionalProperties: false,
                          properties: {
                            name: { type: "string" },
                            grams: { type: "number" },
                          },
                          required: ["name", "grams"],
                        },
                      },
                    },
                    required: [
                      "usable",
                      "quality_reason",
                      "name",
                      "calories",
                      "protein",
                      "carbs",
                      "fat",
                      "confidence",
                      "foods",
                    ],
                  },
                },
              },
            }),
          });

          if (!response.ok) {
            console.error("Meal analysis API error", response.status, await response.text());
            return Response.json({ error: "Não foi possível analisar a foto agora." }, { status: 502 });
          }

          const payload = (await response.json()) as any;
          const outputText =
            payload.output_text ??
            payload.output?.flatMap((item: any) => item.content ?? []).find((item: any) => item.type === "output_text")?.text;
          if (!outputText) return Response.json({ error: "A análise voltou sem resultado." }, { status: 502 });

          const analysis = JSON.parse(outputText);
          return Response.json(analysis, {
            headers: { "Cache-Control": "no-store" },
          });
        } catch (error) {
          console.error("Meal analysis failed", error);
          return Response.json({ error: "Não foi possível analisar essa foto." }, { status: 500 });
        }
      },
    },
  },
  component: Treinos,
});

type SetKind = "aquecimento" | "trabalho" | "falha";
type WorkoutSet = { id: string; kind: SetKind; load: string; reps: string; done: boolean };
type Exercise = { id: string; name: string; photo?: string; restSeconds: number; sets: WorkoutSet[] };
type Workout = { id: string; name: string; exercises: Exercise[] };
type Meal = { id: string; day: number; name: string; protein: number; carbs: number; fat: number };
type RestState = { exerciseId: string; exerciseName: string; total: number; remaining: number } | null;
type MealAnalysis = {
  usable: boolean;
  quality_reason: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  confidence: number;
  foods: { name: string; grams: number }[];
};
type AnalysisErrorKind = "" | "photo" | "system";

const EXERCISE_EXAMPLES = ["Supino inclinado", "Supino reto", "Puxada alta", "Agachamento livre", "Elevação lateral"];
const LEGACY_SEED_EXERCISES = ["Supino inclinado", "Agachamento livre", "Puxada alta", "Mesa flexora", "Elevação lateral"];

function emptyWorkouts(): Workout[] {
  return ["A", "B", "C", "D", "E"].map((letter) => ({ id: `t${letter}`, name: `Treino ${letter}`, exercises: [] }));
}

const DEFAULT_WORKOUTS = emptyWorkouts();
const SET_LABELS: Record<SetKind, string> = { aquecimento: "Aquecimento", trabalho: "Trabalho", falha: "Falha" };

function newExercise(name: string, restSeconds = 90): Exercise {
  return {
    id: uid(),
    name,
    restSeconds,
    sets: [
      { id: uid(), kind: "aquecimento", load: "", reps: "12", done: false },
      { id: uid(), kind: "trabalho", load: "", reps: "8", done: false },
      { id: uid(), kind: "trabalho", load: "", reps: "8", done: false },
    ],
  };
}

function Treinos() {
  const [tab, setTab] = useState<"treino" | "dieta">("treino");
  return (
    <Screen>
      <ScreenHeader eyebrow="BODY / TRAINING" title="Treino" />
      <div className="mt-5">
        <Segmented value={tab} onChange={setTab} options={[{ value: "treino", label: "Treinos" }, { value: "dieta", label: "Dieta" }]} />
      </div>
      {tab === "treino" ? <TreinoTab /> : <DietTab />}
    </Screen>
  );
}

function TreinoTab() {
  const [workouts, setWorkouts] = useStored<Workout[]>("workoutsV2", DEFAULT_WORKOUTS);
  const [selected, setSelected] = useState(workouts[0]?.id ?? "tA");
  const [exerciseName, setExerciseName] = useState("");
  const [rest, setRest] = useState<RestState>(null);
  const [photoOpen, setPhotoOpen] = useState<string | null>(null);

  useEffect(() => {
    const previousDemoData =
      workouts.length === 5 &&
      workouts.every((workout, index) =>
        workout.name === `Treino ${String.fromCharCode(65 + index)}` &&
        workout.exercises.length === 1 &&
        workout.exercises[0]?.name === LEGACY_SEED_EXERCISES[index] &&
        workout.exercises[0]?.sets.every((set) => !set.load && !set.done),
      );
    if (previousDemoData) setWorkouts(emptyWorkouts());
  }, []);

  const workoutIndex = Math.max(0, workouts.findIndex((item) => item.id === selected));
  const workout = workouts[workoutIndex] ?? workouts[0];
  const example = EXERCISE_EXAMPLES[workoutIndex % EXERCISE_EXAMPLES.length] ?? "Supino inclinado";

  useEffect(() => {
    if (!rest || rest.remaining <= 0) return;
    const id = window.setInterval(() => setRest((current) => current ? { ...current, remaining: Math.max(0, current.remaining - 1) } : null), 1000);
    return () => window.clearInterval(id);
  }, [rest?.remaining]);

  const updateWorkout = (updater: (workout: Workout) => Workout) =>
    setWorkouts((prev) => prev.map((item) => item.id === selected ? updater(item) : item));

  const updateExercise = (exerciseId: string, updater: (exercise: Exercise) => Exercise) =>
    updateWorkout((current) => ({
      ...current,
      exercises: current.exercises.map((exercise) => exercise.id === exerciseId ? updater(exercise) : exercise),
    }));

  const addExercise = () => {
    if (!exerciseName.trim() || !workout) return;
    updateWorkout((current) => ({ ...current, exercises: [...current.exercises, newExercise(exerciseName.trim())] }));
    setExerciseName("");
  };

  const finishSet = (exercise: Exercise, setId: string) => {
    let shouldStartRest = false;
    updateExercise(exercise.id, (current) => ({
      ...current,
      sets: current.sets.map((set) => {
        if (set.id !== setId) return set;
        const nextDone = !set.done;
        if (nextDone) shouldStartRest = true;
        return { ...set, done: nextDone };
      }),
    }));
    if (shouldStartRest) {
      setRest({ exerciseId: exercise.id, exerciseName: exercise.name, total: exercise.restSeconds, remaining: exercise.restSeconds });
    }
  };

  return (
    <>
      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1">
        {workouts.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelected(item.id)}
            className={`shrink-0 rounded-xl border px-4 py-3 text-left transition-all duration-100 ${selected === item.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"}`}
          >
            <span className="text-[9px]">{item.exercises.length} exercícios</span>
            <p className="mt-1 text-sm font-bold">{item.name}</p>
          </button>
        ))}
      </div>

      <section className="gold-card mt-4 p-4">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold text-muted-foreground">Nome do treino</p>
            <input
              value={workout?.name ?? ""}
              onChange={(event) => updateWorkout((current) => ({ ...current, name: event.target.value }))}
              aria-label="Nome do treino"
              className="mt-1 w-full bg-transparent font-display text-xl font-extrabold outline-none focus:text-primary"
            />
          </div>
          <span className="text-[10px] text-muted-foreground">{workout?.exercises.length ?? 0} exercícios</span>
        </div>
        <div className="mt-4 flex gap-2">
          <input
            value={exerciseName}
            onChange={(event) => setExerciseName(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addExercise(); } }}
            placeholder={`Ex: ${example}`}
            className="min-w-0 flex-1 rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/60"
          />
          <button type="button" onClick={addExercise} className="outdo-primary-button grid h-12 w-12 place-items-center rounded-xl" aria-label="Adicionar exercício">
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </section>

      <div className="mt-4 space-y-3">
        {workout?.exercises.length ? workout.exercises.map((exercise, index) => (
          <ExerciseCard
            key={exercise.id}
            exercise={exercise}
            index={index}
            onUpdate={(updater) => updateExercise(exercise.id, updater)}
            onRemove={() => updateWorkout((current) => ({ ...current, exercises: current.exercises.filter((item) => item.id !== exercise.id) }))}
            onFinishSet={(setId) => finishSet(exercise, setId)}
            onOpenPhoto={() => exercise.photo && setPhotoOpen(exercise.photo)}
          />
        )) : (
          <div className="card-surface px-5 py-12 text-center">
            <Dumbbell className="mx-auto h-5 w-5 text-primary" />
            <p className="mt-3 text-sm font-bold">Esse treino está vazio.</p>
            <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">Adicione o primeiro exercício.</p>
          </div>
        )}
      </div>

      {rest ? (
        <div className={`fixed inset-x-3 bottom-[92px] z-[55] mx-auto max-w-xl overflow-hidden rounded-2xl border p-3 shadow-[0_14px_40px_rgba(0,0,0,0.28)] ${rest.remaining === 0 ? "border-primary bg-primary text-primary-foreground" : "border-primary/30 bg-card"}`}>
          <div className="flex items-center gap-3">
            <div className={`grid h-10 w-10 place-items-center rounded-xl ${rest.remaining === 0 ? "bg-black/10" : "bg-primary/10 text-primary"}`}><TimerReset className="h-4 w-4" /></div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] opacity-65">Descanso · {rest.exerciseName}</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold tabular-nums">{formatRest(rest.remaining)}</p>
            </div>
            <button type="button" onClick={() => setRest(null)} className="grid h-9 w-9 place-items-center rounded-xl bg-black/10" aria-label="Fechar descanso"><X className="h-4 w-4" /></button>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-black/10">
            <div className="h-full bg-current transition-[width] duration-1000" style={{ width: `${rest.total ? ((rest.total - rest.remaining) / rest.total) * 100 : 100}%` }} />
          </div>
        </div>
      ) : null}

      {photoOpen ? (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/90 p-4" onClick={() => setPhotoOpen(null)}>
          <button type="button" className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-white" onClick={() => setPhotoOpen(null)}><X className="h-5 w-5" /></button>
          <img src={photoOpen} alt="Máquina do exercício" className="max-h-[82vh] max-w-full rounded-2xl object-contain" />
        </div>
      ) : null}
    </>
  );
}

function ExerciseCard({ exercise, index, onUpdate, onRemove, onFinishSet, onOpenPhoto }: {
  exercise: Exercise;
  index: number;
  onUpdate: (updater: (exercise: Exercise) => Exercise) => void;
  onRemove: () => void;
  onFinishSet: (setId: string) => void;
  onOpenPhoto: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const onPhoto = async (file?: File) => { if (!file) return; const data = await compressImage(file, 720, 0.72); onUpdate((current) => ({ ...current, photo: data })); };
  const addSet = () => onUpdate((current) => ({ ...current, sets: [...current.sets, { id: uid(), kind: "trabalho", load: "", reps: "", done: false }] }));
  const doneCount = exercise.sets.filter((set) => set.done).length;

  return (
    <article className="card-surface overflow-hidden">
      <button type="button" onClick={() => setExpanded((value) => !value)} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="text-[10px] text-primary">{String(index + 1).padStart(2, "0")}</span>
        <div className="min-w-0 flex-1">
          <input value={exercise.name} onClick={(event) => event.stopPropagation()} onChange={(event) => onUpdate((current) => ({ ...current, name: event.target.value }))} className="w-full bg-transparent font-display text-base font-extrabold outline-none" />
          <p className="mt-0.5 text-[9px] text-muted-foreground">{doneCount}/{exercise.sets.length} séries · descanso {exercise.restSeconds}s</p>
        </div>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded ? (
        <div className="border-t border-border p-4 pt-3">
          <div className="grid grid-cols-[96px_1fr] gap-3">
            <label className="group relative grid h-24 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-secondary/55">
              {exercise.photo ? <img src={exercise.photo} alt={`Máquina usada em ${exercise.name}`} className="h-full w-full object-cover" /> : <div className="text-center text-muted-foreground"><Camera className="mx-auto h-4 w-4" /><p className="mt-1 text-[8px]">Foto da máquina</p></div>}
              <input type="file" accept="image/*" className="hidden" onChange={(event) => onPhoto(event.target.files?.[0])} />
            </label>
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground">Descanso entre séries</p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {[60, 90, 120].map((value) => (
                  <button key={value} type="button" onClick={() => onUpdate((current) => ({ ...current, restSeconds: value }))} className={`rounded-lg border py-2 text-[10px] font-semibold ${exercise.restSeconds === value ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}>{value}s</button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <input type="number" min={15} max={600} value={exercise.restSeconds} onChange={(event) => onUpdate((current) => ({ ...current, restSeconds: Math.max(15, Math.min(600, Number(event.target.value) || 15)) }))} className="min-w-0 flex-1 rounded-lg border border-border bg-input px-3 py-2 text-xs outline-none" />
                <span className="text-[9px] text-muted-foreground">seg</span>
              </div>
            </div>
          </div>
          {exercise.photo ? <button type="button" onClick={onOpenPhoto} className="mt-2 flex items-center gap-2 text-[10px] font-semibold text-primary"><Maximize2 className="h-3.5 w-3.5" /> Ver foto da máquina</button> : null}

          <div className="mt-4 overflow-hidden rounded-xl border border-border">
            <div className="grid grid-cols-[86px_1fr_1fr_42px] gap-2 bg-secondary/70 px-3 py-2 text-[9px] font-semibold text-muted-foreground"><span>Tipo</span><span>Carga</span><span>Reps</span><span className="text-right">OK</span></div>
            {exercise.sets.map((set, setIndex) => (
              <div key={set.id} className={`grid grid-cols-[86px_1fr_1fr_42px] items-center gap-2 border-t border-border px-3 py-2.5 ${set.done ? "bg-primary/[0.035]" : ""}`}>
                <select value={set.kind} onChange={(event) => onUpdate((current) => ({ ...current, sets: current.sets.map((item) => item.id === set.id ? { ...item, kind: event.target.value as SetKind } : item) }))} className="min-w-0 bg-transparent text-[9px] font-semibold outline-none">
                  {(Object.keys(SET_LABELS) as SetKind[]).map((kind) => <option key={kind} value={kind}>{SET_LABELS[kind]}</option>)}
                </select>
                <input value={set.load} onChange={(event) => onUpdate((current) => ({ ...current, sets: current.sets.map((item) => item.id === set.id ? { ...item, load: event.target.value } : item) }))} placeholder="kg" inputMode="decimal" className="min-w-0 rounded-lg bg-input px-2 py-2 text-xs outline-none" />
                <input value={set.reps} onChange={(event) => onUpdate((current) => ({ ...current, sets: current.sets.map((item) => item.id === set.id ? { ...item, reps: event.target.value } : item) }))} placeholder="reps" inputMode="numeric" className="min-w-0 rounded-lg bg-input px-2 py-2 text-xs outline-none" />
                <button type="button" onClick={() => onFinishSet(set.id)} className={`ml-auto grid h-8 w-8 place-items-center rounded-lg border ${set.done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-muted-foreground"}`} aria-label={`Marcar série ${setIndex + 1}`}>
                  {set.done ? <Check className="h-4 w-4" /> : <span className="text-[9px]">{setIndex + 1}</span>}
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button type="button" onClick={addSet} className="flex items-center gap-2 rounded-xl border border-border bg-secondary px-3 py-2 text-xs font-semibold"><Plus className="h-3.5 w-3.5" /> Série</button>
            <button type="button" onClick={() => onUpdate((current) => ({ ...current, sets: current.sets.map((item) => ({ ...item, done: false })) }))} className="grid h-9 w-9 place-items-center rounded-xl border border-border text-muted-foreground" aria-label="Resetar séries"><RotateCcw className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={onRemove} className="grid h-9 w-9 place-items-center rounded-xl border border-destructive/20 text-destructive" aria-label="Remover exercício"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function DietaTab() {
  const [meals, setMeals] = useStored<Meal[]>("meals", []);
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", protein: "", carbs: "", fat: "" });
  const [body, setBody] = useStored("body", { sex: "m", age: 25, height: 170, weight: 70, level: "1.55" });
  const [mealPhoto, setMealPhoto] = useState("");
  const [analysis, setAnalysis] = useState<MealAnalysis | null>(null);
  const [analysisError, setAnalysisError] = useState("");
  const [analysisErrorKind, setAnalysisErrorKind] = useState<AnalysisErrorKind>("");
  const [analyzing, setAnalyzing] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const dayMeals = meals.filter((meal) => meal.day === day);
  const totals = dayMeals.reduce((acc, meal) => ({ protein: acc.protein + meal.protein, carbs: acc.carbs + meal.carbs, fat: acc.fat + meal.fat }), { protein: 0, carbs: 0, fat: 0 });
  const kcal = totals.protein * 4 + totals.carbs * 4 + totals.fat * 9;
  const bmr = body.sex === "m" ? 10 * body.weight + 6.25 * body.height - 5 * body.age + 5 : 10 * body.weight + 6.25 * body.height - 5 * body.age - 161;
  const tdee = bmr * Number(body.level);

  const clearAnalysisError = () => {
    setAnalysisError("");
    setAnalysisErrorKind("");
  };

  const chooseMealPhoto = async (file?: File) => {
    if (!file) return;
    setAnalysis(null);
    clearAnalysisError();
    try {
      const quality = await inspectImage(file);
      if (quality.width < 640 || quality.height < 480) {
        setMealPhoto("");
        setAnalysisErrorKind("photo");
        setAnalysisError("A foto está pequena demais. Tente outra com mais definição e o prato inteiro visível.");
        return;
      }
      setMealPhoto(await compressImage(file, 1280, 0.82));
    } catch {
      setAnalysisErrorKind("photo");
      setAnalysisError("Não consegui abrir essa imagem. Tente outra foto.");
    }
  };

  const analyzeMeal = async () => {
    if (!mealPhoto || analyzing) return;
    setAnalyzing(true);
    setAnalysis(null);
    clearAnalysisError();
    try {
      const response = await fetch("/treinos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "analyze-meal", image: mealPhoto }),
      });
      const data = (await response.json()) as MealAnalysis & { error?: string };
      if (!response.ok) {
        setAnalysisErrorKind("system");
        setAnalysisError(data.error || "Não foi possível analisar a foto agora.");
        return;
      }
      if (!data.usable) {
        setAnalysisErrorKind("photo");
        setAnalysisError(data.quality_reason || "A refeição não ficou identificável nessa foto.");
        setAnalysis(data);
        return;
      }
      setAnalysis(data);
    } catch {
      setAnalysisErrorKind("system");
      setAnalysisError("Não foi possível conectar a análise agora. Tente novamente em instantes.");
    } finally {
      setAnalyzing(false);
    }
  };

  const saveAnalysis = () => {
    if (!analysis?.usable) return;
    setMeals((prev) => [
      ...prev,
      {
        id: uid(),
        day,
        name: analysis.name || "Refeição por foto",
        protein: Math.max(0, Math.round(analysis.protein)),
        carbs: Math.max(0, Math.round(analysis.carbs)),
        fat: Math.max(0, Math.round(analysis.fat)),
      },
    ]);
    setMealPhoto("");
    setAnalysis(null);
    clearAnalysisError();
  };

  return (
    <>
      <div className="no-scrollbar mt-5 flex gap-1 overflow-x-auto">
        {WEEKDAYS.map((weekday, index) => (
          <button key={weekday} type="button" onClick={() => setDay(index)} className={`min-w-[54px] flex-1 rounded-xl px-3 py-2 text-[10px] font-semibold ${day === index ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{weekday}</button>
        ))}
      </div>

      <section className="gold-card mt-5 p-4">
        <div className="flex items-center justify-between gap-3">
          <div><p className="text-[10px] text-muted-foreground">Dia</p><h2 className="mt-1 font-display text-xl font-extrabold">{WEEKDAYS[day]}</h2></div>
          <Utensils className="h-5 w-5 text-primary" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setOpen((value) => !value)} className="flex items-center justify-center gap-2 rounded-xl border border-border py-3 text-xs font-semibold text-muted-foreground"><Plus className="h-4 w-4" /> Manual</button>
          <button type="button" onClick={() => photoInputRef.current?.click()} className="flex items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/[0.055] py-3 text-xs font-semibold text-primary"><Camera className="h-4 w-4" /> Por foto</button>
        </div>
        <input ref={photoInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => chooseMealPhoto(event.target.files?.[0])} />
      </section>

      {mealPhoto || analysisError ? (
        <section className="card-surface mt-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <div><p className="outdo-eyebrow">PHOTO / MACROS</p><h3 className="mt-1 font-display text-lg font-extrabold">Analisar refeição</h3></div>
            {mealPhoto ? <button type="button" onClick={() => { setMealPhoto(""); setAnalysis(null); clearAnalysisError(); }} className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-muted-foreground"><X className="h-4 w-4" /></button> : null}
          </div>

          {mealPhoto ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-[150px_1fr]">
              <img src={mealPhoto} alt="Refeição para análise" className="h-40 w-full rounded-xl object-cover sm:h-36" />
              <div className="flex flex-col justify-between">
                <p className="text-xs leading-relaxed text-muted-foreground">Prato inteiro visível e boa luz ajudam a aproximar porções e macros.</p>
                {!analysis?.usable ? (
                  <button type="button" onClick={analyzeMeal} disabled={analyzing} className="outdo-primary-button mt-3 flex items-center justify-center gap-2 rounded-xl py-3 text-sm disabled:opacity-60">
                    {analyzing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />}
                    {analyzing ? "Analisando..." : analysisErrorKind === "system" ? "Tentar novamente" : "Estimar macros"}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {analysisError ? (
            <div className={`mt-3 rounded-xl border p-3 ${analysisErrorKind === "photo" ? "border-warning/30 bg-warning/10" : "border-border bg-secondary/55"}`}>
              <p className="text-xs font-semibold">{analysisErrorKind === "photo" ? "Preciso de outra foto" : "Análise indisponível"}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{analysisError}</p>
              {analysisErrorKind === "photo" ? (
                <button type="button" onClick={() => photoInputRef.current?.click()} className="mt-3 text-xs font-bold text-primary">Enviar outra foto</button>
              ) : null}
            </div>
          ) : null}

          {analysis?.usable ? (
            <div className="mt-4">
              <div className="flex items-end justify-between gap-3">
                <div><p className="text-sm font-bold">{analysis.name}</p><p className="mt-0.5 text-[10px] text-muted-foreground">Estimativa · confiança {Math.round(analysis.confidence * 100)}%</p></div>
                <p className="font-display text-xl font-extrabold">≈ {Math.round(analysis.calories)} kcal</p>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Macro label="Proteína" value={analysis.protein} />
                <Macro label="Carbo" value={analysis.carbs} />
                <Macro label="Gordura" value={analysis.fat} />
              </div>
              {analysis.foods.length ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {analysis.foods.map((food, index) => <span key={`${food.name}-${index}`} className="rounded-full bg-secondary px-2.5 py-1 text-[9px] text-muted-foreground">{food.name} ≈ {Math.round(food.grams)}g</span>)}
                </div>
              ) : null}
              <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">É uma estimativa visual. Óleo, molhos, ingredientes escondidos e o peso real podem mudar o resultado.</p>
              <button type="button" onClick={saveAnalysis} className="outdo-primary-button mt-3 w-full rounded-xl py-3 text-sm">Adicionar ao dia</button>
            </div>
          ) : null}
        </section>
      ) : null}

      {open ? (
        <form className="card-surface mt-3 space-y-3 p-4" onSubmit={(event) => {
          event.preventDefault();
          if (!form.name.trim()) return;
          setMeals((prev) => [...prev, { id: uid(), day, name: form.name.trim(), protein: Number(form.protein) || 0, carbs: Number(form.carbs) || 0, fat: Number(form.fat) || 0 }]);
          setForm({ name: "", protein: "", carbs: "", fat: "" });
          setOpen(false);
        }}>
          <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Refeição" className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none" />
          <div className="grid grid-cols-3 gap-2">
            <input value={form.protein} onChange={(event) => setForm({ ...form, protein: event.target.value })} inputMode="numeric" placeholder="Prot g" className="min-w-0 rounded-xl bg-input px-3 py-3 text-sm outline-none" />
            <input value={form.carbs} onChange={(event) => setForm({ ...form, carbs: event.target.value })} inputMode="numeric" placeholder="Carb g" className="min-w-0 rounded-xl bg-input px-3 py-3 text-sm outline-none" />
            <input value={form.fat} onChange={(event) => setForm({ ...form, fat: event.target.value })} inputMode="numeric" placeholder="Gord g" className="min-w-0 rounded-xl bg-input px-3 py-3 text-sm outline-none" />
          </div>
          <button type="submit" className="outdo-primary-button w-full rounded-xl py-3">Salvar refeição</button>
        </form>
      ) : null}

      <div className="mt-4 space-y-2">
        {dayMeals.map((meal) => (
          <div key={meal.id} className="card-surface grid grid-cols-[1fr_auto] items-center gap-3 p-4">
            <div><p className="text-sm font-bold">{meal.name}</p><p className="mt-1 text-[9px] text-muted-foreground">P {meal.protein} · C {meal.carbs} · G {meal.fat}</p></div>
            <button type="button" onClick={() => setMeals((prev) => prev.filter((item) => item.id !== meal.id))} className="text-muted-foreground" aria-label={`Remover ${meal.name}`}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>

      <section className="card-surface mt-4 p-4">
        <div className="flex items-end justify-between gap-3">
          <div><p className="text-[10px] text-muted-foreground">Total do dia</p><p className="mt-1 font-display text-2xl font-extrabold">{Math.round(kcal)} kcal</p></div>
          <p className="text-[9px] text-muted-foreground">P {totals.protein}g · C {totals.carbs}g · G {totals.fat}g</p>
        </div>
      </section>

      <section className="card-surface mt-5 p-4">
        <h2 className="font-display text-lg font-extrabold">Gasto diário</h2>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <label className="text-[10px] text-muted-foreground">Sexo<select value={body.sex} onChange={(event) => setBody({ ...body, sex: event.target.value })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm text-foreground outline-none"><option value="m">Masculino</option><option value="f">Feminino</option></select></label>
          <label className="text-[10px] text-muted-foreground">Idade<input type="number" value={body.age} onChange={(event) => setBody({ ...body, age: Number(event.target.value) })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none" /></label>
          <label className="text-[10px] text-muted-foreground">Altura<input type="number" value={body.height} onChange={(event) => setBody({ ...body, height: Number(event.target.value) })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none" /></label>
          <label className="text-[10px] text-muted-foreground">Peso<input type="number" value={body.weight} onChange={(event) => setBody({ ...body, weight: Number(event.target.value) })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none" /></label>
        </div>
        <label className="mt-2 block text-[10px] text-muted-foreground">Nível<select value={body.level} onChange={(event) => setBody({ ...body, level: event.target.value })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm text-foreground outline-none"><option value="1.2">Sedentário</option><option value="1.375">Leve</option><option value="1.55">Moderado</option><option value="1.725">Intenso</option><option value="1.9">Atleta</option></select></label>
        <div className="mt-4 flex items-center justify-between border-t border-border pt-4"><span className="text-xs text-muted-foreground">Gasto estimado</span><span className="font-display text-xl font-extrabold">{Math.round(tdee)} kcal</span></div>
      </section>
    </>
  );
}

function Macro({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl bg-secondary px-3 py-3 text-center"><p className="text-[9px] text-muted-foreground">{label}</p><p className="mt-1 font-display text-lg font-extrabold">≈ {Math.round(value)}g</p></div>;
}

function formatRest(seconds: number) {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

function inspectImage(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("invalid image"));
    };
    image.src = url;
  });
}

async function compressImage(file: File, max = 720, quality = 0.72): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, max / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(String(reader.result ?? ""));
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      image.src = String(reader.result ?? "");
    };
    reader.readAsDataURL(file);
  });
}
