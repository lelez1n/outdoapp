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

const REGIONAL_ALIASES: Record<string, string> = {
  aipim: "mandioca",
  macaxeira: "mandioca",
  macaxera: "mandioca",
  jerimum: "abobora",
  bergamota: "tangerina",
  mexerica: "tangerina",
  "batata baroa": "mandioquinha",
  "batata salsa": "mandioquinha",
  "mandioca salsa": "mandioquinha",
  cacetinho: "pao frances",
  "pao de sal": "pao frances",
  "pao careca": "pao frances",
  guisado: "carne bovina",
  "carne moida": "carne bovina",
  "carne moida bovina": "carne bovina",
};

const REGIONAL_ALIAS_HINTS: Record<string, string> = {
  guisado: "carne bovina — escolha o corte/preparo mais próximo",
  "carne moida": "carne bovina — o corte usado muda os macros",
  "carne moida bovina": "carne bovina — o corte usado muda os macros",
};

const SEARCH_ALIASES: Record<string, string> = {
  ...REGIONAL_ALIASES,
  "arroz branco": "arroz",
  "arroz branco comum": "arroz",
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
  return SEARCH_ALIASES[normalized] ?? normalized;
}

export function regionalAliasHint(value: string) {
  const normalized = normalizeFoodText(value);
  if (REGIONAL_ALIAS_HINTS[normalized]) return REGIONAL_ALIAS_HINTS[normalized];
  const canonical = REGIONAL_ALIASES[normalized];
  return canonical && canonical !== normalized ? canonical : null;
}

function inferredPreparation(food: TacoFoodSummary) {
  const explicit = normalizeFoodText(food.preparation ?? "");
  if (explicit) return explicit;
  const source = normalizeFoodText(food.description);
  const terms = ["cozido", "cozida", "grelhado", "grelhada", "assado", "assada", "refogado", "refogada", "frito", "frita", "cru", "crua", "torrado", "torrada"];
  return terms.find((term) => source.includes(term)) ?? "";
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

function friendlyFoodDescription(food: TacoFoodSummary) {
  const original = String(food.description || "").trim();
  const normalizedOriginal = normalizeFoodText(original);
  const baseRaw = String(food.base_name || original.split(",")[0] || original).trim();
  const base = normalizeFoodText(baseRaw);
  const qualifierSource = normalizeFoodText(`${food.qualifiers ?? ""} ${original}`);
  const prepRaw = inferredPreparation(food);
  const prep = preparationLabel(prepRaw || food.preparation);
  const prepSuffix = prep === "Como está na tabela" ? "" : ` ${prep.toLowerCase()}`;

  if (base === "arroz" || normalizedOriginal.startsWith("arroz")) {
    if (qualifierSource.includes("integral")) return `Arroz integral${prepSuffix}`;
    if (qualifierSource.includes("tipo 1") || qualifierSource.includes("tipo 2")) return `Arroz branco${prepSuffix}`;
    if (!qualifierSource.includes("carreteiro")) return `Arroz${prepSuffix}`;
  }

  if ((base === "feijao" || normalizedOriginal.startsWith("feijao")) && prepSuffix) {
    const color = ["preto", "carioca", "fradinho", "branco", "roxinho"].find((term) => qualifierSource.includes(term));
    return color ? `Feijão ${color}${prepSuffix}` : `Feijão${prepSuffix}`;
  }

  if ((base.includes("frango") || normalizedOriginal.includes("frango")) && qualifierSource.includes("peito")) {
    return `Peito de frango${prepSuffix}`;
  }

  return original;
}

function toSummary(item: any): TacoFoodSummary {
  const summary: TacoFoodSummary = {
    id: Number(item.id),
    description: String(item.description ?? item.name ?? ""),
    category: item.category ?? null,
    base_name: item.base_name ?? null,
    preparation: item.preparation ?? null,
    qualifiers: item.qualifiers ?? null,
  };
  return { ...summary, description: friendlyFoodDescription(summary) };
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
        .map((item: any) => toSummary(item))
        .filter((item: TacoFoodSummary) => Number.isFinite(item.id) && item.description);
    });
  }
  return foodsPromise;
}

