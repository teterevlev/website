const MAX_BODY = 10 * 1024;

export function json(
  data: unknown,
  status: number,
  extra: HeadersInit = {},
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extra,
    },
  });
}

export function allowedOrigin(origin: string, allowCsv: string | undefined): string | null {
  if (!origin) return null;
  const list = (allowCsv || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.includes(origin) ? origin : null;
}

export function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

export async function readJsonBody(request: Request): Promise<
  | { ok: true; value: unknown }
  | { ok: false; status: number; code: string }
> {
  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader) {
    const n = Number(lengthHeader);
    if (Number.isFinite(n) && n > MAX_BODY) {
      return { ok: false, status: 413, code: "invalid" };
    }
  }

  const ctype = (request.headers.get("content-type") || "").toLowerCase();
  if (!ctype.startsWith("application/json")) {
    return { ok: false, status: 400, code: "invalid" };
  }

  const buf = await request.arrayBuffer();
  if (buf.byteLength > MAX_BODY) {
    return { ok: false, status: 413, code: "invalid" };
  }

  try {
    const text = new TextDecoder().decode(buf);
    if (!text.trim()) return { ok: true, value: {} };
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400, code: "invalid" };
  }
}
