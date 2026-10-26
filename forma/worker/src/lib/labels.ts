const PROCEDURES: Record<string, string> = {
  botox: "Ботокс",
  fillers: "Филлеры",
  threads: "Нити",
  laser: "Лазер",
  device: "Аппаратные",
  epil: "Лазерная эпиляция",
  peel: "Чистка и пилинги",
};

const QUESTIONS: Record<string, string> = {
  price: "Сколько стоит",
  pain: "Больно ли",
  duration: "Сколько держится",
  visible: "Будет ли заметно",
};

const ROOMS: Record<string, string> = {
  "1": "1",
  "2-3": "2–3",
  "3+": "Больше 3",
  branches: "Филиалы",
};

const BRAND: Record<string, string> = {
  pdf: "Есть PDF",
  logo: "Логотип и цвета",
  update: "Хотим обновить",
  none: "Пока не думали",
};

const CHANNELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  email: "E-mail",
};

export function procedureLabels(ids: string[]): string {
  return ids.map((id) => PROCEDURES[id] || id).join(", ");
}

export function questionLabel(id: string): string {
  return QUESTIONS[id] || id;
}

export function roomsLabel(id: string): string {
  return ROOMS[id] || id;
}

export function brandLabel(id: string): string {
  return BRAND[id] || id;
}

export function channelLabel(id: string): string {
  return CHANNELS[id] || id;
}

export function routeLabel(route: string): string {
  return route === "call" ? "созвон" : "разбор";
}

export function qualifiedLabel(qualified: number): string {
  return qualified ? "да" : "нет";
}

export function instagramCell(name: string | null): string {
  return name ? `@${name}` : "";
}
