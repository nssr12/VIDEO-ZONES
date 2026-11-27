// #169ح — طلبا Azure (الصوتُ والترجمة) **من عامل خدمة الإضافة لا من سكربت المحتوى**. يحمّله `background.js` بعد `storage.js`.
//
// ⭐⭐ **لماذا هنا، والسببُ مقيس لا مُفترض** (`tools/bench-azure-fetch.mjs`، 2026-11-27، كرومُ المالك 158 على يوتيوب الحقيقيّ):
// صفحةُ يوتيوب ترسل `connection-allowlist-report-only` (نطاقاتُ Google وحدها) ويتحكّم بها عاملُ خدمتها ⇒ **كرومُ يفحص كلَّ طلبٍ
// يخرج من المستند ومنه طلبُ سكربت المحتوى**، فيطبع «Unsafe attempt to load URL …» (وهو ما رآه المالك عند `content.js:5794`)
// **ويضع تقريراً بعنوان الطلب كاملاً لنقطة تبليغ يوتيوب** (`csp.withgoogle.com`) — ولو بلا عامل خدمة. **واليومَ للتبليغ فقط فيمضي
// الطلب؛ وصيغتُها المُلزِمة تمنعه** (📐 الحالة ل2). ⇒ **وعاملُ خدمة الإضافة ليس المستند:** الطلبُ نفسُه منه يمضي بلا رسالةٍ ولا تقرير
// (📐 ل4)، **والمفتاحُ لا يمرّ بسياق الصفحة أصلاً** — اتّجاهُ المالك بنصّه: «طلبات Azure تنتقل من content script إلى service worker،
// عشان المفتاح ما يمر بسياق الصفحة والطلب يمشي بصلاحيات الإضافة».
//
// ⭐ **المفتاحان يُقرآن هنا من التخزين** (`azKeysNow` في `storage.js`) **ولا يصلان من الرسالة**: سكربتُ المحتوى يحمل بصمتَهما وحدها
// (يعرف بها «أفيه مفتاح؟» و«أتغيّر؟») ولا يعرفهما. **وما في الرسالة من «مفتاح» يُتجاهل** — فلا يُرسَل إلى Microsoft إلا المخزَّن.
// ⛔ **والمضيفُ لا يُبنى من نصٍّ لم يُتحقَّق منه:** المنطقةُ `[a-z0-9]{2,32}` فيبقى المضيفُ تحت `tts.speech.microsoft.com` أبداً
// (مراجعة 168ح #15)، **والمرسِلُ سكربتُ محتوى من إضافتنا في الإطار الأعلى لصفحة يوتيوب** (`sender.id` · `sender.tab` · `frameId` · `url`)،
// **والمفتاحُ المخزَّن بشكلٍ غيرِ شكل المفتاح لا يُرسل** (`AZ_KEY_SHAPE` من `storage.js`، كتحقّق البوب-أب قبل الحفظ).
// **ويُحلّ كلُّ طلبٍ بنتيجةٍ دائماً ولا يرمي** — فالمحرّكُ في الصفحة يُصنّف الفشلَ كما كان يُصنّفه (`dubAzFail`).

const AZ_REGION_RE = /^[a-z0-9]{2,32}$/;
// شكلُ المفتاح: `AZ_KEY_SHAPE` من `storage.js` (محمَّلٌ قبل هذا الملفّ) — موضعٌ واحدٌ له وللبصمة، ومخزَّنٌ بغيره لا يُرسل
// المرسِلُ الوحيد: سكربتُ المحتوى في الإطار الأعلى لصفحة يوتيوب (المحرّكُ لا يعمل إلا هناك — `isYouTubeHost` · `frameId: 0`)
const AZ_SENDER_URL_RE = /^https:\/\/([a-z0-9-]+\.)*youtube\.com\//;
const AZ_FORMAT_RE = /^[a-z0-9-]{8,64}$/;          // مثل audio-24khz-48kbitrate-mono-mp3 — ترويسةٌ لا تحمل إلا هذا
const AZ_SSML_MAX = 8000;                          // 🎯 حروفُ SSML لمقطعٍ واحد: جملةٌ عربيّةٌ ونصفُها مضاعف بالتهريب أبعدُ منها بكثير
const AZ_TR_MAX_ITEMS = 25, AZ_TR_MAX_CHARS = 50000;   // 📄 حدودُ Translator (1000 عنصر · 50 ألف حرف) — والمحرّكُ يُرسل 25
const AZ_TIMEOUT_MIN = 1000, AZ_TIMEOUT_MAX = 30000;

const azTimeout = (ms) => Math.min(AZ_TIMEOUT_MAX, Math.max(AZ_TIMEOUT_MIN, Number(ms) || 8000));

// ArrayBuffer ⇐ base64 بأجزاء (`apply` على مصفوفةٍ كبيرة يتجاوز حدَّ المعاملات)
function azB64(buf) {
  const u8 = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}

