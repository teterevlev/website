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

export function telegramConfigured(env: Env): boolean {
  return Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID);
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function buildTelegramText(lead: Lead, tz: string): string {
  const lines = [
    `Новая заявка · ${routeLabel(lead.route)}`,
    `Процедуры: ${esc(procedureLabels(lead.procedures))}`,
    `Вопрос: ${esc(questionLabel(lead.main_question))}`,
    `Кабинеты: ${esc(roomsLabel(lead.rooms))} · Стиль: ${esc(brandLabel(lead.brand_style))}`,
  ];
  if (lead.instagram) {
    lines.push(`Instagram: ${esc(instagramCell(lead.instagram))}`);
  }
  lines.push(`Контакт: ${esc(channelLabel(lead.channel))} ${esc(lead.contact)}`);
  lines.push(`Разбор до: ${formatDeadline(lead.created_at, tz)}`);
  lines.push(`ID: ${lead.id}`);
  return lines.join("\n");
}

export async function syncTelegram(env: Env, lead: Lead): Promise<void> {
  if (!telegramConfigured(env)) return;
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chat_id: env.TELEGRAM_CHAT_ID,
          parse_mode: "HTML",
          disable_web_page_preview: true,
          text: buildTelegramText(lead, env.TIMEZONE || "America/Argentina/Buenos_Aires"),
        }),
      },
    );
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
