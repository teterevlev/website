const PROCEDURES = ["botox", "fillers", "threads", "laser", "device", "epil", "peel"] as const;
const QUESTIONS = ["price", "pain", "duration", "visible"] as const;
const ROOMS = ["1", "2-3", "3+", "branches"] as const;
const BRAND = ["pdf", "logo", "update", "none"] as const;
const CHANNELS = ["whatsapp", "telegram", "email"] as const;

export type ValidQuiz = {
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
  event_id: string;
  attribution: {
    utm_source: string;
    utm_medium: string;
    utm_campaign: string;
    utm_content: string;
    utm_term: string;
    fbclid: string;
    fbp: string;
    fbc: string;
    landing_path: string;
    referrer_host: string;
  };
};

export type ValidateOk = { ok: true; value: ValidQuiz };
export type ValidateErr = { ok: false; field: string };
export type ValidateResult = ValidateOk | ValidateErr;

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function clip(s: string, max: number): string {
  return s.length > max ? s.slice(0, max) : s;
}

function onlyPath(raw: string): string {
  const s = raw.trim();
  if (!s) return "/";
  try {
    if (/^https?:\/\//i.test(s)) {
      const u = new URL(s);
      return clip(u.pathname || "/", 200);
    }
  } catch {
    /* fall through */
  }
  const path = s.split("?")[0].split("#")[0];
  const withSlash = path.startsWith("/") ? path : `/${path}`;
  return clip(withSlash, 200);
}

function attrString(v: unknown): string {
  return clip(asString(v).trim(), 200);
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 11) return `54${digits}`;
  return digits;
}

export function normalizeInstagram(raw: unknown): { ok: true; value: string | null } | { ok: false } {
  if (raw == null) return { ok: true, value: null };
  if (typeof raw !== "string") return { ok: false };
  let s = raw.trim();
  if (!s) return { ok: true, value: null };
  s = s.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "");
  s = s.replace(/^@+/, "");
  s = s.replace(/[/?#].*$/, "");
  s = s.replace(/\/+$/, "").trim();
  if (!s) return { ok: true, value: null };
  if (!/^[a-z0-9._]{1,30}$/i.test(s)) return { ok: false };
  return { ok: true, value: s.toLowerCase() };
}

function validEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 100;
}

function validTelegramUser(s: string): boolean {
  return /^@[a-zA-Z0-9_]{5,32}$/.test(s);
}

function digitCount(s: string): number {
  return (s.match(/\d/g) || []).length;
}

export function validateQuiz(input: unknown): ValidateResult {
  if (!isObj(input)) return { ok: false, field: "procedures" };

  const proceduresRaw = input.procedures;
  if (!Array.isArray(proceduresRaw) || proceduresRaw.length < 1 || proceduresRaw.length > 7) {
    return { ok: false, field: "procedures" };
  }
  const procedures: string[] = [];
  for (const item of proceduresRaw) {
    if (typeof item !== "string" || !(PROCEDURES as readonly string[]).includes(item)) {
      return { ok: false, field: "procedures" };
    }
    if (procedures.includes(item)) return { ok: false, field: "procedures" };
    procedures.push(item);
  }

  const main_question = asString(input.main_question);
  if (!(QUESTIONS as readonly string[]).includes(main_question)) {
    return { ok: false, field: "main_question" };
  }

  const rooms = asString(input.rooms);
  if (!(ROOMS as readonly string[]).includes(rooms)) {
    return { ok: false, field: "rooms" };
  }

  const brand_style = asString(input.brand_style);
  if (!(BRAND as readonly string[]).includes(brand_style)) {
    return { ok: false, field: "brand_style" };
  }

  const channel = asString(input.channel);
  if (!(CHANNELS as readonly string[]).includes(channel)) {
    return { ok: false, field: "channel" };
  }

  const contact = asString(input.contact).trim();
  if (!contact || contact.length > 100) return { ok: false, field: "contact" };

  let contact_normalized: string | null = null;
  if (channel === "whatsapp") {
    if (digitCount(contact) < 8) return { ok: false, field: "contact" };
    contact_normalized = normalizePhone(contact);
  } else if (channel === "telegram") {
    if (validTelegramUser(contact)) {
      contact_normalized = contact.toLowerCase();
    } else if (digitCount(contact) >= 8) {
      contact_normalized = normalizePhone(contact);
    } else {
      return { ok: false, field: "contact" };
    }
  } else if (channel === "email") {
    const email = contact.toLowerCase();
    if (!validEmail(email)) return { ok: false, field: "contact" };
    contact_normalized = email;
  }

  const ig = normalizeInstagram(input.instagram);
  if (!ig.ok) return { ok: false, field: "instagram" };

  let preselected_question: string | null = null;
  const pre = asString(input.preselected_question).trim();
  if (pre) {
    if (!(QUESTIONS as readonly string[]).includes(pre)) {
      return { ok: false, field: "preselected_question" };
    }
    preselected_question = pre;
  }

  const event_id = asString(input.event_id).trim();
  if (!event_id || event_id.length > 64) return { ok: false, field: "event_id" };

  const langRaw = asString(input.lang).trim();
  const lang = clip(langRaw || "es", 8);

  const attrIn = isObj(input.attribution) ? input.attribution : {};
  const attribution = {
    utm_source: attrString(attrIn.utm_source),
    utm_medium: attrString(attrIn.utm_medium),
    utm_campaign: attrString(attrIn.utm_campaign),
    utm_content: attrString(attrIn.utm_content),
    utm_term: attrString(attrIn.utm_term),
    fbclid: attrString(attrIn.fbclid),
    fbp: attrString(attrIn.fbp),
    fbc: attrString(attrIn.fbc),
    landing_path: onlyPath(asString(attrIn.landing_path)),
    referrer_host: attrString(attrIn.referrer_host),
  };

  return {
    ok: true,
    value: {
      procedures,
      main_question,
      rooms,
      brand_style,
      channel,
      contact,
      contact_normalized,
      instagram: ig.value,
      preselected_question,
      lang,
      event_id,
      attribution,
    },
  };
}

export function routeForRooms(rooms: string): "review" | "call" {
  return rooms === "3+" || rooms === "branches" ? "call" : "review";
}
