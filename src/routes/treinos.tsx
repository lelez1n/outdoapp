import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  Check,
  ChevronDown,
  Dumbbell,
  Maximize2,
  Plus,
  RotateCcw,
  TimerReset,
  Trash2,
  X,
} from "lucide-react";
import { DietTab } from "@/components/DietTab";
import { Screen, ScreenHeader, Segmented } from "@/components/Screen";
import { uid, useStored } from "@/lib/store";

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
type Exercise = { id: string; name: string; photo?: string; restSeconds: number; sets: WorkoutSet[] };
type Workout = { id: string; name: string; exercises: Exercise[] };
type WorkoutPhotos = Record<string, string>;
type RestState = {
  exerciseId: string;
  exerciseName: string;
  total: number;
  remaining: number;
  endAt: number;
} | null;

const EXERCISE_EXAMPLES = ["Supino inclinado", "Supino reto", "Puxada alta", "Agachamento livre", "Elevação lateral"];
const LEGACY_SEED_EXERCISES = ["Supino inclinado", "Agachamento livre", "Puxada alta", "Mesa flexora", "Elevação lateral"];
const SET_LABELS: Record<SetKind, string> = {
  aquecimento: "Aquecimento",
  trabalho: "Trabalho",
  falha: "Falha",
};

function emptyWorkouts(): Workout[] {
  return ["A", "B", "C", "D", "E"].map((letter) => ({
    id: `t${letter}`,
    name: `Treino ${letter}`,
    exercises: [],
  }));
}

const DEFAULT_WORKOUTS = emptyWorkouts();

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
      <ScreenHeader eyebrow={tab === "treino" ? "BODY / TRAINING" : "BODY / NUTRITION"} title={tab === "treino" ? "Treino" : "Dieta"} />
      <div className="mt-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "treino", label: "Treinos" },
            { value: "dieta", label: "Dieta" },
          ]}
        />
      </div>
      {tab === "treino" ? <TreinoTab /> : <DietTab />}
    </Screen>
  );
}

