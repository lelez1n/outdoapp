import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  Dumbbell,
  Image as ImageIcon,
  Maximize2,
  Plus,
  RotateCcw,
  TimerReset,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import { Screen, ScreenHeader, Segmented } from "@/components/Screen";
import { WEEKDAYS, uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/treinos")({
  head: () => ({
    meta: [
      { title: "Treinos e Dieta — Outdo" },
      { name: "description", content: "Treinos com séries, máquinas, descanso e acompanhamento de dieta." },
    ],
  }),
  component: Treinos,
});

type SetKind = "aquecimento" | "trabalho" | "falha";
type WorkoutSet = { id: string; kind: SetKind; load: string; reps: string; done: boolean };
type Exercise = {
  id: string;
  name: string;
  photo?: string;
  restSeconds: number;
  sets: WorkoutSet[];
};
type Workout = { id: string; name: string; exercises: Exercise[] };
type Meal = { id: string; day: number; name: string; protein: number; carbs: number; fat: number };

type RestState = { exerciseId: string; exerciseName: string; total: number; remaining: number } | null;

const DEFAULT_WORKOUTS: Workout[] = ["A", "B", "C", "D", "E"].map((letter) => ({
  id: `t${letter}`,
  name: `Treino ${letter}`,
  exercises: [],
}));

const SET_LABELS: Record<SetKind, string> = {
  aquecimento: "Aquecimento",
  trabalho: "Trabalho",
  falha: "Falha",
};

function Treinos() {
  const [tab, setTab] = useState<"treino" | "dieta">("treino");
  return (
    <Screen>
      <ScreenHeader
        eyebrow="BODY / 04"
        title="Treino"
        subtitle="Registre o que fez, lembre qual máquina usou e transforme cada série em histórico útil."
      />
      <div className="mt-5">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "treino", label: "Treinos" },
            { value: "dieta", label: "Dieta" },
          ]}
        />
      </div>
      {tab === "treino" ? <TreinoTab /> : <DietaTab />}
    </Screen>
  );
}

