import type { Env, Lead } from "../env";
import { addEvent, markMetaFail, markMetaOk } from "./db";
import { unixSeconds } from "./time";

export function metaConfigured(env: Env): boolean {
  return Boolean(env.META_CAPI_TOKEN && env.META_PIXEL_ID && env.META_API_VERSION);
}

async function sha256hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function fbcFromClick(fbclid: string | null, createdAt: string): string | null {
  if (!fbclid) return null;
  const ts = new Date(createdAt).getTime();
  return `fb.1.${ts}.${fbclid}`;
}

async function userData(lead: Lead, ip: string | null) {
  const data: Record<string, unknown> = {
    country: await sha256hex("ar"),
  };
  if (lead.contact_normalized) {
    if (lead.channel === "email") {
      data.em = [await sha256hex(lead.contact_normalized)];
    } else if (/^\d+$/.test(lead.contact_normalized)) {
      data.ph = [await sha256hex(lead.contact_normalized)];
    }
  }
  if (lead.fbp) data.fbp = lead.fbp;
  const fbc = lead.fbc || fbcFromClick(lead.fbclid, lead.created_at);
  if (fbc) data.fbc = fbc;
  if (ip) data.client_ip_address = ip;
  if (lead.client_ua) data.client_user_agent = lead.client_ua;
  return data;
}

function sourceUrl(lead: Lead, origin: string): string {
  const path = lead.landing_path || "/";
  return `${origin.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function syncMeta(
  env: Env,
  lead: Lead,
  ip: string | null,
  origin: string,
): Promise<void> {
  if (!metaConfigured(env)) return;
  try {
    const user_data = await userData(lead, ip);
    const eventTime = unixSeconds(lead.created_at);
    const event_source_url = sourceUrl(lead, origin);
    const events: Record<string, unknown>[] = [
      {
        event_name: "Lead",
        event_time: eventTime,
        event_id: lead.event_id,
        action_source: "website",
        event_source_url,
        user_data,
      },
    ];
    if (lead.qualified) {
      events.push({
        event_name: "SubmitApplication",
        event_time: eventTime,
        event_id: `${lead.event_id}-q`,
        action_source: "website",
        event_source_url,
        user_data,
      });
    }

    const payload: Record<string, unknown> = { data: events };
    if (env.META_TEST_EVENT_CODE) payload.test_event_code = env.META_TEST_EVENT_CODE;

    const res = await fetch(
      `https://graph.facebook.com/${env.META_API_VERSION}/${env.META_PIXEL_ID}/events?access_token=${encodeURIComponent(env.META_CAPI_TOKEN!)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      },
    );

    if (!res.ok) {
      console.log(`lead ${lead.id} meta_failed`);
      await markMetaFail(env.DB, lead.id);
      await addEvent(env.DB, lead.id, "meta_failed", { status: res.status });
      return;
    }

    await markMetaOk(env.DB, lead.id);
    await addEvent(env.DB, lead.id, "meta_sent");
    console.log(`lead ${lead.id} meta_sent`);
  } catch (err) {
    console.log(`lead ${lead.id} meta_failed`);
    await markMetaFail(env.DB, lead.id);
    await addEvent(env.DB, lead.id, "meta_failed", {
      reason: err instanceof Error ? err.message : "error",
    });
  }
}
