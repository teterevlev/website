import type { Env } from "./env";
import { allowedOrigin, corsHeaders, json } from "./lib/http";
import { retryPending } from "./lib/retry";
import { handleQuiz } from "./routes/quiz";

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const origin = allowedOrigin(request.headers.get("Origin") || "", env.ALLOWED_ORIGINS);
    const cors = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: origin ? 204 : 403, headers: cors });
    }

    if (url.pathname === "/api/health") {
      if (request.method !== "GET") {
        return json({ ok: false, code: "invalid" }, 405, cors);
      }
      try {
        const row = await env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>();
        const db = row?.ok === 1;
        return json({ ok: db, db }, db ? 200 : 500, cors);
      } catch {
        return json({ ok: false, db: false }, 500, cors);
      }
    }

    if (url.pathname === "/api/quiz") {
      return handleQuiz(request, env, ctx, cors);
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ ok: false, code: "invalid" }, 404, cors);
    }

    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Not found", { status: 404 });
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(retryPending(env));
  },
} satisfies ExportedHandler<Env>;