function TreinoTab() {
  const [workouts, setWorkouts, workoutsLoaded] = useStored<Workout[]>("workoutsV2", DEFAULT_WORKOUTS);
  const [workoutPhotos, setWorkoutPhotos, photosLoaded] = useStored<WorkoutPhotos>("workoutPhotos", {});
  const [selected, setSelected] = useState(workouts[0]?.id ?? "tA");
  const [exerciseName, setExerciseName] = useState("");
  const [rest, setRest] = useState<RestState>(null);
  const [restDetailsOpen, setRestDetailsOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!workoutsLoaded) return;
    const previousDemoData =
      workouts.length === 5 &&
      workouts.every((workout, index) =>
        workout.name === `Treino ${String.fromCharCode(65 + index)}` &&
        workout.exercises.length === 1 &&
        workout.exercises[0]?.name === LEGACY_SEED_EXERCISES[index] &&
        workout.exercises[0]?.sets.every((set) => !set.load && !set.done),
      );

    if (previousDemoData) setWorkouts(emptyWorkouts());
  }, [workoutsLoaded]);

  useEffect(() => {
    if (!workoutsLoaded || !photosLoaded) return;
    const legacyPhotos = workouts.flatMap((workout) =>
      workout.exercises
        .filter((exercise) => Boolean(exercise.photo))
        .map((exercise) => [exercise.id, exercise.photo as string] as const),
    );
    if (!legacyPhotos.length) return;

    setWorkoutPhotos((current) => {
      const next = { ...current };
      legacyPhotos.forEach(([id, photo]) => {
        if (!next[id]) next[id] = photo;
      });
      return next;
    });

    setWorkouts((current) =>
      current.map((workout) => ({
        ...workout,
        exercises: workout.exercises.map((exercise) => {
          if (!exercise.photo) return exercise;
          const { photo: _legacyPhoto, ...withoutPhoto } = exercise;
          return withoutPhoto;
        }),
      })),
    );
  }, [photosLoaded, workoutsLoaded]);

  const workoutIndex = Math.max(0, workouts.findIndex((item) => item.id === selected));
  const workout = workouts[workoutIndex] ?? workouts[0];
  const example = EXERCISE_EXAMPLES[workoutIndex % EXERCISE_EXAMPLES.length] ?? "Supino inclinado";

  useEffect(() => {
    if (!rest) return;

    const tick = () => {
      setRest((current) => {
        if (!current) return null;
        const remaining = Math.max(0, Math.ceil((current.endAt - Date.now()) / 1000));
        if (remaining === current.remaining) return current;
        return { ...current, remaining };
      });
    };

    tick();
    const id = window.setInterval(tick, 250);
    const onVisibility = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [rest?.endAt]);

  useEffect(() => {
    if (rest?.remaining !== 0) return;
    const timer = window.setTimeout(() => {
      setRestDetailsOpen(false);
      setRest(null);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [rest?.remaining]);

  useEffect(() => {
    if (!rest) setRestDetailsOpen(false);
  }, [rest]);

  const updateWorkout = (updater: (workout: Workout) => Workout) =>
    setWorkouts((prev) => prev.map((item) => (item.id === selected ? updater(item) : item)));

  const updateExercise = (exerciseId: string, updater: (exercise: Exercise) => Exercise) =>
    updateWorkout((current) => ({
      ...current,
      exercises: current.exercises.map((exercise) =>
        exercise.id === exerciseId ? updater(exercise) : exercise,
      ),
    }));

  const addExercise = () => {
    if (!exerciseName.trim() || !workout) return;
    updateWorkout((current) => ({
      ...current,
      exercises: [...current.exercises, newExercise(exerciseName.trim())],
    }));
    setExerciseName("");
  };

  const removeExercise = (exerciseId: string) => {
    updateWorkout((current) => ({
      ...current,
      exercises: current.exercises.filter((item) => item.id !== exerciseId),
    }));
    setWorkoutPhotos((current) => {
      if (!current[exerciseId]) return current;
      const next = { ...current };
      delete next[exerciseId];
      return next;
    });
    setRest((current) => current?.exerciseId === exerciseId ? null : current);
  };

  const finishSet = (exercise: Exercise, setId: string) => {
    const target = exercise.sets.find((set) => set.id === setId);
    if (!target) return;
    const willComplete = !target.done;

    updateExercise(exercise.id, (current) => ({
      ...current,
      sets: current.sets.map((set) =>
        set.id === setId ? { ...set, done: !set.done } : set,
      ),
    }));

    if (!willComplete) {
      setRest((current) => current?.exerciseId === exercise.id ? null : current);
      return;
    }

    const total = Math.max(15, exercise.restSeconds);
    setRestDetailsOpen(false);
    setRest({
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      total,
      remaining: total,
      endAt: Date.now() + total * 1000,
    });
  };

  return (
    <>
      <div className="mt-5 rounded-2xl border border-border/70 bg-card/70 p-1.5 shadow-sm"><div className="no-scrollbar flex gap-1 overflow-x-auto pb-0.5">
        {workouts.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelected(item.id)}
            className={`min-w-[104px] shrink-0 rounded-xl border px-4 py-3 text-left transition-all duration-100 ${
              selected === item.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground"
            }`}
          >
            <span className="text-[9px]">{item.exercises.length} exercícios</span>
            <p className="mt-1 whitespace-normal break-words text-sm font-bold leading-tight">{item.name}</p>
          </button>
        ))}
        </div></div>

      <section className="gold-card mt-4 overflow-hidden p-0">
        <div className="flex min-w-0 items-start justify-between gap-3 p-4 min-[390px]:p-5">
          <div className="min-w-0 flex-1">
            <p className="outdo-eyebrow">TREINO ATUAL</p>
            <input
              value={workout?.name ?? ""}
              onChange={(event) => updateWorkout((current) => ({ ...current, name: event.target.value }))}
              aria-label="Nome do treino"
              className="mt-1 w-full bg-transparent font-display text-xl font-extrabold outline-none focus:text-primary"
            />
          </div>
          <span className="text-[10px] text-muted-foreground">{workout?.exercises.length ?? 0} exercícios</span>
        </div>

        <div className="border-t border-border/60 bg-background/20 p-3"><div className="flex gap-2">
          <input
            value={exerciseName}
            onChange={(event) => setExerciseName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addExercise();
              }
            }}
            placeholder={`Ex: ${example}`}
            className="min-w-0 flex-1 rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/60"
          />
          <button
            type="button"
            onClick={addExercise}
            className="outdo-primary-button grid h-12 w-12 place-items-center rounded-xl"
            aria-label="Adicionar exercício"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div></div>
      </section>

      <div className="mt-4 space-y-3">
        {workout?.exercises.length ? (
          workout.exercises.map((exercise, index) => {
            const photo = workoutPhotos[exercise.id] ?? exercise.photo;
            return (
              <ExerciseCard
                key={exercise.id}
                exercise={exercise}
                photo={photo}
                index={index}
                onUpdate={(updater) => updateExercise(exercise.id, updater)}
                onPhotoCaptured={(nextPhoto) => setWorkoutPhotos((current) => ({ ...current, [exercise.id]: nextPhoto }))}
                onRemove={() => removeExercise(exercise.id)}
                onFinishSet={(setId) => finishSet(exercise, setId)}
                onOpenPhoto={() => photo && setPhotoOpen(photo)}
              />
            );
          })
        ) : (
          <div className="card-surface px-5 py-12 text-center">
            <Dumbbell className="mx-auto h-5 w-5 text-primary" />
            <p className="mt-3 text-sm font-bold">Esse treino está vazio.</p>
            <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">Adicione o primeiro exercício.</p>
          </div>
        )}
      </div>

      {rest ? (
        <RestTimerPortal
          rest={rest}
          detailsOpen={restDetailsOpen}
          onOpenDetails={() => setRestDetailsOpen(true)}
          onCloseDetails={() => setRestDetailsOpen(false)}
          onCancel={() => {
            setRestDetailsOpen(false);
            setRest(null);
          }}
        />
      ) : null}

      {photoOpen ? (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-black/90 p-4"
          onClick={() => setPhotoOpen(null)}
        >
          <button
            type="button"
            className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-white"
            onClick={() => setPhotoOpen(null)}
            aria-label="Fechar foto"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={photoOpen}
            alt="Máquina do exercício"
            className="max-h-[82vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      ) : null}
    </>
  );
}

