import "./lib/error-capture";
import * as serverEntryModule from "@tanstack/react-start/server-entry";
import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

type RuntimeEnv = Record<string, string | undefined>;
type MealRateEntry = { count: number; resetAt: number };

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
  const apiKey = runtimeEnv.OPENAI_API_KEY;
  if (!apiKey) return json({ error: "A análise por foto ainda não está conectada no servidor." }, 503);

  const model = runtimeEnv.OPENAI_MEAL_MODEL || "gpt-5.6-luna";

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        reasoning: { effort: "low" },
        max_output_tokens: 1200,
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text:
                  "Você está estimando macros de uma refeição para um diário alimentar. Seja útil mesmo quando a foto não for perfeita. Marque usable=false SOMENTE quando a refeição estiver realmente impossível de identificar, por exemplo imagem quase toda escura, extremamente borrada, prato fora do quadro ou comida praticamente invisível. Se o prato e os alimentos principais estiverem visíveis, mesmo com alguma incerteza, marque usable=true e faça a melhor estimativa possível, reduzindo confidence quando necessário. Estime porções em gramas, calorias, proteína, carboidratos e gordura. Considere óleo, molhos e preparações apenas quando forem visualmente plausíveis. Não finja precisão e não rejeite uma foto apenas porque o peso exato não pode ser conhecido. O nome da refeição e quality_reason devem ser curtos e naturais em português.",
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
              required: ["usable", "quality_reason", "name", "calories", "protein", "carbs", "fat", "confidence", "foods"],
            },
          },
        },
      }),
    });

    if (!response.ok) {
      console.error("Meal analysis API error", response.status, await response.text());
      return json({ error: "Não foi possível analisar a foto agora." }, 502);
    }

    const payload = (await response.json()) as any;
    const outputText =
      payload.output_text ??
      payload.output?.flatMap((item: any) => item.content ?? []).find((item: any) => item.type === "output_text")?.text;

    if (!outputText) return json({ error: "A análise voltou sem resultado." }, 502);
    return json(JSON.parse(outputText));
  } catch (error) {
    console.error("Meal analysis failed", error);
    return json({ error: "Não foi possível analisar essa foto." }, 500);
  }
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

function isH3SwallowedErrorBody(body: string): boolean {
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

function withSecurityHeaders(request: Request, response: Response) {
  const headers = new Headers(response.headers);
  const url = new URL(request.url);

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=(), payment=()");
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  headers.set(
    "Content-Security-Policy",
    "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests",
  );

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