function TreinoTab() {
  const [workouts, setWorkouts] = useStored<Workout[]>("workoutsV2", DEFAULT_WORKOUTS);
  const [selected, setSelected] = useState(workouts[0]?.id ?? "tA");
  const [newExercise, setNewExercise] = useState("");
  const [rest, setRest] = useState<RestState>(null);
  const [photoOpen, setPhotoOpen] = useState<string | null>(null);

  const workout = workouts.find((item) => item.id === selected) ?? workouts[0];

  useEffect(() => {
    if (!rest || rest.remaining <= 0) return;
    const id = window.setInterval(() => {
      setRest((current) => current ? { ...current, remaining: Math.max(0, current.remaining - 1) } : null);
    }, 1000);
    return () => window.clearInterval(id);
  }, [rest?.remaining]);

  const updateExercise = (exerciseId: string, updater: (exercise: Exercise) => Exercise) => {
    setWorkouts((prev) => prev.map((w) =>
      w.id === selected
        ? { ...w, exercises: w.exercises.map((exercise) => exercise.id === exerciseId ? updater(exercise) : exercise) }
        : w,
    ));
  };

  const addExercise = () => {
    if (!newExercise.trim() || !workout) return;
    const exercise: Exercise = {
      id: uid(),
      name: newExercise.trim(),
      restSeconds: 90,
      sets: [
        { id: uid(), kind: "aquecimento", load: "", reps: "", done: false },
        { id: uid(), kind: "trabalho", load: "", reps: "", done: false },
        { id: uid(), kind: "trabalho", load: "", reps: "", done: false },
      ],
    };
    setWorkouts((prev) => prev.map((w) => w.id === selected ? { ...w, exercises: [...w.exercises, exercise] } : w));
    setNewExercise("");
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
      setRest({
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        total: exercise.restSeconds,
        remaining: exercise.restSeconds,
      });
    }
  };

  return (
    <>
      {rest ? (
        <div className={`sticky top-2 z-40 mt-5 overflow-hidden rounded-[4px_18px_18px_18px] border p-3 backdrop-blur-xl ${rest.remaining === 0 ? "border-primary bg-primary text-primary-foreground" : "border-primary/30 bg-card/95"}`}>
          <div className="flex items-center gap-3">
            <div className={`grid h-10 w-10 place-items-center rounded-[3px_11px_11px_11px] ${rest.remaining === 0 ? "bg-black/10" : "bg-primary/10 text-primary"}`}>
              <TimerReset className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[8px] tracking-[0.12em] uppercase opacity-65">REST / {rest.exerciseName}</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold tabular-nums">{formatRest(rest.remaining)}</p>
            </div>
            <button type="button" onClick={() => setRest(null)} className="grid h-9 w-9 place-items-center rounded-xl bg-black/10" aria-label="Fechar descanso">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-black/10">
            <div className="h-full bg-current transition-[width] duration-1000" style={{ width: `${rest.total ? ((rest.total - rest.remaining) / rest.total) * 100 : 100}%` }} />
          </div>
        </div>
      ) : null}

      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1">
        {workouts.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelected(item.id)}
            className={`shrink-0 rounded-[3px_12px_12px_12px] border px-4 py-3 text-left transition-all duration-100 ${selected === item.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"}`}
          >
            <span className="font-mono text-[8px] tracking-[0.1em] uppercase">{item.exercises.length} exercícios</span>
            <p className="mt-1 text-sm font-bold">{item.name}</p>
          </button>
        ))}
      </div>

      <section className="gold-card mt-4 p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">SESSION / BUILD</p>
            <h2 className="mt-1 font-display text-xl font-extrabold">{workout?.name}</h2>
          </div>
          <span className="font-mono text-[9px] text-muted-foreground">{workout?.exercises.length ?? 0} EX</span>
        </div>
        <div className="mt-4 flex gap-2">
          <input
            value={newExercise}
            onChange={(e) => setNewExercise(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addExercise(); } }}
            placeholder="Ex: Supino inclinado"
            className="min-w-0 flex-1 rounded-[3px_12px_12px_12px] border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/60"
          />
          <button type="button" onClick={addExercise} className="outdo-primary-button grid h-12 w-12 place-items-center" aria-label="Adicionar exercício"><Plus className="h-4 w-4" /></button>
        </div>
      </section>

      <div className="mt-4 space-y-3">
        {workout?.exercises.length ? workout.exercises.map((exercise, exerciseIndex) => (
          <ExerciseCard
            key={exercise.id}
            exercise={exercise}
            index={exerciseIndex}
            onUpdate={(updater) => updateExercise(exercise.id, updater)}
            onRemove={() => setWorkouts((prev) => prev.map((w) => w.id === selected ? { ...w, exercises: w.exercises.filter((item) => item.id !== exercise.id) } : w))}
            onFinishSet={(setId) => finishSet(exercise, setId)}
            onOpenPhoto={() => exercise.photo && setPhotoOpen(exercise.photo)}
          />
        )) : (
          <div className="card-surface px-5 py-12 text-center">
            <Dumbbell className="mx-auto h-5 w-5 text-primary" />
            <p className="mt-3 text-sm font-bold">Esse treino ainda está vazio.</p>
            <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">Adicione o primeiro exercício e monte a sessão do jeito que você realmente executa na academia.</p>
          </div>
        )}
      </div>

      {photoOpen ? (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/90 p-4" onClick={() => setPhotoOpen(null)}>
          <button type="button" className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-white" onClick={() => setPhotoOpen(null)}><X className="h-5 w-5" /></button>
          <img src={photoOpen} alt="Máquina do exercício" className="max-h-[82vh] max-w-full rounded-2xl object-contain" />
        </div>
      ) : null}
    </>
  );
}

