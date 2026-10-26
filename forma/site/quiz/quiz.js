(() => {
  const script =
    document.currentScript || document.querySelector('script[src*="quiz.js"]');
  if (!script) return;

  const cfg = {
    api: script.getAttribute("data-api") || "/api",
    sitekey: script.getAttribute("data-turnstile-sitekey") || "",
    whatsapp: (script.getAttribute("data-whatsapp") || "").replace(/\D/g, ""),
    privacy: script.getAttribute("data-privacy-url") || "/privacidad",
    contentUrl: new URL(
      script.getAttribute("data-content") || "quiz-content.es.json",
      script.src,
    ).href,
    configUrl: new URL("config.json", script.src).href,
  };

  const ATTR_KEY = "forma_quiz_attr";
  const ATTR_TTL = 30 * 24 * 60 * 60 * 1000;
  const UTM = [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "fbclid",
  ];

  let content = null;
  let quizConfig = {};
  let contentPromise = null;
  let overlay = null;
  let opener = null;
  let turnstileId = null;
  let turnstileReady = null;
  let lastErrorField = "";

  const state = {
    step: 1,
    done: false,
    route: "",
    procedures: [],
    main_question: "",
    rooms: "",
    brand_style: "",
    channel: "",
    contact: "",
    instagram: "",
    website: "",
    preselected: "",
    sending: false,
    error: "",
    submittedAt: 0,
  };

  captureAttribution();
  document.addEventListener("click", onDocClick);

  function captureAttribution() {
    try {
      const params = new URLSearchParams(location.search);
      const got = {};
      let any = false;
      for (const key of UTM) {
        const v = params.get(key);
        if (v) {
          got[key] = v;
          any = true;
        }
      }
      if (!any) return;
      localStorage.setItem(
        ATTR_KEY,
        JSON.stringify({ t: Date.now(), ...got }),
      );
    } catch {
      /* ignore */
    }
  }

  function readAttribution() {
    const out = {
      utm_source: "",
      utm_medium: "",
      utm_campaign: "",
      utm_content: "",
      utm_term: "",
      fbclid: "",
      fbp: cookie("_fbp"),
      fbc: cookie("_fbc"),
      landing_path: location.pathname || "/",
      referrer_host: "",
    };
    try {
      if (document.referrer) out.referrer_host = new URL(document.referrer).host;
    } catch {
      /* ignore */
    }
    try {
      const raw = localStorage.getItem(ATTR_KEY);
      if (!raw) return out;
      const saved = JSON.parse(raw);
      if (Date.now() - Number(saved.t || 0) > ATTR_TTL) {
        localStorage.removeItem(ATTR_KEY);
        return out;
      }
      for (const key of UTM) {
        if (saved[key]) out[key] = String(saved[key]);
      }
    } catch {
      /* ignore */
    }
    return out;
  }

  function cookie(name) {
    const m = document.cookie.match(
      new RegExp("(?:^|; )" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "=([^;]*)"),
    );
    return m ? decodeURIComponent(m[1]) : "";
  }

  function loadContent() {
    if (!contentPromise) {
      contentPromise = Promise.all([
        fetch(cfg.contentUrl).then((r) => {
          if (!r.ok) throw new Error("content");
          return r.json();
        }),
        fetch(cfg.configUrl)
          .then((r) => (r.ok ? r.json() : {}))
          .catch(() => ({})),
      ]).then(([texts, conf]) => {
        quizConfig = conf && typeof conf === "object" ? conf : {};
        return texts;
      });
    }
    return contentPromise;
  }

  function loadTurnstile() {
    if (!cfg.sitekey) return Promise.resolve();
    if (window.turnstile) return Promise.resolve();
    if (turnstileReady) return turnstileReady;
    turnstileReady = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return turnstileReady;
  }

  function onDocClick(e) {
    const btn = e.target.closest("[data-quiz-open]");
    if (!btn) return;
    e.preventDefault();
    openQuiz(btn);
  }

  async function openQuiz(btn) {
    opener = btn;
    if (state.done) resetAnswers();
    const QUESTIONS = ["price", "pain", "duration", "visible"];
    const pre = btn.getAttribute("data-question") || "";
    if (QUESTIONS.includes(pre)) {
      state.preselected = pre;
      if (!state.main_question) state.main_question = pre;
    }
    state.step = state.done ? 1 : state.step;
    state.error = "";
    try {
      content = await loadContent();
    } catch {
      return;
    }
    ensureDom();
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    render();
    const closeBtn = overlay.querySelector(".quiz-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeQuiz() {
    if (!overlay) return;
    overlay.hidden = true;
    document.body.style.overflow = "";
    if (opener && typeof opener.focus === "function") opener.focus();
  }

  function resetAnswers() {
    state.step = 1;
    state.done = false;
    state.route = "";
    state.procedures = [];
    state.main_question = "";
    state.rooms = "";
    state.brand_style = "";
    state.channel = "";
    state.contact = "";
    state.instagram = "";
    state.website = "";
    state.preselected = "";
    state.sending = false;
    state.error = "";
    state.submittedAt = 0;
    lastErrorField = "";
  }

  function ensureDom() {
    if (overlay) return;
    overlay = document.createElement("div");
    overlay.className = "quiz-overlay";
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="quiz" role="dialog" aria-modal="true" aria-labelledby="quiz-title">' +
      '<div class="quiz-header">' +
      '<button type="button" class="quiz-icon-btn quiz-back" aria-label=""></button>' +
      '<div class="quiz-header-text"><div class="quiz-step"></div><div class="quiz-reminder"></div></div>' +
      '<button type="button" class="quiz-icon-btn quiz-close" aria-label=""></button>' +
      "</div>" +
      '<div class="quiz-progress" aria-hidden="true"><div class="quiz-progress-bar"></div></div>' +
      '<div class="quiz-body"></div>' +
      "</div>";
    document.body.appendChild(overlay);

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeQuiz();
    });
    overlay.querySelector(".quiz-close").addEventListener("click", closeQuiz);
    overlay.querySelector(".quiz-back").addEventListener("click", () => {
      if (state.step > 1 && !state.done) {
        state.step -= 1;
        state.error = "";
        render();
      }
    });
    document.addEventListener("keydown", onKey);
  }

  function onKey(e) {
    if (!overlay || overlay.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeQuiz();
      return;
    }
    if (e.key !== "Tab") return;
    const nodes = focusables();
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function focusables() {
    return [...overlay.querySelectorAll("button, input, a, textarea, select")].filter(
      (el) => !el.disabled && el.offsetParent !== null,
    );
  }

  function t(path) {
    return path.split(".").reduce((acc, key) => (acc ? acc[key] : ""), content);
  }

  function render() {
    const q = overlay.querySelector(".quiz");
    const back = overlay.querySelector(".quiz-back");
    const close = overlay.querySelector(".quiz-close");
    const stepEl = overlay.querySelector(".quiz-step");
    const reminder = overlay.querySelector(".quiz-reminder");
    const bar = overlay.querySelector(".quiz-progress-bar");
    const body = overlay.querySelector(".quiz-body");
    const progress = overlay.querySelector(".quiz-progress");

    close.setAttribute("aria-label", t("header.close"));
    close.textContent = "×";
    back.setAttribute("aria-label", t("header.back"));
    back.textContent = "‹";
    back.disabled = state.done || state.step <= 1;

    if (state.done) {
      stepEl.textContent = "";
      reminder.textContent = "";
      progress.hidden = true;
      body.replaceChildren(renderThanks());
      return;
    }

    progress.hidden = false;
    stepEl.textContent = String(t("header.step")).replace("{n}", String(state.step));
    reminder.textContent = t("header.reminder");
    bar.style.width = `${(state.step / 5) * 100}%`;

    if (state.step === 1) body.replaceChildren(renderProcedures());
    else if (state.step === 2) body.replaceChildren(renderChoice("main_question"));
    else if (state.step === 3) body.replaceChildren(renderChoice("rooms"));
    else if (state.step === 4) body.replaceChildren(renderChoice("brand_style"));
    else body.replaceChildren(renderContact());

    q.style.fontFamily = "var(--quiz-font)";
  }

  function title(text) {
    const h = document.createElement("h2");
    h.id = "quiz-title";
    h.className = "quiz-title";
    h.textContent = text;
    return h;
  }

  function errorNode() {
    if (!state.error) return null;
    const p = document.createElement("p");
    p.className = "quiz-error";
    p.setAttribute("role", "alert");
    p.textContent = state.error;
    return p;
  }

  function renderProcedures() {
    const box = document.createElement("div");
    const q = content.questions.procedures;
    box.appendChild(title(q.title));
    const hint = document.createElement("p");
    hint.className = "quiz-hint";
    hint.textContent = q.hint;
    box.appendChild(hint);
    const list = document.createElement("div");
    list.className = "quiz-options";
    for (const opt of q.options) {
      const label = document.createElement("label");
      label.className = "quiz-option" + (state.procedures.includes(opt.id) ? " is-on" : "");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = "procedures";
      input.value = opt.id;
      input.checked = state.procedures.includes(opt.id);
      input.addEventListener("change", () => {
        if (input.checked) {
          if (!state.procedures.includes(opt.id)) state.procedures.push(opt.id);
        } else {
          state.procedures = state.procedures.filter((id) => id !== opt.id);
        }
        state.error = "";
        render();
      });
      const span = document.createElement("span");
      span.textContent = opt.label;
      label.appendChild(input);
      label.appendChild(span);
      list.appendChild(label);
    }
    box.appendChild(list);
    const err = errorNode();
    if (err && lastErrorField === "procedures") box.appendChild(err);
    const next = document.createElement("button");
    next.type = "button";
    next.className = "quiz-next";
    next.style.marginTop = "1rem";
    next.textContent = q.next;
    next.addEventListener("click", () => {
      if (!state.procedures.length) {
        lastErrorField = "procedures";
        state.error = t("errors.procedures");
        render();
        return;
      }
      state.step = 2;
      state.error = "";
      render();
    });
    box.appendChild(next);
    return box;
  }

  function renderChoice(key) {
    const box = document.createElement("div");
    const q = content.questions[key];
    box.appendChild(title(q.title));
    const alreadyPicked = key === "main_question" && Boolean(state[key]);
    const list = document.createElement("div");
    list.className = "quiz-options";
    list.setAttribute("role", "radiogroup");
    for (const opt of q.options) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-option" + (state[key] === opt.id ? " is-on" : "");
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", state[key] === opt.id ? "true" : "false");
      btn.textContent = opt.label;
      btn.addEventListener("click", () => {
        state[key] = opt.id;
        state.error = "";
        if (!alreadyPicked) state.step += 1;
        render();
      });
      list.appendChild(btn);
    }
    box.appendChild(list);
    if (alreadyPicked) {
      const next = document.createElement("button");
      next.type = "button";
      next.className = "quiz-next";
      next.style.marginTop = "1rem";
      next.textContent = content.questions.procedures.next;
      next.addEventListener("click", () => {
        state.step += 1;
        state.error = "";
        render();
      });
      box.appendChild(next);
    }
    return box;
  }

  function renderContact() {
    const box = document.createElement("div");
    const q = content.questions.contact;
    box.appendChild(title(q.title));

    const channels = document.createElement("div");
    channels.className = "quiz-channels";
    channels.setAttribute("role", "radiogroup");
    let current = q.channels.find((c) => c.id === state.channel) || q.channels[0];
    if (!state.channel) state.channel = current.id;

    for (const ch of q.channels) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-option" + (state.channel === ch.id ? " is-on" : "");
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", state.channel === ch.id ? "true" : "false");
      btn.textContent = ch.label;
      btn.addEventListener("click", () => {
        state.channel = ch.id;
        state.error = "";
        render();
      });
      channels.appendChild(btn);
    }
    box.appendChild(channels);

    const field = fieldBlock(
      current.fieldLabel,
      "contact",
      current.placeholder,
      state.contact,
      (v) => {
        state.contact = v;
      },
    );
    box.appendChild(field);
    if (state.error && (lastErrorField === "contact" || lastErrorField === "channel")) {
      box.appendChild(errorNode());
    }

    const ig = fieldBlock(
      q.instagramLabel,
      "instagram",
      q.instagramPlaceholder,
      state.instagram,
      (v) => {
        state.instagram = v;
      },
    );
    const igHint = document.createElement("span");
    igHint.className = "quiz-hint";
    igHint.style.margin = "0";
    igHint.textContent = q.instagramHint;
    ig.appendChild(igHint);
    box.appendChild(ig);
    if (state.error && lastErrorField === "instagram") box.appendChild(errorNode());

    const hp = document.createElement("div");
    hp.className = "quiz-hp";
    hp.innerHTML =
      '<label>website<input type="text" name="website" tabindex="-1" autocomplete="off"></label>';
    hp.querySelector("input").addEventListener("input", (e) => {
      state.website = e.target.value;
    });
    box.appendChild(hp);

    const turnstileBox = document.createElement("div");
    turnstileBox.className = "quiz-turnstile";
    box.appendChild(turnstileBox);
    if (state.error && lastErrorField === "turnstile") box.appendChild(errorNode());

    const actions = document.createElement("div");
    actions.className = "quiz-actions";
    const submit = document.createElement("button");
    submit.type = "button";
    submit.className = "quiz-submit";
    submit.disabled = state.sending;
    submit.textContent = state.sending ? q.sending : q.submit;
    submit.addEventListener("click", onSubmit);
    actions.appendChild(submit);
    if (state.error && lastErrorField === "network") {
      actions.appendChild(errorNode());
      actions.appendChild(whatsappLink(t("errors.networkButton")));
    }
    box.appendChild(actions);

    const privacy = privacyNode(
      q.privacy,
      q.privacyLinkText,
      cfg.privacy,
    );
    privacy.className = "quiz-privacy";
    box.appendChild(privacy);

    queueMicrotask(() => mountTurnstile(turnstileBox));
    return box;
  }

  function fieldBlock(labelText, name, placeholder, value, onInput) {
    const wrap = document.createElement("div");
    wrap.className = "quiz-field";
    const lab = document.createElement("label");
    const id = "quiz-" + name;
    lab.setAttribute("for", id);
    lab.textContent = labelText;
    const input = document.createElement("input");
    input.id = id;
    input.name = name;
    input.placeholder = placeholder;
    input.value = value;
    input.autocomplete = name === "contact" ? "tel" : "off";
    if (name === "contact" && state.channel === "email") {
      input.type = "email";
      input.autocomplete = "email";
    } else {
      input.type = "text";
    }
    input.addEventListener("input", () => onInput(input.value));
    wrap.appendChild(lab);
    wrap.appendChild(input);
    return wrap;
  }

  function privacyNode(template, linkText, href) {
    const p = document.createElement("p");
    const i = template.indexOf("{link}");
    if (i < 0) {
      p.textContent = template;
      return p;
    }
    p.appendChild(document.createTextNode(template.slice(0, i)));
    const a = document.createElement("a");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = linkText;
    p.appendChild(a);
    p.appendChild(document.createTextNode(template.slice(i + 6)));
    return p;
  }

  function studioWhatsapp() {
    const fromConfig = String((quizConfig && quizConfig.studioWhatsapp) || "").replace(
      /\D/g,
      "",
    );
    return fromConfig || cfg.whatsapp;
  }

  function waHref() {
    const n = studioWhatsapp();
    return n ? "https://wa.me/" + n : "#";
  }

  function whatsappLink(label) {
    const a = document.createElement("a");
    a.className = "quiz-alt";
    a.href = waHref();
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = label;
    return a;
  }

  function fill(template, vars) {
    return String(template || "").replace(/\{(\w+)\}/g, (_, key) =>
      vars[key] == null ? "" : String(vars[key]),
    );
  }

  function instagramHandle(raw) {
    let s = String(raw || "").trim();
    if (!s) return "";
    s = s.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "");
    s = s.replace(/^@+/, "");
    s = s.replace(/[/?#].*$/, "").replace(/\/+$/, "");
    return s.toLowerCase();
  }

  function questionLabel(id) {
    const opts = (content.questions.main_question && content.questions.main_question.options) || [];
    const found = opts.find((o) => o.id === id);
    return found ? found.label : "";
  }

  function channelPhrase() {
    const map = content.channels || {};
    return map[state.channel] || map.whatsapp || "";
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function ymdInTz(date, tz) {
    const p = {};
    for (const part of new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date)) {
      if (part.type !== "literal") p[part.type] = part.value;
    }
    return `${p.year}-${p.month}-${p.day}`;
  }

  function nextCalendarDay(ymd) {
    const [y, m, d] = ymd.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + 1));
    return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
  }

  function formatDeadline(fromMs) {
    const d = (content && content.deadline) || {};
    const locale = d.locale || "es-AR";
    const tz = "America/Argentina/Buenos_Aires";
    const start = new Date(fromMs);
    const end = new Date(fromMs + 24 * 60 * 60 * 1000);
    const timeParts = {};
    for (const part of new Intl.DateTimeFormat(locale, {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(end)) {
      if (part.type !== "literal") timeParts[part.type] = part.value;
    }
    const time = `${timeParts.hour}:${timeParts.minute}`;
    const startDay = ymdInTz(start, tz);
    const endDay = ymdInTz(end, tz);
    if (endDay === startDay) {
      return String(d.today || "hoy a las {time}").replace("{time}", time);
    }
    if (endDay === nextCalendarDay(startDay)) {
      return String(d.tomorrow || "mañana a las {time}").replace("{time}", time);
    }
    const weekday = new Intl.DateTimeFormat(locale, {
      timeZone: tz,
      weekday: "long",
    })
      .format(end)
      .toLowerCase();
    return String(d.weekday || "el {weekday} a las {time}")
      .replace("{weekday}", weekday)
      .replace("{time}", time);
  }

  function mountTurnstile(box) {
    if (!cfg.sitekey || !window.turnstile) {
      loadTurnstile()
        .then(() => {
          if (overlay && !overlay.hidden && state.step === 5) {
            const host = overlay.querySelector(".quiz-turnstile");
            if (host) mountTurnstile(host);
          }
        })
        .catch(() => {});
      return;
    }
    if (turnstileId != null) {
      try {
        window.turnstile.remove(turnstileId);
      } catch {
        /* ignore */
      }
      turnstileId = null;
    }
    turnstileId = window.turnstile.render(box, {
      sitekey: cfg.sitekey,
      appearance: "always",
    });
  }

  function turnstileToken() {
    if (!cfg.sitekey) return "";
    if (!window.turnstile || turnstileId == null) return "";
    try {
      return window.turnstile.getResponse(turnstileId) || "";
    } catch {
      return "";
    }
  }

  function resetTurnstile() {
    if (window.turnstile && turnstileId != null) {
      try {
        window.turnstile.reset(turnstileId);
      } catch {
        /* ignore */
      }
    }
  }

  function clientError(field) {
    lastErrorField = field;
    if (field === "procedures") state.error = t("errors.procedures");
    else if (field === "channel") state.error = t("errors.channel");
    else if (field === "contact") {
      state.error =
        state.channel === "telegram"
          ? t("errors.telegram")
          : state.channel === "email"
            ? t("errors.email")
            : t("errors.whatsapp");
    } else if (field === "instagram") state.error = t("errors.instagram");
    else if (field === "turnstile") state.error = t("errors.turnstile");
    else state.error = t("errors.choice");
  }

  async function onSubmit() {
    if (state.sending) return;
    state.error = "";
    if (!state.channel) {
      clientError("channel");
      render();
      return;
    }
    if (!state.contact.trim()) {
      clientError("contact");
      render();
      return;
    }
    if (state.channel === "whatsapp" && (state.contact.match(/\d/g) || []).length < 8) {
      clientError("contact");
      render();
      return;
    }
    if (state.channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.contact.trim())) {
      clientError("contact");
      render();
      return;
    }

    const eventId =
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : String(Date.now()) + "-" + Math.random().toString(16).slice(2);

    const payload = {
      procedures: state.procedures,
      main_question: state.main_question,
      rooms: state.rooms,
      brand_style: state.brand_style,
      channel: state.channel,
      contact: state.contact.trim(),
      instagram: state.instagram.trim(),
      preselected_question: state.preselected || "",
      lang: (content && content.lang) || "es",
      event_id: eventId,
      turnstile_token: turnstileToken(),
      website: state.website,
      attribution: readAttribution(),
    };

    state.sending = true;
    render();

    try {
      const res = await fetch(cfg.api.replace(/\/$/, "") + "/quiz", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      let data = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (res.status === 403 || data.code === "turnstile") {
        state.sending = false;
        clientError("turnstile");
        render();
        resetTurnstile();
        return;
      }
      if (!res.ok || !data.ok) {
        state.sending = false;
        if (data.field) clientError(data.field);
        else {
          lastErrorField = "network";
          state.error = t("errors.network");
        }
        render();
        resetTurnstile();
        return;
      }

      if (typeof window.fbq === "function") {
        window.fbq("track", "Lead", {}, { eventID: eventId });
        if (payload.instagram) {
          window.fbq("track", "SubmitApplication", {}, { eventID: eventId + "-q" });
        }
      }

      state.sending = false;
      state.done = true;
      state.route = data.route === "call" ? "call" : "review";
      state.submittedAt = Date.now();
      render();
    } catch {
      state.sending = false;
      lastErrorField = "network";
      state.error = t("errors.network");
      render();
    }
  }

  function renderThanks() {
    const box = document.createElement("div");
    box.className = "quiz-thanks";
    const vars = thanksVars();
    if (state.route === "call") {
      box.appendChild(title(fill(t("thanks.call.title"), vars)));
      const text = document.createElement("p");
      text.className = "quiz-thanks-text";
      text.textContent = t("thanks.call.text");
      box.appendChild(text);
    } else {
      if (!vars.igHandle) box.appendChild(instagramBanner());
      box.appendChild(title(fill(t("thanks.review.title"), vars)));
      const director = directorRow(vars.director);
      if (director) box.appendChild(director);
      box.appendChild(tocBlock(vars));
      const note = document.createElement("p");
      note.className = "quiz-status-note";
      note.textContent = fill(t("thanks.review.statusNote"), vars);
      box.appendChild(note);
    }
    const example = exampleBlock();
    if (example) box.appendChild(example);
    box.appendChild(contactLine());
    return box;
  }

  function thanksVars() {
    const igHandle = instagramHandle(state.instagram);
    const n = state.procedures.length;
    return {
      channel: channelPhrase(),
      deadline: formatDeadline(state.submittedAt || Date.now()),
      director: (quizConfig.director && quizConfig.director.name) || "",
      question: questionLabel(state.main_question),
      instagram: igHandle ? "@" + igHandle : "",
      igHandle,
      n,
    };
  }

  function instagramBanner() {
    const wrap = document.createElement("div");
    wrap.className = "quiz-ig-note";
    const p = document.createElement("p");
    p.textContent = t("thanks.review.noInstagram");
    wrap.appendChild(p);
    wrap.appendChild(whatsappLink(t("thanks.review.noInstagramButton")));
    return wrap;
  }

  function directorRow(name) {
    if (!String(name || "").trim()) return null;
    const row = document.createElement("div");
    row.className = "quiz-director";
    const photo = quizConfig.director && quizConfig.director.photo;
    if (photo) {
      const img = document.createElement("img");
      img.src = photo;
      img.alt = "";
      img.width = 52;
      img.height = 52;
      img.addEventListener("error", () => img.remove());
      row.appendChild(img);
    }
    const p = document.createElement("p");
    p.textContent = fill(t("thanks.review.by"), { director: name });
    row.appendChild(p);
    return row;
  }

  function tocBlock(vars) {
    const box = document.createElement("div");
    box.className = "quiz-toc-box";
    const heading = document.createElement("p");
    heading.className = "quiz-toc-title";
    heading.textContent = t("thanks.review.tocTitle");
    box.appendChild(heading);
    const list = document.createElement("ol");
    list.className = "quiz-toc";

    const item1 = document.createElement("li");
    item1.textContent = fill(t("thanks.review.toc1"), vars);
    list.appendChild(item1);

    const item2 = document.createElement("li");
    item2.className = "is-locked";
    item2.appendChild(
      document.createTextNode(
        vars.igHandle ? fill(t("thanks.review.toc2"), vars) : t("thanks.review.toc2NoIg"),
      ),
    );
    item2.appendChild(lockedMark());
    list.appendChild(item2);

    const item3 = document.createElement("li");
    item3.className = "is-locked";
    item3.appendChild(
      document.createTextNode(
        vars.n === 1 ? t("thanks.review.toc3One") : fill(t("thanks.review.toc3"), vars),
      ),
    );
    item3.appendChild(lockedMark());
    list.appendChild(item3);

    box.appendChild(list);
    return box;
  }

  function lockedMark() {
    const mark = document.createElement("span");
    mark.className = "quiz-toc-lock";
    mark.textContent = " · " + t("thanks.review.tocLocked");
    return mark;
  }

  function exampleBlock() {
    const examples = (quizConfig && quizConfig.examples) || {};
    const ex = examples[state.main_question];
    if (!ex || !ex.video) return null;
    const figure = document.createElement("figure");
    figure.className = "quiz-example";
    const video = document.createElement("video");
    video.src = ex.video;
    if (ex.poster) video.poster = ex.poster;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("muted", "");
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) video.autoplay = true;
    video.addEventListener("error", () => figure.remove());
    figure.appendChild(video);
    const cap = document.createElement("figcaption");
    cap.textContent = t("thanks.exampleCaption");
    figure.appendChild(cap);
    return figure;
  }

  function contactLine() {
    const p = document.createElement("p");
    p.className = "quiz-contact-line";
    const raw = t("thanks.contactLine");
    const i = raw.indexOf("WhatsApp");
    if (i < 0) {
      const a = document.createElement("a");
      a.href = waHref();
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = raw;
      p.appendChild(a);
      return p;
    }
    p.appendChild(document.createTextNode(raw.slice(0, i)));
    const a = document.createElement("a");
    a.href = waHref();
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = "WhatsApp";
    p.appendChild(a);
    p.appendChild(document.createTextNode(raw.slice(i + 8)));
    return p;
  }
})();
