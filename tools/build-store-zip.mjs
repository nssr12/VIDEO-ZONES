// يبني ملفَّ zip لمتجر كروم من ملفّات الإضافة وحدها — **وقائمتُه تُشتقّ من المراجع لا تُكتب بيد** (#169هـ).
//
// ⭐ **السؤال الذي يجيبه (بلغة المستخدم):** *«ما أرفعه إلى المتجر: أفيه كلُّ ما تحتاجه الإضافة، ولا شيءَ غيرُه؟»*
//
// ⭐⭐ **قائمةُ ما يُبقى لا قائمةُ ما يُنزع** (قرار 144): قائمةُ نزعٍ (`tools/` · `docs/` · `.git` · …) تحتاج معرفةَ كلّ ما
// قد يُضاف غداً فتتقادم بالبناء — ملفٌّ جديدٌ في الجذر كان سيُشحن صامتاً. ⇒ **يُشحن ما يُشار إليه فقط**: المانيفست وما
// يذكره · وما تذكره صفحاتُ HTML (`src` · `href`) · وما يذكره الكودُ (`importScripts` · `files: [...]` · `getURL`) — تتبّعاً
// حتى لا يظهر جديد. **ومرجعٌ إلى ملفٍّ غائبٍ يُوقف البناء** (zip يُرفض عند التحميل خيرٌ من zip يُرفع ناقصاً) · **ومفتاحٌ في
// المانيفست لا يعرفه البناءُ يُوقفه أيضاً** (⛔ ~~`default_locale` ·~~ `web_accessible_resources` …): يُعلَّم قبل أن يُشحن ناقصاً.
// ⭐ **#169ط — وعُلِّم `default_locale`:** يُشير إلى شجرة `_locales` كلِّها (كرومُ يقرأ كلَّ `_locales/<لغة>/messages.json`) ⇐ تُشحن
// رسائلُ كلِّ لغة. **ويُوقف البناءَ — وسببُه في رسالته بعينه، فما يرفضه كرومُ غيرُ ما تشترطه سياستُنا:**
// 📖 **ما يرفضه كروم** (`extension_l10n_util` · `MessageBundle`): `_locales` بلا `default_locale` أو العكس · لغةٌ بلا
// `messages.json` · JSON تالف · رسالةٌ بلا `message` نصّاً أو باسمٍ غيرِ `[A-Za-z0-9_@]` أو بعنصرٍ نائبٍ بلا `content` ·
// و`__MSG_x__` بلا رسالةٍ في `default_locale`. ⭐ **وما تشترطه سياستُنا ولا يرفضه كروم:** مجلّدٌ اسمُه ليس لغةً (يتجاهله كرومُ
// صامتاً فلا تظهر ترجمتُه) · و`__MSG_x__` ناقصٌ في لغةٍ غيرِ الافتراضيّة (يعرض كرومُ نصَّ `default_locale`، ولكلّ لغةٍ اسمُها
// ووصفُها). ⛔ ~~«ما يرفضه كروم أو يُظهره مفتاحاً خاماً» عن الكلّ~~ — مراجعةُ #169ط: كان يقول «كرومُ يرفض» عمّا يقبله.
// ومجلّدٌ يبدأ بنقطة يُتخطّى كما يتخطّاه كروم، وعلامةُ BOM أوّلَ الملفّ تُنزع كما ينزعها قارئُ كروم.
//
// ⭐ **حتميّ:** المُدخلُ نفسُه ⇐ البايتاتُ نفسُها (أسماءٌ مرتّبة · وقتٌ ثابت 1980-01-01) — كـ`make-icons.js`.
// **ولا اعتماديّات:** `zlib` وحده. وشاهدُ أن ملفَّنا يُقرأ بقارئٍ غيرِ قارئنا: `tools/bench-store-zip.mjs` يفكّه بـ`unzip` النظام
// ثمّ يحمّله في كروم حقيقيّ.
//
//   node tools/build-store-zip.mjs              # ⇐ dist/video-zones-<version>.zip
//   node tools/build-store-zip.mjs --out <dir>
//   node tools/build-store-zip.mjs --list       # القائمةُ وحدَها، بلا كتابة
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// مفاتيحُ المانيفست التي يعرف البناءُ ما تُشير إليه — وغيرُها يُوقفه (انظر الرأس)
const KNOWN_MANIFEST_KEYS = new Set(["manifest_version", "name", "version", "description", "default_locale", "permissions",
  "host_permissions", "icons", "action", "background", "content_scripts", "options_page"]);
