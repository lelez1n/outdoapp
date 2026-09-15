import "./lib/error-capture";
import * as serverEntryModule from "@tanstack/react-start/server-entry";
import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

type RuntimeEnv = Record<string, string | undefined>;
type MealRateEntry = { count: number; resetAt: number };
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
type AiProvider = {
  name: "lovable" | "openai";
  url: string;
  model: string;
  headers: Record<string, string>;
};

const serverEntry = ((serverEntryModule as unknown as { default?: ServerEntry }).default ?? serverEntryModule) as ServerEntry;
const mealRate = new Map<string, MealRateEntry>();

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
    },
  });
}

function requestIp(request: Request) {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

function mealRateAllowed(request: Request) {
  const key = requestIp(request);
  const now = Date.now();
  const current = mealRate.get(key);
  if (!current || current.resetAt <= now) {
    mealRate.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (current.count >= 8) return false;
  current.count += 1;
  return true;
}

function sameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return false;
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && !["same-origin", "same-site", "none"].includes(fetchSite)) return false;
  return true;
}

function normalizeMealAnalysis(input: MealAnalysis): MealAnalysis {
  const protein = Math.max(0, Math.round(Number(input.protein) || 0));
  const carbs = Math.max(0, Math.round(Number(input.carbs) || 0));
  const fat = Math.max(0, Math.round(Number(input.fat) || 0));
  const macroCalories = protein * 4 + carbs * 4 + fat * 9;
  const reportedCalories = Math.max(0, Math.round(Number(input.calories) || 0));
  const calorieGap = macroCalories ? Math.abs(reportedCalories - macroCalories) / macroCalories : 0;

  return {
    ...input,
    usable: Boolean(input.usable),
    quality_reason: String(input.quality_reason || "Estimativa visual da refeição.").slice(0, 220),
    name: String(input.name || "Refeição por foto").slice(0, 90),
    calories: calorieGap > 0.18 ? macroCalories : reportedCalories,
    protein,
    carbs,
    fat,
    confidence: Math.max(0, Math.min(1, Number(input.confidence) || 0)),
    foods: Array.isArray(input.foods)
      ? input.foods.slice(0, 12).map((food) => ({
          name: String(food.name || "Alimento").slice(0, 80),
          grams: Math.max(0, Math.round(Number(food.grams) || 0)),
        }))
      : [],
  };
}

function aiProviders(runtimeEnv: RuntimeEnv): AiProvider[] {
  const providers: AiProvider[] = [];
  const lovableKey = runtimeEnv["LOVABLE_API_KEY"]?.trim();
  const openAiKey = runtimeEnv["OPENAI_API_KEY"]?.trim();

  if (lovableKey) {
    providers.push({
      name: "lovable",
      url: "https://ai.gateway.lovable.dev/v1/responses",
      model: runtimeEnv["LOVABLE_MEAL_MODEL"]?.trim() || "openai/gpt-5.5",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "Lovable-API-Key": lovableKey,
        "X-Lovable-AIG-SDK": "outdo-meal-analyzer",
        "Content-Type": "application/json",
      },
    });
  }

  if (openAiKey) {
    providers.push({
      name: "openai",
      url: "https://api.openai.com/v1/responses",
      model: runtimeEnv["OPENAI_MEAL_MODEL"]?.trim() || "gpt-5.6-terra",
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
    });
  }

  return providers;
}

function mealRequestBody(model: string, image: string) {
  return {
    model,
    reasoning: { effort: "medium" },
    max_output_tokens: 1800,
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text:
              "Você é o analisador nutricional visual do Outdo. Analise a foto inteira e entregue a melhor estimativa prática possível para um diário alimentar. Não invente precisão. Marque usable=false SOMENTE se realmente não houver comida identificável, a foto estiver severamente escura/borrada ou o prato estiver praticamente fora do quadro. Se os principais alimentos estiverem reconhecíveis, usable deve ser true. Identifique cada alimento e o preparo provável. Estime o peso COZIDO de cada item em gramas usando área ocupada no prato, espessura, volume aparente, utensílios e tamanho típico do prato como referência. Depois estime proteína, carboidratos e gordura de cada item e some os totais do prato. Considere óleo, molhos e fritura quando forem visualmente plausíveis, sem exagerar. Faça uma checagem final: calorias devem ser coerentes com aproximadamente proteína*4 + carboidratos*4 + gordura*9. Evite subestimar carnes, ovos, laticínios e outras fontes claras de proteína. Em caso de dúvida de porção, use o ponto médio e reduza confidence em vez de rejeitar a foto. Retorne números realistas, nunca todos zerados quando houver uma refeição visível. name e quality_reason devem ser curtos e naturais em português do Brasil.",
          },
          { type: "input_image", image_url: image, detail: "high" },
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
          required: ["usable", "quality_reason", "name", "calories", "protein", "carbs", "fat", "confidence", "foods"],
        },
      },
    },
  };
}

function extractOutputText(payload: any) {
  return (
    payload?.output_text ??
    payload?.output
      ?.flatMap((item: any) => item?.content ?? [])
      .find((item: any) => item?.type === "output_text")?.text
  );
}

