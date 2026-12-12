"use strict";
/**
 * Nova Sanad Hub — the whole admin API in one Vercel function.
 * api/login.js, api/session.js, api/logout.js and api/content.js are one-line
 * aliases (module.exports = require("./hub.js")) so each public path is a real
 * function. The action is taken from the request path, or from ?action=... if a
 * rewrite is used instead.
 *   POST     /api/login    POST /api/logout
 *   GET      /api/session  GET|PUT /api/content
 * No requires outside this file, so it deploys on its own.
 */
const crypto = require("crypto");

const COOKIE = "ns_admin";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const CONTENT_PATH = process.env.CONTENT_PATH || "data/content.json";

const DEFAULT_CONTENT = {
  brand: { nameEn: "Nova Sanad", nameAr: "نوفا سند", tagline: "من الفكرة لحد النجاح - سندك من البداية للنهاية" },
  sections: { form: true, contact: true, services: true },
  form: { url: "", label: "املى الفورم" }, // responsesUrl is private: env FORM_RESPONSES_URL, never stored here
  contactButtons: [
    { id: "whatsapp", type: "whatsapp", label: "واتساب", value: "", icon: "whatsapp", visible: true },
    { id: "email", type: "email", label: "ابعت لنا إيميل", value: "", icon: "mail", visible: true },
    { id: "phone", type: "phone", label: "اتصل بينا", value: "", icon: "phone", visible: true },
    { id: "website", type: "url", label: "موقع الشركة", value: "", icon: "globe", visible: true },
    { id: "facebook", type: "url", label: "فيسبوك", value: "", icon: "facebook", visible: true },
    { id: "tiktok", type: "url", label: "تيك توك", value: "", icon: "tiktok", visible: true }
  ],
  services: [
    { id: "web", title: "ويب سايت", icon: "browser", visible: true },
    { id: "system", title: "سيستم", icon: "screen", visible: true },
    { id: "app", title: "أب", icon: "app", visible: true },
    { id: "social", title: "سوشيال ميديا", icon: "share", visible: true },
    { id: "video", title: "مونتاج وتصوير", icon: "video", visible: true },
    { id: "design", title: "تصميم", icon: "pen", visible: true },
    { id: "package", title: "باكدج كامل", icon: "box", visible: true }
  ],
  footer: { text: "© نوفا سند. كل الحقوق محفوظة." }
};

/* ---------------- http helpers ---------------- */

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise(function (resolve) {
    if (req.body && typeof req.body === "object") return resolve(req.body);
    if (typeof req.body === "string") {
      try { return resolve(JSON.parse(req.body)); } catch (e) { return resolve(null); }
    }
    let data = "";
    let done = false;
    req.on("data", function (chunk) {
      data += chunk;
      if (data.length > 1000000 && !done) { done = true; resolve(null); req.destroy(); }
    });
    req.on("end", function () {
      if (done) return;
      try { resolve(data ? JSON.parse(data) : {}); } catch (e) { resolve(null); }
    });
    req.on("error", function () { if (!done) { done = true; resolve(null); } });
  });
}

function queryOf(req) {
  const out = {};
  const raw = String(req.url || "").split("?")[1] || "";
  if (raw) new URLSearchParams(raw).forEach(function (v, k) { out[k] = v; });
  const q = req.query;
  if (q && typeof q === "object" && !(q instanceof URLSearchParams)) {
    Object.keys(q).forEach(function (k) { if (out[k] === undefined) out[k] = q[k]; });
  }
  return out;
}

function actionOf(req) {
  const q = queryOf(req);
  if (q.action) return String(q.action).toLowerCase();
  const m = String(req.url || "").split("?")[0].match(/\/api\/([a-z]+)/i);
  return m ? m[1].toLowerCase() : "content";
}

/* ---------------- auth ---------------- */

function secret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  return crypto.createHash("sha256")
    .update("nova-sanad|" + (process.env.ADMIN_EMAIL || "") + "|" + (process.env.ADMIN_PASSWORD || ""))
    .digest("hex");
}

