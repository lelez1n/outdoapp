import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Dumbbell, Pencil, Plus, Share2, Utensils } from "lucide-react";
import { Screen } from "@/components/Screen";
import { WEEKDAYS, uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/treinos")({
  head: () => ({
    meta: [
      { title: "Treinos e Dieta — Outdo" },
      {
        name: "description",
        content:
          "Rotina de treinos, refeições do dia e cálculo de gasto calórico diário.",
      },
      { property: "og:title", content: "Treinos e Dieta — Outdo" },
      {
        property: "og:description",
        content: "Treino A a E, macros por refeição e estimativa de BMR/TDEE.",
      },
    ],
  }),
  component: Treinos,
});

type Workout = { id: string; name: string; exercises: string[] };
type Meal = {
  id: string;
  day: number;
  name: string;
  protein: number;
  carbs: number;
  fat: number;
};

const DEFAULT_WORKOUTS: Workout[] = ["A", "B", "C", "D", "E"].map((l) => ({
  id: `t${l}`,
  name: `Treino ${l}`,
  exercises: [],
}));

function Treinos() {
  const [tab, setTab] = useState<"treino" | "dieta">("treino");
  return (
    <Screen>
      <div className="flex gap-2 rounded-2xl bg-secondary p-1">
        <button
          type="button"
          onClick={() => setTab("treino")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium ${tab === "treino" ? "bg-background text-foreground" : "text-muted-foreground"}`}
        >
          <Dumbbell className="h-4 w-4" /> Treinos
        </button>
        <button
          type="button"
          onClick={() => setTab("dieta")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium ${tab === "dieta" ? "bg-background text-foreground" : "text-muted-foreground"}`}
        >
          <Utensils className="h-4 w-4" /> Dieta
        </button>
      </div>
      {tab === "treino" ? <TreinoTab /> : <DietaTab />}
    </Screen>
  );
}

