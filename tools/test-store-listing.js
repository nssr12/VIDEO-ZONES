// #169هـ — صفحة المتجر: الاسمُ بلا YouTube · الوصفُ القصير ≤132 ونسخةُ المانيفست · وYouTube لا تأتي إلا «works on YouTube».
//
// ⭐ **السؤال الذي يجيبه (بلغة المستخدم):** *«ما سيقرؤه الناس في المتجر: أيلتزم بشروطي وبحدود المتجر؟»*
//
// **شروطُ المالك 2026-11-26 بنصّها (قرار 159):** «ممنوع تحط كلمة YouTube في اسم الإضافة. مسموح تذكرها في الوصف فقط، بصيغة
// "works on YouTube"» — **وفي العربيّة صيغتُها المقابلة «يعمل على YouTube».** **وحدودُ المتجر** (📖 وثائق المانيفست): الاسم ≤75
// والوصف ≤132 — **والمتجرُ يأخذهما من `manifest.json`**، فنسختاهما في `store/listing-*.md` تُقارَنان به حرفاً (قرار 34: موضعان
// لحقيقةٍ واحدة يتباعدان إلا أن يُحرسا).
// ⭐ **#169ط — ومنذ التعريب لكلّ لغةٍ اسمُها ووصفُها** (`_locales/<لغة>/messages.json`، والمانيفستُ يحمل مفتاحيهما): صفحةُ
// `listing-en` نسخةُ الإنجليزيّة و`listing-ar` نسخةُ العربيّة، **وشروطُ المالك والمتجر على كلّ لغة**. ونطاقُ البند بنصّ المالك:
// «التعريب يشمل اسم الإضافة ووصفها في المانيفست فقط، وما نلمس نصوص الواجهة في هذا البند» ⇐ **[0] يحرسه.**
const fs = require("fs");
const path = require("path");
const L10N = require("./manifest-l10n.js");

const ROOT = path.join(__dirname, "..");
const read = (f) => (fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), "utf8") : "");
const MANIFEST = JSON.parse(read("manifest.json"));
const EN = read("store/listing-en.md"), AR = read("store/listing-ar.md");
// ما يراه مستخدمُ كلِّ لغة — من المحلِّل المشترك
const LOC = Object.fromEntries(["en", "ar"].map((l) => {
  const m = L10N.localizedManifest(ROOT, l);
  return [l, { name: m.name, description: m.description }];
}));

let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name}`, extra === undefined ? "" : JSON.stringify(extra)); }
};

// نصُّ القسم `## <title>` حتى القسم التالي
function section(md, title) {
  const m = md.match(new RegExp(`^## ${title}\\s*\\n([\\s\\S]*?)(?=^## |^</div>|(?![\\s\\S]))`, "m"));
  return m ? m[1].trim() : null;
}
// كلُّ ذِكرٍ لـYouTube جزءٌ من الصيغة المسموحة
const youtubeOnlyAs = (text, phrase) => {
  const all = (text.match(/youtube/gi) || []).length;
  const ok = text.split(phrase).length - 1;
  return { all, ok, pass: all === ok };
};
const len = (s) => [...s].length;

