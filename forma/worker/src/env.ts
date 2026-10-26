export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;

  SHEET_ID: string;
  SHEET_TAB: string;
  META_PIXEL_ID: string;
  META_API_VERSION: string;
  META_TEST_EVENT_CODE: string;
  TELEGRAM_CHAT_ID: string;
  ALLOWED_ORIGINS: string;
  TIMEZONE: string;

  GOOGLE_SA_EMAIL?: string;
  GOOGLE_SA_PRIVATE_KEY?: string;
  META_CAPI_TOKEN?: string;
  TURNSTILE_SECRET?: string;
  TELEGRAM_BOT_TOKEN?: string;
}

export type Lead = {
  id: string;
  created_at: string;
  procedures: string[];
  main_question: string;
  rooms: string;
  brand_style: string;
  channel: string;
  contact: string;
  contact_normalized: string | null;
  instagram: string | null;
  preselected_question: string | null;
  lang: string;
  route: "review" | "call";
  qualified: 0 | 1;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  fbclid: string | null;
  fbp: string | null;
  fbc: string | null;
  landing_path: string | null;
  referrer_host: string | null;
  client_ua: string | null;
  country: string | null;
  event_id: string;
};
