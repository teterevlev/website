import type { Env } from "../env";
import { rowToLead } from "./db";
import { metaConfigured, syncMeta } from "./meta";
import { sheetsConfigured, syncSheets } from "./sheets";
import { syncTelegram, telegramConfigured } from "./telegram";

const LIMIT = 50;

export async function retryPending(env: Env): Promise<void> {
  const { results } = await env.DB.prepare(
    `SELECT * FROM leads
     WHERE datetime(created_at) >= datetime('now', '-7 days')
       AND (
         (sheets_synced_at IS NULL AND sheets_attempts < 10)
         OR (meta_sent_at IS NULL AND meta_attempts < 10)
         OR (notified_at IS NULL AND notify_attempts < 5)
       )
     ORDER BY created_at ASC
     LIMIT ?`,
  )
    .bind(LIMIT)
    .all();

  for (const row of results || []) {
    const lead = rowToLead(row as Record<string, unknown>);
    const tasks: Promise<void>[] = [];

    if (!row.sheets_synced_at && Number(row.sheets_attempts || 0) < 10 && sheetsConfigured(env)) {
      tasks.push(syncSheets(env, lead));
    }
    if (!row.meta_sent_at && Number(row.meta_attempts || 0) < 10 && metaConfigured(env)) {
      tasks.push(syncMeta(env, lead, null, publicOrigin(env)));
    }
    if (!row.notified_at && Number(row.notify_attempts || 0) < 5 && telegramConfigured(env)) {
      tasks.push(syncTelegram(env, lead));
    }

    if (tasks.length) await Promise.allSettled(tasks);
  }
}

function publicOrigin(env: Env): string {
  const found = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .find((s) => s.startsWith("https://"));
  return found || "https://forma.revlev.org";
}
