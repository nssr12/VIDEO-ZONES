// #169ز — ما يقوله كروم عن صلاحياتنا: تحذيرُ التثبيت، وسطورُ «الأذونات» في صفحة التفاصيل — ومصدرُ كلّ سطر.
//
// ⭐ **السؤال الذي يجيبه (بلغة المستخدم):** *«ما الذي يقرؤه من يثبّت الإضافة عن صلاحياتها، ومن أين جاء كلُّ سطر؟»*
// ⛔ **خارج البوّابة — وسببُ تأجيله هو (لا سببُ مجموعته):** يقيس ما يقوله **كروم** عن المانيفست لا ما يفعله كودُنا — **وحارسُ
// المانيفست في كلّ كومِت `test-permissions.js`** (لا صلاحيةَ بلا استعمالٍ ولا مبرّر). **ومُطلِقُه: كلُّ تغييرٍ في `permissions` أو
// `host_permissions` أو `content_scripts`، وكلُّ رفعٍ إلى المتجر، وكلُّ ترقيةٍ لكروم تُغيّر نصّاً يراه المستخدم.**
//
// **الواقعة (2026-11-27، المالك):** بعد حذف `tabs` و`activeTab` (#169ب · #169ج) **ظهر تحت «الأذونات» سطرٌ واحد:
// «قراءة سجل التصفح التابع لك»** — وهو ما تُنتجه `tabs` عادةً. ⇒ **سؤالان لا واحد، ولكلٍّ آلتُه في كروم نفسِه:**
// **(١) تحذيرُ التثبيت** (ما يقرؤه مستخدمُ المتجر قبل أن يثبّت) ⇐ `chrome.management.getPermissionWarningsByManifest` لكلّ
// مانيفست: الحاليّ · و`main` · ونسخٌ ينقصها مدخلٌ واحد في كلّ مرّة (إسنادُ السطر إلى مدخله بالحذف لا بالذاكرة).
// **(٢) سطورُ «الأذونات» في صفحة التفاصيل** ⇐ `chrome.developerPrivate.getExtensionInfo(id).permissions` — لنسخةٍ جديدة من
// الفرع · ولنسخةٍ جديدة من `main` · **ولترقيةٍ `main` ⇐ الفرع بإعادة التحميل، وهو المسارُ الذي مرّ به كرومُ المالك.**
// **وكرومُ هنا هو كرومُ المالك نفسُه** (`/Applications/Google Chrome.app`) **بملفّ تعريفٍ جديد وبالعربيّة** (`ar-EG`)، فالنصوصُ تُقارَن
// بما رآه حرفاً.
// ⭐⭐ **وشاهداه (قرار 26):** نسخةُ `main` الجديدة **يجب أن تُظهر سطرَ السجلّ في التفاصيل** (`tabs` فيها) — وإلا فالمِجَسُّ لا يرى ·
// **ونسخةٌ فيها `tabs` وحدَها بلا مضيف يجب أن يُنتج تحذيرُ تثبيتها السطرَ نفسَه.**
// ⛔ **وكلُّ قسمٍ شرطُه مُثبَتٌ قبل حكمه:** الترقيةُ بأن يصير الوصفُ وصفَ الفرع، والإزالةُ بأن تغيب الإضافة — **وقد قرأ أوّلُ تشغيلٍ
// ترقيةً لم تقع وإزالةً رُفضت («requires a user gesture») وطبع عليهما حكماً**، فصار كلٌّ منهما يمتنع بنصّه إن لم يقع شرطُه.
//
//   node tools/bench-permission-warnings.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { createRequire } from "node:module";
import { ROOT, launch, openPage, evalIn, waitPortFree, refuseUnknownFlags, HARNESS_LANG } from "./ext-harness.mjs";
import { shippedFiles } from "./build-store-zip.mjs";
// #169ط — الوصفُ في المانيفست مفتاحٌ منذ التعريب، وكرومُ يعرضه محلولاً بلغته ⇐ يُقارَن المحلول
const { resolveIn, localesOf } = createRequire(import.meta.url)("./manifest-l10n.js");

refuseUnknownFlags([]);
const PORT = 9871;
const MAIN_REF = "main";
const HISTORY = /سجل التصفح/;            // «قراءة سجل التصفح التابع لك» — النصُّ الذي رآه المالك

