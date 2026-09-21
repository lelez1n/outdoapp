import { useEffect, useMemo, useState } from "react";
import { Bookmark, Camera, Check, ChevronDown, LoaderCircle, Pencil, Plus, Search, Trash2, Utensils, X } from "lucide-react";
import { WEEKDAYS, addDays, startOfWeek, todayKey, uid, useStored } from "@/lib/store";
import {
  loadTacoFood,
  loadTacoVariants,
  preparationLabel,
  regionalAliasHint,
  scaleNutrition,
  searchTacoFoods,
  type ScaledNutrition,
  type TacoFood,
  type TacoFoodSummary,
} from "@/lib/nutrition";

type Meal = {
  id: string;
  day?: number;
  date?: string;
  mealType?: string;
  name: string;
  protein: number;
  carbs: number;
  fat: number;
  items?: MealItem[];
};
type MealItem = {
  foodId: number;
  name: string;
  preparation: string;
  grams: number;
  nutrition: ScaledNutrition;
};
type PlateItem = MealItem & { id: string };
type SavedMeal = {
  id: string;
  name: string;
  mealType: string;
  protein: number;
  carbs: number;
  fat: number;
  items: MealItem[];
};

type BodyProfile = { sex: string; age: number; height: number; weight: number; level: string };

type ActivityLevel = {
  value: string;
  label: string;
  description: string;
};

const ACTIVITY_LEVELS: ActivityLevel[] = [
  { value: "1.2", label: "Sedentário", description: "Pouco ou nenhum exercício na semana; rotina majoritariamente sentada." },
  { value: "1.375", label: "Leve", description: "Exercício leve em torno de 1 a 3 dias por semana." },
  { value: "1.55", label: "Moderado", description: "Treinos ou atividade física moderada cerca de 3 a 5 dias por semana." },
  { value: "1.725", label: "Intenso", description: "Exercício intenso em torno de 6 a 7 dias por semana." },
  { value: "1.9", label: "Muito intenso", description: "Treino pesado quase todos os dias, esporte competitivo ou trabalho físico muito exigente." },
];

const MEAL_TYPES = ["Café da manhã", "Almoço", "Lanche da tarde", "Jantar", "Ceia", "Outra"] as const;

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