async function requestMealAnalysis(providers: AiProvider[], image: string) {
  let lastStatus = 0;
  let lastBody = "";

  for (const provider of providers) {
    try {
      const response = await fetch(provider.url, {
        method: "POST",
        headers: provider.headers,
        body: JSON.stringify(mealRequestBody(provider.model, image)),
        signal: AbortSignal.timeout(40_000),
      });

      if (!response.ok) {
        lastStatus = response.status;
        lastBody = await response.text();
        console.error(`Meal analysis ${provider.name} error`, response.status, lastBody);
        continue;
      }

      const payload = (await response.json()) as any;
      const outputText = extractOutputText(payload);
      if (!outputText) {
        lastStatus = 502;
        lastBody = "provider returned no output_text";
        console.error(`Meal analysis ${provider.name} returned no output text`, payload);
        continue;
      }

      const parsed = JSON.parse(outputText) as MealAnalysis;
      const normalized = normalizeMealAnalysis(parsed);

      if (normalized.usable && normalized.protein === 0 && normalized.carbs === 0 && normalized.fat === 0) {
        lastStatus = 502;
        lastBody = "visible meal returned zero macros";
        console.error(`Meal analysis ${provider.name} returned zero macros for usable meal`, normalized);
        continue;
      }

      return { analysis: normalized, provider: provider.name } as const;
    } catch (error) {
      lastStatus = 500;
      lastBody = error instanceof Error ? error.message : String(error);
      console.error(`Meal analysis ${provider.name} failed`, error);
    }
  }

  return { error: true, status: lastStatus, detail: lastBody } as const;
}

async function maybeHandleMealAnalysis(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (request.method !== "POST" || url.pathname !== "/treinos") return null;

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return null;

  const clone = request.clone();
  let body: { action?: string; image?: string };
  try {
    body = (await clone.json()) as { action?: string; image?: string };
  } catch {
    return json({ error: "Requisição inválida." }, 400);
  }

  if (body.action !== "analyze-meal") return null;
  if (!sameOriginRequest(request)) return json({ error: "Origem não autorizada." }, 403);
  if (!mealRateAllowed(request)) return json({ error: "Muitas análises em pouco tempo. Tente novamente em um minuto." }, 429);
  if (!body.image?.startsWith("data:image/")) return json({ error: "Imagem inválida." }, 400);
  if (body.image.length > 5_500_000) return json({ error: "Imagem muito grande. Envie uma foto menor." }, 413);

  const processEnv = (globalThis as typeof globalThis & { process?: { env?: RuntimeEnv } }).process?.env ?? {};
  const providedEnv = env && typeof env === "object" ? env as RuntimeEnv : {};
  const runtimeEnv: RuntimeEnv = { ...processEnv, ...providedEnv };

  // Photo analysis is intentionally off for the current lifetime offer. This prevents
  // any lead or direct request from consuming Lovable/OpenAI credits. When the premium
  // photo feature is monetized, explicitly enable it in the deployment environment.
  if (runtimeEnv["OUTDO_MEAL_AI_ENABLED"] !== "true") {
    return json({ error: "Análise por foto em breve." }, 503);
  }

  const providers = aiProviders(runtimeEnv);

  if (!providers.length) {
    return json(
      { error: "A análise por foto ainda não está conectada ao servidor." },
      503,
    );
  }

  const result = await requestMealAnalysis(providers, body.image);
  if ("analysis" in result) return json(result.analysis);

  if (result.status === 402) {
    return json({ error: "A análise por foto está temporariamente sem créditos de IA. Tente novamente mais tarde." }, 503);
  }
  if (result.status === 429) {
    return json({ error: "A IA está recebendo muitas análises agora. Tente novamente em alguns segundos." }, 429);
  }

  return json({ error: "Não foi possível analisar a foto agora. Tente novamente em instantes." }, 502);
}

async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string) {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

function withCachePolicy(request: Request, response: Response) {
  if (!response.ok) return response;
  const url = new URL(request.url);
  const headers = new Headers(response.headers);

  if (url.pathname.startsWith("/_build/")) {
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
  } else if (/\.(?:png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(url.pathname)) {
    headers.set("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
  } else if (url.pathname === "/manifest.webmanifest") {
    headers.set("Cache-Control", "public, max-age=300, must-revalidate");
  } else if (url.pathname === "/acesso") {
    headers.set("Cache-Control", "no-store, max-age=0");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function isLovablePreview(request: Request) {
  const url = new URL(request.url);
  return url.searchParams.has("__lovable_sha") || url.searchParams.has("__lovable_load_id");
}

function withSecurityHeaders(request: Request, response: Response) {
  const headers = new Headers(response.headers);
  const url = new URL(request.url);
  const lovablePreview = isLovablePreview(request);

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=(), payment=()");

  if (lovablePreview) {
    // Lovable renders this URL inside its editor preview. Keep production locked down,
    // but allow only Lovable origins to frame requests carrying Lovable's preview markers.
    headers.delete("X-Frame-Options");
    headers.set("Cross-Origin-Opener-Policy", "unsafe-none");
    headers.set("Cross-Origin-Resource-Policy", "cross-origin");
    headers.set(
      "Content-Security-Policy",
      "base-uri 'self'; object-src 'none'; frame-ancestors https://lovable.dev https://*.lovable.dev; form-action 'self'; upgrade-insecure-requests",
    );
  } else {
    headers.set("X-Frame-Options", "DENY");
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.set("Cross-Origin-Resource-Policy", "same-origin");
    headers.set(
      "Content-Security-Policy",
      "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests",
    );
  }

  if (url.protocol === "https:") {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const mealResponse = await maybeHandleMealAnalysis(request, env);
      if (mealResponse) return withSecurityHeaders(request, mealResponse);

      const response = await serverEntry.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      const cached = withCachePolicy(request, normalized);
      return withSecurityHeaders(request, cached);
    } catch (error) {
      console.error(error);
      return withSecurityHeaders(
        request,
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