let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name}`, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)); }
};

const BRANCH = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
const MAIN = JSON.parse(execFileSync("git", ["show", `${MAIN_REF}:manifest.json`], { cwd: ROOT, encoding: "utf8" }));
const clone = (m) => JSON.parse(JSON.stringify(m));
const without = (m, fn) => { const c = clone(m); fn(c); return c; };

// نسخٌ تنقص مدخلاً واحداً — لإسناد كلّ سطرٍ في تحذير التثبيت إلى مدخله
const VARIANTS = [
  ["الفرع (الحاليّ)", BRANCH],
  ["main (قبل #169ب)", MAIN],
  ["الفرع بلا storage", without(BRANCH, (c) => { c.permissions = c.permissions.filter((p) => p !== "storage"); })],
  ["الفرع بلا scripting", without(BRANCH, (c) => { c.permissions = c.permissions.filter((p) => p !== "scripting"); })],
  ["الفرع بلا host_permissions", without(BRANCH, (c) => { delete c.host_permissions; })],
  ["الفرع بلا content_scripts", without(BRANCH, (c) => { delete c.content_scripts; })],
  ["الفرع بلا host_permissions ولا content_scripts", without(BRANCH, (c) => { delete c.host_permissions; delete c.content_scripts; })],
  ["شاهد: tabs وحدها بلا مضيف", { manifest_version: 3, name: "x", version: "1.0", permissions: ["tabs"] }],
  ["شاهد: tabs مع <all_urls>", { manifest_version: 3, name: "x", version: "1.0", permissions: ["tabs"], host_permissions: ["<all_urls>"] }],
];

// نسخةٌ من ملفّات الإضافة المشحونة بمانيفستٍ نختاره
// ⚠️ #169ط — **و`_locales` تتبع المانيفست لا القائمة:** كرومُ يرفض `_locales` بلا `default_locale` (مانيفستُ main · الشاهدان)
// ويرفض `default_locale` بلا `_locales` (الفرعُ مكتوباً فوق نسخة main عند الترقية) ⇒ تُنسخ مع مانيفستٍ يذكرها وتُحذف مع غيره
function writeManifest(dir, manifest) {
  fs.rmSync(path.join(dir, "_locales"), { recursive: true, force: true });
  if (manifest.default_locale) {
    for (const f of shippedFiles(ROOT).filter((x) => x.startsWith("_locales/"))) {
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
    }
  }
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
}
function makeCopy(dir, manifest) {
  for (const f of shippedFiles(ROOT).filter((x) => !x.startsWith("_locales/"))) {
    const to = path.join(dir, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), to);
  }
  writeManifest(dir, manifest);
  return dir;
}
// ما يعرضه كرومُ وصفاً للفرع — **بأيّ لغةٍ كانت واجهتُه** — به تُعرف أنّ الترقيةَ وقعت. ⛔ ~~بلغة الرِكاز وحدَها~~ (مراجعةُ #169ط:
// على ماكٍ بالإنجليزيّة لا يضبط `--lang` الواجهةَ (#171)، فكان يرى الوصفَ الإنجليزيّ ويحكم «لم تقع الترقية» وقد وقعت)
const BRANCH_DESCS = [HARNESS_LANG, ...localesOf(ROOT)].map((l) => resolveIn(ROOT, BRANCH.description, l));
const isBranchDesc = (d) => BRANCH_DESCS.includes(d);

const lines = (info) => (info?.permissions?.simplePermissions || []).map((p) => p.message + (p.submessages?.length ? ` (${p.submessages.join(" · ")})` : ""));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vz-perm-"));
let h = null, ok = false;
try {
  if (!(await waitPortFree(PORT))) throw new Error(`المنفذ ${PORT} مشغول`);
  const dirs = { branch: makeCopy(path.join(tmp, "branch"), BRANCH), main: makeCopy(path.join(tmp, "main"), MAIN),
                 upgrade: makeCopy(path.join(tmp, "upgrade"), MAIN) };
  h = await launch(PORT, { extPath: dirs.branch });
  const ids = { branch: h.extensionId };
  for (const k of ["main", "upgrade"]) {
    const r = await h.browser.send("Extensions.loadUnpacked", { path: dirs[k] });
    ids[k] = r?.result?.id;
    if (!ids[k]) throw new Error(`لم تُحمَّل نسخة ${k}: ${JSON.stringify(r).slice(0, 200)}`);
  }
  await sleep(1500);

  console.log("\n[1] تحذيرُ التثبيت — ما يقرؤه مستخدمُ المتجر قبل أن يثبّت (getPermissionWarningsByManifest)");
  const opt = await openPage(PORT, `chrome-extension://${ids.branch}/options.html`);
  await sleep(1500);
  const have = await evalIn(opt, "typeof chrome.management?.getPermissionWarningsByManifest");
  check("الواجهةُ متاحةٌ لصفحة الإضافة", have === "function", have);
  const install = {};
  for (const [name, m] of VARIANTS) {
    install[name] = await evalIn(opt, `chrome.management.getPermissionWarningsByManifest(${JSON.stringify(JSON.stringify(m))})`);
    console.log(`  · ${name}: ${JSON.stringify(install[name])}`);
  }
  try { opt.ws.close(); } catch {}
  check("شاهدٌ موجب: tabs وحدها ⇐ سطرُ «سجل التصفح» في تحذير التثبيت", (install["شاهد: tabs وحدها بلا مضيف"] || []).some((x) => HISTORY.test(x)), install["شاهد: tabs وحدها بلا مضيف"]);
  check("الفرع: لا سطرَ «سجل التصفح» في تحذير التثبيت", !(install["الفرع (الحاليّ)"] || []).some((x) => HISTORY.test(x)), install["الفرع (الحاليّ)"]);

  console.log("\n[2] «الأذونات» في صفحة التفاصيل (developerPrivate.getExtensionInfo)");
  const ext = await openPage(PORT, "chrome://extensions/");
  await sleep(1500);
  const info = (id) => evalIn(ext, `new Promise((r) => chrome.developerPrivate.getExtensionInfo(${JSON.stringify(id)}, r))`);
  const detail = {};
  for (const k of ["branch", "main", "upgrade"]) {
    const i = await info(ids[k]);
    detail[k] = { lines: lines(i), hostAccess: i?.permissions?.runtimeHostPermissions?.hostAccess, version: i?.version, path: i?.prettifiedPath || i?.path };
    console.log(`  · ${k} (${ids[k]}): ${JSON.stringify(detail[k].lines)} · الوصول: ${detail[k].hostAccess}`);
  }
  check("شاهدٌ موجب: main الجديدة ⇐ «سجل التصفح» تحت «الأذونات»", detail.main.lines.some((x) => HISTORY.test(x)), detail.main.lines);
  check("الفرعُ الجديد (كما سيثبّته مستخدمُ المتجر) ⇐ لا «سجل التصفح»", !detail.branch.lines.some((x) => HISTORY.test(x)), detail.branch.lines);

  console.log("\n[3] الترقية: main ⇐ الفرع بإعادة التحميل — مسارُ كروم المالك");
  writeManifest(dirs.upgrade, BRANCH);
  // زرُّ ↻ لا يظهر إلا في «وضع مطوّر البرامج» — والمالكُ فيه. ⛔ **ولا `failQuietly`**: خطأُ إعادة التحميل يُقرأ لا يُبتلع
  const dev = await evalIn(ext, `new Promise((r) => chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }, () => r(chrome.runtime.lastError ? chrome.runtime.lastError.message : "ok")))`);
  console.log(`  · وضعُ المطوّر: ${dev}`);
  const rel = await evalIn(ext, `new Promise((r) => chrome.developerPrivate.reload(${JSON.stringify(ids.upgrade)}, { failQuietly: false, populateErrorForUnpacked: true }, (e) => r(chrome.runtime.lastError ? "lastError: " + chrome.runtime.lastError.message : e ? JSON.stringify(e) : "ok")))`);
  // ⛔ **الترقيةُ تُثبَت قبل أن يُقرأ عليها حكم** (قرار 22 · 105): أوّلُ تشغيلٍ قرأ بعد ثانيتين فوجد وصفَ `main` بعدُ،
  // **وطبع حكماً على ترقيةٍ لم تقع** ⇒ يُنتظر حتى يصير الوصفُ وصفَ الفرع، وإلا امتناعٌ لا حكم
  let up = null;
  for (let t = 0; t < 30; t++) {
    up = await info(ids.upgrade);
    if (isBranchDesc(up?.description)) break;
    await sleep(500);
  }
  detail.after = { lines: lines(up), version: up?.version, description: up?.description };
  console.log(`  · إعادةُ التحميل: ${rel}`);
  const loaded = check("إعادةُ التحميل قرأت المانيفست الجديد (الوصفُ وصفُ الفرع)", isBranchDesc(detail.after.description), detail.after.description);
  if (isBranchDesc(detail.after.description)) {
    console.log(`  · بعد الترقية: ${JSON.stringify(detail.after.lines)}`);
    const stays = detail.after.lines.some((x) => HISTORY.test(x));
    console.log(`  ⇐ ${stays ? "⚠️ السطرُ يبقى بعد الترقية والمانيفستُ بلا tabs — أثرٌ من منحٍ سابق لا من المانيفست الحاليّ" : "السطرُ يزول بالترقية — فما رآه المالك ليس من هذا المسار"}`);
  } else {
    console.log("  ⛔ لم تقع الترقية في 15 ثانية — **لا حكم** على هذا المسار");
  }
  void loaded;

  // ⭐ **أنصٌّ معروضٌ أم قدرةٌ باقية؟** — يُسأل من داخل الإضافة المُرقّاة نفسِها، فهو ما يحكم به كرومُ عند النداء
  console.log("\n[3ب] الإضافةُ المُرقّاة من داخلها: أما زالت تملك tabs؟ (chrome.permissions)");
  const upPage = await openPage(PORT, `chrome-extension://${ids.upgrade}/options.html`);
  await sleep(1500);
  const held = await evalIn(upPage, `(async () => ({ all: await chrome.permissions.getAll(),
    tabs: await chrome.permissions.contains({ permissions: ["tabs"] }),
    manifest: chrome.runtime.getManifest().permissions }))()`);
  try { upPage.ws.close(); } catch {}
  console.log(`  · getAll: ${JSON.stringify(held?.all?.permissions)} · contains(tabs): ${held?.tabs} · المانيفستُ المحمَّل: ${JSON.stringify(held?.manifest)}`);
  check("المانيفستُ المحمَّل في المُرقّاة بلا tabs", Array.isArray(held?.manifest) && !held.manifest.includes("tabs"), held?.manifest);
  detail.heldTabs = held?.tabs === true;
  console.log(`  ⇐ ${detail.heldTabs ? "⚠️ القدرةُ باقية: كرومُ ما زال يمنحها tabs" : "القدرةُ زالت: tabs ليست في صلاحياتها — فالسطرُ نصٌّ معروضٌ من منحٍ سابق"}`);

  // ⭐ **والعلاجُ يُقاس لا يُفترض:** إزالةٌ ثمّ تحميلٌ جديد من المجلّد نفسِه (المعرّفُ واحد، والمنحُ السابق يُمحى)
  console.log("\n[4] إزالةٌ ثمّ تحميلٌ جديد من المجلّد نفسِه");
  // ⛔ `chrome.management.uninstall` يشترط نقرةَ مستخدم (قِيس: «requires a user gesture») ⇒ إزالةُ CDP، **والحكمُ مشروطٌ بوقوعها**:
  // أوّلُ تشغيلٍ لم يُزِل شيئاً، فكان «التحميلُ الجديد» إعادةَ تحميلٍ، وحكمُه باطل
  const un = await h.browser.send("Extensions.uninstall", { id: ids.upgrade });
  await sleep(1000);
  const gone = await info(ids.upgrade);
  const removed = !un?.error && !gone?.id;
  console.log(`  · الإزالة: ${un?.error ? "خطأ: " + JSON.stringify(un.error) : "ok"} · بعدها getExtensionInfo: ${gone?.id ? "ما زالت مثبّتة" : "غائبة"}`);
  if (removed) {
    const again = await h.browser.send("Extensions.loadUnpacked", { path: dirs.upgrade });
    const id2 = again?.result?.id;
    await sleep(1500);
    const fresh = id2 ? await info(id2) : null;
    detail.reinstalled = { id: id2, lines: lines(fresh) };
    console.log(`  · بعد التحميل الجديد (${id2}): ${JSON.stringify(detail.reinstalled.lines)}`);
    check("المعرّفُ نفسُه (المسارُ نفسُه)", id2 === ids.upgrade, { id2, before: ids.upgrade });
    check("بعد الإزالة والتحميل: لا «سجل التصفح»", !detail.reinstalled.lines.some((x) => HISTORY.test(x)), detail.reinstalled.lines);
  } else {
    check("الإزالةُ وقعت (شرطُ هذا القسم)", false, un);
    console.log("  ⛔ لم تقع الإزالة — **لا حكم** على العلاج");
  }
  try { ext.ws.close(); } catch {}
  ok = fail === 0;
} catch (e) {
  fail++;
  console.log(`  ❌ ${e?.message || e}`);
} finally {
  if (h) h.kill();
  await waitPortFree(PORT);
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`\n${ok ? "✅" : "❌"} نجح ${pass} / فشل ${fail}\n`);
process.exit(ok ? 0 : 1);
