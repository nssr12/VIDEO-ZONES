// #169ح — طلبُ Azure من سكربت المحتوى في صفحة يوتيوب: سببُ «Unsafe attempt to load URL …»، وأيمرّ الطلب، وما يُبلَّغ عنه.
//
// ⭐ **السؤال الذي يجيبه (بلغة المستخدم):** *«حين تتكلّم الدبلجةُ بصوت Azure: أيصل كلُّ طلبٍ إلى Microsoft، ومن يُبلَّغ عنه؟»*
// ⛔ **خارج البوّابة — وسببُ تأجيله هو (لا سببُ مجموعته):** حالةٌ منه على يوتيوب الحقيقيّ (شبكةٌ وحجبٌ وترويساتٌ يغيّرها يوتيوب متى
// شاء) **فأحمرُه في كومِتٍ ضجيج**؛ وحالاتُه المحليّة تحرس ظاهرةً في كروم لا كودَنا. **ومُطلِقُه: كلُّ مسٍّ لطلبات Azure أو لمكانها،
// وكلُّ ترقيةٍ لكروم، وكلُّ تغييرٍ في ترويسة يوتيوب `connection-allowlist*`.**
//
// **الواقعة (2026-11-27، المالك):** على `chrome://extensions` ⇐ أخطاء VIDEO ZONES، عند `content.js:5794` (`dubAzFetch`):
// «Unsafe attempt to load URL https://uaenorth.tts.speech.microsoft.com/cognitiveservices/v1 from frame with URL
// https://www.youtube.com/watch?v=ZDeaO8OvjSk. Domains, protocols and ports must match».
// 📖 **والمرشَّحُ من مصدر كروم 158** (`base_fetch_context.cc` · `CanRequestInternal`): **Connection-Allowlist** — صفحةٌ يتحكّم بها عاملُ
// خدمة وترويستُها `Connection-Allowlist[-Report-Only]` ⇐ كلُّ طلبٍ يخرج من المستند **ومنه طلبُ سكربت المحتوى** يُفحص بقائمتها؛
// «للتبليغ» تطبع وتُبلّغ ويمضي الطلب، و«المُلزِمة» تطبع وتمنع. **وهذا الرِكازُ يقيس ذلك ولا يفترضه:**
// **ل1–ل3** صفحةٌ محليّة (عاملُ خدمة × ترويسة) · **ل4** الطلبُ نفسُه من عامل خدمة الإضافة (جدوى الاتّجاه قبل بنائه) ·
// **م2** صفحةُ يوتيوب حقيقيّة في زيارتها الثانية. **والطلبُ بحروف `dubAzFetch`** (POST · credentials:"omit" · cache:"no-store" ·
// الترويسات الثلاث · AbortController) **بمفتاحٍ مُفتعَل.** ⛔ **ولا يخرج طلبٌ إلى Microsoft ولا تقريرٌ إلى Google:** نطاقاتُهما
// موجَّهةٌ إلى العدم (`--host-resolver-rules`)، وجوابُ Azure يُصنع محلّياً، **وتقاريرُ الصفحات المحليّة تصل خادمَنا فيُقرأ نصُّها.**
//
//   node tools/bench-azure-fetch.mjs            # المحليّة وحدها
//   node tools/bench-azure-fetch.mjs --youtube  # ومعها م2 على www.youtube.com الحقيقيّ
//   node tools/bench-azure-fetch.mjs --youtube --main   # والإضافةُ من main
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { launch, connect, contentWorld, evalIn, waitPortFree, refuseUnknownFlags, ROOT } from "./ext-harness.mjs";

refuseUnknownFlags(["--youtube", "--main"]);
const WITH_YT = process.argv.includes("--youtube");
// `--main`: الإضافةُ من `main` بنصّه (git archive) لا من الشجرة — «أموجودٌ على main أم جديدٌ على الفرع؟» يُقاس ولا يُستنتج
const ON_MAIN = process.argv.includes("--main");
const PORT = 9873, HTTP = 8873, TTS = 8874;                 // PORT للمتصفّح · HTTP للصفحات · TTS «أصلٌ آخر» يقوم مقام Azure
const AZ_URL = "https://uaenorth.tts.speech.microsoft.com/cognitiveservices/v1";
const LOCAL_TTS = `http://localhost:${TTS}/cognitiveservices/v1`;   // localhost ≠ 127.0.0.1 ⇒ أصلٌ آخر
const TR_URL = "https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=en&to=ar";
const UNSAFE = /Unsafe attempt to load URL/;
const NOWHERE = ["*.tts.speech.microsoft.com", "api.cognitive.microsofttranslator.com", "csp.withgoogle.com"]
  .map((h) => `MAP ${h} ~NOTFOUND`).join(", ");