function foodSearchScore(food: TacoFoodSummary, rawQuery: string) {
  const query = canonicalFoodQuery(rawQuery);
  if (!query) return -1;
  const description = normalizeFoodText(food.description);
  const base = normalizeFoodText(food.base_name ?? food.description.split(",")[0] ?? "");
  const qualifiers = normalizeFoodText(`${food.qualifiers ?? ""} ${food.description}`);
  const prep = inferredPreparation(food);
  const tokens = query.split(" ").filter(Boolean);
  const searchable = `${description} ${base} ${qualifiers} ${prep}`;
  if (!tokens.every((token) => searchable.includes(token))) return -1;

  let score = 0;
  if (base === query) score += 100;
  if (description === query) score += 90;
  if (description.startsWith(query)) score += 60;
  if (base.startsWith(query)) score += 50;
  if (description.includes(query)) score += 35;

  const queryMentionsPreparation = ["cru", "crua", "cozido", "cozida", "frito", "frita", "assado", "assada", "grelhado", "grelhada", "refogado", "refogada"].some((term) => query.includes(term));
  if (!queryMentionsPreparation) {
    if (prep === "cozido" || prep === "cozida") score += 40;
    else if (prep === "grelhado" || prep === "grelhada") score += 24;
    else if (prep === "assado" || prep === "assada") score += 20;
    else if (prep === "refogado" || prep === "refogada") score += 18;
    else if (prep === "frito" || prep === "frita") score += 8;
    else if (prep === "cru" || prep === "crua") score -= 30;
  }

  if (query === "arroz") {
    if (base === "arroz" || description.startsWith("arroz")) score += 40;
    if (qualifiers.includes("tipo 1")) score += 55;
    if (prep === "cozido" || prep === "cozida") score += 60;
    if (qualifiers.includes("tipo 2")) score -= 20;
    if (qualifiers.includes("integral")) score += 10;
    if (qualifiers.includes("carreteiro") || description.includes("carreteiro")) score -= 70;
  }

  if (query === "carne" || query === "carne bovina") {
    const commonCuts = ["patinho", "acem", "coxao mole", "coxao duro", "alcatra", "contrafile", "maminha", "musculo"];
    const offal = ["bucho", "figado", "lingua", "miolo", "rim", "rabo"];
    if (commonCuts.some((term) => searchable.includes(term))) score += 18;
    if (offal.some((term) => searchable.includes(term))) score -= 35;
    if (prep === "cozido" || prep === "refogado") score += 14;
  }

  if (query === "frango" || query === "peito de frango") {
    if (searchable.includes("peito")) score += 35;
    if (prep === "grelhado" || prep === "cozido" || prep === "assado") score += 15;
    if (searchable.includes("figado") || searchable.includes("coracao")) score -= 22;
  }

  score -= description.length / 100;
  return score;
}

export async function searchTacoFoods(query: string, limit = 12) {
  const foods = await loadTacoFoods();
  const ranked = foods
    .map((food) => ({ food, score: foodSearchScore(food, query) }))
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score || a.food.description.localeCompare(b.food.description, "pt-BR"));

  const seen = new Set<string>();
  const result: TacoFoodSummary[] = [];
  for (const { food } of ranked) {
    const key = normalizeFoodText(food.description);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(food);
    if (result.length >= limit) break;
  }
  return result;
}

export function loadTacoFood(id: number) {
  if (!detailCache.has(id)) {
    detailCache.set(
      id,
      fetchJson(`${TACO_BASE}/foods/${id}.json`).then((item: any) => {
        const summary = toSummary({ ...item, id: item.id ?? id });
        return {
          ...item,
          ...summary,
          energy_kcal: item.energy_kcal == null ? null : Number(item.energy_kcal),
          protein_g: item.protein_g == null ? null : Number(item.protein_g),
          lipids_g: item.lipids_g == null ? null : Number(item.lipids_g),
          carbohydrate_g: item.carbohydrate_g == null ? null : Number(item.carbohydrate_g),
        } as TacoFood;
      }),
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
          const summaries = list
            .map((item: any) => toSummary(item))
            .filter((item: TacoFoodSummary) => Number.isFinite(item.id) && item.description);
          const seen = new Set<string>();
          return summaries.filter((item: TacoFoodSummary) => {
            const prep = preparationLabel(inferredPreparation(item) || item.preparation).toLowerCase();
            if (seen.has(prep)) return false;
            seen.add(prep);
            return true;
          });
        })
        .catch(() => []),
    );
  }
  return variantCache.get(id)!;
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
