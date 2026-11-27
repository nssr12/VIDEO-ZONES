// #169ح — وسيطُ Azure في عامل خدمة الإضافة: المفتاحُ من التخزين لا من الرسالة · المضيفُ لا يُبنى من نصٍّ غيرِ مُتحقَّق · ولا يُجيب غيرَنا.
//
// ⭐ **السؤال الذي يجيبه (بلغة المستخدم):** *«حين تطلب الدبلجةُ صوتاً أو ترجمةً من Azure: أيذهب مفتاحي إلى Microsoft وحدها، ولا
// يصل إليه سكربتُ الصفحة؟»*
//
// يشغّل `storage.js` و`azure_sw.js` الحقيقيَّين في سياق عامل خدمةٍ مزيّف (`chrome.storage` · `fetch` · `chrome.runtime.id`)
// ويقود `azOnMessage` كما يقوده كروم. **والمحرّكُ في الصفحة مع الوسيط معاً** في `tools/test-dub-engine.js`.
const fs = require("fs");
const vm = require("vm");
const crypto = require("crypto");

const STORAGE = fs.readFileSync("storage.js", "utf8");
const PROXY = fs.existsSync("azure_sw.js") ? fs.readFileSync("azure_sw.js", "utf8") : "";

let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name}`, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)); }
};

const KEY = "REALSPEECHKEY0123456789abcdefABCD", TRKEY = "REALTRKEY0123456789abcdefABCDEF01";
const clone = (v) => JSON.parse(JSON.stringify(v));

function area(init) {
  let data = clone(init || {});
  return {
    dump: () => data,
    get(arg) {
      if (arg === null) return Promise.resolve(clone(data));
      const o = {};
      if (typeof arg === "string") { if (arg in data) o[arg] = clone(data[arg]); return Promise.resolve(o); }
      for (const [k, d] of Object.entries(arg)) o[k] = k in data ? clone(data[k]) : d;
      return Promise.resolve(o);
    },
    set(obj) { Object.assign(data, clone(obj)); return Promise.resolve(); },
    remove(k) { delete data[k]; return Promise.resolve(); }
  };
}

// `fetchMode`: دالّةٌ (url, init) ⇐ ردٌّ مزيّف — ويُسجَّل كلُّ طلب
function makeSW({ local, sync, fetchMode } = {}) {
  const reqs = [];
  const fakeFetch = async (url, init) => {
    reqs.push({ url, init: { ...init, signal: undefined }, signal: init && init.signal });
    return fetchMode ? fetchMode(url, init) : { ok: true, status: 200, arrayBuffer: async () => new Uint8Array([1, 2, 3, 250]).buffer };
  };
  const ctx = { console, TextEncoder, Uint8Array, ArrayBuffer, String, Array, JSON, Math, Number, Promise, AbortController,
    setTimeout, clearTimeout, btoa, atob, crypto: crypto.webcrypto, fetch: fakeFetch,
    chrome: { runtime: { id: "ext-id" }, storage: { local: area(local), sync: area(sync) } } };
  vm.createContext(ctx);
  vm.runInContext(STORAGE + "\n" + PROXY, ctx);
  // كما يقوده كروم: (رسالة · مرسِل · sendResponse) ⇐ وعدٌ بالجواب أو «لا جواب»
  // ⚠️ جوابٌ متزامن (رفضُ المرسِل) يصل قبل أن يُسنَد ما يُرجعه المستمع ⇐ يُقرأ بعد الإسناد لا قبله
  // ⛔ **ومهلةٌ للجواب**: وسيطٌ يُبقي القناة ولا يُجيب كان يترك الوعدَ معلّقاً فتنتهي العقدةُ بخروجٍ صفريّ ونصفُ الفحوص لم يُشغَّل
  // (مراجعةُ #169ح) ⇒ بعد ثلاث ثوانٍ يُحلّ «timeout» فيُحمّر ما ينتظره
  const ask = (msg, sender = YT_TOP) => new Promise((resolve) => {
    let answered = false, kept;
    const t = setTimeout(() => { if (!answered) resolve({ r: { timeout: true }, kept }); }, 3000);
    kept = ctx.azOnMessage(msg, sender, (r) => { answered = true; clearTimeout(t); Promise.resolve().then(() => resolve({ r, kept })); });
    if (kept !== true) setTimeout(() => { if (!answered) { clearTimeout(t); resolve({ r: undefined, kept }); } }, 30);
  });
  return { ctx, reqs, ask };
}

// المرسِلُ الوحيد المقبول: سكربتُ المحتوى في الإطار الأعلى لصفحة مشاهدةٍ على يوتيوب
const YT_TOP = { id: "ext-id", tab: { id: 7 }, frameId: 0, url: "https://www.youtube.com/watch?v=abc" };
const SECTIONS = 7;                                // قسمٌ يُضاف يرفعه — وقسمٌ لم يُشغَّل (وعدٌ معلّق) يُحمّر بالعدّ
let ran = 0;
const SSML = "<speak version='1.0' xml:lang='ar-SA'><voice name='ar-SA-HamedNeural'>مرحبا</voice></speak>";
const TTS = (over) => ({ type: "GVZ_AZ_TTS", region: "uaenorth", ssml: SSML, format: "audio-24khz-48kbitrate-mono-mp3", timeout: 8000, ...over });
const TR = (over) => ({ type: "GVZ_AZ_TR", trRegion: "uaenorth", texts: ["Hello there", "How are you"], timeout: 8000, ...over });

(async () => {
  check("azure_sw.js موجود", PROXY.length > 0);

  ran++; console.log("\n[1] الصوت: المفتاحُ من التخزين — وما في الرسالة من «مفتاح» يُتجاهل");
  {
    const sw = makeSW({ local: { dubAzKeys: { key: KEY, trKey: TRKEY } } });
    const { r, kept } = await sw.ask(TTS({ key: "ATTACKERKEY0000000000000000000000" }));
    const q = sw.reqs[0] || { init: { headers: {} } };
    check("يُبقي القناة مفتوحةً للجواب (return true)", kept === true);
    check("طلبٌ واحد إلى منطقة المستخدم تحت tts.speech.microsoft.com", sw.reqs.length === 1 && q.url === "https://uaenorth.tts.speech.microsoft.com/cognitiveservices/v1", sw.reqs.map((x) => x.url));
    check("⭐ المفتاحُ في الترويسة هو المخزَّن لا ما في الرسالة", q.init.headers["Ocp-Apim-Subscription-Key"] === KEY, q.init.headers);
    check("وبلا كوكيز ولا ذاكرة مؤقّتة، والجسمُ SSML كما هو، وصيغةُ المخرج كما طُلبت",
      q.init.credentials === "omit" && q.init.cache === "no-store" && q.init.body === SSML && q.init.headers["X-Microsoft-OutputFormat"] === "audio-24khz-48kbitrate-mono-mp3", q.init);
    check("والجوابُ صوتٌ بـbase64 بالبايتات نفسِها", r && r.ok === true && r.status === 200 && Buffer.from(r.b64, "base64").equals(Buffer.from([1, 2, 3, 250])), r);
    check("⛔ ولا مفتاحَ في الجواب", !JSON.stringify(r).includes(KEY));
  }

  ran++; console.log("\n[2] المضيفُ لا يُبنى من نصٍّ غيرِ مُتحقَّق — والطلبُ الغريبُ يُرفض قبل الشبكة");
  {
    const sw = makeSW({ local: { dubAzKeys: { key: KEY } } });
    for (const [name, over] of [["منطقةٌ تشبه رابطاً", { region: "attacker.example/x#" }], ["منطقةٌ بحروفٍ كبيرة", { region: "UAE North" }],
                                ["صيغةُ مخرجٍ تحقن ترويسة", { format: "audio\r\nX-Evil: 1" }], ["SSML فارغ", { ssml: "" }],
                                ["SSML أطولُ من الحدّ", { ssml: "x".repeat(8001) }]]) {
      const { r } = await sw.ask(TTS(over));
      check(`${name} ⇐ «bad-request» بلا طلب`, r && r.ok === false && r.status === "bad-request", r);
    }
    check("صفرُ طلبٍ خرج", sw.reqs.length === 0, sw.reqs.map((x) => x.url));
  }

  ran++; console.log("\n[3] لا يُجيب غيرَنا ولا غيرَ رسالتيه");
  {
    const sw = makeSW({ local: { dubAzKeys: { key: KEY } } });
    const a = await sw.ask({ type: "GVZ_STATUS" });
    check("رسالةٌ ليست له ⇐ لا يُجيب ولا يُبقي القناة (false)", a.kept === false && a.r === undefined, a);
    const b = await sw.ask(TTS(), { id: "other-extension", tab: { id: 1 } });
    check("مرسِلٌ من إضافةٍ أخرى ⇐ «sender» بلا طلب", b.r && b.r.status === "sender", b);
    const c = await sw.ask(TTS(), { id: "ext-id" });
    check("ومن غير تبويب (صفحةُ إضافةٍ لا سكربتُ محتوى) ⇐ «sender»", c.r && c.r.status === "sender", c);
    for (const [name, sender] of [["إطارٌ داخليّ في يوتيوب", { ...YT_TOP, frameId: 3 }], ["موقعٌ آخر", { ...YT_TOP, url: "https://example.com/watch?v=abc" }],
                                  ["youtube-nocookie", { ...YT_TOP, url: "https://www.youtube-nocookie.com/embed/abc" }],
                                  ["مضيفٌ يتنكّر بيوتيوب", { ...YT_TOP, url: "https://youtube.com.evil.example/watch" }], ["بلا عنوان", { ...YT_TOP, url: undefined }]]) {
      const x = await sw.ask(TTS(), sender);
      check(`${name} ⇐ «sender»`, x.r && x.r.status === "sender", x);
    }
    const ok = await sw.ask(TTS(), { ...YT_TOP, url: "https://m.youtube.com/watch?v=abc" });
    check("ونطاقٌ فرعيٌّ ليوتيوب في الإطار الأعلى (m.youtube.com) يُقبل", ok.r && ok.r.ok === true, ok);
    check("صفرُ طلبٍ خرج إلا للمقبول", sw.reqs.length === 1, sw.reqs.map((x) => x.url));
  }

  ran++; console.log("\n[4] الفشلُ يُصنَّف كما كان المحرّكُ يُصنّفه");
  {
    const cases = [
      ["403 بنصّ الحصّة ⇐ quota", () => ({ ok: false, status: 403, text: async () => "You have reached the quota with your free-tier (F0) Speech resource" }), (r) => r.status === 403 && r.quota === true],
      ["403 بلا حصّة ⇐ مفتاحٌ مرفوض", () => ({ ok: false, status: 403, text: async () => "Forbidden" }), (r) => r.status === 403 && r.quota === false],
      ["401", () => ({ ok: false, status: 401, text: async () => "" }), (r) => r.status === 401],
      ["429", () => ({ ok: false, status: 429, text: async () => "" }), (r) => r.status === 429],
      ["الشبكةُ ترمي ⇐ 0", () => { throw new TypeError("Failed to fetch"); }, (r) => r.status === 0 && /TypeError/.test(r.err)],
      ["الجسمُ لا يُقرأ ⇐ 0", () => ({ ok: true, status: 200, arrayBuffer: async () => { throw new TypeError("network error"); } }), (r) => r.status === 0]
    ];
    for (const [name, mode, want] of cases) {
      const sw = makeSW({ local: { dubAzKeys: { key: KEY } }, fetchMode: mode });
      const { r } = await sw.ask(TTS());
      check(name, r && r.ok === false && want(r), r);
    }
    // المهلة: طلبٌ لا يُجيب ⇐ يُلغى عند المهلة فيُحلّ AbortError — ⛔ لا يبقى معلَّقاً
    const sw = makeSW({ local: { dubAzKeys: { key: KEY } }, fetchMode: (url, init) => new Promise((_, rej) => init.signal.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" })))) });
    const t0 = Date.now();
    const { r } = await sw.ask(TTS({ timeout: 1000 }));
    check("طلبٌ معلَّق ⇐ يُلغى بالمهلة ويُحلّ AbortError", r && r.status === 0 && r.err === "AbortError" && Date.now() - t0 < 3000, { r, ms: Date.now() - t0 });
  }

  ran++; console.log("\n[5] المفتاحان من التخزين: local أوّلاً، وما بقي في sync من نسخةٍ أقدم احتياطاً");
  {
    const none = makeSW({});
    const a = await none.ask(TTS());
    check("لا مفتاح ⇐ «nokey» بلا طلب", a.r && a.r.status === "nokey" && none.reqs.length === 0, a.r);
    const malformed = makeSW({ local: { dubAzKeys: { key: "short key!" } } });
    const m = await malformed.ask(TTS());
    check("ومفتاحٌ مخزَّن بغير شكل المفتاح ⇐ «nokey» بلا طلب", m.r && m.r.status === "nokey" && malformed.reqs.length === 0, m.r);
    const legacy = makeSW({ sync: { settings: { dub: { azure: { key: "LEGACYKEY0123456789abcdefABCDEF0" } } } } });
    await legacy.ask(TTS());
    check("مفتاحٌ في sync وحدَه (لم يُهاجَر بعد) ⇐ يُستعمل", (legacy.reqs[0] || { init: { headers: {} } }).init.headers["Ocp-Apim-Subscription-Key"] === "LEGACYKEY0123456789abcdefABCDEF0");
    const both = makeSW({ local: { dubAzKeys: { key: KEY } }, sync: { settings: { dub: { azure: { key: "LEGACYKEY0123456789abcdefABCDEF0" } } } } });
    await both.ask(TTS());
    check("وما في local يغلب", (both.reqs[0] || { init: { headers: {} } }).init.headers["Ocp-Apim-Subscription-Key"] === KEY);
  }

  ran++; console.log("\n[6] الترجمة: مفتاحُ المترجم من التخزين، ومنطقتُه من الرسالة بعد التحقّق");
  {
    const sw = makeSW({ local: { dubAzKeys: { key: KEY, trKey: TRKEY } },
      fetchMode: (url, init) => ({ ok: true, status: 200, json: async () => JSON.parse(init.body).map((x) => ({ translations: [{ text: "عربي: " + x.Text, to: "ar" }] })) }) });
    const { r } = await sw.ask(TR({ trKey: "ATTACKER" }));
    const q = sw.reqs[0] || { init: { headers: {} } };
    check("إلى Translator، بمفتاحه المخزَّن ومنطقته", q.url === "https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=en&to=ar" &&
      q.init.headers["Ocp-Apim-Subscription-Key"] === TRKEY && q.init.headers["Ocp-Apim-Subscription-Region"] === "uaenorth", q);
    check("والجسمُ النصوصُ بترتيبها", q.init.body === JSON.stringify([{ Text: "Hello there" }, { Text: "How are you" }]), q.init.body);
    check("والجوابُ نصٌّ لكلّ عنصرٍ بترتيبه", r && r.ok && JSON.stringify(r.ar) === JSON.stringify(["عربي: Hello there", "عربي: How are you"]), r);
    for (const [name, over] of [["منطقةٌ تشبه رابطاً", { trRegion: "x.y/z" }], ["أكثرُ من 25 نصّاً", { texts: Array.from({ length: 26 }, () => "a") }],
                                ["نصٌّ ليس سلسلة", { texts: ["a", 3] }], ["بلا نصوص", { texts: [] }]]) {
      const before = sw.reqs.length;
      const { r: x } = await sw.ask(TR(over));
      check(`${name} ⇐ «bad-request» بلا طلب`, x && x.status === "bad-request" && sw.reqs.length === before, x);
    }
    const bad = makeSW({ local: { dubAzKeys: { trKey: TRKEY } }, fetchMode: () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError("x"); } }) });
    check("ردٌّ غيرُ JSON ⇐ «json»", (await bad.ask(TR())).r?.status === "json");
    const k401 = makeSW({ local: { dubAzKeys: { trKey: TRKEY } }, fetchMode: () => ({ ok: false, status: 401 }) });
    check("401 ⇐ 401", (await k401.ask(TR())).r?.status === 401);
    const nokey = makeSW({ local: { dubAzKeys: { key: KEY } } });
    check("بلا مفتاح مترجم ⇐ «nokey» بلا طلب", (await nokey.ask(TR())).r?.status === "nokey" && nokey.reqs.length === 0);
  }

  ran++; console.log("\n[7] بصمةُ المفتاح لسكربت المحتوى (azKeyTag): ثابتة · تختلف باختلافه · لا تكشفه · وتمرّ بتحقّق المحرّك");
  {
    const sw = makeSW({});
    const t1 = await sw.ctx.azKeyTag(KEY), t2 = await sw.ctx.azKeyTag(KEY), t3 = await sw.ctx.azKeyTag(TRKEY);
    check("ثابتةٌ للمفتاح نفسِه", t1 === t2 && t1.length === 32, t1);
    check("وتختلف باختلافه", t1 !== t3);
    check("ولا تحمل المفتاحَ ولا جزءاً منه", !t1.includes(KEY) && !KEY.toLowerCase().includes(t1.slice(0, 8)));
    check("ومفتاحٌ فارغ ⇐ بصمةٌ فارغة (فيعرف المحرّكُ «لا مفتاح»)", (await sw.ctx.azKeyTag("")) === "");
    // ⭐ مراجعةُ #169ح الثانية: **ومفتاحٌ بغير شكل المفتاح ⇐ بصمةٌ فارغةٌ أيضاً** — عاملُ الخدمة لا يُرسله، فلا يقول المحرّكُ «فيه مفتاح»
    const bad = ["bad-key-with-dash-0123456789", "short0123", "x".repeat(129), "مفتاح0123456789abcdef"];
    const badTags = await Promise.all(bad.map((k) => sw.ctx.azKeyTag(k)));
    check("⭐ ومفتاحٌ بغير شكله (شَرطة · أقصر من 16 · أطول من 128 · حروفٌ عربيّة) ⇐ بصمةٌ فارغة", badTags.every((t) => t === ""), badTags);
    check("وشكلُ عامل الخدمة هو شكلُ البصمة (`AZ_KEY_SHAPE` واحدٌ في storage.js)", !/AZ_KEY_RE/.test(PROXY) && /AZ_KEY_SHAPE\.test\(keys\.key/.test(PROXY) && /AZ_KEY_SHAPE\.test\(keys\.trKey/.test(PROXY));
    check("وتمرّ بتحقّق المحرّك للمفتاح (^[A-Za-z0-9]{16,128}$)", /^[A-Za-z0-9]{16,128}$/.test(t1));
    const node = crypto.createHash("sha256").update("vz-az:" + KEY).digest("hex").slice(0, 32);
    check("وهي SHA-256 لـ«vz-az:»+المفتاح، أوّلُ 32 حرفاً (يحسبها حزامُ test-dub-engine بالعقدة)", t1 === node, { t1, node });
  }

  check(`شُغّلت الأقسامُ كلُّها (${SECTIONS})`, ran === SECTIONS, ran);
  console.log(`\n${fail === 0 ? "✅" : "❌"} نجح ${pass} / فشل ${fail}\n`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log(`  ❌ الحارسُ رمى: ${e && e.stack}`); console.log(`\n❌ نجح ${pass} / فشل ${fail + 1}\n`); process.exit(1); });
