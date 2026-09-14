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
  if (current.hits >= 120) return false;
  current.hits += 1;
  return true;
}

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

export const Route = createFileRoute("/api/webhooks/lastlink")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!allowed(request)) return json({ ok: false }, 429);
        const contentType = request.headers.get("content-type") ?? "";
        if (!contentType.includes("application/json")) return json({ ok: false }, 415);
        const contentLength = Number(request.headers.get("content-length") || 0);
        if (contentLength > 1_500_000) return json({ ok: false }, 413);

        const url = new URL(request.url);
        const secret = url.searchParams.get("key") ?? "";
        if (!secret) return json({ ok: false }, 401);

        let payload: unknown;
        try {
          const raw = await request.text();
          if (raw.length > 1_500_000) return json({ ok: false }, 413);
          payload = JSON.parse(raw);
        } catch {
          return json({ ok: false }, 400);
        }

        const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/process_lastlink_webhook`, {
          method: "POST",
          headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
          body: JSON.stringify({ p_secret: secret, p_payload: payload }),
        });

        if (!response.ok) {
          console.error("LastLink webhook rejected", response.status, await response.text());
          return json({ ok: false }, response.status === 403 ? 401 : 502);
        }

        const result = await response.json();
        return json(result, 200);
      },
    },
  },
});