function TreinoTab() {
  const [workouts, setWorkouts] = useStored<Workout[]>(
    "workouts",
    DEFAULT_WORKOUTS,
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [exercise, setExercise] = useState("");

  const share = async () => {
    const text = workouts
      .map((w) => `${w.name}: ${w.exercises.join(", ") || "sem exercícios"}`)
      .join("\n");
    if (navigator.share) await navigator.share({ title: "Minha rotina", text });
    else await navigator.clipboard.writeText(text);
  };

  return (
    <>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 className="truncate text-xl font-bold">Treinos</h2>
        <button
          type="button"
          aria-label="Novo treino"
          onClick={() =>
            setWorkouts((prev) => [
              ...prev,
              { id: uid(), name: `Treino ${prev.length + 1}`, exercises: [] },
            ])
          }
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      <button
        type="button"
        onClick={share}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border py-4 text-sm text-muted-foreground"
      >
        <Share2 className="h-4 w-4" /> Compartilhar
      </button>

      <ul className="mt-4 space-y-3">
        {workouts.map((w) => (
          <li key={w.id} className="card-surface p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <div className="min-w-0">
                <input
                  value={w.name}
                  onChange={(e) =>
                    setWorkouts((prev) =>
                      prev.map((x) =>
                        x.id === w.id ? { ...x, name: e.target.value } : x,
                      ),
                    )
                  }
                  className="w-full bg-transparent font-semibold outline-none"
                />
                <p className="mt-1 text-xs italic text-muted-foreground">
                  {w.exercises.length === 0
                    ? "Nenhum exercício"
                    : w.exercises.join(" · ")}
                </p>
              </div>
              <button
                type="button"
                aria-label="Editar exercícios"
                onClick={() => setEditing(editing === w.id ? null : w.id)}
                className="shrink-0 text-muted-foreground"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </div>

            {editing === w.id ? (
              <form
                className="mt-3 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!exercise.trim()) return;
                  setWorkouts((prev) =>
                    prev.map((x) =>
                      x.id === w.id
                        ? { ...x, exercises: [...x.exercises, exercise.trim()] }
                        : x,
                    ),
                  );
                  setExercise("");
                }}
              >
                <input
                  value={exercise}
                  onChange={(e) => setExercise(e.target.value)}
                  placeholder="Exercício x séries"
                  className="min-w-0 flex-1 rounded-xl bg-input px-3 py-2 text-sm outline-none"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-secondary px-4 text-sm"
                >
                  Add
                </button>
              </form>
            ) : null}

            <button
              type="button"
              className="mt-4 w-full rounded-xl bg-primary py-4 text-sm font-semibold text-primary-foreground"
            >
              Iniciar Treino
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function DietaTab() {
  const [meals, setMeals] = useStored<Meal[]>("meals", []);
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", protein: "", carbs: "", fat: "" });
  const [body, setBody] = useStored("body", {
    sex: "m",
    age: 25,
    height: 170,
    weight: 70,
    level: "1.55",
  });

  const dayMeals = meals.filter((m) => m.day === day);
  const totals = dayMeals.reduce(
    (a, m) => ({
      protein: a.protein + m.protein,
      carbs: a.carbs + m.carbs,
      fat: a.fat + m.fat,
    }),
    { protein: 0, carbs: 0, fat: 0 },
  );
  const kcal = totals.protein * 4 + totals.carbs * 4 + totals.fat * 9;

  const bmr =
    body.sex === "m"
      ? 10 * body.weight + 6.25 * body.height - 5 * body.age + 5
      : 10 * body.weight + 6.25 * body.height - 5 * body.age - 161;
  const tdee = bmr * Number(body.level);

  return (
    <>
      <div className="no-scrollbar mt-5 flex gap-1 overflow-x-auto">
        {WEEKDAYS.map((d, i) => (
          <button
            key={d}
            type="button"
            onClick={() => setDay(i)}
            className={`flex-1 rounded-full px-3 py-2 text-xs font-semibold ${
              day === i
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground"
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      <h2 className="mt-5 text-sm font-bold tracking-wide uppercase">
        {WEEKDAYS[day]} — refeições
      </h2>

      <button
        type="button"
        onClick={() =>
          setMeals((prev) => [
            ...prev,
            ...prev
              .filter((m) => m.day === (day + 6) % 7)
              .map((m) => ({ ...m, id: uid(), day })),
          ])
        }
        className="mt-3 w-full rounded-xl border border-dashed border-border py-4 text-sm text-muted-foreground"
      >
        Copiar dieta do dia anterior
      </button>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="mt-3 w-full rounded-xl border border-dashed border-border py-4 text-sm text-muted-foreground"
      >
        + Adicionar refeição
      </button>

      {open ? (
        <form
          className="card-surface mt-3 space-y-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) return;
            setMeals((prev) => [
              ...prev,
              {
                id: uid(),
                day,
                name: form.name.trim(),
                protein: Number(form.protein) || 0,
                carbs: Number(form.carbs) || 0,
                fat: Number(form.fat) || 0,
              },
            ]);
            setForm({ name: "", protein: "", carbs: "", fat: "" });
            setOpen(false);
          }}
        >
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Refeição (café, almoço, lanche, jantar)"
            className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none"
          />
          <div className="grid grid-cols-3 gap-2">
            {(["protein", "carbs", "fat"] as const).map((k) => (
              <input
                key={k}
                value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                inputMode="numeric"
                placeholder={k === "protein" ? "Prot g" : k === "carbs" ? "Carb g" : "Gord g"}
                className="w-full rounded-xl bg-input px-3 py-3 text-sm outline-none"
              />
            ))}
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
          >
            Salvar refeição
          </button>
        </form>
      ) : null}

      {dayMeals.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Dia sem dieta registrada. Comer no improviso também é escolha.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {dayMeals.map((m) => (
            <li
              key={m.id}
              className="card-surface grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-3"
            >
              <span className="truncate text-sm font-medium">{m.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                P {m.protein} · C {m.carbs} · G {m.fat}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="card-surface mt-4 flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
        <span className="font-semibold">Total do dia</span>
        <span className="text-muted-foreground">
          P {totals.protein}g · C {totals.carbs}g · G {totals.fat}g ·{" "}
          {Math.round(kcal)} kcal
        </span>
      </div>

      <section className="card-surface mt-6 p-4">
        <h2 className="font-semibold">Gasto diário estimado</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-xs text-muted-foreground">
            Sexo
            <select
              value={body.sex}
              onChange={(e) => setBody({ ...body, sex: e.target.value })}
              className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm text-foreground outline-none"
            >
              <option value="m">Masculino</option>
              <option value="f">Feminino</option>
            </select>
          </label>
          <label className="text-xs text-muted-foreground">
            Idade
            <input
              type="number"
              value={body.age}
              onChange={(e) => setBody({ ...body, age: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none"
            />
          </label>
          <label className="text-xs text-muted-foreground">
            Altura (cm)
            <input
              type="number"
              value={body.height}
              onChange={(e) => setBody({ ...body, height: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none"
            />
          </label>
          <label className="text-xs text-muted-foreground">
            Peso (kg)
            <input
              type="number"
              value={body.weight}
              onChange={(e) => setBody({ ...body, weight: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none"
            />
          </label>
        </div>
        <label className="mt-3 block text-xs text-muted-foreground">
          Nível de atividade
          <select
            value={body.level}
            onChange={(e) => setBody({ ...body, level: e.target.value })}
            className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm text-foreground outline-none"
          >
            <option value="1.2">Sedentário</option>
            <option value="1.375">Leve</option>
            <option value="1.55">Moderado</option>
            <option value="1.725">Intenso</option>
            <option value="1.9">Atleta</option>
          </select>
        </label>
        <div className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Basal (BMR)</span>
            <span className="font-semibold">{Math.round(bmr)} kcal</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Gasto diário (TDEE)</span>
            <span className="font-semibold">{Math.round(tdee)} kcal</span>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Estimativa. Use como referência.
        </p>
      </section>
    </>
  );
}