// صوتُ مقطع: { ok:true, status:200, b64 } · أو { ok:false, status, quota?, err? }
async function azTts(msg, keys) {
  if (!AZ_KEY_SHAPE.test(keys.key || "")) return { ok: false, status: "nokey" };
  const region = String(msg.region || ""), format = String(msg.format || ""), ssml = String(msg.ssml || "");
  if (!AZ_REGION_RE.test(region) || !AZ_FORMAT_RE.test(format) || !ssml || ssml.length > AZ_SSML_MAX) return { ok: false, status: "bad-request" };
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), azTimeout(msg.timeout));
  try {
    const r = await fetch("https://" + region + ".tts.speech.microsoft.com/cognitiveservices/v1", {
      method: "POST", signal: ac.signal, credentials: "omit", cache: "no-store",
      headers: { "Ocp-Apim-Subscription-Key": keys.key, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": format },
      body: ssml });
    if (!r.ok) {
      // 📄 403 قد يكون نفادَ حصّة F0 الشهريّة لا مفتاحاً مرفوضاً — نصُّ الردّ يقوله (بحثُ الجولة الثالثة)
      let t = "";
      if (r.status === 403) { try { t = await r.text(); } catch { t = ""; } }
      return { ok: false, status: r.status, quota: /quota/i.test(t) };
    }
    return { ok: true, status: 200, b64: azB64(await r.arrayBuffer()) };
  } catch (e) {
    return { ok: false, status: 0, err: String((e && e.name) || e) };
  } finally {
    clearTimeout(timer);
  }
}

// ترجمةُ دفعة: { ok:true, status:200, ar:[نصٌّ أو null لكلّ عنصر] } · أو { ok:false, status }
async function azTranslate(msg, keys) {
  if (!AZ_KEY_SHAPE.test(keys.trKey || "")) return { ok: false, status: "nokey" };
  const trRegion = String(msg.trRegion || ""), texts = Array.isArray(msg.texts) ? msg.texts : null;
  if (!AZ_REGION_RE.test(trRegion) || !texts || !texts.length || texts.length > AZ_TR_MAX_ITEMS ||
      !texts.every((x) => typeof x === "string") || texts.reduce((n, x) => n + x.length, 0) > AZ_TR_MAX_CHARS) {
    return { ok: false, status: "bad-request" };
  }
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), azTimeout(msg.timeout));
  try {
    const r = await fetch("https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=en&to=ar", {
      method: "POST", signal: ac.signal, credentials: "omit", cache: "no-store",
      headers: { "Ocp-Apim-Subscription-Key": keys.trKey, "Ocp-Apim-Subscription-Region": trRegion, "Content-Type": "application/json" },
      body: JSON.stringify(texts.map((t) => ({ Text: t }))) });
    if (!r.ok) return { ok: false, status: r.status };
    let j = null;
    try { j = await r.json(); } catch { j = null; }
    if (!Array.isArray(j)) return { ok: false, status: "json" };
    return { ok: true, status: 200, ar: texts.map((_, k) => {
      const t = j[k] && j[k].translations && j[k].translations[0];
      return t && typeof t.text === "string" ? t.text : null;
    }) };
  } catch (e) {
    return { ok: false, status: 0, err: String((e && e.name) || e) };
  } finally {
    clearTimeout(timer);
  }
}

// الطلبُ الواحد — يقرأ المفتاحين من التخزين عند كلّ طلب (مفتاحٌ صُحّح أثناء الدبلجة يُؤخذ في الطلب التالي)
// ⚠️ **`fetch` يُنادى باسمه لا بمعاملٍ بديل** (`fetchImpl(`…): حارسُ جرد الشبكة يبحث عن `fetch(` — **ونداءٌ باسمٍ آخر يمرّ من تحت
// عينه** (قرار 93). والاختبارُ يحقن `fetch` مزيّفاً في سياق عامل الخدمة بدل ذلك.
async function azServe(msg) {
  const keys = await azKeysNow();
  return msg.type === "GVZ_AZ_TTS" ? azTts(msg, keys) : azTranslate(msg, keys);
}

// المستمعُ — يُسجَّل في `background.js` في أعلاه (عاملُ الخدمة يُوقَظ بالحدث فيُسجَّل مستمعُه قبل أيّ انتظار)
function azOnMessage(msg, sender, sendResponse) {
  if (!msg || (msg.type !== "GVZ_AZ_TTS" && msg.type !== "GVZ_AZ_TR")) return false;      // ليس لنا ⇐ لا يُجاب
  // ⛔ **من سكربت محتوى إضافتنا، في الإطار الأعلى، على يوتيوب** — وغيرُه لا يُطلب له شيء (مراجعةُ #169ح: سكربتُ المحتوى يعمل في كلّ
  // إطارٍ على كلّ موقع، والمحرّكُ لا يعمل إلا في أعلى صفحة يوتيوب — فلا سببَ لقبول ما سواه)
  if (!sender || sender.id !== chrome.runtime.id || !sender.tab || sender.frameId !== 0 || !AZ_SENDER_URL_RE.test(String(sender.url || ""))) {
    sendResponse({ ok: false, status: "sender" });
    return false;
  }
  azServe(msg).then(sendResponse, (e) => sendResponse({ ok: false, status: 0, err: String((e && e.name) || e) }));
  return true;                                                                              // الجوابُ يصل لاحقاً
}