const MSG_RE = /__MSG_([A-Za-z0-9_@]+)__/g;
// مجلّداتُ التطوير: **ليست قائمةَ النزع** — القائمةُ تُشتقّ من المراجع. هذا حارسٌ ثانٍ: مرجعٌ إليها خطأٌ يُوقف البناء
const NEVER_SHIPPED = /^(tools|docs|node_modules|\.git|\.claude|dist|store)\//;

const isLocal = (ref) => !!ref && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref);

function refsInManifest(m) {
  const unknown = Object.keys(m).filter((k) => !KNOWN_MANIFEST_KEYS.has(k));
  if (unknown.length) throw new Error(`مفتاحٌ في manifest.json لا يعرفه البناء: ${unknown.join("، ")} — علّمه ما يُشير إليه قبل الشحن`);
  const out = [];
  const icons = (x) => (typeof x === "string" ? [x] : Object.values(x || {}));
  out.push(...icons(m.icons));
  if (m.action) { out.push(...icons(m.action.default_icon)); if (m.action.default_popup) out.push(m.action.default_popup); }
  if (m.background?.service_worker) out.push(m.background.service_worker);
  for (const cs of m.content_scripts || []) out.push(...(cs.js || []), ...(cs.css || []));
  if (m.options_page) out.push(m.options_page);
  return out;
}

function refsInHtml(src) {
  const out = [];
  for (const m of src.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) if (isLocal(m[1])) out.push(m[1]);
  return out;
}

function refsInJs(src) {
  const out = [];
  for (const m of src.matchAll(/\bimportScripts\(([^)]*)\)/g)) for (const s of m[1].matchAll(/["']([^"']+)["']/g)) out.push(s[1]);
  for (const m of src.matchAll(/\bfiles\s*:\s*\[([^\]]*)\]/g)) for (const s of m[1].matchAll(/["']([^"']+)["']/g)) out.push(s[1]);
  for (const m of src.matchAll(/\bgetURL\(\s*["']([^"']+)["']\s*\)/g)) out.push(m[1]);
  return out.filter(isLocal);
}

function refsInCss(src) {
  const out = [];
  for (const m of src.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) if (isLocal(m[1])) out.push(m[1]);
  return out;
}

// اسمُ لغةٍ يعرفه كروم: «ar» · «en_GB» · «es_419» · «fil» — ⚠️ **تقريبٌ لقائمة كروم لا القائمةُ نفسُها**، يكفي لِما نشحنه
// (و«en-US» بشَرطةٍ ليس منه: يتجاهله كروم)
const LOCALE_NAME = /^[a-z]{2,3}(_[A-Z]{2}|_[0-9]{3})?$/;
const MSG_NAME = /^[A-Za-z0-9_@]+$/;
// نصُّ JSON كما يقرؤه كروم: علامةُ BOM أوّلَه تُنزع (يقبلها قارئُه، ويرفضها `JSON.parse`)
export const readJsonText = (text) => JSON.parse(String(text).replace(/^\uFEFF/, ""));