// ⛔ ~~`rules(manifest, …)` على `manifest.name` و`manifest.description` نصّاً~~ — #169ط: هما مفتاحان؛ **القواعدُ على ما تراه كلُّ لغة**
function rules(loc, en, ar) {
  const r = {};
  r.nameNoYT = !/youtube/i.test(loc.en.name) && !/youtube/i.test(loc.ar.name);
  r.nameLen = len(loc.en.name) <= 75 && len(loc.ar.name) <= 75;
  r.descLen = len(loc.en.description) <= 132 && len(loc.ar.description) <= 132;
  r.descYT = youtubeOnlyAs(loc.en.description, "works on YouTube").pass && youtubeOnlyAs(loc.ar.description, "يعمل على YouTube").pass;
  r.enName = section(en, "Name") === loc.en.name;
  r.enShort = section(en, "Short description") === loc.en.description;
  r.enLongYT = youtubeOnlyAs(section(en, "Long description") || "", "works on YouTube").pass;
  r.enLong = (section(en, "Long description") || "").length > 400;
  r.arName = section(ar, "الاسم") === loc.ar.name;
  r.arShort = section(ar, "الوصف القصير") === loc.ar.description;
  r.arShortLen = !!section(ar, "الوصف القصير") && len(section(ar, "الوصف القصير")) <= 132;
  r.arYT = youtubeOnlyAs([section(ar, "الوصف القصير"), section(ar, "الوصف الطويل")].join("\n"), "يعمل على YouTube").pass;
  r.arLong = (section(ar, "الوصف الطويل") || "").length > 400;
  return r;
}

const TEXT = {
  nameNoYT: "اسمُ الإضافة بلا YouTube — في اللغتين", nameLen: "الاسم ≤75 حرفاً — في اللغتين", descLen: "وصفُ المانيفست (ملخّصُ المتجر) ≤132 حرفاً — في اللغتين",
  descYT: "وYouTube فيه لا تأتي إلا «works on YouTube» / «يعمل على YouTube»", enName: "listing-en: الاسمُ نسخةُ الاسم الإنجليزيّ (`_locales/en`) حرفاً",
  enShort: "listing-en: الوصفُ القصير نسخةُ الوصف الإنجليزيّ (`_locales/en`) حرفاً", enLongYT: "listing-en: YouTube في الوصف الطويل «works on YouTube» وحدَها",
  enLong: "listing-en: وصفٌ طويلٌ موجود", arName: "listing-ar: الاسمُ نسخةُ الاسم العربيّ (`_locales/ar`)",
  arShort: "listing-ar: ⭐ الوصفُ القصير نسخةُ الوصف العربيّ (`_locales/ar`) حرفاً — #169ط", arShortLen: "listing-ar: الوصفُ القصير ≤132 حرفاً",
  arYT: "listing-ar: YouTube لا تأتي إلا «يعمل على YouTube»", arLong: "listing-ar: وصفٌ طويلٌ موجود"
};

console.log("\n[0] التعريب (#169ط): الاسمُ والوصفُ في المانيفست مفتاحان، ولغتان، ولا نصَّ واجهةٍ في الرسائل");
{
  check("default_locale «en»", MANIFEST.default_locale === "en", MANIFEST.default_locale);
  check("اللغاتُ في _locales: ar · en", JSON.stringify(L10N.localesOf(ROOT)) === JSON.stringify(["ar", "en"]), L10N.localesOf(ROOT));
  check("manifest.name و manifest.description مفتاحان", MANIFEST.name === "__MSG_extName__" && MANIFEST.description === "__MSG_extDescription__",
    [MANIFEST.name, MANIFEST.description]);
  const used = [...JSON.stringify(MANIFEST).matchAll(L10N.MSG_RE)].map((m) => m[1]).sort();
  check("ولا مفتاحَ غيرُهما في المانيفست (الاسمُ والوصفُ فقط)", JSON.stringify(used) === JSON.stringify(["extDescription", "extName"]), used);
  for (const l of ["en", "ar"]) {
    const msgs = L10N.messagesOf(ROOT, l) || {};
    check(`_locales/${l}: الرسالتان وحدَهما (لا نصَّ واجهة)`, JSON.stringify(Object.keys(msgs).sort()) === JSON.stringify(["extDescription", "extName"]), Object.keys(msgs));
  }
  check("والوصفان مختلفان (العربيّةُ ليست نسخةَ الإنجليزيّة)", LOC.ar.description !== LOC.en.description);
  // ⛔ ~~قائمةٌ بيد (`content.js` · `popup.js` · …)~~ — مراجعةُ #169ط: فاتتها `options.css` (وكرومُ يُحلّ `__MSG_` في CSS الإضافة)
  // و`yt_*_main.js` و`azure_sw.js` ⇒ **ما يُشحن هو ما يُفحص**: قائمةُ البناء نفسُها (`build-store-zip.mjs --list`)
  const SHIP = require("child_process").execFileSync(process.execPath, [path.join(__dirname, "build-store-zip.mjs"), "--list"], { encoding: "utf8" })
    .split("\n").map((x) => x.trim()).filter(Boolean);
  const UI = SHIP.filter((f) => /\.(js|html|css)$/.test(f));
  const i18n = UI.filter((f) => /chrome\.i18n|__MSG_/.test(read(f)));
  check("ولا `chrome.i18n` ولا `__MSG_` في ملفّات الواجهة المشحونة (نصوصُها لم تُلمس — قرارُ المالك)",
    ["content.js", "popup.html", "options.css"].every((f) => UI.includes(f)) && i18n.length === 0, { i18n, UI });
}

