import type { Env, Lead } from "../env";
import { addEvent, markSheetsFail, markSheetsOk } from "./db";
import { googleAccessToken } from "./google-auth";
import {
  brandLabel,
  channelLabel,
  instagramCell,
  procedureLabels,
  qualifiedLabel,
  questionLabel,
  roomsLabel,
  routeLabel,
} from "./labels";
import { formatSheetDate } from "./time";

function sheetText(value: string): string {
  if (!value) return "";
  if (/^[=+\-@]/.test(value)) return `'${value}`;
  return value;
}

function rowFromRange(updatedRange: string | undefined): number | null {
  if (!updatedRange) return null;
  const m = updatedRange.match(/![A-Z]+(\d+)/i);
  return m ? Number(m[1]) : null;
}

export function sheetsConfigured(env: Env): boolean {
  return Boolean(env.SHEET_ID && env.GOOGLE_SA_EMAIL && env.GOOGLE_SA_PRIVATE_KEY);
}

export async function syncSheets(env: Env, lead: Lead): Promise<void> {
  if (!sheetsConfigured(env)) return;
  try {
    const token = await googleAccessToken(env.GOOGLE_SA_EMAIL!, env.GOOGLE_SA_PRIVATE_KEY!);
    const tab = env.SHEET_TAB || "Заявки";
    const range = encodeURIComponent(`'${tab.replace(/'/g, "''")}'!A:X`);
    const values = [
      lead.id,
      formatSheetDate(lead.created_at, env.TIMEZONE || "America/Argentina/Buenos_Aires"),
      routeLabel(lead.route),
      procedureLabels(lead.procedures),
      questionLabel(lead.main_question),
      roomsLabel(lead.rooms),
      brandLabel(lead.brand_style),
      channelLabel(lead.channel),
      sheetText(lead.contact),
      sheetText(instagramCell(lead.instagram)),
      qualifiedLabel(lead.qualified),
      sheetText(lead.utm_source || ""),
      sheetText(lead.utm_campaign || ""),
      sheetText(lead.utm_content || ""),
      sheetText(lead.utm_term || ""),
      "новая",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ];

    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${env.SHEET_ID}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ values: [values] }),
      },
    );

    if (!res.ok) {
      console.log(`lead ${lead.id} sheets_failed`);
      await markSheetsFail(env.DB, lead.id);
      await addEvent(env.DB, lead.id, "sheets_failed", { status: res.status });
      return;
    }

    const data = (await res.json()) as { updates?: { updatedRange?: string } };
    const row = rowFromRange(data.updates?.updatedRange);
    await markSheetsOk(env.DB, lead.id, row);
    await addEvent(env.DB, lead.id, "sheets_synced", row ? { row } : undefined);
    console.log(`lead ${lead.id} sheets_synced`);
  } catch (err) {
    console.log(`lead ${lead.id} sheets_failed`);
    await markSheetsFail(env.DB, lead.id);
    await addEvent(env.DB, lead.id, "sheets_failed", {
      reason: err instanceof Error ? err.message : "error",
    });
  }
}
