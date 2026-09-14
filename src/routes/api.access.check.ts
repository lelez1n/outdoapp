import { createFileRoute } from "@tanstack/react-router";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase";

const rate = new Map<string, { hits: number; resetAt: number }>();

function clientIp(request: Request) {
  return request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function allowed(request: Request) {
  const key = clientIp(request);
  const now = Date.now();
  const current = rate.get(key);
  if (!current || current.resetAt <= now) {
    rate.set(key, { hits: 1, resetAt: now + 60_000 });
    return true;
  }
  if (current.hits >= 15) return false;
  current.hits += 1;
  return true;
}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return false;
  const fetchSite = request.headers.get("sec-fetch-site");
  return !fetchSite || ["same-origin", "same-site", "none"].includes(fetchSite);
}

export const Route = createFileRoute("/api/access/check")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!sameOrigin(request)) return Response.json({ error: "Origem não autorizada." }, { status: 403 });
        if (!allowed(request)) return Response.json({ error: "Muitas tentativas. Aguarde um minuto." }, { status: 429 });

        let body: { email?: string };
        try { body = await request.json(); } catch { return Response.json({ error: "Requisição inválida." }, { status: 400 }); }
        const email = String(body.email || "").trim().toLowerCase();
        if (!email || email.length > 254 || !email.includes("@")) return Response.json({ eligible: false });

        const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/check_purchase_email`, {
          method: "POST",
          headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
          body: JSON.stringify({ p_email: email }),
        });

        if (!response.ok) {
          console.error("Purchase validation failed", response.status, await response.text());
          return Response.json({ error: "Não foi possível validar sua compra agora." }, { status: 502 });
        }

        const data = (await response.json()) as { eligible?: boolean };
        return Response.json({ eligible: data.eligible === true }, { headers: { "Cache-Control": "no-store, max-age=0" } });
      },
    },
  },
});