function b64url(buf) {
  return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function sign(payload) {
  const body = b64url(JSON.stringify(payload));
  return body + "." + b64url(crypto.createHmac("sha256", secret()).update(body).digest());
}

function verify(token) {
  if (!token || typeof token !== "string") return null;
  const i = token.lastIndexOf(".");
  if (i < 1) return null;
  const body = token.slice(0, i);
  const expected = b64url(crypto.createHmac("sha256", secret()).update(body).digest());
  const a = Buffer.from(token.slice(i + 1));
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let payload;
  try { payload = JSON.parse(Buffer.from(body.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")); }
  catch (e) { return null; }
  if (!payload || !payload.exp || Date.now() > payload.exp) return null;
  return payload;
}

function parseCookies(header) {
  const out = {};
  String(header || "").split(";").forEach(function (part) {
    const i = part.indexOf("=");
    if (i < 1) return;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function sessionOf(req) {
  return verify(parseCookies((req.headers && req.headers.cookie) || "")[COOKIE]);
}

function sha(v) { return crypto.createHash("sha256").update(String(v)).digest(); }

function loginConfigured() {
  return Boolean(String(process.env.ADMIN_EMAIL || "").trim() && process.env.ADMIN_PASSWORD);
}

function checkCredentials(email, password) {
  if (!loginConfigured()) return false;
  const okEmail = crypto.timingSafeEqual(sha(String(email || "").trim().toLowerCase()), sha(String(process.env.ADMIN_EMAIL).trim().toLowerCase()));
  const okPass = crypto.timingSafeEqual(sha(String(password || "")), sha(process.env.ADMIN_PASSWORD));
  return okEmail && okPass;
}

function isHttps(req) {
  const proto = String((req.headers && req.headers["x-forwarded-proto"]) || "").split(",")[0].trim();
  return proto === "https" || Boolean(req.socket && req.socket.encrypted);
}

function cookieHeader(token, secure) {
  const bits = [COOKIE + "=" + token, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=" + MAX_AGE];
  if (secure) bits.push("Secure");
  return bits.join("; ");
}

function clearCookieHeader(secure) {
  const bits = [COOKIE + "=", "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) bits.push("Secure");
  return bits.join("; ");
}

/* ---------------- content store (the GitHub repo itself) ---------------- */

function storeConfig() {
  // Vercel tells the function which repo it was built from, so GITHUB_REPO is optional
  // and a wrong GITHUB_REPO can never point the panel at the wrong repo.
  const fromVercel = process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG
    ? process.env.VERCEL_GIT_REPO_OWNER + "/" + process.env.VERCEL_GIT_REPO_SLUG
    : "";
  return {
    token: process.env.GITHUB_TOKEN || "",
    repo: (fromVercel || process.env.GITHUB_REPO || "").trim(),
    branch: (process.env.VERCEL_GIT_COMMIT_REF || process.env.GITHUB_BRANCH || "main").trim() || "main",
    path: CONTENT_PATH
  };
}

function storeConfigured() {
  const c = storeConfig();
  return Boolean(c.token && /^[^/\s]+\/[^/\s]+$/.test(c.repo));
}

function ghUrl(c) {
  return "https://api.github.com/repos/" + c.repo + "/contents/" +
    c.path.split("/").map(encodeURIComponent).join("/");
}

async function ghFetch(url, init) {
  const c = storeConfig();
  const headers = {
    Authorization: "Bearer " + c.token,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "nova-sanad-hub"
  };
  if (init && init.body) headers["Content-Type"] = "application/json";
  return fetch(url, Object.assign({ headers: headers, cache: "no-store" }, init || {}));
}

async function readMeta() {
  const c = storeConfig();
  const res = await ghFetch(ghUrl(c) + "?ref=" + encodeURIComponent(c.branch));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("github_read_failed:" + res.status);
  const body = await res.json();
  return { sha: body.sha, content: Buffer.from(body.content || "", "base64").toString("utf8") };
}

async function readContent() {
  if (storeConfigured()) {
    try {
      const meta = await readMeta();
      if (meta && meta.content) return { content: JSON.parse(meta.content), source: "github" };
    } catch (e) {
      console.error("readContent fallback:", e && e.message);
    }
  }
  return { content: DEFAULT_CONTENT, source: "bundled" };
}

async function writeContent(content) {
  if (!storeConfigured()) {
    const err = new Error("storage_not_configured");
    err.code = "storage_not_configured";
    throw err;
  }
  const c = storeConfig();
  const meta = await readMeta();
  const payload = {
    message: "content: update from admin panel",
    content: Buffer.from(JSON.stringify(content, null, 2) + "\n", "utf8").toString("base64"),
    branch: c.branch
  };
  if (meta && meta.sha) payload.sha = meta.sha;
  const res = await ghFetch(ghUrl(c), { method: "PUT", body: JSON.stringify(payload) });
  if (!res.ok) {
    console.error("github_write_failed", res.status, (await res.text()).slice(0, 300));
    const err = new Error("github_write_failed:" + res.status);
    err.code = "github_write_failed";
    throw err;
  }
  return true;
}

/* ---------------- content validation ---------------- */

const TYPES = ["whatsapp", "email", "phone", "url"];
const ICONS = ["whatsapp", "mail", "phone", "globe", "facebook", "tiktok", "instagram", "linkedin", "link",
  "browser", "screen", "app", "share", "video", "pen", "box", "form"];

function str(v, max) {
  if (v === null || v === undefined) return "";
  return String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max || 300).trim();
}

function httpUrl(v) {
  const s = str(v, 500);
  if (!s) return "";
  if (!/^https?:\/\//i.test(s)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return "";
    return "https://" + s.replace(/^\/+/, "");
  }
  return s;
}

function flag(v, dflt) {
  if (v === false) return false;
  if (v === true) return true;
  return dflt !== false;
}

function cleanId(v, fallback) {
  return str(v, 60).replace(/[^A-Za-z0-9_-]/g, "") || fallback;
}

function iconName(v, fallback) {
  const s = str(v, 30).toLowerCase();
  return ICONS.indexOf(s) >= 0 ? s : fallback;
}

function normalize(input) {
  const c = input && typeof input === "object" ? input : {};
  const brand = c.brand && typeof c.brand === "object" ? c.brand : {};
  const form = c.form && typeof c.form === "object" ? c.form : {};
  const sections = c.sections && typeof c.sections === "object" ? c.sections : {};
  const footer = c.footer && typeof c.footer === "object" ? c.footer : {};

  const out = {
    brand: {
      nameEn: str(brand.nameEn, 80) || "Nova Sanad",
      nameAr: str(brand.nameAr, 80) || "نوفا سند",
      tagline: str(brand.tagline, 200)
    },
    sections: {
      form: flag(sections.form, true),
      contact: flag(sections.contact, true),
      services: flag(sections.services, true)
    },
    form: {
      url: httpUrl(form.url),
      // the responses sheet link is never accepted into public content
      label: str(form.label, 60) || "املى الفورم"
    },
    contactButtons: [],
    services: [],
    footer: { text: str(footer.text, 200) }
  };

  const seen = {};
  (Array.isArray(c.contactButtons) ? c.contactButtons.slice(0, 20) : []).forEach(function (b, i) {
    if (!b || typeof b !== "object") return;
    const type = TYPES.indexOf(str(b.type, 20).toLowerCase()) >= 0 ? str(b.type, 20).toLowerCase() : "url";
    let id = cleanId(b.id, "btn-" + (i + 1));
    while (seen[id]) id = id + "-" + (i + 1);
    seen[id] = true;
    let value = str(b.value, 300);
    if (type === "url" && /^[a-z][a-z0-9+.-]*:/i.test(value) && !/^https?:\/\//i.test(value)) value = "";
    const item = {
      id: id,
      type: type,
      label: str(b.label, 60),
      value: value,
      icon: iconName(b.icon, type === "whatsapp" ? "whatsapp" : type === "email" ? "mail" : type === "phone" ? "phone" : "link"),
      visible: b.visible !== false
    };
    if (!item.label) item.label = item.type === "email" ? "ابعت لنا إيميل" : item.type === "whatsapp" ? "واتساب" : "لينك";
    out.contactButtons.push(item);
  });

  const seenS = {};
  (Array.isArray(c.services) ? c.services.slice(0, 24) : []).forEach(function (s, i) {
    if (!s || typeof s !== "object") return;
    const title = str(s.title, 60);
    if (!title) return;
    let id = cleanId(s.id, "svc-" + (i + 1));
    while (seenS[id]) id = id + "-" + (i + 1);
    seenS[id] = true;
    out.services.push({
      id: id,
      title: title,
      note: str(s.note, 120),
      icon: iconName(s.icon, "box"),
      visible: s.visible !== false
    });
  });

  return out;
}

/* ---------------- actions ---------------- */

const attempts = new Map();
const WINDOW = 10 * 60 * 1000;
const LIMIT = 12;

async function handleLogin(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return send(res, 405, { error: "method_not_allowed" }); }
  if (!loginConfigured()) {
    return send(res, 503, {
      error: "not_configured",
      message: "الدخول مش متظبط على السيرفر. لازم تضيف ADMIN_EMAIL و ADMIN_PASSWORD في إعدادات Vercel."
    });
  }

  const fwd = String((req.headers && req.headers["x-forwarded-for"]) || "").split(",")[0].trim();
  const key = fwd || (req.socket && req.socket.remoteAddress) || "unknown";
  const now = Date.now();
  const rec = attempts.get(key) || { count: 0, start: now };
  if (now - rec.start > WINDOW) { rec.count = 0; rec.start = now; }
  if (rec.count >= LIMIT) return send(res, 429, { error: "too_many", message: "محاولات كتير. استنى شوية وجرب تاني." });

  const body = (await readBody(req)) || {};
  if (!checkCredentials(body.email, body.password)) {
    rec.count += 1;
    attempts.set(key, rec);
    await new Promise(function (r) { setTimeout(r, 500); });
    return send(res, 401, { error: "invalid_credentials", message: "الإيميل أو كلمة السر غلط." });
  }

  attempts.delete(key);
  const email = String(body.email).trim().toLowerCase();
  res.setHeader("Set-Cookie", cookieHeader(sign({ sub: email, exp: Date.now() + MAX_AGE * 1000 }), isHttps(req)));
  return send(res, 200, { ok: true, email: email });
}

function handleLogout(req, res) {
  res.setHeader("Set-Cookie", clearCookieHeader(isHttps(req)));
  return send(res, 200, { ok: true });
}

function handleSession(req, res) {
  const session = sessionOf(req);
  const body = {
    authenticated: Boolean(session),
    email: session ? session.sub : null,
    loginConfigured: loginConfigured(),
    storageConfigured: storeConfigured()
  };
  // admin-only field: the responses sheet lives in a Vercel env var, so it is
  // returned only to a signed-in session and never in the public content.
  if (session) body.responsesUrl = httpUrl(process.env.FORM_RESPONSES_URL);
  return send(res, 200, body);
}

async function handleContent(req, res) {
  if (req.method === "GET") {
    try {
      const result = await readContent();
      return send(res, 200, { content: result.content, source: result.source });
    } catch (e) {
      return send(res, 500, { error: "read_failed", message: "تعذر تحميل المحتوى." });
    }
  }

  if (req.method === "PUT" || req.method === "POST") {
    if (!sessionOf(req)) return send(res, 401, { error: "unauthorized", message: "لازم تسجل دخول تاني." });
    const body = await readBody(req);
    if (!body || typeof body !== "object") return send(res, 400, { error: "bad_body", message: "البيانات مش مقروءة." });
    const content = normalize(body.content && typeof body.content === "object" ? body.content : body);
    try {
      await writeContent(content);
      return send(res, 200, { ok: true, content: content, savedAt: new Date().toISOString() });
    } catch (e) {
      if (e && e.code === "storage_not_configured") {
        return send(res, 503, {
          error: "storage_not_configured",
          message: "الحفظ مش متظبط على السيرفر. لازم تضيف GITHUB_TOKEN في إعدادات Vercel (وصلاحية Contents: Read and write)."
        });
      }
      return send(res, 502, {
        error: "save_failed",
        message: "جيت هاب رفض الحفظ. اتأكد إن التوكن عليه صلاحية Contents: Read and write وإن اسم الريبو صح."
      });
    }
  }

  res.setHeader("Allow", "GET, PUT");
  return send(res, 405, { error: "method_not_allowed" });
}

/* ---------------- entry ---------------- */

module.exports = async function handler(req, res) {
  const action = actionOf(req);
  try {
    if (action === "login") return await handleLogin(req, res);
    if (action === "logout") return handleLogout(req, res);
    if (action === "session") return handleSession(req, res);
    if (action === "content") return await handleContent(req, res);
    return send(res, 404, { error: "unknown_action", action: action });
  } catch (e) {
    console.error("api error", action, e && e.message);
    return send(res, 500, { error: "server_error", message: "حصل خطأ في السيرفر." });
  }
};
