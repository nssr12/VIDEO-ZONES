// #169ج — لا صلاحيةَ في المانيفست بلا استعمالٍ مقيسٍ في الكود المشحون، ولا بلا مبرّرها في store/permissions.md.
//
// ⭐ **السؤال الذي يجيبه (بلغة المستخدم):** *«كلُّ صلاحيةٍ تطلبها الإضافة: أتستعملها فعلاً، ولها جوابٌ لمراجع المتجر؟»*
//
// ⭐⭐ **لماذا لكلّ صلاحيةٍ شاهدُ استعمال:** `tabs` و`activeTab` عاشتا في المانيفست منذ الموجة الأولى (#25) **والكودُ لا
// يحتاجهما**: `chrome.tabs.query/sendMessage/create` لا تشترط `tabs`، و`tab.url` تكشفه `<all_urls>`، وكروم يمنح إضافةً حُجب
// عنها مضيفٌ صلاحيةَ التبويب بالنقر على أيقونتها بلا `activeTab` (📖 `active_tab_permission_granter.cc`، قرار 159).
// ⇒ **صلاحيةٌ بلا شاهدٍ تُحمّر** — وصلاحيةٌ جديدة **تُعلَّم شاهدَها هنا** (`USES`) ويُكتب مبرّرُها، أو لا تدخل.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const manifestOf = (src) => JSON.parse(src);
const MANIFEST = manifestOf(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
const JUSTIFY_FILE = path.join(ROOT, "store/permissions.md");
const JUSTIFY = fs.existsSync(JUSTIFY_FILE) ? fs.readFileSync(JUSTIFY_FILE, "utf8") : "";
const CODE = fs.readdirSync(ROOT).filter((f) => /\.js$/.test(f))
  .map((f) => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1"))
  .join("\n");

// صلاحيةٌ ⇐ ما يشهد أن الكود يحتاجها. ⛔ **ولا مدخلَ لـ`tabs` ولا `activeTab`:** لا واجهةَ عندنا تشترطهما (انظر الرأس)
const USES = {
  storage: { re: /\bchrome\.storage\.(sync|local)\./, what: "chrome.storage.sync/local" },
  scripting: { re: /\bchrome\.scripting\.executeScript\(/, what: "chrome.scripting.executeScript" }
};

let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name}`, extra === undefined ? "" : JSON.stringify(extra)); }
};

// المبرّراتُ: عناوينُ `## <الصلاحية>` و`## Host permission: \`<pattern>\``
const headings = (md) => [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
function verdicts(manifest, code, justify) {
  const out = [];
  const hs = headings(justify);
  for (const p of manifest.permissions || []) {
    const u = USES[p];
    out.push({ p, used: !!u && u.re.test(code), why: u ? u.what : "لا شاهدَ استعمالٍ معروف — علّم USES أو احذفها", justified: hs.includes(p) });
  }
  for (const h of manifest.host_permissions || []) {
    // `<all_urls>` يشهد لها سكربتُ المحتوى المُعلَن على كلّ المواقع — الميزةُ نفسُها (قرار 159: «مو يوتيوب بس»)
    const used = (manifest.content_scripts || []).some((c) => (c.matches || []).includes(h));
    out.push({ p: h, used, why: "content_scripts.matches", justified: hs.includes(`Host permission: \`${h}\``) });
  }
  const stale = hs.filter((x) => !(manifest.permissions || []).includes(x) &&
    !(manifest.host_permissions || []).some((h) => x === `Host permission: \`${h}\``));
  return { out, stale };
}

console.log("\n[1] كلُّ صلاحيةٍ في المانيفست: مستعملةٌ في الكود، ولها مبرّرٌ للمتجر");
const real = verdicts(MANIFEST, CODE, JUSTIFY);
{
  check("store/permissions.md موجود", JUSTIFY.length > 0);
  for (const v of real.out) {
    check(`${v.p}: مستعملة (${v.why})`, v.used);
    check(`${v.p}: مبرّرُها في store/permissions.md`, v.justified);
  }
  check("ولا مبرّرَ لصلاحيةٍ ليست في المانيفست", real.stale.length === 0, real.stale);
  check("ولا optional_permissions بلا مبرّر (غائبةٌ اليوم)", !MANIFEST.optional_permissions && !MANIFEST.optional_host_permissions);
}

console.log("\n[2] الشاهدان (قرار 26)");
{
  // الموجب: مانيفست `main` قبل #169ب — بـ`tabs` و`activeTab` — يجب أن يُحمّر بهما وحدَهما
  const before = { ...MANIFEST, permissions: ["storage", "tabs", "activeTab", "scripting"] };
  const red = verdicts(before, CODE, JUSTIFY).out.filter((v) => !v.used).map((v) => v.p);
  check("شاهدٌ موجب: مانيفستُ ما قبل البند يُحمّر على tabs وactiveTab وحدهما", JSON.stringify(red) === JSON.stringify(["tabs", "activeTab"]), red);
  const noCode = verdicts(MANIFEST, "", JUSTIFY).out.filter((v) => !v.used && v.p !== "<all_urls>").map((v) => v.p);
  check("شاهدٌ موجب: كودٌ لا يستعمل storage ولا scripting ⇐ يُحمّر عليهما", noCode.includes("storage") && noCode.includes("scripting"), noCode);
  check("شاهدٌ سالب: المانيفستُ الحقيقيّ يمرّ", real.out.every((v) => v.used && v.justified) && real.stale.length === 0);
}

console.log(`\n${fail === 0 ? "✅" : "❌"} نجح ${pass} / فشل ${fail}\n`);
process.exit(fail ? 1 : 0);
