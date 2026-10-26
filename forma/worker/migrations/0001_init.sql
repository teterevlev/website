CREATE TABLE leads (
  id                    TEXT PRIMARY KEY,
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL,

  -- ответы квиза
  procedures            TEXT NOT NULL,
  main_question         TEXT NOT NULL,
  rooms                 TEXT NOT NULL,
  brand_style           TEXT NOT NULL,
  channel               TEXT NOT NULL,
  contact               TEXT NOT NULL,
  contact_normalized    TEXT,
  instagram             TEXT,
  preselected_procedure TEXT,
  lang                  TEXT NOT NULL DEFAULT 'es',

  -- маршрут и квалификация
  route                 TEXT NOT NULL,
  qualified             INTEGER NOT NULL DEFAULT 0,

  -- атрибуция
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT, utm_term TEXT,
  fbclid TEXT, fbp TEXT, fbc TEXT,
  landing_path TEXT,
  referrer_host TEXT,
  client_ua TEXT,
  country TEXT,
  event_id TEXT NOT NULL,

  -- синхронизация
  sheets_row            INTEGER,
  sheets_synced_at      TEXT,
  sheets_attempts       INTEGER NOT NULL DEFAULT 0,
  meta_sent_at          TEXT,
  meta_attempts         INTEGER NOT NULL DEFAULT 0,
  notified_at           TEXT,
  notify_attempts       INTEGER NOT NULL DEFAULT 0,

  -- поля сборщика (на этапе квиза остаются пустыми)
  status                TEXT NOT NULL DEFAULT 'new',
  clinic_name           TEXT,
  niche                 TEXT,
  account_state         TEXT,
  live_line             TEXT,
  review_slug           TEXT UNIQUE,
  review_sent_at        TEXT,
  review_opened_at      TEXT,
  review_open_count     INTEGER NOT NULL DEFAULT 0,
  stop_reason           TEXT,
  product               TEXT,
  amount_usd            REAL,
  paid_at               TEXT,
  notes                 TEXT
);

CREATE INDEX idx_leads_created  ON leads(created_at);
CREATE INDEX idx_leads_status   ON leads(status);
CREATE INDEX idx_leads_sheets   ON leads(sheets_synced_at);
CREATE INDEX idx_leads_meta     ON leads(meta_sent_at);

CREATE TABLE lead_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id    TEXT NOT NULL REFERENCES leads(id),
  at         TEXT NOT NULL,
  type       TEXT NOT NULL,
  payload    TEXT
);
CREATE INDEX idx_events_lead ON lead_events(lead_id);
