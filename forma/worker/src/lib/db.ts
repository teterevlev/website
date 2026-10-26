import type { Lead } from "../env";

export async function addEvent(
  db: D1Database,
  leadId: string,
  type: string,
  payload?: Record<string, unknown>,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO lead_events (lead_id, at, type, payload) VALUES (?, ?, ?, ?)`,
    )
    .bind(
      leadId,
      new Date().toISOString(),
      type,
      payload ? JSON.stringify(payload) : null,
    )
    .run();
}

export async function insertLead(db: D1Database, lead: Lead): Promise<boolean> {
  const now = lead.created_at;
  try {
    await db
      .prepare(
        `INSERT INTO leads (
          id, created_at, updated_at,
          procedures, main_question, rooms, brand_style, channel, contact, contact_normalized, instagram,
          preselected_question, lang, route, qualified,
          utm_source, utm_medium, utm_campaign, utm_content, utm_term,
          fbclid, fbp, fbc, landing_path, referrer_host, client_ua, country, event_id
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        lead.id,
        now,
        now,
        JSON.stringify(lead.procedures),
        lead.main_question,
        lead.rooms,
        lead.brand_style,
        lead.channel,
        lead.contact,
        lead.contact_normalized,
        lead.instagram,
        lead.preselected_question,
        lead.lang,
        lead.route,
        lead.qualified,
        lead.utm_source,
        lead.utm_medium,
        lead.utm_campaign,
        lead.utm_content,
        lead.utm_term,
        lead.fbclid,
        lead.fbp,
        lead.fbc,
        lead.landing_path,
        lead.referrer_host,
        lead.client_ua,
        lead.country,
        lead.event_id,
      )
      .run();
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/UNIQUE|constraint/i.test(msg)) return false;
    throw err;
  }
}

export async function markSheetsOk(
  db: D1Database,
  id: string,
  row: number | null,
): Promise<void> {
  await db
    .prepare(
      `UPDATE leads SET sheets_synced_at = ?, sheets_row = ?, updated_at = ? WHERE id = ?`,
    )
    .bind(new Date().toISOString(), row, new Date().toISOString(), id)
    .run();
}

export async function markSheetsFail(db: D1Database, id: string): Promise<void> {
  await db
    .prepare(
      `UPDATE leads SET sheets_attempts = sheets_attempts + 1, updated_at = ? WHERE id = ?`,
    )
    .bind(new Date().toISOString(), id)
    .run();
}

export async function markMetaOk(db: D1Database, id: string): Promise<void> {
  await db
    .prepare(`UPDATE leads SET meta_sent_at = ?, updated_at = ? WHERE id = ?`)
    .bind(new Date().toISOString(), new Date().toISOString(), id)
    .run();
}

export async function markMetaFail(db: D1Database, id: string): Promise<void> {
  await db
    .prepare(
      `UPDATE leads SET meta_attempts = meta_attempts + 1, updated_at = ? WHERE id = ?`,
    )
    .bind(new Date().toISOString(), id)
    .run();
}

export async function markNotifyOk(db: D1Database, id: string): Promise<void> {
  await db
    .prepare(`UPDATE leads SET notified_at = ?, updated_at = ? WHERE id = ?`)
    .bind(new Date().toISOString(), new Date().toISOString(), id)
    .run();
}

export async function markNotifyFail(db: D1Database, id: string): Promise<void> {
  await db
    .prepare(
      `UPDATE leads SET notify_attempts = notify_attempts + 1, updated_at = ? WHERE id = ?`,
    )
    .bind(new Date().toISOString(), id)
    .run();
}

export type LeadRow = Record<string, unknown>;

export function rowToLead(row: LeadRow): Lead {
  let procedures: string[] = [];
  try {
    const parsed = JSON.parse(String(row.procedures || "[]"));
    if (Array.isArray(parsed)) procedures = parsed.map(String);
  } catch {
    procedures = [];
  }
  return {
    id: String(row.id),
    created_at: String(row.created_at),
    procedures,
    main_question: String(row.main_question),
    rooms: String(row.rooms),
    brand_style: String(row.brand_style),
    channel: String(row.channel),
    contact: String(row.contact),
    contact_normalized: row.contact_normalized == null ? null : String(row.contact_normalized),
    instagram: row.instagram == null ? null : String(row.instagram),
    preselected_question:
      row.preselected_question == null ? null : String(row.preselected_question),
    lang: String(row.lang || "es"),
    route: row.route === "call" ? "call" : "review",
    qualified: row.qualified ? 1 : 0,
    utm_source: emptyToNull(row.utm_source),
    utm_medium: emptyToNull(row.utm_medium),
    utm_campaign: emptyToNull(row.utm_campaign),
    utm_content: emptyToNull(row.utm_content),
    utm_term: emptyToNull(row.utm_term),
    fbclid: emptyToNull(row.fbclid),
    fbp: emptyToNull(row.fbp),
    fbc: emptyToNull(row.fbc),
    landing_path: emptyToNull(row.landing_path),
    referrer_host: emptyToNull(row.referrer_host),
    client_ua: emptyToNull(row.client_ua),
    country: emptyToNull(row.country),
    event_id: String(row.event_id),
  };
}

function emptyToNull(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v);
  return s ? s : null;
}
