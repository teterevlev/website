import type { Env, Lead } from "../env";
import { addEvent, markNotifyFail, markNotifyOk } from "./db";
import {
  brandLabel,
  channelLabel,
  instagramCell,
  procedureLabels,
  questionLabel,
  roomsLabel,
  routeLabel,
} from "./labels";
import { formatDeadline } from "./time";

const DEFAULT_FEEDBACK = "https://revlev-feedback.oteterevlev.workers.dev/";
const FALLBACK_ORIGIN = "https://revlev.ru";

export function telegramConfigured(env: Env): boolean {
  return Boolean(feedbackUrl(env));
}

function feedbackUrl(env: Env): string {
  const raw = (env.FEEDBACK_URL || DEFAULT_FEEDBACK).trim();
  if (!raw) return "";
  return raw.endsWith("/") ? raw : `${raw}/`;
}

function notifyOrigin(env: Env): string {
  const found = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .find((s) => s.startsWith("https://"));
  return found || "https://forma.revlev.org";
}

export function buildTelegramText(lead: Lead, tz: string): string {
  const lines = [
    `Новая заявка · ${routeLabel(lead.route)}`,
    `Процедуры: ${procedureLabels(lead.procedures)}`,
    `Вопрос: ${questionLabel(lead.main_question)}`,
    `Кабинеты: ${roomsLabel(lead.rooms)} · Стиль: ${brandLabel(lead.brand_style)}`,
  ];
  if (lead.instagram) {
    lines.push(`Instagram: ${instagramCell(lead.instagram)}`);
  }
  lines.push(`Контакт: ${channelLabel(lead.channel)} ${lead.contact}`);
  lines.push(`Разбор до: ${formatDeadline(lead.created_at, tz)}`);
  lines.push(`ID: ${lead.id}`);
  return lines.join("\n");
}

function payloadFor(lead: Lead, tz: string) {
  const ig = instagramCell(lead.instagram);
  return {
    name: ig ? `Forma · ${ig}` : `Forma · ${routeLabel(lead.route)}`,
    contact: `${channelLabel(lead.channel)} ${lead.contact}`.slice(0, 200),
    message: buildTelegramText(lead, tz).slice(0, 2000),
  };
}

async function postFeedback(
  url: string,
  origin: string,
  body: { name: string; contact: string; message: string },
): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      Origin: origin,
    },
    body: JSON.stringify(body),
  });
}

export async function syncTelegram(env: Env, lead: Lead): Promise<void> {
  const url = feedbackUrl(env);
  if (!url) return;
  const tz = env.TIMEZONE || "America/Argentina/Buenos_Aires";
  const body = payloadFor(lead, tz);
  const origin = notifyOrigin(env);

  try {
    let res = await postFeedback(url, origin, body);
    if (res.status === 403 && origin !== FALLBACK_ORIGIN) {
      res = await postFeedback(url, FALLBACK_ORIGIN, body);
    }
    if (!res.ok) {
      console.log(`lead ${lead.id} notify_failed`);
      await markNotifyFail(env.DB, lead.id);
      await addEvent(env.DB, lead.id, "notify_failed", { status: res.status });
      return;
    }
    await markNotifyOk(env.DB, lead.id);
    await addEvent(env.DB, lead.id, "notified");
    console.log(`lead ${lead.id} notified`);
  } catch (err) {
    console.log(`lead ${lead.id} notify_failed`);
    await markNotifyFail(env.DB, lead.id);
    await addEvent(env.DB, lead.id, "notify_failed", {
      reason: err instanceof Error ? err.message : "error",
    });
  }
}
