export type TacoFoodSummary = {
  id: number;
  description: string;
  category?: string | null;
  base_name?: string | null;
  preparation?: string | null;
  qualifiers?: string | null;
};

export type TacoFood = TacoFoodSummary & {
  energy_kcal?: number | null;
  protein_g?: number | null;
  lipids_g?: number | null;
  carbohydrate_g?: number | null;
};

export type ScaledNutrition = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

const TACO_BASE = "https://brolesi.github.io/taco";

// Only aliases that are common and reasonably unambiguous are normalized automatically.
// Ambiguous terms should remain as typed so the UI can ask the user to choose a result.
const REGIONAL_ALIASES: Record<string, string> = {
  aipim: "mandioca",
  macaxeira: "mandioca",
  macaxera: "mandioca",
  jerimum: "abobora",
  bergamota: "tangerina",
  mexerica: "tangerina",
  "batata baroa": "mandioquinha",
  "batata salsa": "mandioquinha",
  cacetinho: "pao frances",
};

let foodsPromise: Promise<TacoFoodSummary[]> | null = null;
const detailCache = new Map<number, Promise<TacoFood>>();
const variantCache = new Map<number, Promise<TacoFoodSummary[]>>();

export function normalizeFoodText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function canonicalFoodQuery(value: string) {
  const normalized = normalizeFoodText(value);
  return REGIONAL_ALIASES[normalized] ?? normalized;
}

export function regionalAliasHint(value: string) {
  const normalized = normalizeFoodText(value);
  const canonical = REGIONAL_ALIASES[normalized];
  return canonical && canonical !== normalized ? canonical : null;
}

async function fetchJson(url: string) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`nutrition_lookup_${response.status}`);
  return response.json();
}

export function loadTacoFoods() {
  if (!foodsPromise) {
    foodsPromise = fetchJson(`${TACO_BASE}/foods.json`).then((data) => {
      const list = Array.isArray(data) ? data : data?.foods ?? data?.items ?? [];
      return list
        .map((item: any) => ({
          id: Number(item.id),
          description: String(item.description ?? item.name ?? ""),
          category: item.category ?? null,
          base_name: item.base_name ?? null,
          preparation: item.preparation ?? null,
          qualifiers: item.qualifiers ?? null,
        }))
        .filter((item: TacoFoodSummary) => Number.isFinite(item.id) && item.description);
    });
  }
  return foodsPromise;
}

function foodSearchScore(food: TacoFoodSummary, rawQuery: string) {
  const query = canonicalFoodQuery(rawQuery);
  if (!query) return -1;
  const description = normalizeFoodText(food.description);
  const base = normalizeFoodText(food.base_name ?? "");
  const qualifiers = normalizeFoodText(food.qualifiers ?? "");
  const tokens = query.split(" ").filter(Boolean);
  if (!tokens.every((token) => description.includes(token) || base.includes(token) || qualifiers.includes(token))) return -1;

  let score = 0;
  if (base === query) score += 100;
  if (description === query) score += 90;
  if (description.startsWith(query)) score += 60;
  if (base.startsWith(query)) score += 50;
  if (description.includes(query)) score += 35;
  score -= description.length / 100;
  return score;
}

export async function searchTacoFoods(query: string, limit = 12) {
  const foods = await loadTacoFoods();
  return foods
    .map((food) => ({ food, score: foodSearchScore(food, query) }))
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score || a.food.description.localeCompare(b.food.description, "pt-BR"))
    .slice(0, limit)
    .map((item) => item.food);
}

export function loadTacoFood(id: number) {
  if (!detailCache.has(id)) {
    detailCache.set(
      id,
      fetchJson(`${TACO_BASE}/foods/${id}.json`).then((item: any) => ({
        ...item,
        id: Number(item.id ?? id),
        description: String(item.description ?? item.name ?? "Alimento"),
        category: item.category ?? null,
        base_name: item.base_name ?? null,
        preparation: item.preparation ?? null,
        qualifiers: item.qualifiers ?? null,
        energy_kcal: item.energy_kcal == null ? null : Number(item.energy_kcal),
        protein_g: item.protein_g == null ? null : Number(item.protein_g),
        lipids_g: item.lipids_g == null ? null : Number(item.lipids_g),
        carbohydrate_g: item.carbohydrate_g == null ? null : Number(item.carbohydrate_g),
      })),
    );
  }
  return detailCache.get(id)!;
}

export function loadTacoVariants(id: number) {
  if (!variantCache.has(id)) {
    variantCache.set(
      id,
      fetchJson(`${TACO_BASE}/foods/${id}/variants.json`)
        .then((data: any) => {
          const list = Array.isArray(data) ? data : data?.variants ?? data?.foods ?? data?.items ?? [];
          return list
            .map((item: any) => ({
              id: Number(item.id),
              description: String(item.description ?? item.name ?? ""),
              category: item.category ?? null,
              base_name: item.base_name ?? null,
              preparation: item.preparation ?? null,
              qualifiers: item.qualifiers ?? null,
            }))
            .filter((item: TacoFoodSummary) => Number.isFinite(item.id) && item.description);
        })
        .catch(() => []),
    );
  }
  return variantCache.get(id)!;
}

export function preparationLabel(value?: string | null) {
  const prep = normalizeFoodText(value ?? "");
  const labels: Record<string, string> = {
    cru: "Cru",
    crua: "Cru",
    cozido: "Cozido",
    cozida: "Cozido",
    frito: "Frito",
    frita: "Frito",
    assado: "Assado",
    assada: "Assado",
    grelhado: "Grelhado",
    grelhada: "Grelhado",
    refogado: "Refogado",
    refogada: "Refogado",
    torrado: "Torrado",
    torrada: "Torrado",
  };
  return labels[prep] ?? (value ? value.charAt(0).toUpperCase() + value.slice(1) : "Como está na tabela");
}

export function scaleNutrition(food: TacoFood, grams: number): ScaledNutrition | null {
  const safeGrams = Math.max(0, Number(grams) || 0);
  const protein = Number(food.protein_g);
  const carbs = Number(food.carbohydrate_g);
  const fat = Number(food.lipids_g);
  const calories = Number(food.energy_kcal);
  if (![protein, carbs, fat].every(Number.isFinite)) return null;
  const factor = safeGrams / 100;
  const macroCalories = (protein * 4 + carbs * 4 + fat * 9) * factor;
  return {
    protein: Math.max(0, protein * factor),
    carbs: Math.max(0, carbs * factor),
    fat: Math.max(0, fat * factor),
    calories: Math.max(0, Number.isFinite(calories) ? calories * factor : macroCalories),
  };
}