function ExerciseCard({
  exercise,
  index,
  onUpdate,
  onRemove,
  onFinishSet,
  onOpenPhoto,
}: {
  exercise: Exercise;
  index: number;
  onUpdate: (updater: (exercise: Exercise) => Exercise) => void;
  onRemove: () => void;
  onFinishSet: (setId: string) => void;
  onOpenPhoto: () => void;
}) {
  const [expanded, setExpanded] = useState(true);

  const onPhoto = async (file?: File) => {
    if (!file) return;
    const data = await compressImage(file);
    onUpdate((current) => ({ ...current, photo: data }));
  };

  const addSet = () => {
    onUpdate((current) => ({
      ...current,
      sets: [...current.sets, { id: uid(), kind: "trabalho", load: "", reps: "", done: false }],
    }));
  };

  const doneCount = exercise.sets.filter((set) => set.done).length;

  return (
    <article className="card-surface overflow-hidden">
      <button type="button" onClick={() => setExpanded((value) => !value)} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="font-mono text-[9px] text-primary">{String(index + 1).padStart(2, "0")}</span>
        <div className="min-w-0 flex-1">
          <input
            value={exercise.name}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onUpdate((current) => ({ ...current, name: e.target.value }))}
            className="w-full bg-transparent font-display text-base font-extrabold outline-none"
          />
          <p className="mt-0.5 font-mono text-[8px] tracking-[0.08em] text-muted-foreground uppercase">{doneCount}/{exercise.sets.length} séries · descanso {exercise.restSeconds}s</p>
        </div>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded ? (
        <div className="border-t border-border p-4 pt-3">
          <div className="grid grid-cols-[96px_1fr] gap-3">
            <label className="group relative grid h-24 cursor-pointer place-items-center overflow-hidden rounded-[3px_14px_14px_14px] border border-dashed border-border bg-secondary/55">
              {exercise.photo ? (
                <img src={exercise.photo} alt={`Máquina usada em ${exercise.name}`} className="h-full w-full object-cover" />
              ) : (
                <div className="text-center text-muted-foreground">
                  <Camera className="mx-auto h-4 w-4" />
                  <p className="mt-1 font-mono text-[7px] uppercase">máquina</p>
                </div>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
              {exercise.photo ? <span className="absolute inset-0 grid place-items-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100"><Camera className="h-4 w-4" /></span> : null}
            </label>

            <div>
              <p className="font-mono text-[8px] tracking-[0.08em] text-muted-foreground uppercase">descanso entre séries</p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {[60, 90, 120].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onUpdate((current) => ({ ...current, restSeconds: value }))}
                    className={`rounded-[3px_9px_9px_9px] border py-2 font-mono text-[9px] ${exercise.restSeconds === value ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}
                  >
                    {value}s
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="number"
                  min={15}
                  max={600}
                  value={exercise.restSeconds}
                  onChange={(e) => onUpdate((current) => ({ ...current, restSeconds: Math.max(15, Math.min(600, Number(e.target.value) || 15)) }))}
                  className="min-w-0 flex-1 rounded-[3px_9px_9px_9px] border border-border bg-input px-3 py-2 text-xs outline-none"
                />
                <span className="font-mono text-[8px] text-muted-foreground">SEC</span>
              </div>
            </div>
          </div>

          {exercise.photo ? (
            <button type="button" onClick={onOpenPhoto} className="mt-2 flex items-center gap-2 text-[10px] font-semibold text-primary"><Maximize2 className="h-3.5 w-3.5" /> Ver foto da máquina</button>
          ) : null}

          <div className="mt-4 overflow-hidden rounded-[3px_13px_13px_13px] border border-border">
            <div className="grid grid-cols-[86px_1fr_1fr_42px] gap-2 bg-secondary/70 px-3 py-2 font-mono text-[8px] tracking-[0.08em] text-muted-foreground uppercase">
              <span>Tipo</span><span>Carga</span><span>Reps</span><span className="text-right">OK</span>
            </div>
            {exercise.sets.map((set, setIndex) => (
              <div key={set.id} className={`grid grid-cols-[86px_1fr_1fr_42px] items-center gap-2 border-t border-border px-3 py-2.5 ${set.done ? "bg-primary/[0.035]" : ""}`}>
                <select
                  value={set.kind}
                  onChange={(e) => onUpdate((current) => ({ ...current, sets: current.sets.map((item) => item.id === set.id ? { ...item, kind: e.target.value as SetKind } : item) }))}
                  className="min-w-0 bg-transparent font-mono text-[8px] font-semibold uppercase outline-none"
                >
                  {(Object.keys(SET_LABELS) as SetKind[]).map((kind) => <option key={kind} value={kind}>{SET_LABELS[kind]}</option>)}
                </select>
                <input
                  value={set.load}
                  onChange={(e) => onUpdate((current) => ({ ...current, sets: current.sets.map((item) => item.id === set.id ? { ...item, load: e.target.value } : item) }))}
                  placeholder="kg"
                  inputMode="decimal"
                  className="min-w-0 rounded-lg bg-input px-2 py-2 text-xs outline-none"
                />
                <input
                  value={set.reps}
                  onChange={(e) => onUpdate((current) => ({ ...current, sets: current.sets.map((item) => item.id === set.id ? { ...item, reps: e.target.value } : item) }))}
                  placeholder="reps"
                  inputMode="numeric"
                  className="min-w-0 rounded-lg bg-input px-2 py-2 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => onFinishSet(set.id)}
                  aria-label={`Marcar série ${setIndex + 1}`}
                  className={`ml-auto grid h-8 w-8 place-items-center rounded-[3px_9px_9px_9px] border ${set.done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-muted-foreground"}`}
                >
                  {set.done ? <Check className="h-4 w-4" /> : <span className="font-mono text-[8px]">{setIndex + 1}</span>}
                </button>
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <button type="button" onClick={addSet} className="flex items-center gap-2 rounded-[3px_11px_11px_11px] border border-border bg-secondary px-3 py-2 text-xs font-semibold"><Plus className="h-3.5 w-3.5" /> Série</button>
            <button type="button" onClick={() => onUpdate((current) => ({ ...current, sets: current.sets.map((item) => ({ ...item, done: false })) }))} className="grid h-9 w-9 place-items-center rounded-[3px_11px_11px_11px] border border-border text-muted-foreground" aria-label="Resetar séries"><RotateCcw className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={onRemove} className="grid h-9 w-9 place-items-center rounded-[3px_11px_11px_11px] border border-destructive/20 text-destructive" aria-label="Remover exercício"><Trash2 className="h-3.5 w-3.5" /></button>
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

  const dayMeals = meals.filter((meal) => meal.day === day);
  const totals = dayMeals.reduce((acc, meal) => ({ protein: acc.protein + meal.protein, carbs: acc.carbs + meal.carbs, fat: acc.fat + meal.fat }), { protein: 0, carbs: 0, fat: 0 });
  const kcal = totals.protein * 4 + totals.carbs * 4 + totals.fat * 9;
  const bmr = body.sex === "m" ? 10 * body.weight + 6.25 * body.height - 5 * body.age + 5 : 10 * body.weight + 6.25 * body.height - 5 * body.age - 161;
  const tdee = bmr * Number(body.level);

  return (
    <>
      <div className="no-scrollbar mt-5 flex gap-1 overflow-x-auto">
        {WEEKDAYS.map((weekday, index) => (
          <button key={weekday} type="button" onClick={() => setDay(index)} className={`min-w-[54px] flex-1 rounded-[3px_10px_10px_10px] px-3 py-2 font-mono text-[9px] font-semibold ${day === index ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{weekday}</button>
        ))}
      </div>

      <section className="gold-card mt-5 p-4">
        <div className="flex items-center justify-between gap-3">
          <div><p className="outdo-eyebrow">DIET / DAY</p><h2 className="mt-1 font-display text-xl font-extrabold">{WEEKDAYS[day]}</h2></div>
          <Utensils className="h-5 w-5 text-primary" />
        </div>
        <button type="button" onClick={() => setOpen((value) => !value)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-[3px_12px_12px_12px] border border-dashed border-border py-3 text-xs font-semibold text-muted-foreground"><Plus className="h-4 w-4" /> Adicionar refeição</button>
      </section>

      {open ? (
        <form className="card-surface mt-3 space-y-3 p-4" onSubmit={(e) => {
          e.preventDefault();
          if (!form.name.trim()) return;
          setMeals((prev) => [...prev, { id: uid(), day, name: form.name.trim(), protein: Number(form.protein) || 0, carbs: Number(form.carbs) || 0, fat: Number(form.fat) || 0 }]);
          setForm({ name: "", protein: "", carbs: "", fat: "" });
          setOpen(false);
        }}>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Refeição" className="w-full rounded-[3px_12px_12px_12px] bg-input px-4 py-3 text-sm outline-none" />
          <div className="grid grid-cols-3 gap-2">
            <input value={form.protein} onChange={(e) => setForm({ ...form, protein: e.target.value })} inputMode="numeric" placeholder="Prot g" className="min-w-0 rounded-xl bg-input px-3 py-3 text-sm outline-none" />
            <input value={form.carbs} onChange={(e) => setForm({ ...form, carbs: e.target.value })} inputMode="numeric" placeholder="Carb g" className="min-w-0 rounded-xl bg-input px-3 py-3 text-sm outline-none" />
            <input value={form.fat} onChange={(e) => setForm({ ...form, fat: e.target.value })} inputMode="numeric" placeholder="Gord g" className="min-w-0 rounded-xl bg-input px-3 py-3 text-sm outline-none" />
          </div>
          <button type="submit" className="outdo-primary-button w-full py-3">Salvar refeição</button>
        </form>
      ) : null}

      <div className="mt-4 space-y-2">
        {dayMeals.map((meal) => (
          <div key={meal.id} className="card-surface grid grid-cols-[1fr_auto] items-center gap-3 p-4">
            <div><p className="text-sm font-bold">{meal.name}</p><p className="mt-1 font-mono text-[8px] text-muted-foreground uppercase">P {meal.protein} · C {meal.carbs} · G {meal.fat}</p></div>
            <button type="button" onClick={() => setMeals((prev) => prev.filter((item) => item.id !== meal.id))} className="text-muted-foreground"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>

      <section className="card-surface mt-4 p-4">
        <div className="flex items-end justify-between gap-3"><div><p className="outdo-eyebrow">TOTAL / DAY</p><p className="mt-1 font-display text-2xl font-extrabold">{Math.round(kcal)} kcal</p></div><p className="font-mono text-[8px] text-muted-foreground uppercase">P {totals.protein}g · C {totals.carbs}g · G {totals.fat}g</p></div>
      </section>

      <section className="card-surface mt-5 p-4">
        <p className="outdo-eyebrow">ENERGY / ESTIMATE</p>
        <h2 className="mt-1 font-display text-lg font-extrabold">Gasto diário</h2>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <label className="text-[10px] text-muted-foreground">Sexo<select value={body.sex} onChange={(e) => setBody({ ...body, sex: e.target.value })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm text-foreground outline-none"><option value="m">Masculino</option><option value="f">Feminino</option></select></label>
          <label className="text-[10px] text-muted-foreground">Idade<input type="number" value={body.age} onChange={(e) => setBody({ ...body, age: Number(e.target.value) })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none" /></label>
          <label className="text-[10px] text-muted-foreground">Altura<input type="number" value={body.height} onChange={(e) => setBody({ ...body, height: Number(e.target.value) })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none" /></label>
          <label className="text-[10px] text-muted-foreground">Peso<input type="number" value={body.weight} onChange={(e) => setBody({ ...body, weight: Number(e.target.value) })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none" /></label>
        </div>
        <label className="mt-2 block text-[10px] text-muted-foreground">Nível<select value={body.level} onChange={(e) => setBody({ ...body, level: e.target.value })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm text-foreground outline-none"><option value="1.2">Sedentário</option><option value="1.375">Leve</option><option value="1.55">Moderado</option><option value="1.725">Intenso</option><option value="1.9">Atleta</option></select></label>
        <div className="mt-4 flex items-center justify-between border-t border-border pt-4"><span className="text-xs text-muted-foreground">Gasto estimado</span><span className="font-display text-xl font-extrabold">{Math.round(tdee)} kcal</span></div>
      </section>
    </>
  );
}

function formatRest(seconds: number) {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

async function compressImage(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const max = 720;
        const scale = Math.min(1, max / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(String(reader.result ?? ""));
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      image.src = String(reader.result ?? "");
    };
    reader.readAsDataURL(file);
  });
}
