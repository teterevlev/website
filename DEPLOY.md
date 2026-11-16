# Деплой

## Cloudflare Pages (`main` → `.org`)

| Путь в репо | Хост(ы) |
|-------------|---------|
| `revlev.ru/` | `revlev.org` |
| `maket/` | `model.revlev.org` (canonical). Хост `maket.revlev.org` → **301** на model (см. ниже). Intro: `maket/intro/` + `maket/img/intro/` — см. `maket/INTRO.md` |
| `pcb/` | `pcb.revlev.org` |
| `research/` | `research.revlev.org` (Cloudflare Pages, Hugo; см. `research/README.md`) |
| `motion/` | `motion.revlev.org` (Cloudflare Pages, статика) |
| `ssk/` *(устарело как хостинг)* | см. Worker **`ssk-light`** → `ssk.revlev.org` ниже |
| `feedback/` | Cloudflare Worker → Telegram |

### 301: `maket.revlev.org` → `model.revlev.org` (не удалять)

Канонический хост макета — **`model.revlev.org`**. Старый **`maket.revlev.org`** должен всегда отдавать **301** на тот же путь на model.

| Что | Значение |
|-----|----------|
| Где | Cloudflare Dashboard → **Rules** → **Redirect Rules** |
| Фаза | `http_request_dynamic_redirect` |
| From | `https://maket.revlev.org/*` |
| To | `https://model.revlev.org/$1` |
| Status | **301** |

Canonical / `og:url` / sitemap в `maket/` указывают на **model.revlev.org**. Правило редиректа — в Cloudflare (не в репо); при чистке DNS/Workers/доменов **не снимать**.

### Research (Hugo → Pages)

Pages project: **`research`** (`research-9u6.pages.dev`). Domain: **`research.revlev.org`** (CNAME → pages.dev).

Build settings (уже в проекте):

| Setting | Value |
|---------|-------|
| Root directory | `research` |
| Build command | `hugo --minify -b https://research.revlev.org/` |
| Build output directory | `public` |
| Production branch | `main` |
| Env `HUGO_VERSION` | `0.166.0` (Production + Preview; нужен ≥0.156 из‑за `hugo.Data`) |

Осталось один раз: Dashboard → project `research` → **Connect to Git** → `teterevlev/website`, затем push папки `research/` в `main` (или Upload assets из `research/public/`).

Локально: `cd research && hugo server -D` — гайд: `research/README.md`.

### Motion (статика → Pages)

Pages project: **`motion`** (`motion-85y.pages.dev`). Domain: **`motion.revlev.org`** (CNAME → pages.dev).

| Setting | Value |
|---------|-------|
| Root directory | `motion` |
| Build command | _(пусто)_ |
| Build output directory | _(пусто / корень `motion`)_ |
| Production branch | `main` |

Одностраничник-портфолио анимаций: видео + интерактивные демо.

### SSK (мок API подсветки Строгино → Worker)

Канонический хост: **`ssk.revlev.org`**.  
Worker: **`ssk-light`** (Durable Object `LightHub`). Custom domain на Worker; старый Pages project `ssk` + CNAME на `ssk-6yu.pages.dev` **сняты** (папка `ssk/` в этом репо — архив/черновик Functions, на прод не деплоить).

Исходник Worker: репозиторий android → `ssk/cloudflare/ssk-light/`  
(`npx wrangler@4 deploy` из этой папки).

| Путь | Назначение |
|------|------------|
| `POST /clear` `/set` `/rand` | как Мытищи; `/set` — JSON `["1.5.3"]`, ответ `ok`, CORS `*` |
| `GET /` | краткая справка |
| `GET /monitor` | live-лог команд в браузере (другое устройство / другая сеть) |
| `GET /events` | SSE-поток |
| `GET /log` | JSON последних ~100 событий |

Лог: кольцо на 100 записей в Durable Object; `POST /clear` **не** очищает монитор (это команда подсветки).  
Клиент (мок/приложение) бьёт на `https://ssk.revlev.org`.

## VPS (`ru` → `.ru`)

Статика раздаётся nginx’ом из папок репозитория. Форма → FastAPI (файл + forward на Worker → Telegram).

| Путь в репо | Назначение |
|-------------|------------|
| `revlev.ru/` | основной сайт `revlev.ru` |
| `maket/` | поддомен `maket.revlev.ru` |
| `pcb/` | поддомен `pcb.revlev.ru` |
| `feedback-vps/` | приём формы: jsonl + best-effort Worker |
| `feedback/` | Cloudflare Worker → Telegram |

## Статика (nginx, ветка `ru`)

Пример корней:

```nginx
server {
    server_name revlev.ru www.revlev.ru;
    root /var/www/revlev.ru/revlev.ru;
    index index.html;
}

server {
    server_name maket.revlev.ru;
    root /var/www/revlev.ru/maket;
    index index.html;

    location = /api/feedback {
        proxy_pass http://127.0.0.1:8001/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    server_name pcb.revlev.ru;
    root /var/www/revlev.ru/pcb;
    index index.html;
}
```

Обновление сайта: `git pull` в каталоге деплоя (или rsync).

## Feedback (FastAPI)

См. `feedback-vps/README.md`: venv, `.env`, юнит `revlev-feedback.service`.
