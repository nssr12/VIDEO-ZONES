// #169ط — يحلّ `__MSG_x__` في `manifest.json` من `_locales` كما يحلّه كروم — **موضعٌ واحدٌ لكلّ أداةٍ تقرأ الاسمَ أو الوصف.**
//
// ⭐ **السؤال الذي يجيبه (بلغة المستخدم):** *«ما الاسمُ والوصفُ اللذان يراهما المستخدم بلغة متصفّحه؟»*
//
// **لماذا وُجد:** منذ التعريب صار `manifest.name` و`manifest.description` **مفتاحين لا نصّين** (`__MSG_extName__` ·
// `__MSG_extDescription__`)، وكلُّ أداةٍ كانت تقرؤهما نصّاً (اسمُ العالم المعزول في `ext-harness.mjs` · حرّاسُ الاسم والصفحة ·
// ركازُ الأذونات) **كانت ستقارن «__MSG_extName__» بـ«VIDEO ZONES»** — أو أسوأ: تحفظ نسخةً من الحلّ في كلّ أداةٍ فتتباعد النسخ.
// ⇒ **الحلُّ هنا وحدَه**، وتستورده الأدوات (`require` من CJS، و`createRequire` من ESM). **لا يُشحن** (`tools/`).
//
// 📖 **قاعدةُ كروم** (chrome.i18n · «Locale-specific messages»): لغةُ المتصفّح بعينها («ar_EG») ثمّ لغتُها الأمّ («ar») ثمّ
// `default_locale` · **واسمُ الرسالة لا يميّز حالةَ الحروف.** ⚠️ **وما لا يُحلّ يرمي** — نصٌّ غيرُ محلول لا يُطبع ولا يُقارَن صامتاً.
"use strict";
const fs = require("fs");
const path = require("path");

const MSG_RE = /__MSG_([A-Za-z0-9_@]+)__/g;

// وعلامةُ BOM أوّلَ الملفّ تُنزع كما ينزعها قارئُ كروم (و`JSON.parse` يرفضها) — كـ`readJsonText` في `build-store-zip.mjs`
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
const manifestOf = (root) => readJson(path.join(root, "manifest.json"));

// اللغاتُ الموجودة: كلُّ مجلّدٍ في `_locales` فيه `messages.json` — مرتّبة
function localesOf(root) {
  const dir = path.join(root, "_locales");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, "messages.json"))).sort();
}

function messagesOf(root, locale) {
  const p = path.join(root, "_locales", locale, "messages.json");
  return fs.existsSync(p) ? readJson(p) : null;
}

// «ar-EG» ⇐ ["ar_EG", "ar", default_locale]
function chainOf(lang, def) {
  const out = [];
  if (lang) {
    const l = String(lang).replace(/-/g, "_");
    out.push(l);
    const base = l.split("_")[0];
    if (base !== l) out.push(base);
  }
  if (def && !out.includes(def)) out.push(def);
  return out;
}

function lookup(msgs, key) {
  if (!msgs) return undefined;
  const k = Object.keys(msgs).find((n) => n.toLowerCase() === key.toLowerCase());
  return k && msgs[k] && typeof msgs[k].message === "string" ? msgs[k].message : undefined;
}

// نصٌّ من المانيفست (قد يحمل `__MSG_x__`) بلغةٍ بعينها — بلا لغةٍ ⇐ `default_locale`
function resolveIn(root, value, lang) {
  const def = manifestOf(root).default_locale;
  const chain = chainOf(lang || def, def);
  return String(value).replace(MSG_RE, (m, key) => {
    for (const loc of chain) { const v = lookup(messagesOf(root, loc), key); if (v !== undefined) return v; }
    throw new Error(`لا رسالةَ «${key}» في _locales (${chain.join(" ⇐ ") || "ولا default_locale"})`);
  });
}

// المانيفستُ كما يراه مستخدمٌ بهذه اللغة: كلُّ نصٍّ فيه `__MSG_x__` محلولاً
function localizedManifest(root, lang) {
  const walk = (v) => (typeof v === "string" ? (v.includes("__MSG_") ? resolveIn(root, v, lang) : v)
    : Array.isArray(v) ? v.map(walk) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v);
  return walk(manifestOf(root));
}

module.exports = { MSG_RE, localesOf, messagesOf, chainOf, resolveIn, localizedManifest };