function RestRing({ rest, size, stroke }: { rest: NonNullable<RestState>; size: number; stroke: number }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const fraction = rest.total > 0 ? Math.max(0, Math.min(1, rest.remaining / rest.total)) : 0;
  const dashOffset = circumference * (1 - fraction);

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 m-auto -rotate-90" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-secondary" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        className={rest.remaining === 0 ? "text-success" : "text-primary"}
        style={{ transition: "stroke-dashoffset 240ms linear" }}
      />
    </svg>
  );
}

function RestTimerPortal({
  rest,
  detailsOpen,
  onOpenDetails,
  onCloseDetails,
  onCancel,
}: {
  rest: NonNullable<RestState>;
  detailsOpen: boolean;
  onOpenDetails: () => void;
  onCloseDetails: () => void;
  onCancel: () => void;
}) {
  if (typeof document === "undefined") return null;

  const compactSize = 66;
  const detailSize = 230;

  return createPortal(
    <>
      <button
        type="button"
        onClick={onOpenDetails}
        aria-label={`Descanso ${rest.exerciseName}: ${formatRest(rest.remaining)} restantes. Abrir cronômetro.`}
        className={`fixed left-3 z-[80] grid h-[70px] w-[70px] place-items-center rounded-full border bg-card/95 shadow-[0_10px_28px_rgba(0,0,0,0.34)] backdrop-blur ${rest.remaining === 0 ? "border-success/60" : "border-primary/30"}`}
        style={{ bottom: "calc(92px + env(safe-area-inset-bottom))" }}
      >
        <RestRing rest={rest} size={compactSize} stroke={4} />
        <span className="relative z-10 grid place-items-center text-center">
          <TimerReset className={`h-3.5 w-3.5 ${rest.remaining === 0 ? "text-success" : "text-primary"}`} />
          <span className="mt-0.5 font-mono text-[9px] font-bold tabular-nums text-foreground">{rest.remaining === 0 ? "OK" : formatRest(rest.remaining)}</span>
        </span>
      </button>

      {detailsOpen ? (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/78 px-4 py-6 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Cronômetro de descanso"
          onClick={onCloseDetails}
        >
          <div
            className="w-full max-w-sm rounded-[5px_24px_24px_24px] border border-primary/25 bg-card p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="outdo-eyebrow">DESCANSO / SÉRIE</p>
                <h2 className="mt-1 truncate font-display text-xl font-extrabold">{rest.exerciseName}</h2>
              </div>
              <button type="button" onClick={onCloseDetails} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground" aria-label="Fechar cronômetro detalhado">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mx-auto mt-5 grid h-[238px] w-[238px] place-items-center rounded-full">
              <RestRing rest={rest} size={detailSize} stroke={8} />
              <div className="relative z-10 text-center">
                <TimerReset className={`mx-auto h-6 w-6 ${rest.remaining === 0 ? "text-success" : "text-primary"}`} />
                <p className="mt-3 font-display text-5xl font-extrabold tabular-nums">{formatRest(rest.remaining)}</p>
                <p className="mt-2 text-[10px] text-muted-foreground">de {formatRest(rest.total)}</p>
              </div>
            </div>

            <p className="mt-2 text-center text-xs text-muted-foreground">
              {rest.remaining === 0 ? "Descanso concluído. Próxima série." : "O cronômetro continua mesmo se você fechar esta tela."}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={onCloseDetails} className="rounded-xl border border-border bg-secondary py-3 text-xs font-bold text-foreground">
                Continuar treino
              </button>
              <button type="button" onClick={onCancel} className="rounded-xl border border-destructive/25 bg-destructive/[0.07] py-3 text-xs font-bold text-destructive">
                Cancelar descanso
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>,
    document.body,
  );
}

function ExerciseCard({
  exercise,
  photo,
  index,
  onUpdate,
  onPhotoCaptured,
  onRemove,
  onFinishSet,
  onOpenPhoto,
}: {
  exercise: Exercise;
  photo: string | undefined;
  index: number;
  onUpdate: (updater: (exercise: Exercise) => Exercise) => void;
  onPhotoCaptured: (photo: string) => void;
  onRemove: () => void;
  onFinishSet: (setId: string) => void;
  onOpenPhoto: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [restMinutesDraft, setRestMinutesDraft] = useState(() => formatEditableMinutes(exercise.restSeconds));
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOpen(false);
  };

  useEffect(() => {
    if (!cameraOpen || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    void videoRef.current.play().catch(() => undefined);
  }, [cameraOpen]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    setRestMinutesDraft(formatEditableMinutes(exercise.restSeconds));
  }, [exercise.restSeconds]);

  const openCamera = async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("A câmera não está disponível neste navegador. Abra o Outdo no Chrome ou Safari e permita acesso à câmera.");
      return;
    }

    try {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch {
      setCameraError("Não consegui abrir a câmera. Confira a permissão de câmera do Outdo e tente novamente.");
    }
  };

  const captureCameraPhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) return;

    const max = 640;
    const scale = Math.min(1, max / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const nextPhoto = canvas.toDataURL("image/jpeg", 0.7);
    onPhotoCaptured(nextPhoto);
    stopCamera();
  };

  const addSet = () =>
    onUpdate((current) => ({
      ...current,
      sets: [
        ...current.sets,
        { id: uid(), kind: "trabalho", load: "", reps: "", done: false },
      ],
    }));

  const updateRestSeconds = (seconds: number) => {
    const safe = Math.max(15, Math.min(600, Math.round(seconds)));
    setRestMinutesDraft(formatEditableMinutes(safe));
    onUpdate((current) => ({ ...current, restSeconds: safe }));
  };

  const doneCount = exercise.sets.filter((set) => set.done).length;

  return (
    <article className={`card-surface overflow-hidden transition-shadow ${expanded ? "shadow-sm" : ""}`}>
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        className="flex w-full items-center gap-3 p-4 text-left"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-[10px] font-bold text-primary">{String(index + 1).padStart(2, "0")}</span>
        <div className="min-w-0 flex-1">
          <input
            value={exercise.name}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => onUpdate((current) => ({ ...current, name: event.target.value }))}
            className="w-full bg-transparent font-display text-base font-extrabold outline-none"
          />
          <div className="mt-1 flex items-center gap-2"><span className="text-[9px] text-muted-foreground">{doneCount}/{exercise.sets.length} séries</span><span className="h-1 flex-1 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full bg-primary transition-all" style={{ width: `${exercise.sets.length ? (doneCount / exercise.sets.length) * 100 : 0}%` }} /></span><span className="text-[9px] text-muted-foreground">{formatRestMinutes(exercise.restSeconds)}</span></div>
        </div>
        <ChevronDown
          className={`h-4 w-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      </button>

      {expanded ? (
        <div className="border-t border-border p-4 pt-3">
          <div className="grid grid-cols-[96px_1fr] gap-3">
            <button
              type="button"
              onClick={() => void openCamera()}
              className="group relative grid h-24 place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-secondary/55"
              aria-label={`Tirar foto da máquina de ${exercise.name}`}
            >
              {photo ? (
                <>
                  <img
                    src={photo}
                    alt={`Máquina usada em ${exercise.name}`}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute inset-x-1.5 bottom-1.5 rounded-lg bg-black/65 px-2 py-1 text-center text-[8px] font-semibold text-white">Nova foto</span>
                </>
              ) : (
                <div className="text-center text-muted-foreground">
                  <Camera className="mx-auto h-4 w-4" />
                  <p className="mt-1 text-[8px]">Tirar foto</p>
                </div>
              )}
            </button>

            <div>
              <p className="text-[10px] font-semibold text-muted-foreground">Descanso entre séries</p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {[60, 90, 120].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => updateRestSeconds(value)}
                    className={`rounded-lg border py-2 text-[10px] font-semibold ${
                      exercise.restSeconds === value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-secondary text-muted-foreground"
                    }`}
                  >
                    {formatRestMinutes(value)}
                  </button>
                ))}
              </div>

              <div className="mt-2 flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={restMinutesDraft}
                  onChange={(event) => {
                    const raw = event.target.value;
                    setRestMinutesDraft(raw);
                    const minutes = Number(raw.replace(",", "."));
                    if (!Number.isFinite(minutes) || minutes <= 0) return;
                    const seconds = Math.round(minutes * 60);
                    if (seconds < 15 || seconds > 600) return;
                    onUpdate((current) => ({ ...current, restSeconds: seconds }));
                  }}
                  onBlur={() => setRestMinutesDraft(formatEditableMinutes(exercise.restSeconds))}
                  aria-label="Tempo de descanso em minutos"
                  className="min-w-0 flex-1 rounded-lg border border-border bg-input px-3 py-2 text-xs outline-none focus:border-primary/60"
                />
                <span className="text-[9px] text-muted-foreground">min</span>
              </div>
            </div>
          </div>

          {cameraError ? <p className="mt-2 text-[10px] leading-relaxed text-destructive">{cameraError}</p> : null}

          {photo ? (
            <button
              type="button"
              onClick={onOpenPhoto}
              className="mt-2 flex items-center gap-2 text-[10px] font-semibold text-primary"
            >
              <Maximize2 className="h-3.5 w-3.5" /> Ver foto da máquina
            </button>
          ) : null}

          <div className="mt-4 overflow-hidden rounded-xl border border-border">
            <div className="grid grid-cols-[86px_1fr_1fr_42px] gap-2 bg-secondary/70 px-3 py-2 text-[9px] font-semibold text-muted-foreground">
              <span>Tipo</span>
              <span>Carga</span>
              <span>Reps</span>
              <span className="text-right">OK</span>
            </div>

            {exercise.sets.map((set, setIndex) => (
              <div
                key={set.id}
                className={`grid grid-cols-[86px_1fr_1fr_42px] items-center gap-2 border-t border-border px-3 py-2.5 ${
                  set.done ? "bg-primary/[0.035]" : ""
                }`}
              >
                <select
                  value={set.kind}
                  onChange={(event) =>
                    onUpdate((current) => ({
                      ...current,
                      sets: current.sets.map((item) =>
                        item.id === set.id ? { ...item, kind: event.target.value as SetKind } : item,
                      ),
                    }))
                  }
                  className="min-w-0 bg-transparent text-[9px] font-semibold outline-none"
                >
                  {(Object.keys(SET_LABELS) as SetKind[]).map((kind) => (
                    <option key={kind} value={kind}>
                      {SET_LABELS[kind]}
                    </option>
                  ))}
                </select>

                <input
                  value={set.load}
                  onChange={(event) =>
                    onUpdate((current) => ({
                      ...current,
                      sets: current.sets.map((item) =>
                        item.id === set.id ? { ...item, load: event.target.value } : item,
                      ),
                    }))
                  }
                  placeholder="kg"
                  inputMode="decimal"
                  className="min-w-0 rounded-lg bg-input px-2 py-2 text-xs outline-none"
                />

                <input
                  value={set.reps}
                  onChange={(event) =>
                    onUpdate((current) => ({
                      ...current,
                      sets: current.sets.map((item) =>
                        item.id === set.id ? { ...item, reps: event.target.value } : item,
                      ),
                    }))
                  }
                  placeholder="reps"
                  inputMode="numeric"
                  className="min-w-0 rounded-lg bg-input px-2 py-2 text-xs outline-none"
                />

                <button
                  type="button"
                  onClick={() => onFinishSet(set.id)}
                  className={`ml-auto grid h-8 w-8 place-items-center rounded-lg border transition-all ${
                    set.done
                      ? "border-primary bg-primary text-primary-foreground shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-primary)_12%,transparent)]"
                      : "border-border bg-secondary text-muted-foreground"
                  }`}
                  aria-label={`${set.done ? "Desmarcar" : "Marcar"} série ${setIndex + 1}`}
                >
                  {set.done ? <Check className="h-4 w-4" strokeWidth={2.8} /> : <span className="text-[9px]">{setIndex + 1}</span>}
                </button>
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={addSet}
              className="flex items-center gap-2 rounded-xl border border-border bg-secondary px-3 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" /> Série
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdate((current) => ({
                  ...current,
                  sets: current.sets.map((item) => ({ ...item, done: false })),
                }))
              }
              className="grid h-9 w-9 place-items-center rounded-xl border border-border text-muted-foreground"
              aria-label="Resetar séries"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onRemove}
              className="grid h-9 w-9 place-items-center rounded-xl border border-destructive/20 text-destructive"
              aria-label="Remover exercício"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {cameraOpen ? (
        <div className="fixed inset-0 z-[120] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label="Câmera">
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={stopCamera}
              className="absolute right-4 top-[max(16px,env(safe-area-inset-top))] grid h-11 w-11 place-items-center rounded-full bg-black/55 text-white backdrop-blur"
              aria-label="Fechar câmera"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex items-center justify-center bg-black px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-5">
            <button
              type="button"
              onClick={captureCameraPhoto}
              className="grid h-16 w-16 place-items-center rounded-full border-4 border-white bg-white/20 active:scale-95"
              aria-label="Capturar foto"
            >
              <span className="h-12 w-12 rounded-full bg-white" />
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function formatRest(seconds: number) {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

function formatRestMinutes(seconds: number) {
  const minutes = Math.round((seconds / 60) * 100) / 100;
  return `${String(minutes).replace(".", ",")} min`;
}

function formatEditableMinutes(seconds: number) {
  const minutes = Math.round((seconds / 60) * 100) / 100;
  return String(minutes).replace(".", ",");
}
