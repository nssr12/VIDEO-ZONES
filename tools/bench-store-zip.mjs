// #169هـ — zip المتجر محمَّلاً كإضافةٍ غيرِ مُجمَّعة في كروم حقيقيّ: يُفكّ بـunzip النظام ثمّ يُحمَّل ويعمل.
//
// ⭐ **السؤال الذي يجيبه (بلغة المستخدم):** *«الملفُّ الذي سأرفعه: أتعمل الإضافةُ منه كما تعمل من المستودع؟»*
//
// يبني الـzip بـ`tools/build-store-zip.mjs` نفسِه · **يفكّه بقارئٍ غيرِ قارئنا** (`/usr/bin/unzip`) ويقارن البايتات ·
// يحمّله بـ`Extensions.loadUnpacked` (ما تفعله «تحميل إضافة غير مُجمَّعة») · ثمّ يسأل أربعة: أُحمِّلت؟ · أحيٌّ عاملُ الخدمة؟ ·
// أحُقن سكربتُ المحتوى في صفحةٍ فيها فيديو؟ · أتُفتح صفحتا الإعدادات والنافذة بصفر خطأ؟
//
// ⭐⭐ **وشاهدان قبل أن يُصدَّق أخضرُه (قرار 26):** نسخةٌ بلا `content.js` **يجب ألّا تُحمَّل** (المانيفست يذكر ملفّاً غائباً) ·
// ونسخةٌ بلا `storage.js` **يجب أن ترمي صفحةُ الإعدادات** — فإن لم يُحمّر أحدُهما فالرِكازُ لا يرى، ولا يُنشر أخضرُه.
// ⚠️ **وحدُّه:** headless، وملفُّ متصفّحٍ جديد، وبلا شبكة — **يقيس «يعمل محمَّلاً» لا ميزةً بعينها**؛ والميزاتُ تقيسها البوّابة.
// ⛔ **خارج البوّابة — وسببُ تأجيله هو (لا سببُ مجموعته):** يُقلع كرومَ ثلاثَ مرّاتٍ (نسختان مكسورتان والحقيقيّة) نحو دقيقة،
// **وما يتغيّر بين كومِتٍ وكومِت — القائمةُ والمراجعُ والبايتات — يحرسه `test-store-zip.js` بلا متصفّح.** ⚠️ **وما يراه وحدَه**
// (أن يرفض كرومُ الحزمةَ نفسَها) **لا يقع إلا ببناءٍ يُرفع** ⇒ **مُطلِقُه: كلُّ بناءٍ يُرفع إلى المتجر، وكلُّ مسٍّ لسكربت البناء أو المانيفست.**
//
//   node tools/bench-store-zip.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { ROOT, launch, openPage, contentWorld, evalIn, serveTestPage, waitPortFree, refuseUnknownFlags } from "./ext-harness.mjs";
import { buildStoreZip } from "./build-store-zip.mjs";

refuseUnknownFlags([]);
const PORT = 9869, HTTP = 8869;
const UNZIP = "/usr/bin/unzip";

let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name}`, extra === undefined ? "" : JSON.stringify(extra).slice(0, 300)); }
};

function watchErrors(c) {
  const errors = [];
  c.ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.method === "Runtime.exceptionThrown") {
      errors.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || "استثناء بلا نصّ");
    }
    if (m.method === "Runtime.consoleAPICalled" && m.params?.type === "error") {
      errors.push((m.params.args || []).map((a) => a.value || a.description).join(" "));
    }
  });
  return errors;
}

// صفحةُ إضافةٍ تُفتح، وتُلتقط أخطاؤها من أوّل لحظة · والشاهدُ الموجب: أهي صفحتُنا أصلاً؟
async function extPage(id, file) {
  const c = await openPage(PORT, `chrome-extension://${id}/${file}`);
  const errors = watchErrors(c);
  await sleep(2500);
  let here = "";
  try { here = await evalIn(c, "location.href + '|' + document.readyState"); }
  catch (e) { if (!e?.vzEvalThrew) throw e; here = "رمى: " + e.message; }
  try { c.ws.close(); } catch {}
  return { ours: here.startsWith(`chrome-extension://${id}/${file}|complete`), here, errors };
}