function shortDate(date: Date) {
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function DietTab() {
  const [meals, setMeals, mealsLoaded] = useStored<Meal[]>("meals", []);
  const [savedMeals, setSavedMeals] = useStored<SavedMeal[]>("savedMeals", []);
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [tdeeOpen, setTdeeOpen] = useState(false);
  const [mealType, setMealType] = useState<string>("Almoço");
  const [body, setBody] = useStored<BodyProfile>("body", { sex: "m", age: 25, height: 170, weight: 70, level: "1.55" });
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TacoFoodSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [selected, setSelected] = useState<TacoFood | null>(null);
  const [variants, setVariants] = useState<TacoFoodSummary[]>([]);
  const [loadingFood, setLoadingFood] = useState(false);
  const [grams, setGrams] = useState("100");
  const [plate, setPlate] = useState<PlateItem[]>([]);
  const [calculated, setCalculated] = useState(false);
  const [registered, setRegistered] = useState(false);

  const weekStart = startOfWeek();
  const selectedDate = addDays(weekStart, day);
  const selectedDateKey = todayKey(selectedDate);

  useEffect(() => {
    if (!mealsLoaded || !meals.some((meal) => !meal.date && typeof meal.day === "number")) return;
    setMeals((current) => current.map((meal) => {
      if (meal.date || typeof meal.day !== "number") return meal;
      return { ...meal, date: todayKey(addDays(weekStart, meal.day)) };
    }));
  }, [mealsLoaded, meals, setMeals]);

  const dayMeals = meals.filter((meal) => meal.date === selectedDateKey || (!meal.date && meal.day === day));
  const groupedMeals = useMemo(() => {
    const groups = new Map<string, Meal[]>();
    dayMeals.forEach((meal) => {
      const group = meal.mealType || "Refeição";
      groups.set(group, [...(groups.get(group) ?? []), meal]);
    });
    return Array.from(groups.entries()).sort(([a], [b]) => {
      const ai = MEAL_TYPES.indexOf(a as (typeof MEAL_TYPES)[number]);
      const bi = MEAL_TYPES.indexOf(b as (typeof MEAL_TYPES)[number]);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
  }, [dayMeals]);

  const totals = dayMeals.reduce(
    (acc, meal) => ({ protein: acc.protein + meal.protein, carbs: acc.carbs + meal.carbs, fat: acc.fat + meal.fat }),
    { protein: 0, carbs: 0, fat: 0 },
  );
  const kcal = totals.protein * 4 + totals.carbs * 4 + totals.fat * 9;
  const bmr = body.sex === "m"
    ? 10 * body.weight + 6.25 * body.height - 5 * body.age + 5
    : 10 * body.weight + 6.25 * body.height - 5 * body.age - 161;
  const tdee = bmr * Number(body.level);
  const activityLevel = ACTIVITY_LEVELS.find((item) => item.value === body.level) ?? ACTIVITY_LEVELS[2];

  const plateTotals = useMemo(
    () => plate.reduce(
      (acc, item) => ({
        calories: acc.calories + item.nutrition.calories,
        protein: acc.protein + item.nutrition.protein,
        carbs: acc.carbs + item.nutrition.carbs,
        fat: acc.fat + item.nutrition.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    ),
    [plate],
  );

  const runSearch = async () => {
    if (!query.trim() || searching) return;
    setSearching(true);
    setSearchError("");
    setSelected(null);
    setVariants([]);
    setRegistered(false);
    try {
      const found = await searchTacoFoods(query.trim(), 12);
      setResults(found);
      if (!found.length) {
        setSearchError("Não encontrei esse alimento com segurança. Tente outro nome ou uma descrição mais específica.");
      }
    } catch {
      setResults([]);
      setSearchError("A base nutricional não carregou agora. Tente novamente em instantes.");
    } finally {
      setSearching(false);
    }
  };

  const chooseFood = async (food: TacoFoodSummary) => {
    setLoadingFood(true);
    setSearchError("");
    setRegistered(false);
    try {
      const [detail, related] = await Promise.all([loadTacoFood(food.id), loadTacoVariants(food.id)]);
      setSelected(detail);
      const all = [detail, ...related];
      const seenPrep = new Set<string>();
      const clean = all.filter((item) => {
        const prep = preparationLabel(item.preparation).toLowerCase();
        if (seenPrep.has(prep)) return false;
        seenPrep.add(prep);
        return true;
      });
      setVariants(clean);
      setResults([]);
      setQuery(detail.base_name || query || detail.description.split(",")[0] || detail.description);
    } catch {
      setSearchError("Não consegui carregar os dados desse alimento. Escolha outro resultado.");
    } finally {
      setLoadingFood(false);
    }
  };

  const chooseVariant = async (variant: TacoFoodSummary) => {
    if (variant.id === selected?.id) return;
    setLoadingFood(true);
    setSearchError("");
    try {
      setSelected(await loadTacoFood(variant.id));
    } catch {
      setSearchError("Não consegui carregar esse preparo agora.");
    } finally {
      setLoadingFood(false);
    }
  };

  const addFoodToPlate = () => {
    if (!selected) return;
    const amount = Math.max(1, Number(grams.replace(",", ".")) || 0);
    const nutrition = scaleNutrition(selected, amount);
    if (!nutrition) {
      setSearchError("Esse item não tem os macronutrientes completos na base. Escolha outra variação.");
      return;
    }
    setPlate((prev) => [
      ...prev,
      {
        id: uid(),
        foodId: selected.id,
        name: selected.description || selected.base_name || "Alimento",
        preparation: preparationLabel(selected.preparation),
        grams: amount,
        nutrition,
      },
    ]);
    setCalculated(false);
    setRegistered(false);
    setSelected(null);
    setVariants([]);
    setResults([]);
    setQuery("");
    setGrams("100");
    setSearchError("");
  };

  const updatePlateGrams = (itemId: string, nextValue: string) => {
    const nextGrams = Math.max(1, Number(nextValue.replace(",", ".")) || 1);
    setPlate((current) => current.map((item) => {
      if (item.id !== itemId || item.grams <= 0) return item;
      const ratio = nextGrams / item.grams;
      return {
        ...item,
        grams: nextGrams,
        nutrition: {
          calories: item.nutrition.calories * ratio,
          protein: item.nutrition.protein * ratio,
          carbs: item.nutrition.carbs * ratio,
          fat: item.nutrition.fat * ratio,
        },
      };
    }));
    setCalculated(false);
    setRegistered(false);
  };

  const closeBuilder = () => {
    setBuilderOpen(false);
    setEditingMealId(null);
    setPlate([]);
    setCalculated(false);
    setRegistered(false);
  };

  const startNewMeal = () => {
    if (builderOpen && !editingMealId) {
      closeBuilder();
      return;
    }
    setEditingMealId(null);
    setPlate([]);
    setCalculated(false);
    setRegistered(false);
    setBuilderOpen(true);
  };

  const useSavedMeal = (saved: SavedMeal) => {
    setMealType(mealType || saved.mealType);
    setPlate(saved.items.map((item) => ({ ...item, id: uid() })));
    setCalculated(false);
    setRegistered(false);
    setSearchError("");
    setSelected(null);
    setVariants([]);
    setResults([]);
    setQuery("");
    setBuilderOpen(true);
  };

  const saveMealForReuse = (meal: Meal) => {
    const items = meal.items ?? [];
    if (!items.length) return;

    const key = JSON.stringify(items.map((item) => [item.foodId, item.name, item.preparation, item.grams]));
    setSavedMeals((current) => {
      const existing = current.find((item) =>
        JSON.stringify(item.items.map((entry) => [entry.foodId, entry.name, entry.preparation, entry.grams])) === key,
      );
      if (existing) return current;

      return [
        {
          id: uid(),
          name: meal.name,
          mealType: meal.mealType || "Outra",
          protein: meal.protein,
          carbs: meal.carbs,
          fat: meal.fat,
          items,
        },
        ...current,
      ].slice(0, 12);
    });
  };

  const startEditMeal = (meal: Meal) => {
    const storedItems = meal.items?.length
      ? meal.items
      : [{
          foodId: 0,
          name: meal.name,
          preparation: "Registro anterior · quantidade não informada",
          grams: 0,
          nutrition: {
            calories: meal.protein * 4 + meal.carbs * 4 + meal.fat * 9,
            protein: meal.protein,
            carbs: meal.carbs,
            fat: meal.fat,
          },
        }];
    setEditingMealId(meal.id);
    setMealType(meal.mealType || "Outra");
    setPlate(storedItems.map((item) => ({ ...item, id: uid() })));
    setCalculated(true);
    setRegistered(false);
    setBuilderOpen(true);
  };

  const removeMeal = (meal: Meal) => {
    if (!window.confirm(`Excluir a refeição “${meal.name}”?`)) return;
    setMeals((prev) => prev.filter((item) => item.id !== meal.id));
    if (editingMealId === meal.id) closeBuilder();
  };

  const registerPlate = () => {
    if (!plate.length) return;
    const names = plate.map((item) => item.name).filter((name, index, array) => array.indexOf(name) === index);
    const nextMeal: Meal = {
      id: editingMealId ?? uid(),
      day,
      date: selectedDateKey,
      mealType,
      name: names.length <= 3 ? names.join(" + ") : `Refeição com ${names.length} alimentos`,
      protein: round1(plateTotals.protein),
      carbs: round1(plateTotals.carbs),
      fat: round1(plateTotals.fat),
      items: plate.map((item) => ({
        foodId: item.foodId,
        name: item.name,
        preparation: item.preparation,
        grams: item.grams,
        nutrition: item.nutrition,
      })),
    };
    setMeals((prev) => editingMealId
      ? prev.map((meal) => meal.id === editingMealId ? nextMeal : meal)
      : [...prev, nextMeal]);
    if (!editingMealId) {
      saveMealForReuse(nextMeal);
    } else {
      saveMealForReuse(nextMeal);
    }
    setRegistered(true);
    setPlate([]);
    setCalculated(false);
    setEditingMealId(null);
  };

  const aliasHint = regionalAliasHint(query);
  const selectedNutrition = selected ? scaleNutrition(selected, Math.max(1, Number(grams.replace(",", ".")) || 0)) : null;

  return (
    <>
      <div className="mt-5 rounded-2xl border border-border/70 bg-card/70 p-1.5 shadow-sm"><div className="no-scrollbar flex gap-1 overflow-x-auto pb-0.5">
        {WEEKDAYS.map((weekday, index) => {
          const date = addDays(weekStart, index);
          return (
            <button
              key={weekday}
              type="button"
              onClick={() => {
                closeBuilder();
                setDay(index);
              }}
              className={`min-w-[72px] shrink-0 rounded-xl px-3 py-2.5 text-[10px] font-semibold leading-tight ${day === index ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              <span className="block">{weekday}</span>
              <span className="mt-0.5 block text-[8px] opacity-70">{shortDate(date)}</span>
            </button>
          );
        })}
        </div></div>

      <section className="gold-card mt-4 overflow-hidden p-0">
        <div className="flex min-w-0 items-start justify-between gap-3 p-4 min-[390px]:p-5">
          <div className="min-w-0 flex-1">
            <p className="outdo-eyebrow">DIETA / HOJE</p>
            <h2 className="mt-1 break-words font-display text-lg font-extrabold leading-tight min-[390px]:text-xl">{WEEKDAYS[day]} · {shortDate(selectedDate)}</h2>
          </div>
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Utensils className="h-5 w-5" /></div>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-border/60 bg-background/20 p-3">
          <button
            type="button"
            onClick={startNewMeal}
            className="flex items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/[0.055] py-3 text-xs font-semibold text-primary"
          >
            <Plus className="h-4 w-4" /> Montar refeição
          </button>
          <button
            type="button"
            disabled
            className="flex items-center justify-center gap-2 rounded-xl border border-border py-3 text-xs font-semibold text-muted-foreground opacity-60"
            title="A análise por foto será uma facilidade premium em uma próxima etapa."
          >
            <Camera className="h-4 w-4" /> Foto IA · em breve
          </button>
        </div>
        <div className="border-t border-border/50 px-4 py-2.5"><p className="text-[9px] leading-relaxed text-muted-foreground">Macros calculados com base na TACO (NEPA/Unicamp).</p></div>
      </section>

      {builderOpen ? (
        <section className="card-surface mt-3 overflow-hidden p-0">
          <div className="flex items-start justify-between gap-3 border-b border-border/60 bg-secondary/20 p-4">
            <div>
              <p className="outdo-eyebrow">{editingMealId ? "EDITAR REFEIÇÃO" : "NOVA REFEIÇÃO"}</p>
              <h3 className="mt-1 font-display text-lg font-extrabold">{editingMealId ? "Ajuste sua refeição" : "Monte o que você comeu"}</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Escolha a refeição, adicione os alimentos e informe as gramas.</p>
            </div>
            <button type="button" onClick={closeBuilder} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground" aria-label="Fechar montagem da refeição"><X className="h-4 w-4" /></button>
          </div>

          <div className="p-4 pt-3"><div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {MEAL_TYPES.map((type) => (
              <button key={type} type="button" onClick={() => setMealType(type)} className={`shrink-0 rounded-full border px-3 py-2 text-[10px] font-semibold ${mealType === type ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground"}`}>
                {type}
              </button>
            ))}
          </div>

          {savedMeals.length ? (
            <div className="mt-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="outdo-eyebrow">REPETIR REFEIÇÃO</p>
                  <p className="mt-1 text-xs text-muted-foreground">Use algo que você já salvou em qualquer refeição.</p>
                </div>
                <Bookmark className="h-4 w-4 shrink-0 text-primary" />
              </div>
              <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
                {savedMeals.slice(0, 8).map((saved) => (
                  <button
                    key={saved.id}
                    type="button"
                    onClick={() => useSavedMeal(saved)}
                    className="min-w-[170px] max-w-[210px] shrink-0 rounded-xl border border-border bg-secondary/60 px-3 py-2.5 text-left transition-colors hover:border-primary/35 hover:bg-primary/[0.04]"
                  >
                    <p className="break-words text-xs font-bold leading-tight">{saved.name}</p>
                    <p className="mt-1 truncate text-[9px] text-muted-foreground">{saved.mealType} · {saved.items.length} {saved.items.length === 1 ? "item" : "itens"}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-4 flex gap-2">
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setResults([]);
                setSelected(null);
                setVariants([]);
                setSearchError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void runSearch();
                }
              }}
              placeholder="Ex: arroz, aipim, frango, guisado..."
              className="min-w-0 flex-1 rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/60"
            />
            <button type="button" onClick={() => void runSearch()} disabled={searching || !query.trim()} className="outdo-primary-button grid h-12 w-12 shrink-0 place-items-center rounded-xl disabled:opacity-50" aria-label="Buscar alimento">
              {searching ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </button>
          </div>

          {aliasHint ? <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">Entendi <strong className="text-foreground">{query}</strong> como <strong className="text-foreground">{aliasHint}</strong>.</p> : null}

          {results.length ? (
            <div className="mt-3 max-h-60 space-y-1.5 overflow-y-auto rounded-xl border border-border bg-background/40 p-2">
              {results.map((food) => (
                <button key={food.id} type="button" onClick={() => void chooseFood(food)} className="w-full rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-secondary">
                  <p className="text-xs font-semibold">{food.description}</p>
                  <p className="mt-0.5 text-[9px] text-muted-foreground">{food.category || "Tabela TACO"}</p>
                </button>
              ))}
            </div>
          ) : null}

          {loadingFood ? <div className="mt-3 flex items-center gap-2 rounded-xl bg-secondary px-3 py-3 text-xs text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" /> Carregando alimento...</div> : null}

          {searchError ? (
            <div className="mt-3 rounded-xl border border-warning/25 bg-warning/[0.07] p-3">
              <p className="text-xs font-semibold">Não vou adivinhar esse alimento</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{searchError}</p>
            </div>
          ) : null}

          {selected ? (
            <div className="mt-4 rounded-2xl border border-border bg-secondary/35 p-4">
              <p className="text-sm font-bold">{selected.description}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Valores nutricionais por 100 g na TACO.</p>

              <div className="mt-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Como foi preparado?</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {variants.length ? variants.map((variant) => (
                    <button key={variant.id} type="button" onClick={() => void chooseVariant(variant)} className={`rounded-full border px-3 py-2 text-[10px] font-semibold ${variant.id === selected.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground"}`}>
                      {preparationLabel(variant.preparation)}
                    </button>
                  )) : <span className="rounded-full border border-border bg-background px-3 py-2 text-[10px] font-semibold text-muted-foreground">{preparationLabel(selected.preparation)}</span>}
                </div>
                <p className="mt-2 text-[9px] leading-relaxed text-muted-foreground">Só mostramos preparos com dado nutricional disponível para esse alimento. Assim o Outdo não inventa macros.</p>
              </div>

              <label className="mt-4 block text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Quantidade
                <div className="mt-2 flex items-center gap-2">
                  <input value={grams} onChange={(event) => setGrams(event.target.value)} inputMode="decimal" className="min-w-0 flex-1 rounded-xl border border-border bg-input px-4 py-3 text-sm text-foreground outline-none focus:border-primary/60" />
                  <span className="text-xs font-bold text-muted-foreground">gramas</span>
                </div>
              </label>

              {selectedNutrition ? (
                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  <MiniMacro label="kcal" value={selectedNutrition.calories} />
                  <MiniMacro label="Prot" value={selectedNutrition.protein} suffix="g" />
                  <MiniMacro label="Carb" value={selectedNutrition.carbs} suffix="g" />
                  <MiniMacro label="Gord" value={selectedNutrition.fat} suffix="g" />
                </div>
              ) : null}

              <button type="button" onClick={addFoodToPlate} className="outdo-primary-button mt-3 w-full rounded-xl py-3 text-sm">Adicionar alimento</button>
            </div>
          ) : null}

          {plate.length ? (
            <div className="mt-5">
              <div className="flex items-end justify-between gap-3">
                <div><p className="outdo-eyebrow">{mealType}</p><h4 className="mt-1 font-display text-base font-extrabold">{plate.length} {plate.length === 1 ? "alimento" : "alimentos"}</h4></div>
                <button type="button" onClick={() => { setPlate([]); setCalculated(false); }} className="text-[10px] font-semibold text-muted-foreground">Limpar</button>
              </div>

              <div className="mt-3 space-y-2">
                {plate.map((item) => (
                  <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_72px_auto] items-center gap-2 rounded-xl border border-border bg-background/45 px-3.5 py-3">
                    <div className="min-w-0"><p className="truncate text-xs font-bold">{item.name}</p><p className="mt-0.5 truncate text-[9px] text-muted-foreground">{item.preparation}</p></div>
                    {item.grams > 0 ? (
                      <label className="flex items-center gap-1 rounded-lg border border-border bg-input px-2 py-1.5 text-[9px] text-muted-foreground">
                        <input type="number" min="1" step="1" value={item.grams} onChange={(event) => updatePlateGrams(item.id, event.target.value)} className="min-w-0 w-full bg-transparent text-right text-xs font-semibold text-foreground outline-none" aria-label={`Gramas de ${item.name}`} /> g
                      </label>
                    ) : <span className="text-right text-[9px] text-muted-foreground">sem gramas</span>}
                    <button type="button" onClick={() => { setPlate((prev) => prev.filter((entry) => entry.id !== item.id)); setCalculated(false); }} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:text-destructive" aria-label={`Remover ${item.name}`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>

              <button type="button" onClick={() => setCalculated(true)} className="outdo-primary-button mt-3 w-full rounded-xl py-3 text-sm">Calcular macros</button>

              {calculated ? (
                <div className="mt-3 rounded-2xl border border-primary/25 bg-primary/[0.055] p-4">
                  <div className="flex items-end justify-between gap-3">
                    <div><p className="text-[10px] text-muted-foreground">Estimativa da refeição</p><p className="mt-1 font-display text-2xl font-extrabold">{Math.round(plateTotals.calories)} kcal</p></div>
                    <Check className="h-5 w-5 text-primary" />
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <Macro label="Proteína" value={plateTotals.protein} />
                    <Macro label="Carbo" value={plateTotals.carbs} />
                    <Macro label="Gordura" value={plateTotals.fat} />
                  </div>
                  <button type="button" onClick={registerPlate} className="mt-3 w-full rounded-xl border border-primary/30 bg-background py-3 text-sm font-bold text-primary">{editingMealId ? "Salvar alterações" : `Salvar em ${mealType.toLowerCase()}`}</button>
                </div>
              ) : null}
            </div>
          ) : null}

          {registered ? <div className="mt-3 flex items-center gap-2 rounded-xl border border-success/25 bg-success/[0.07] px-3 py-3 text-xs font-semibold text-success"><Check className="h-4 w-4" /> Refeição salva em {shortDate(selectedDate)}.</div> : null}

          <p className="mt-4 text-[9px] leading-relaxed text-muted-foreground">Fonte nutricional: TACO/NEPA-Unicamp. Os valores são calculados proporcionalmente às gramas informadas. Marcas, receitas e quantidade real de óleo podem alterar o resultado.</p></div></section>
      ) : null}

      <section className="mt-6">
        <div className="flex items-end justify-between gap-3 px-1">
          <div><p className="outdo-eyebrow">REGISTROS</p><h3 className="mt-1 font-display text-lg font-extrabold">O que você comeu</h3></div>
          <span className="rounded-full bg-secondary px-2.5 py-1 text-[9px] font-semibold text-muted-foreground">{dayMeals.length} {dayMeals.length === 1 ? "refeição" : "refeições"}</span>
        </div>

        {groupedMeals.length ? (
          <div className="mt-3 space-y-4">
            {groupedMeals.map(([group, entries]) => (
              <section key={group}>
                <div className="mb-2 flex items-center justify-between gap-3 px-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    <p className="truncate text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">{group}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-secondary px-2 py-1 text-[8px] font-semibold text-muted-foreground">
                    {entries.length} {entries.length === 1 ? "registro" : "registros"}
                  </span>
                </div>

                <div className="card-surface divide-y divide-border/70 overflow-hidden">
                  {entries.map((meal) => (
                    <article key={meal.id} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-bold leading-tight">{meal.name}</p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <span className="rounded-full bg-primary/10 px-2 py-1 text-[8px] font-semibold text-primary">P {round1(meal.protein)}g</span>
                            <span className="rounded-full bg-secondary px-2 py-1 text-[8px] font-semibold text-muted-foreground">C {round1(meal.carbs)}g</span>
                            <span className="rounded-full bg-secondary px-2 py-1 text-[8px] font-semibold text-muted-foreground">G {round1(meal.fat)}g</span>
                          </div>

                          {meal.items?.length ? (
                            <ul className="mt-3 space-y-1.5 border-t border-border/70 pt-3">
                              {meal.items.map((item, itemIndex) => (
                                <li key={`${item.foodId}-${itemIndex}`} className="flex min-w-0 items-center justify-between gap-3 text-[9px] text-muted-foreground">
                                  <span className="min-w-0 break-words">{item.name}</span>
                                  <span className="shrink-0">{item.grams > 0 ? `${item.grams} g` : "quantidade não informada"}</span>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button type="button" onClick={() => saveMealForReuse(meal)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-primary" aria-label={`Salvar ${meal.name} para repetir`} title="Salvar para repetir">
                            <Bookmark className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => startEditMeal(meal)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label={`Editar ${meal.name}`}>
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => removeMeal(meal)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive" aria-label={`Excluir ${meal.name}`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : <div className="card-surface mt-3 px-4 py-8 text-center text-xs text-muted-foreground">Nenhuma refeição salva para este dia.</div>}
      </section>

      <section className="card-surface mt-5 overflow-hidden">
        <div className="flex items-end justify-between gap-3 border-b border-border/60 bg-secondary/20 p-4"><div><p className="outdo-eyebrow">RESUMO DO DIA</p><p className="mt-1 font-display text-2xl font-extrabold">{Math.round(kcal)} <span className="text-sm font-semibold text-muted-foreground">kcal</span></p></div><Utensils className="h-5 w-5 text-primary" /></div><div className="grid grid-cols-3 divide-x divide-border/60"><Macro label="Proteína" value={totals.protein} /><Macro label="Carbo" value={totals.carbs} /><Macro label="Gordura" value={totals.fat} /></div>
      </section>

      <section className="card-surface mt-5 overflow-hidden">
        <button type="button" onClick={() => setTdeeOpen((value) => !value)} className="flex w-full items-center justify-between gap-3 p-4 text-left">
          <div>
            <h2 className="font-display text-lg font-extrabold">Gasto diário estimado</h2>
            <p className="mt-1 text-xs text-muted-foreground">Calcule uma estimativa com seus dados e nível de atividade.</p>
          </div>
          <ChevronDown className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${tdeeOpen ? "rotate-180" : ""}`} />
        </button>

        {tdeeOpen ? (
          <div className="border-t border-border p-4">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] text-muted-foreground">Sexo<select value={body.sex} onChange={(event) => setBody({ ...body, sex: event.target.value })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm text-foreground outline-none"><option value="m">Masculino</option><option value="f">Feminino</option></select></label>
              <label className="text-[10px] text-muted-foreground">Idade<input type="number" value={body.age} onChange={(event) => setBody({ ...body, age: Number(event.target.value) })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none" /></label>
              <label className="text-[10px] text-muted-foreground">Altura (cm)<input type="number" value={body.height} onChange={(event) => setBody({ ...body, height: Number(event.target.value) })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none" /></label>
              <label className="text-[10px] text-muted-foreground">Peso (kg)<input type="number" value={body.weight} onChange={(event) => setBody({ ...body, weight: Number(event.target.value) })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm outline-none" /></label>
            </div>
            <label className="mt-3 block text-[10px] text-muted-foreground">Nível de atividade<select value={body.level} onChange={(event) => setBody({ ...body, level: event.target.value })} className="mt-1 w-full rounded-xl bg-input px-3 py-3 text-sm text-foreground outline-none">{ACTIVITY_LEVELS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <div className="mt-2 rounded-xl border border-border bg-secondary/45 px-3 py-3"><p className="text-[10px] font-bold text-foreground">{activityLevel.label}</p><p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{activityLevel.description}</p></div>
            <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
              <div><span className="text-xs text-muted-foreground">Gasto estimado</span><p className="mt-0.5 text-[9px] text-muted-foreground">Estimativa, não diagnóstico clínico.</p></div>
              <span className="font-display text-xl font-extrabold">{Math.round(tdee)} kcal</span>
            </div>
          </div>
        ) : null}
      </section>
    </>
  );
}

function Macro({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-secondary/45 px-2.5 py-3 text-center">
      <p className="text-[9px] text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-lg font-extrabold">≈ {round1(value)}g</p>
    </div>
  );
}

function MiniMacro({ label, value, suffix = "" }: { label: string; value: number; suffix?: string }) {
  return (
    <div className="rounded-lg bg-background/70 px-2 py-2 text-center">
      <p className="text-[8px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-[11px] font-bold">{round1(value)}{suffix}</p>
    </div>
  );
}