// #169ط — `default_locale` ⇐ رسائلُ كلِّ لغةٍ في `_locales` (مرتّبة)، بعد أن يُتحقَّق ممّا يرفضه كروم وممّا تشترطه سياستُنا
function localeFiles(root, m) {
  const dir = path.join(root, "_locales");
  const has = fs.existsSync(dir);
  if (!m.default_locale) {
    if (has) throw new Error("مجلّد _locales موجودٌ وdefault_locale غائبٌ عن manifest.json — كرومُ يرفض الإضافة");
    return [];
  }
  if (!has) throw new Error(`default_locale «${m.default_locale}» ولا مجلّد _locales — كرومُ يرفض الإضافة`);
  // ومجلّدٌ يبدأ بنقطة يُتخطّى كما يتخطّاه كروم
  const locs = fs.readdirSync(dir).filter((d) => !d.startsWith(".") && fs.statSync(path.join(dir, d)).isDirectory()).sort();
  const odd = locs.filter((l) => !LOCALE_NAME.test(l));
  if (odd.length) throw new Error(`مجلّدٌ في _locales اسمُه ليس لغةً: ${odd.join("، ")} — يتجاهله كرومُ صامتاً فلا تظهر ترجمتُه (سياستُنا: لا يُشحن)`);
  if (!locs.includes(m.default_locale)) throw new Error(`default_locale «${m.default_locale}» ولا _locales/${m.default_locale}/ — كرومُ يرفض الإضافة`);
  const keys = [...JSON.stringify(m).matchAll(MSG_RE)].map((x) => x[1].toLowerCase());
  const out = [];
  for (const l of locs) {
    const rel = `_locales/${l}/messages.json`;
    if (!fs.existsSync(path.join(root, rel))) throw new Error(`لغةٌ بلا messages.json: ${rel} — كرومُ يرفض الإضافة`);
    let msgs;
    try { msgs = readJsonText(fs.readFileSync(path.join(root, rel), "utf8")); }
    catch (e) { throw new Error(`${rel} ليس JSON صالحاً: ${e.message} — كرومُ يرفض الإضافة`); }
    // 📖 ما يفحصه كرومُ في كلّ رسالةٍ حين يحمّل هذه اللغة (`MessageBundle`) — ويرفض الإضافةَ إن خالفته
    if (!msgs || typeof msgs !== "object" || Array.isArray(msgs)) throw new Error(`${rel} ليس كائنَ رسائل — كرومُ يرفض الإضافة`);
    for (const [k, v] of Object.entries(msgs)) {
      const why = !MSG_NAME.test(k) ? "اسمُها ليس [A-Za-z0-9_@]"
        : !v || typeof v !== "object" || typeof v.message !== "string" ? "بلا «message» نصّاً"
        : v.placeholders !== undefined && (!v.placeholders || typeof v.placeholders !== "object" ||
            !Object.values(v.placeholders).every((p) => p && typeof p.content === "string")) ? "عنصرٌ نائبٌ بلا «content» نصّاً" : "";
      if (why) throw new Error(`${rel}: الرسالةُ «${k}» ${why} — كرومُ يرفض الإضافة حين تكون لغتُه «${l}»`);
    }
    const have = new Set(Object.keys(msgs).map((k) => k.toLowerCase()));
    const missing = keys.filter((k) => !have.has(k));
    if (missing.length) {
      const list = missing.map((k) => `__MSG_${k}__`).join("، ");
      throw new Error(l === m.default_locale
        ? `${rel} بلا رسالةٍ لـ${list} الذي في manifest.json — كرومُ يرفض الإضافة`
        : `${rel} بلا رسالةٍ لـ${list} الذي في manifest.json — سياستُنا: لكلّ لغةٍ اسمُها ووصفُها (كرومُ كان سيعرض نصَّ «${m.default_locale}»)`);
    }
    out.push(rel);
  }
  return out;
}