// تجربةٌ واحدة على مجلّدٍ مفكوك — **كرومُ يُغلق في finally قبل أيّ خروج** (قرار 103)
async function trial(extDir) {
  if (!(await waitPortFree(PORT))) return { loaded: false, why: `المنفذ ${PORT} مشغول` };
  let h = null, srv = null;
  try {
    try { h = await launch(PORT, { extPath: extDir }); }
    catch (e) { return { loaded: false, why: String(e?.message || e).slice(0, 200) }; }
    const id = h.extensionId;
    const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const sw = targets.some((t) => t.type === "service_worker" && t.url.includes(id));
    const s = await serveTestPage(HTTP);
    srv = s.srv;
    const c = await openPage(PORT, s.url);
    await sleep(2000);
    const world = await contentWorld(c);
    try { c.ws.close(); } catch {}
    const options = await extPage(id, "options.html");
    const popup = await extPage(id, "popup.html");
    return { loaded: true, id, sw, content: !!world, options, popup };
  } finally {
    if (srv) await new Promise((r) => srv.close(r));
    if (h) h.kill();
    await waitPortFree(PORT);
  }
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vz-store-bench-"));
let verdictOk = false;
try {
  if (!fs.existsSync(UNZIP)) throw new Error(`لا ${UNZIP} — لا قارئَ مستقلّاً، فلا قياس (امتناعٌ لا نجاح)`);

  console.log("\n[1] البناء ثمّ الفكُّ بقارئٍ غيرِ قارئنا");
  const r = buildStoreZip({ outDir: path.join(tmp, "dist") });
  console.log(`  📦 ${path.basename(r.file)} · ${r.files.length} ملفّاً · ${r.size} بايت · sha256 ${r.sha256.slice(0, 16)}…`);
  const ext = path.join(tmp, "ext");
  execFileSync(UNZIP, ["-q", r.file, "-d", ext]);
  const walk = (d, pre = "") => fs.readdirSync(d).flatMap((f) => fs.statSync(path.join(d, f)).isDirectory() ? walk(path.join(d, f), pre + f + "/") : [pre + f]);
  const got = walk(ext).sort();
  check("unzip النظام فكّ القائمةَ نفسَها", JSON.stringify(got) === JSON.stringify(r.files), { got, want: r.files });
  check("والبايتاتُ نفسُها التي في المستودع", got.every((f) => fs.readFileSync(path.join(ext, f)).equals(fs.readFileSync(path.join(ROOT, f)))));

  console.log("\n[2] الشاهدان — نسختان مكسورتان عمداً يجب أن يُحمّرا");
  const copy = (name, drop) => {
    const d = path.join(tmp, name);
    fs.cpSync(ext, d, { recursive: true });
    fs.rmSync(path.join(d, drop));
    return d;
  };
  const noContent = await trial(copy("no-content", "content.js"));
  // ⚠️ **والرفضُ يُطلب لسببه لا لوقوعه** (قرار 140): منفذٌ مشغول يطبع «لم يُحمَّل» أيضاً
  check("بلا content.js ⇐ كروم يرفض التحميل لأن الملفّ غائب", noContent.loaded === false && /content\.js/.test(noContent.why || ""), noContent);
  console.log(`    · السبب: ${String(noContent.why || "").slice(0, 160)}`);
  const noStorage = await trial(copy("no-storage", "storage.js"));
  check("بلا storage.js ⇐ صفحةُ الإعدادات ترمي (والتقاطُ الأخطاء يرى)",
    noStorage.loaded === true && noStorage.options?.ours && noStorage.options.errors.length > 0,
    noStorage.loaded ? { errors: noStorage.options?.errors?.slice(0, 2), here: noStorage.options?.here } : noStorage);
  if (noStorage.loaded) console.log(`    · أوّلُ خطأ: ${String(noStorage.options?.errors?.[0] || "—").split("\n")[0].slice(0, 160)}`);

  console.log("\n[3] الـzip كما سيُرفع — محمَّلاً كإضافةٍ غيرِ مُجمَّعة");
  const real = await trial(ext);
  check("حُمِّل بلا رفض", real.loaded === true, real);
  if (real.loaded) {
    check("عاملُ الخدمة حيّ", real.sw === true);
    check("سكربتُ المحتوى حُقن في صفحةٍ فيها فيديو (__GVZ_CONTENT_LOADED__)", real.content === true);
    check("صفحةُ الإعدادات صفحتُنا ومكتملة", real.options.ours, real.options.here);
    check("وبصفر خطأ", real.options.errors.length === 0, real.options.errors);
    check("النافذةُ صفحتُنا ومكتملة", real.popup.ours, real.popup.here);
    check("وبصفر خطأ", real.popup.errors.length === 0, real.popup.errors);
  }
  verdictOk = fail === 0;
} catch (e) {
  fail++;
  console.log(`  ❌ ${e?.message || e}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`\n${verdictOk ? "✅" : "❌"} نجح ${pass} / فشل ${fail}\n`);
process.exit(verdictOk ? 0 : 1);