let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name}`, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)); }
};

// الطلبُ بحروف dubAzFetch — يُرجع نتيجته ولا يرمي
const fetchExpr = (url) => `(async () => {
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 8000);
  try {
    const r = await fetch(${JSON.stringify(url)}, {
      method: "POST", signal: ac.signal, credentials: "omit", cache: "no-store",
      headers: { "Ocp-Apim-Subscription-Key": "0000000000000000DUMMYKEY", "Content-Type": "application/ssml+xml",
                 "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3" },
      body: "<speak version='1.0' xml:lang='ar-SA'><voice name='ar-SA-HamedNeural'>مرحبا</voice></speak>" });
    const b = await r.blob();
    return { status: r.status, size: b.size };
  } catch (e) { return { threw: String(e && e.name) + ": " + String(e && e.message) }; }
  finally { clearTimeout(timer); }
})()`;

// ── الخادمان المحليّان: الصفحاتُ (بعاملِ خدمةٍ وترويسةٍ يختارهما الطلب) · و«Azure» المحليّ بترويسات CORS ──
const reports = [];
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS",
               "access-control-allow-headers": "*", "access-control-max-age": "0" };
const pages = http.createServer((q, res) => {
  const u = new URL(q.url, `http://127.0.0.1:${HTTP}`);
  if (u.pathname === "/sw.js") {
    res.writeHead(200, { "content-type": "text/javascript", "service-worker-allowed": "/" });
    return res.end("self.addEventListener('install', () => self.skipWaiting());" +
                   "self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));" +
                   "self.addEventListener('fetch', () => {});");
  }
  if (u.pathname === "/report") {
    let body = ""; q.on("data", (c) => (body += c)); q.on("end", () => { reports.push(body); res.writeHead(204); res.end(); });
    return;
  }
  const mode = u.searchParams.get("ca");                    // ro · enf · none
  const headers = { "content-type": "text/html; charset=utf-8",
                    "reporting-endpoints": `ca="http://127.0.0.1:${HTTP}/report"` };
  if (mode === "ro") headers["connection-allowlist-report-only"] = "(response-origin); report-to=ca";
  if (mode === "enf") headers["connection-allowlist"] = "(response-origin); report-to=ca";
  const sw = u.searchParams.get("sw") === "1";
  res.writeHead(200, headers);
  res.end(`<!doctype html><meta charset="utf-8"><title>ca-${mode}</title><body>
<script>${sw ? "navigator.serviceWorker.register('/sw.js', { scope: '/' });" : ""}</script>`);
});
const tts = http.createServer((q, res) => {
  if (q.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  q.resume();
  res.writeHead(200, { ...CORS, "content-type": "audio/mpeg" });
  res.end(Buffer.from("ID3fake-mp3-bytes"));
});

// تبويبٌ يلتقط الرسائلَ والتقاريرَ من أوّل لحظة
async function tab(url, { interceptAzure = false, bypassSW = false } = {}) {
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })).json();
  const c = await connect(t.webSocketDebuggerUrl);
  const logs = [], queued = [];
  c.ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.method === "Log.entryAdded") logs.push(`[${m.params.entry.source}/${m.params.entry.level}] ${m.params.entry.text}`);
    if (m.method === "Runtime.consoleAPICalled") logs.push(`[console.${m.params.type}] ${(m.params.args || []).map((a) => a.value ?? a.description).join(" ")}`);
    if (m.method === "Network.reportingApiReportAdded") queued.push(m.params.report);
    if (m.method === "Fetch.requestPaused") {
      const id = m.params.requestId, method = m.params.request.method;
      const h = Object.entries(CORS).map(([name, value]) => ({ name, value }));
      if (method === "OPTIONS") c.send("Fetch.fulfillRequest", { requestId: id, responseCode: 204, responseHeaders: h });
      else c.send("Fetch.fulfillRequest", { requestId: id, responseCode: 200, responseHeaders: [...h, { name: "content-type", value: "audio/mpeg" }],
                                            body: Buffer.from("ID3fake-mp3-bytes").toString("base64") });
    }
  });
  await c.send("Runtime.enable");
  await c.send("Log.enable");
  await c.send("Page.enable");
  await c.send("Network.enable");
  await c.send("Network.enableReportingApi", { enable: true });
  if (bypassSW) await c.send("Network.setBypassServiceWorker", { bypass: true });
  if (interceptAzure) await c.send("Fetch.enable", { patterns: [{ urlPattern: "https://*.tts.speech.microsoft.com/*", requestStage: "Request" },
                                                                 { urlPattern: "https://api.cognitive.microsofttranslator.com/*", requestStage: "Request" }] });
  await c.send("Page.navigate", { url });
  await sleep(2500);
  return { c, logs, queued };
}

