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
    check("مفتاحٌ في المانيفست لا يعرفه البناء ⇐ يُوقف ويُسمّيه",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": M({ default_locale: "ar" }), "bg.js": "", "p.html": "" })), /default_locale/));
    check("مرجعٌ إلى tools/ ⇐ يُوقف",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": M(), "bg.js": 'importScripts("tools/x.js");', "tools/x.js": "", "p.html": "" })), /تطوير/));
    check("مرجعٌ خارج الجذر ⇐ يُوقف",
      throwsWith(() => B.shippedFiles(fakeRoot({ "manifest.json": M(), "bg.js": 'importScripts("../x.js");', "p.html": "" })), /خارج/));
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
