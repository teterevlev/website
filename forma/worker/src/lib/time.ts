function parts(
  iso: string,
  tz: string,
  options: Intl.DateTimeFormatOptions,
  locale = "en-GB",
): Record<string, string> {
  const d = new Date(iso);
  const map: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    hourCycle: "h23",
    ...options,
  }).formatToParts(d)) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  return map;
}

export function formatSheetDate(iso: string, tz: string): string {
  const p = parts(iso, tz, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

export function formatDeadline(iso: string, tz: string): string {
  const until = new Date(new Date(iso).getTime() + 24 * 60 * 60 * 1000).toISOString();
  const p = parts(
    until,
    tz,
    {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    },
    "ru-RU",
  );
  const weekday = (p.weekday || "").replace(".", "");
  const month = (p.month || "").replace(".", "");
  return `${weekday} ${p.day} ${month}, ${p.hour}:${p.minute}`;
}

export function unixSeconds(iso: string): number {
  return Math.floor(new Date(iso).getTime() / 1000);
}