// ما يُشحن: المانيفست وكلُّ ما يُشار إليه منه تتبّعاً. يرمي على مرجعٍ غائب أو خارجٍ عن الجذر أو داخلَ مجلّدات التطوير
export function shippedFiles(root = ROOT) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const seen = new Set(["manifest.json"]);
  const queue = [];
  const add = (ref, from) => {
    const rel = path.posix.normalize(ref.split(/[?#]/)[0].replace(/^\.?\//, ""));
    if (rel.startsWith("../") || path.isAbsolute(rel)) throw new Error(`مرجعٌ خارج جذر الإضافة: «${ref}» في ${from}`);
    if (NEVER_SHIPPED.test(rel)) throw new Error(`مرجعٌ إلى مجلّد تطوير لا يُشحن: «${ref}» في ${from}`);
    if (seen.has(rel)) return;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new Error(`مرجعٌ إلى ملفٍّ غائب: «${ref}» في ${from}`);
    seen.add(rel);
    queue.push(rel);
  };
  for (const r of refsInManifest(manifest)) add(r, "manifest.json");
  for (const r of localeFiles(root, manifest)) add(r, "manifest.json (default_locale)");
  while (queue.length) {
    const rel = queue.shift();
    const ext = path.extname(rel).toLowerCase();
    if (![".html", ".js", ".css"].includes(ext)) continue;
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    const refs = ext === ".html" ? refsInHtml(src) : ext === ".js" ? refsInJs(src) : refsInCss(src);
    for (const r of refs) add(r, rel);
  }
  return [...seen].sort();
}

// ── zip حتميّ بلا اعتماديّات ───────────────────────────────────────────────────
const DOS_DATE = (0 << 9) | (1 << 5) | 1;      // 1980-01-01
const DOS_TIME = 0;

export function zipBytes(entries) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const { name, data } of [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const nameBuf = Buffer.from(name, "utf8");
    const crc = zlib.crc32(data);
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const stored = deflated.length >= data.length;
    const body = stored ? data : deflated;
    const method = stored ? 0 : 8;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8); local.writeUInt16LE(DOS_TIME, 10); local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
    locals.push(local, nameBuf, body);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8); central.writeUInt16LE(method, 10); central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14); central.writeUInt32LE(crc, 16); central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24); central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + body.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// قارئٌ للتحقّق الذاتيّ وحدَه (يقرأ ما يكتبه `zipBytes`، ويتحقّق من CRC) — والشاهدُ المستقلّ `unzip` في الرِكاز
export function readZip(buf) {
  const endAt = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (endAt < 0) throw new Error("لا نهايةَ دليلٍ مركزيّ");
  const count = buf.readUInt16LE(endAt + 10);
  let p = buf.readUInt32LE(endAt + 16);
  const out = [];
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("دليلٌ مركزيّ تالف");
    const method = buf.readUInt16LE(p + 10), crc = buf.readUInt32LE(p + 16);
    const csize = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28);
    const xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen);
    const dataAt = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28);
    const raw = buf.subarray(dataAt, dataAt + csize);
    const data = method === 0 ? Buffer.from(raw) : zlib.inflateRawSync(raw);
    if (zlib.crc32(data) !== crc) throw new Error(`CRC لا يطابق: ${name}`);
    out.push({ name, data });
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

export function buildStoreZip({ root = ROOT, outDir = path.join(root, "dist"), files = shippedFiles(root) } = {}) {
  const version = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8")).version;
  const bytes = zipBytes(files.map((name) => ({ name, data: fs.readFileSync(path.join(root, name)) })));
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `video-zones-${version}.zip`);
  fs.writeFileSync(file, bytes);
  return { file, files, size: bytes.length, sha256: crypto.createHash("sha256").update(bytes).digest("hex") };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const known = new Set(["--out", "--list"]);
  const bad = args.filter((a, i) => a.startsWith("--") && !known.has(a) && args[i - 1] !== "--out");
  if (bad.length) { console.error(`وسمٌ لا أعرفه: ${bad.join(" ")} — المعروف: --out <dir> · --list`); process.exit(2); }
  try {
    const files = shippedFiles();
    if (args.includes("--list")) { for (const f of files) console.log(f); process.exit(0); }
    const at = args.indexOf("--out");
    const r = buildStoreZip(at >= 0 ? { outDir: path.resolve(args[at + 1] || "") , files } : { files });
    console.log(`📦 ${path.relative(process.cwd(), r.file) || r.file} · ${r.files.length} ملفّاً · ${r.size} بايت`);
    for (const f of r.files) console.log(`  · ${f}`);
    console.log(`sha256 ${r.sha256}`);
  } catch (e) {
    console.error(`❌ ${e.message}`);
    process.exit(1);
  }
}