// زيارتان: الأولى تُسجّل عاملَ الخدمة، والثانيةُ يتحكّم بها (كيوتيوب «من الزيارة الثانية»)
async function controlled(url, opts) {
  const first = await tab(url, opts);
  await sleep(1500);
  await first.c.send("Page.reload", {});
  await sleep(3000);
  return first;
}

async function probe(name, t, url) {
  const ctl = await evalIn(t.c, "!!navigator.serviceWorker && !!navigator.serviceWorker.controller").catch(() => null);
  const w = await contentWorld(t.c);
  if (!w) { check(`${name}: عالمُ سكربت المحتوى موجود`, false); return null; }
  const before = t.logs.length, qBefore = t.queued.length, rBefore = reports.length;
  const res = await evalIn(t.c, fetchExpr(url), w.id);
  await sleep(1500);
  const unsafe = t.logs.slice(before).filter((l) => UNSAFE.test(l));
  const out = { name, controlled: ctl, res, unsafe: unsafe.map((l) => l.slice(0, 260)),
                queued: t.queued.slice(qBefore).map((r) => ({ to: r.destination, connection: r.body?.connection, disposition: r.body?.disposition })),
                delivered: reports.slice(rBefore) };
  console.log(`\n  ▸ ${name}`);
  console.log(`    · تحت عامل خدمة: ${ctl} · الطلب: ${JSON.stringify(res)}`);
  console.log(`    · «Unsafe attempt»: ${out.unsafe.length ? out.unsafe.join(" ‖ ") : "لا شيء"}`);
  if (out.queued.length) console.log(`    · تقريرٌ في الطابور: ${JSON.stringify(out.queued).slice(0, 500)}`);
  if (out.delivered.length) console.log(`    · تقريرٌ وصل خادمَنا: ${out.delivered.join(" ‖ ").slice(0, 500)}`);
  return out;
}