console.log("\n[1] الشروط على الملفّات الحقيقيّة");
const real = rules(LOC, EN, AR);
for (const [k, v] of Object.entries(real)) check(TEXT[k], v, k === "descLen" ? [len(LOC.en.description), len(LOC.ar.description)] : undefined);

console.log("\n[2] ما خارج الصفحة");
{
  const shots = read("store/screenshots.md");
  check("screenshots.md: خمسُ لقطاتٍ مرقّمة", (shots.match(/^## \d+\. /gm) || []).length === 5);
  check("بمقاس 1280×800", /1280×800/.test(shots));
  const purpose = (read("store/single-purpose.md").split(/\n\s*\n/).find((p) => /^[A-Z]/.test(p.trim())) || "").trim();
  check("single-purpose.md: الغرضُ جملةٌ واحدة", !!purpose && (purpose.match(/[.!?](\s|$)/g) || []).length === 1, purpose);
}

console.log("\n[3] الشواهد (قرار 26): كلُّ شرطٍ يُحمّر على مخالفته");
{
  const m = (l, o) => ({ ...LOC, [l]: { ...LOC[l], ...o } });
  check("اسمٌ فيه YouTube ⇐ أحمر", !rules(m("en", { name: "VIDEO ZONES for YouTube" }), EN, AR).nameNoYT);
  check("واسمٌ عربيٌّ فيه YouTube ⇐ أحمر (#169ط)", !rules(m("ar", { name: "VIDEO ZONES لـYouTube" }), EN, AR).nameNoYT);
  check("وصفٌ من 133 حرفاً ⇐ أحمر", !rules(m("en", { description: "x".repeat(133) }), EN, AR).descLen);
  check("ووصفٌ عربيٌّ من 133 حرفاً ⇐ أحمر (#169ط)", !rules(m("ar", { description: "س".repeat(133) }), EN, AR).descLen);
  check("YouTube بلا صيغتها في الوصف الطويل ⇐ أحمر", !rules(LOC, EN.replace("## Long description\n", "## Long description\n\nBest on YouTube.\n"), AR).enLongYT);
  check("وصفٌ قصير يتباعد عن المانيفست ⇐ أحمر", !rules(m("en", { description: LOC.en.description + " " }), EN, AR).enShort);
  check("ووصفٌ عربيٌّ قصير يتباعد عن `_locales/ar` ⇐ أحمر (#169ط)", !rules(m("ar", { description: LOC.ar.description + " " }), EN, AR).arShort);
  check("YouTube بلا صيغتها في العربيّة ⇐ أحمر", !rules(LOC, EN, AR.replace("## الوصف الطويل\n", "## الوصف الطويل\n\nالأفضل مع YouTube.\n")).arYT);
}

console.log(`\n${fail === 0 ? "✅" : "❌"} نجح ${pass} / فشل ${fail}\n`);
process.exit(fail ? 1 : 0);
