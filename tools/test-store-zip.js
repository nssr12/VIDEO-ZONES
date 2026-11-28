// #169هـ — zip المتجر: قائمةُ الشحن مشتقّةٌ من المراجع، وتُوقف البناءَ على مرجعٍ غائب، والملفُّ حتميّ ويُقرأ كما كُتب.
//
// ⭐ **السؤال الذي يجيبه (بلغة المستخدم):** *«ما أرفعه إلى المتجر: أفيه كلُّ ما تحتاجه الإضافة، ولا شيءَ غيرُه؟»*
//
// يقود `tools/build-store-zip.mjs` الحقيقيّ على الشجرة نفسِها، ثمّ على جذورٍ مُفتعَلة في مجلّدٍ مؤقّت (شواهدُ قرار 26:
// ما يجب أن يُوقف البناءَ يُوقفه). **وشاهدُ أنه يعمل محمَّلاً في كروم ليس هنا** — في `tools/bench-store-zip.mjs` (عند الطلب).
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name}`, extra === undefined ? "" : JSON.stringify(extra)); }
};
const throwsWith = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(String(e.message)); } };

// جذرٌ مُفتعَل: manifest + ملفّات
function fakeRoot(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vz-store-"));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
}
const M = (extra = {}) => JSON.stringify({ manifest_version: 3, name: "x", version: "1.0.0",
  background: { service_worker: "bg.js" }, action: { default_popup: "p.html" }, ...extra });

(async () => {
  const B = await import(path.join(__dirname, "build-store-zip.mjs"));
  const ROOT = path.join(__dirname, "..");

  console.log("\n[1] الشجرة الحقيقيّة: ما يُشار إليه يُشحن، وما لا يُشار إليه لا يُشحن");
  {
    const list = B.shippedFiles(ROOT);
    const m = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
    const fromManifest = [m.background.service_worker, m.action.default_popup, m.options_page,
      ...Object.values(m.icons), ...m.content_scripts.flatMap((c) => c.js)];
    check("المانيفست وكلُّ ما يذكره", ["manifest.json", ...fromManifest].every((f) => list.includes(f)),
      fromManifest.filter((f) => !list.includes(f)));
    // شاهدان موجبان على التتبّع: ملفّان لا يذكرهما المانيفست — يذكر الأوّلَ HTML و`importScripts`، والثانيَ `executeScript` وحدَه
    check("storage.js (من صفحتَي HTML و importScripts)", list.includes("storage.js"));
    check("yt_dub_main.js (من files: [...] في popup.js وحدَه)", list.includes("yt_dub_main.js"));
    check("options.css (من <link href> في options.html)", list.includes("options.css"));
    check("ورسائلُ اللغتين (من default_locale — #169ط)", ["_locales/ar/messages.json", "_locales/en/messages.json"].every((f) => list.includes(f)),
      list.filter((f) => f.startsWith("_locales/")));
    check("لا شيءَ من مجلّدات التطوير", !list.some((f) => /^(tools|docs|node_modules|\.git|\.claude|store|dist)\//.test(f)), list);
    check("ولا توثيق (.md)", !list.some((f) => /\.md$/i.test(f)), list);
    // شاهدٌ أنها قائمةُ إبقاء: ملفّاتٌ في الجذر لا يذكرها أحد ⇐ لا تُشحن، ولم تُسمَّ في البناء
    const rootFiles = fs.readdirSync(ROOT).filter((f) => fs.statSync(path.join(ROOT, f)).isFile());
    const left = rootFiles.filter((f) => !list.includes(f));
    check("ملفّاتُ الجذر غيرُ المُشار إليها خارج القائمة (eslint.config.mjs · package.json …)",
      ["eslint.config.mjs", "package.json", "CLAUDE.md"].every((f) => !rootFiles.includes(f) || left.includes(f)), left);
    check("وكلُّ ما في القائمة ملفٌّ موجود", list.every((f) => fs.statSync(path.join(ROOT, f)).isFile()));
  }

  console.log("\n[2] ما يجب أن يُوقف البناء يُوقفه (جذورٌ مُفتعَلة)");
  {
    const ok = fakeRoot({ "manifest.json": M(), "bg.js": 'importScripts("lib.js");', "lib.js": "", "p.html": '<script src="p.js"></script>', "p.js": "", "stray.js": "" });
    const list = B.shippedFiles(ok);
    check("شاهدٌ سالب: الجذرُ السليم يُبنى، والملفُّ الشارد لا يُشحن",
      JSON.stringify(list) === JSON.stringify(["bg.js", "lib.js", "manifest.json", "p.html", "p.js"]), list);
    check("مرجعٌ إلى ملفٍّ غائب ⇐ يُوقف ويُسمّيه",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": M(), "bg.js": 'importScripts("gone.js");', "p.html": "" })), /غائب.*gone\.js/));
    // ⛔ ~~`default_locale` شاهداً لمفتاحٍ لا يعرفه البناء~~ — #169ط: عُلِّمه البناء ⇒ الشاهدُ مفتاحٌ ما زال غيرَ معروف
    check("مفتاحٌ في المانيفست لا يعرفه البناء ⇐ يُوقف ويُسمّيه",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": M({ web_accessible_resources: [] }), "bg.js": "", "p.html": "" })), /web_accessible_resources/));
    check("مرجعٌ إلى tools/ ⇐ يُوقف",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": M(), "bg.js": 'importScripts("tools/x.js");', "tools/x.js": "", "p.html": "" })), /تطوير/));
    check("مرجعٌ خارج الجذر ⇐ يُوقف",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": M(), "bg.js": 'importScripts("../x.js");', "p.html": "" })), /خارج/));
    // #169ط — التعريب: رسائلُ كلِّ لغةٍ تُشحن، وما يرفضه كرومُ أو يُظهره مفتاحاً خاماً يُوقف البناء
    const LOC = (msgs) => JSON.stringify(msgs);
    const MSGS = { extName: { message: "x" }, extDescription: { message: "y" } };
    const ML = M({ name: "__MSG_extName__", description: "__MSG_extDescription__", default_locale: "en" });
    const loc = B.shippedFiles(fakeRoot({ "manifest.json": ML, "bg.js": "", "p.html": "",
      "_locales/en/messages.json": LOC(MSGS), "_locales/ar/messages.json": LOC(MSGS), "_locales/ar/notes.txt": "x" }));
    check("⭐ default_locale ⇐ رسائلُ كلِّ لغةٍ تُشحن، ولا غيرُها من _locales",
      JSON.stringify(loc) === JSON.stringify(["_locales/ar/messages.json", "_locales/en/messages.json", "bg.js", "manifest.json", "p.html"]), loc);
    check("default_locale ولا _locales ⇐ يُوقف",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": ML, "bg.js": "", "p.html": "" })), /_locales/));
    check("default_locale ولا لغتُه في _locales ⇐ يُوقف",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": ML, "bg.js": "", "p.html": "", "_locales/ar/messages.json": LOC(MSGS) })), /_locales\/en/));
    check("_locales بلا default_locale ⇐ يُوقف (كرومُ يرفضها)",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": M(), "bg.js": "", "p.html": "", "_locales/en/messages.json": LOC(MSGS) })), /default_locale/));
    check("لغةٌ بلا messages.json ⇐ يُوقف ويُسمّيها",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": ML, "bg.js": "", "p.html": "", "_locales/en/messages.json": LOC(MSGS), "_locales/fr/x.txt": "" })), /_locales\/fr\/messages\.json/));
    check("messages.json تالف ⇐ يُوقف ويُسمّيه",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": ML, "bg.js": "", "p.html": "", "_locales/en/messages.json": "{" })), /_locales\/en\/messages\.json/));
    check("__MSG_x__ بلا رسالةٍ في لغةٍ ما ⇐ يُوقف ويُسمّي المفتاحَ واللغة",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": ML, "bg.js": "", "p.html": "", "_locales/en/messages.json": LOC(MSGS),
        "_locales/ar/messages.json": LOC({ extName: { message: "x" } }) })), /_locales\/ar\/messages\.json.*__MSG_extdescription__/i));
    // ⭐ مراجعةُ #169ط: **ما يرفضه كرومُ في الرسائل نفسِها يُوقف، وما يقبله لا يُوقف** — وسببُ كلِّ توقّفٍ في رسالته بعينه
    const withAr = (ar, extra = {}) => fakeRoot({ "manifest.json": ML, "bg.js": "", "p.html": "", "_locales/en/messages.json": LOC(MSGS), "_locales/ar/messages.json": ar, ...extra });
    check("رسالةٌ بلا «message» ⇐ يُوقف (كرومُ يرفض الإضافة بهذه اللغة)",
      throwsWith(() => B.shippedFiles(withAr(LOC({ ...MSGS, extra: { description: "d" } }))), /«extra».*message.*كرومُ يرفض/));
    check("واسمُ رسالةٍ بغير [A-Za-z0-9_@] ⇐ يُوقف",
      throwsWith(() => B.shippedFiles(withAr(LOC({ ...MSGS, "a-b": { message: "x" } }))), /«a-b»/));
    check("وعنصرٌ نائبٌ بلا «content» ⇐ يُوقف",
      throwsWith(() => B.shippedFiles(withAr(LOC({ ...MSGS, p: { message: "$x$", placeholders: { x: { example: "1" } } } }))), /content/));
    check("ومجلّدٌ اسمُه ليس لغةً (en-US بشَرطة) ⇐ يُوقف بأنّ كرومَ يتجاهله — لا «يرفض»",
      throwsWith(() => B.shippedFiles(withAr(LOC(MSGS), { "_locales/en-US/messages.json": LOC(MSGS) })), /ليس لغةً.*يتجاهله/));
    check("ومفتاحٌ ناقصٌ في لغةٍ غيرِ الافتراضيّة ⇐ يُوقف بسياستنا — لا «كرومُ يرفض»",
      throwsWith(() => B.shippedFiles(withAr(LOC({ extName: { message: "x" } }))), /سياستُنا/));
    check("وناقصٌ في الافتراضيّة ⇐ يُوقف بأنّ كرومَ يرفض",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": ML, "bg.js": "", "p.html": "", "_locales/en/messages.json": LOC({ extName: { message: "x" } }) })), /كرومُ يرفض/));
    const dotted = B.shippedFiles(withAr("\uFEFF" + LOC(MSGS), { "_locales/.cache/x.txt": "x" }));
    check("⭐ ومجلّدٌ يبدأ بنقطة يُتخطّى، وعلامةُ BOM أوّلَ الملفّ تُقبل — كما يفعل كروم",
      JSON.stringify(dotted.filter((f) => f.startsWith("_locales/"))) === JSON.stringify(["_locales/ar/messages.json", "_locales/en/messages.json"]), dotted);
    check("الروابطُ البعيدة ليست ملفّات (https: · data: · #)",
      B.shippedFiles(fakeRoot({ "manifest.json": M(), "bg.js": "", "p.html": '<a href="https://x.y/a.js"></a><img src="data:,x"><a href="#t"></a>' })).length === 3);
  }

  console.log("\n[3] الـzip: يُقرأ كما كُتب (CRC) · حتميّ · مضغوطٌ ومخزَّنٌ معاً");
  {
    const big = Buffer.from("x".repeat(5000)), tiny = Buffer.from([1, 2, 3]);
    const entries = [{ name: "b.txt", data: big }, { name: "a/c.bin", data: tiny }];
    const z1 = B.zipBytes(entries), z2 = B.zipBytes([...entries].reverse());
    const back = B.readZip(z1);
    check("القراءةُ تُرجع البايتات نفسَها", back.length === 2 && back.every((e) => e.data.equals(entries.find((x) => x.name === e.name).data)), back.map((e) => e.name));
    check("حتميّ: الترتيبُ المُدخل لا يغيّر بايتاً", z1.equals(z2));
    check("والمضغوطُ أصغرُ من أصله", z1.length < big.length);
    // بايتٌ داخل بيانات «a/c.bin» المخزَّنة (أوّلُ مدخل: ترويسةٌ 30 + اسمُه) — لا في ترويسةٍ لا يقرؤها القارئ
    const broken = Buffer.from(z1); broken[30 + Buffer.byteLength("a/c.bin") + 1] ^= 0xff;
    check("شاهدٌ موجب: بايتٌ مقلوب ⇐ القارئ يرفض", throwsWith(() => B.readZip(broken), /CRC|تالف|invalid|incorrect/i));

    const out = fs.mkdtempSync(path.join(os.tmpdir(), "vz-dist-"));
    const r1 = B.buildStoreZip({ root: ROOT, outDir: out });
    const r2 = B.buildStoreZip({ root: ROOT, outDir: out });
    check("بناءان للشجرة نفسِها ⇐ sha256 واحد", r1.sha256 === r2.sha256, [r1.sha256, r2.sha256]);
    const inZip = B.readZip(fs.readFileSync(r1.file));
    check("الـzip يحمل القائمةَ نفسَها بالبايتات نفسِها",
      JSON.stringify(inZip.map((e) => e.name)) === JSON.stringify(r1.files) &&
      inZip.every((e) => e.data.equals(fs.readFileSync(path.join(ROOT, e.name)))), inZip.map((e) => e.name));
    check("manifest.json في جذر الـzip (شرطُ المتجر)", inZip.some((e) => e.name === "manifest.json"));
    const ver = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")).version;
    check("واسمُه بنسخة المانيفست", path.basename(r1.file) === `video-zones-${ver}.zip`, path.basename(r1.file));
    check("وsha256 يُطابق الملفّ", crypto.createHash("sha256").update(fs.readFileSync(r1.file)).digest("hex") === r1.sha256);
  }

  console.log(`\n${fail === 0 ? "✅" : "❌"} نجح ${pass} / فشل ${fail}\n`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log(`  ❌ الحارسُ رمى: ${e && e.stack}`); console.log(`\n❌ نجح ${pass} / فشل ${fail + 1}\n`); process.exit(1); });