let h = null, ok = false;
try {
  await new Promise((r) => pages.listen(HTTP, "127.0.0.1", r));
  await new Promise((r) => tts.listen(TTS, "localhost", r));
  if (!(await waitPortFree(PORT))) throw new Error(`المنفذ ${PORT} مشغول`);
  let extPath = ROOT;
  if (ON_MAIN) {
    extPath = fs.mkdtempSync(path.join(os.tmpdir(), "vz-az-main-"));
    execSync(`git archive main | tar -x -C "${extPath}"`, { cwd: ROOT });
  }
  console.log(`\n· الإضافةُ من: ${ON_MAIN ? "main (" + execSync("git rev-parse --short main", { cwd: ROOT }).toString().trim() + ")" : "الشجرة الحاليّة"}`);
  h = await launch(PORT, { extPath, extra: [`--host-resolver-rules=${NOWHERE}`] });

  // ⭐ **أوّلاً، وعاملُ الخدمة حيٌّ من onInstalled** — ينام عاملُ MV3 بعد نحو ثلاثين ثانيةً بلا حدث، وأوّلُ تشغيلٍ وجده نائماً
  console.log("\n[ل4] الطلبُ نفسُه من عامل خدمة الإضافة — لا من سكربت المحتوى");
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const swT = targets.find((t) => t.type === "service_worker" && t.url.includes(h.extensionId));
  if (!swT) check("ل4: عاملُ خدمة الإضافة حيّ (شرطُ القسم)", false, targets.map((t) => t.type + " " + t.url).slice(0, 6));
  else {
    const sw = await connect(swT.webSocketDebuggerUrl);
    const swLogs = [];
    sw.ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.method === "Log.entryAdded") swLogs.push(m.params.entry.text); });
    await sw.send("Runtime.enable"); await sw.send("Log.enable");
    const r4 = await evalIn(sw, fetchExpr(LOCAL_TTS));
    await sleep(800);
    console.log(`  · الطلب: ${JSON.stringify(r4)} · «Unsafe attempt»: ${swLogs.filter((l) => UNSAFE.test(l)).length}`);
    check("ل4: من عامل خدمة الإضافة ⇐ يمضي (200) بلا «Unsafe attempt»", r4?.status === 200 && !swLogs.some((l) => UNSAFE.test(l)), { r4, swLogs });
    try { sw.ws.close(); } catch {}
  }

  console.log("\n[ل] صفحةٌ محليّة: عاملُ خدمة × ترويسة — والطلبُ إلى أصلٍ آخر (localhost)");
  const base = `http://127.0.0.1:${HTTP}/page`;
  const L1 = await probe("ل1 · عاملُ خدمة + للتبليغ فقط", await controlled(`${base}?ca=ro&sw=1`), LOCAL_TTS);
  const L2 = await probe("ل2 · عاملُ خدمة + مُلزِمة", await controlled(`${base}?ca=enf&sw=1`), LOCAL_TTS);
  // ⛔ **عاملُ الخدمة الذي سجّلته ل1 يتحكّم بكلّ صفحات الأصل** — فأوّلُ تشغيلٍ كانت ل3 فيه «تحت عامل خدمة» كـل1 وحُكم عليها؛
  // ⇒ الحالُ تُنتَج بتجاوز عامل الخدمة عند التحميل، **ويُشترط غيابُ المتحكّم قبل الحكم**
  const L3 = await probe("ل3 · للتبليغ فقط وعاملُ الخدمة متجاوَز", await tab(`${base}?ca=ro&sw=0`, { bypassSW: true }), LOCAL_TTS);
  const L0 = await probe("ل0 · عاملُ خدمة بلا ترويسة", await controlled(`${base}?ca=none&sw=1`), LOCAL_TTS);
  if (L1) {
    check("ل1: الصفحةُ تحت عامل خدمة", L1.controlled === true, L1.controlled);
    check("ل1: «Unsafe attempt» يُطبع", L1.unsafe.length > 0, L1.unsafe);
    check("ل1: والطلبُ يمضي (200)", L1.res?.status === 200, L1.res);
  }
  if (L2) {
    check("ل2: «Unsafe attempt» يُطبع", L2.unsafe.length > 0, L2.unsafe);
    check("ل2: والطلبُ يُمنع (TypeError)", !!L2.res?.threw, L2.res);
  }
  if (L3) {
    check("ل3: الصفحةُ بلا متحكّم (شرطُ الحالة)", L3.controlled === false, L3.controlled);
    if (L3.controlled === false) check("ل3: بلا عامل خدمة ⇐ لا «Unsafe attempt»", L3.unsafe.length === 0, L3.unsafe);
  }
  if (L0) check("ل0: بلا ترويسة ⇐ لا «Unsafe attempt» والطلبُ يمضي", L0.unsafe.length === 0 && L0.res?.status === 200, L0);

  if (WITH_YT) {
    console.log("\n[م2] www.youtube.com الحقيقيّ — زيارتان، وجوابُ Azure يُصنع محلّياً");
    const yt = await controlled("https://www.youtube.com/watch?v=ZDeaO8OvjSk", { interceptAzure: true });
    const hdr = await evalIn(yt.c, "document.title").catch(() => "");
    console.log(`  · العنوان: ${String(hdr).slice(0, 80)}`);
    const M2 = await probe("م2 · يوتيوب الحقيقيّ تحت عامل خدمته", yt, AZ_URL);
    if (M2) {
      check("م2: الصفحةُ تحت عامل خدمة يوتيوب", M2.controlled === true, M2.controlled);
      check("م2: «Unsafe attempt» يُطبع للطلب إلى Azure", M2.unsafe.length > 0, M2.unsafe);
      check("م2: والطلبُ يمضي (للتبليغ فقط ⇐ الدبلجةُ تكمل)", M2.res?.status === 200, M2.res);
      check("م2: وكرومُ يضع تقريراً بعنوان Azure كاملاً لنقطة تبليغ يوتيوب", M2.queued.some((r) => r.connection === AZ_URL), M2.queued);
    }
    // والمترجمُ يمرّ بالآليّة نفسِها (مضيفٌ آخر خارج القائمة)
    const M2t = await probe("م2-مترجم · الطلبُ إلى Microsoft Translator من الصفحة نفسِها", yt, TR_URL);
    if (M2t) check("م2-مترجم: «Unsafe attempt» يُطبع له أيضاً", M2t.unsafe.length > 0, M2t.unsafe);
    const yt2 = await tab("https://www.youtube.com/watch?v=ZDeaO8OvjSk", { interceptAzure: true, bypassSW: true });
    const M2b = await probe("م2ب · يوتيوب الحقيقيّ وعاملُ الخدمة متجاوَز", yt2, AZ_URL);
    if (M2b) {
      check("م2ب: الصفحةُ بلا متحكّم (شرطُ الحالة)", M2b.controlled === false, M2b.controlled);
      if (M2b.controlled === false) check("م2ب: بلا عامل خدمة ⇐ لا «Unsafe attempt»", M2b.unsafe.length === 0, M2b.unsafe);
      console.log(`    ⇐ ${M2b.queued.some((r) => r.connection === AZ_URL) ? "⚠️ والتقريرُ بعنوان Azure يُوضع في الطابور ولو بلا رسالة" : "ولا تقرير"}`);
    }
  }
  ok = fail === 0;
} catch (e) {
  fail++;
  console.log(`  ❌ ${e?.stack || e}`);
} finally {
  if (h) h.kill();
  await waitPortFree(PORT);
  pages.close(); tts.close();
}
console.log(`\n${ok ? "✅" : "❌"} نجح ${pass} / فشل ${fail}\n`);
process.exit(ok ? 0 : 1);
