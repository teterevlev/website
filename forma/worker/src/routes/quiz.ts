import type { Env, Lead } from "../env";
import { addEvent, insertLead } from "../lib/db";
import { json, readJsonBody } from "../lib/http";
import { newLeadId } from "../lib/ids";
import { syncMeta } from "../lib/meta";
import { syncSheets } from "../lib/sheets";
import { syncTelegram } from "../lib/telegram";
import { verifyTurnstile } from "../lib/turnstile";
import { routeForRooms, validateQuiz } from "../lib/validate";

function clientIp(request: Request): string | null {
  return request.headers.get("CF-Connecting-IP") || request.headers.get("x-real-ip");
}

function requestOrigin(request: Request): string {
  return request.headers.get("Origin") || new URL(request.url).origin;
}

function isFilledHoneypot(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const website = (body as { website?: unknown }).website;
  return typeof website === "string" && website.trim() !== "";
}

export async function handleQuiz(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  cors: Record<string, string>,
): Promise<Response> {
  if (request.method !== "POST") {
    return json({ ok: false, code: "invalid" }, 405, cors);
  }

  const parsed = await readJsonBody(request);
  if (!parsed.ok) {
    return json({ ok: false, code: parsed.code }, parsed.status, cors);
  }

  if (isFilledHoneypot(parsed.value)) {
    return json({ ok: true, id: "x", route: "review" }, 200, cors);
  }

  const body = parsed.value as Record<string, unknown>;
  const token = typeof body.turnstile_token === "string" ? body.turnstile_token : "";
  const ip = clientIp(request);
  const secret = env.TURNSTILE_SECRET || "";
  const turned = await verifyTurnstile(secret, token, ip);
  if (!turned) {
    return json({ ok: false, code: "turnstile" }, 403, cors);
  }

  const checked = validateQuiz(parsed.value);
  if (!checked.ok) {
    return json({ ok: false, code: "invalid", field: checked.field }, 400, cors);
  }

  const v = checked.value;
  const route = routeForRooms(v.rooms);
  const qualified: 0 | 1 = v.instagram ? 1 : 0;
  const created_at = new Date().toISOString();
  const ua = (request.headers.get("user-agent") || "").slice(0, 400) || null;
  const country = request.cf?.country ? String(request.cf.country) : null;

  let lead: Lead | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const candidate: Lead = {
      id: newLeadId(),
      created_at,
      procedures: v.procedures,
      main_question: v.main_question,
      rooms: v.rooms,
      brand_style: v.brand_style,
      channel: v.channel,
      contact: v.contact,
      contact_normalized: v.contact_normalized,
      instagram: v.instagram,
      preselected_question: v.preselected_question,
      lang: v.lang,
      route,
      qualified,
      utm_source: v.attribution.utm_source || null,
      utm_medium: v.attribution.utm_medium || null,
      utm_campaign: v.attribution.utm_campaign || null,
      utm_content: v.attribution.utm_content || null,
      utm_term: v.attribution.utm_term || null,
      fbclid: v.attribution.fbclid || null,
      fbp: v.attribution.fbp || null,
      fbc: v.attribution.fbc || null,
      landing_path: v.attribution.landing_path || "/",
      referrer_host: v.attribution.referrer_host || null,
      client_ua: ua,
      country,
      event_id: v.event_id,
    };
    try {
      const inserted = await insertLead(env.DB, candidate);
      if (inserted) {
        lead = candidate;
        break;
      }
    } catch {
      console.log("lead insert failed");
      return json({ ok: false, code: "server" }, 500, cors);
    }
  }

  if (!lead) {
    console.log("lead id collision");
    return json({ ok: false, code: "server" }, 500, cors);
  }

  try {
    await addEvent(env.DB, lead.id, "created");
  } catch {
    console.log(`lead ${lead.id} server`);
    return json({ ok: false, code: "server" }, 500, cors);
  }

  console.log(`lead ${lead.id} created`);

  const saved = lead;
  const origin = requestOrigin(request);
  ctx.waitUntil(
    Promise.allSettled([
      syncSheets(env, saved),
      syncMeta(env, saved, ip, origin),
      syncTelegram(env, saved),
    ]),
  );

  return json({ ok: true, id: lead.id, route: lead.route }, 200, cors);
}
