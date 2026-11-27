// #169هـ — صفحة المتجر: الاسمُ بلا YouTube · الوصفُ القصير ≤132 ونسخةُ المانيفست · وYouTube لا تأتي إلا «works on YouTube».
//
// ⭐ **السؤال الذي يجيبه (بلغة المستخدم):** *«ما سيقرؤه الناس في المتجر: أيلتزم بشروطي وبحدود المتجر؟»*
//
// **شروطُ المالك 2026-11-26 بنصّها (قرار 159):** «ممنوع تحط كلمة YouTube في اسم الإضافة. مسموح تذكرها في الوصف فقط، بصيغة
// "works on YouTube"» — **وفي العربيّة صيغتُها المقابلة «يعمل على YouTube».** **وحدودُ المتجر** (📖 وثائق المانيفست): الاسم ≤75
// والوصف ≤132 — **والمتجرُ يأخذهما من `manifest.json`**، فنسختاهما في `store/listing-*.md` تُقارَنان به حرفاً (قرار 34: موضعان
// لحقيقةٍ واحدة يتباعدان إلا أن يُحرسا).
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (f) => (fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), "utf8") : "");
const MANIFEST = JSON.parse(read("manifest.json"));
const EN = read("store/listing-en.md"), AR = read("store/listing-ar.md");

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

function rules(manifest, en, ar) {
  const r = {};
  r.nameNoYT = !/youtube/i.test(manifest.name);
  r.nameLen = len(manifest.name) <= 75;
  r.descLen = len(manifest.description) <= 132;
  r.descYT = youtubeOnlyAs(manifest.description, "works on YouTube").pass;
  r.enName = section(en, "Name") === manifest.name;
  r.enShort = section(en, "Short description") === manifest.description;
  r.enLongYT = youtubeOnlyAs(section(en, "Long description") || "", "works on YouTube").pass;
  r.enLong = (section(en, "Long description") || "").length > 400;
  r.arName = section(ar, "الاسم") === manifest.name;
  r.arShortLen = !!section(ar, "الوصف القصير") && len(section(ar, "الوصف القصير")) <= 132;
  r.arYT = youtubeOnlyAs([section(ar, "الوصف القصير"), section(ar, "الوصف الطويل")].join("\n"), "يعمل على YouTube").pass;
  r.arLong = (section(ar, "الوصف الطويل") || "").length > 400;
  return r;
}

const TEXT = {
  nameNoYT: "اسمُ الإضافة بلا YouTube", nameLen: "الاسم ≤75 حرفاً", descLen: "وصفُ المانيفست (ملخّصُ المتجر) ≤132 حرفاً",
  descYT: "وYouTube فيه لا تأتي إلا «works on YouTube»", enName: "listing-en: الاسمُ نسخةُ manifest.name حرفاً",
  enShort: "listing-en: الوصفُ القصير نسخةُ manifest.description حرفاً", enLongYT: "listing-en: YouTube في الوصف الطويل «works on YouTube» وحدَها",
  enLong: "listing-en: وصفٌ طويلٌ موجود", arName: "listing-ar: الاسمُ نسخةُ manifest.name", arShortLen: "listing-ar: الوصفُ القصير ≤132 حرفاً",
  arYT: "listing-ar: YouTube لا تأتي إلا «يعمل على YouTube»", arLong: "listing-ar: وصفٌ طويلٌ موجود"
};

console.log("\n[1] الشروط على الملفّات الحقيقيّة");
const real = rules(MANIFEST, EN, AR);
for (const [k, v] of Object.entries(real)) check(TEXT[k], v, k === "descLen" ? len(MANIFEST.description) : undefined);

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
  const m = (o) => ({ ...MANIFEST, ...o });
  check("اسمٌ فيه YouTube ⇐ أحمر", !rules(m({ name: "VIDEO ZONES for YouTube" }), EN, AR).nameNoYT);
  check("وصفٌ من 133 حرفاً ⇐ أحمر", !rules(m({ description: "x".repeat(133) }), EN, AR).descLen);
  check("YouTube بلا صيغتها في الوصف الطويل ⇐ أحمر", !rules(MANIFEST, EN.replace("## Long description\n", "## Long description\n\nBest on YouTube.\n"), AR).enLongYT);
  check("وصفٌ قصير يتباعد عن المانيفست ⇐ أحمر", !rules(m({ description: MANIFEST.description + " " }), EN, AR).enShort);
  check("YouTube بلا صيغتها في العربيّة ⇐ أحمر", !rules(MANIFEST, EN, AR.replace("## الوصف الطويل\n", "## الوصف الطويل\n\nالأفضل مع YouTube.\n")).arYT);
}

console.log(`\n${fail === 0 ? "✅" : "❌"} نجح ${pass} / فشل ${fail}\n`);
process.exit(fail ? 1 : 0);
