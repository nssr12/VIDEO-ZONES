// #169أ — مفتاحا Azure في storage.local وحدَه: لا sync ولا ملفّ النسخة الاحتياطية، والقديمُ يُنقل.
//
// ⭐ **السؤال الذي يجيبه (بلغة المستخدم):** *«أيبقى مفتاحي على جهازي وحده — لا يتزامن مع حسابي ولا يخرج في ملفٍّ أشاركه؟»*
//
// يشغّل `storage.js` الحقيقيّ، ومقاطعَ حقيقيّةً من `popup.js` (`dubPrefs` · `saveDubPrefs`) ومن `options.js`
// (`exportAllSettings`)، على مخزنٍ مزيّف بقسمين (sync · local) يسجّل كلَّ عملية.
// **وأُثبتت حمرتُه على `main` قبل البند** (قرار 47): المفتاحُ يُكتب في sync ويخرج في الملفّ.
const fs = require("fs");
const vm = require("vm");

function slice(file, from, to) {
  const t = fs.readFileSync(file, "utf8");
  const a = t.indexOf(from), b = t.indexOf(to, a);
  if (a === -1 || b === -1) throw new Error(`تعذّر استخراج «${from}» من ${file}`);
  return t.slice(a, b);
}

const STORAGE = fs.readFileSync("storage.js", "utf8");
const POPUP = [
  slice("popup.js", "const DUB_PREF_DEFAULT", "// 168ح — احتياطٌ"),
  slice("popup.js", "// الصوتُ يُحفظ لكلّ نظام", "// ما يصل المحرّك"),
  slice("popup.js", "const DUB_AZ_REGION", "// تغييرٌ والدبلجةُ تعمل")
].join("\n");
const EXPORT = slice("options.js", "const BACKUP_VERSION", "// → null when the file is safe");

const KEY = "AAAABBBBCCCCDDDD1111", TRKEY = "EEEEFFFFGGGGHHHH2222", OTHER = "ZZZZYYYYXXXXWWWW9999";
const clone = (v) => JSON.parse(JSON.stringify(v));

// قسمُ تخزين مزيّف: `mode` = "ok" · "throw" (set يرمي) · "lose" (set يقبل ولا يحفظ) · "open" (لا `setAccessLevel`: متصفّحٌ لا يحصر)
// و`setAccessLevel` يُسجَّل بترتيبه بين العمليات — #169ح: لا يُكتب سرٌّ قبل أن يُحصر `local` في الإضافة
function makeArea(initial, mode = "ok") {
  let data = clone(initial || {});
  const log = [];
  return {
    log, dump: () => data,
    sets: () => log.filter(([op]) => op === "set").length,
    api: {
      get(arg) {
        log.push(["get", arg]);
        if (arg === null) return Promise.resolve(clone(data));
        const o = {};
        if (typeof arg === "string") { if (arg in data) o[arg] = clone(data[arg]); return Promise.resolve(o); }
        for (const [k, d] of Object.entries(arg)) o[k] = k in data ? clone(data[k]) : d;
        return Promise.resolve(o);
      },
      set(obj) {
        log.push(["set", Object.keys(obj)]);
        if (mode === "throw") return Promise.reject(new Error("local write refused"));
        if (mode === "ok") Object.assign(data, clone(obj));
        return Promise.resolve();
      },
      remove(k) { log.push(["remove", k]); delete data[k]; return Promise.resolve(); },
      ...(mode === "open" ? {} : { setAccessLevel(o) { log.push(["access", o && o.accessLevel]); return Promise.resolve(); } })
    }
  };
}
const firstOf = (area, op) => area.log.findIndex(([x]) => x === op);

const quiet = { log() {}, warn() {}, error() {} };
function load(sync, local, extra = "") {
  const ctx = { TextEncoder, console: quiet, chrome: { storage: { sync: sync.api, local: local.api } } };
  vm.createContext(ctx);
  vm.runInContext(STORAGE + "\n" + extra, ctx);
  return ctx;
}

const legacySettings = (az) => ({ blockedHosts: [], dub: { source: "azure", engine: "azure", volume: 80,
  azure: { region: "westeurope", voice: "ar-SA-ZariyahNeural", trRegion: "uaenorth", ...az } } });

let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name}`, extra === undefined ? "" : JSON.stringify(extra)); }
};
const azOf = (s) => s.dump().settings?.dub?.azure || {};
const noSecretsIn = (az) => !("key" in az) && !("trKey" in az);

(async () => {
  console.log("\n[1] مفتاحان في sync من نسخةٍ أقدم ⇒ migrateAll ينقلهما إلى local ويحذفهما من sync");
  {
    const sync = makeArea({ settings: legacySettings({ key: KEY, trKey: TRKEY }) }), local = makeArea({});
    const r = await load(sync, local).migrateAll();
    check("الهجرةُ نجحت ويُسمّى جزؤها", r.ok === true && r.azureKeys?.migrated === 1, r);
    check("local فيه المفتاحان", JSON.stringify(local.dump().dubAzKeys) === JSON.stringify({ key: KEY, trKey: TRKEY }), local.dump());
    check("sync بلا key ولا trKey", noSecretsIn(azOf(sync)), azOf(sync));
    check("والمنطقتان والصوت باقية في sync",
      azOf(sync).region === "westeurope" && azOf(sync).trRegion === "uaenorth" && azOf(sync).voice === "ar-SA-ZariyahNeural", azOf(sync));
    check("وبقيّةُ settings.dub لم تُمسّ", sync.dump().settings.dub.volume === 80 && sync.dump().settings.dub.engine === "azure");

    const setsSync = sync.sets(), setsLocal = local.sets();
    const r2 = await load(sync, local).migrateAll();
    check("الثانيةُ صامتة: صفرُ كتابةٍ في القسمين", sync.sets() === setsSync && local.sets() === setsLocal && r2.azureKeys?.migrated === 0,
      { sync: sync.log, local: local.log });
  }

  console.log("\n[2] مستخدمٌ بلا مفتاحٍ في sync ⇒ local لا يُلمس أصلاً");
  {
    for (const [name, init] of [["تخزينٌ فارغ", {}], ["دبلجةٌ بلا مفاتيح", { settings: legacySettings({}) }]]) {
      const sync = makeArea(init), local = makeArea({});
      const r = await load(sync, local).migrateAll();
      // ⛔ ~~صفرُ عمليةٍ على local~~ — #169ح: الهجرةُ تحصر `local` في كلّ تثبيت (`setAccessLevel`)، وهي لا تقرأ بياناً ولا تكتبه ⇒
      // **صفرُ قراءةٍ وكتابةٍ لبيانات local** هو ما يُشترط
      const data = local.log.filter(([op]) => op !== "access");
      check(`${name}: صفرُ قراءةٍ وكتابةٍ لبيانات local`, data.length === 0 && r.azureKeys?.migrated === 0, local.log);
    }
  }

  console.log("\n[3] لكلّ حقل: ما في local يغلب إن لم يكن فارغاً");
  {
    const sync = makeArea({ settings: legacySettings({ key: OTHER, trKey: TRKEY }) });
    const local = makeArea({ dubAzKeys: { key: KEY, trKey: "" } });
    await load(sync, local).migrateAll();
    check("key من local · trKey من sync", JSON.stringify(local.dump().dubAzKeys) === JSON.stringify({ key: KEY, trKey: TRKEY }), local.dump());
    check("وsync نُظّف", noSecretsIn(azOf(sync)), azOf(sync));
  }

  console.log("\n[4] local يرفض الكتابة أو يفقدها ⇒ sync يبقى بمفتاحيه (لا يُفقد مفتاح) والفشلُ يُسمّى");
  {
    for (const mode of ["throw", "lose"]) {
      // ومعه هجرةُ مربّعاتٍ تكتب `settings` قبل جزئنا: لا تحذف المفتاحين بالكائن المشترك (شكل #118)
      const s = legacySettings({ key: KEY, trKey: TRKEY });
      s.zones = { enabled: true, wheel: { map: { "2": { up: ["ACTION:VOLUME:+4"] } } } };
      const sync = makeArea({ settings: s }), local = makeArea({}, mode);
      const r = await load(sync, local).migrateAll();
      check(`${mode}: azureKeys.ok = false وmigrateAll.ok = false`, r.azureKeys?.ok === false && r.ok === false, r.azureKeys);
      check(`${mode}: المفتاحان باقيان في sync`, azOf(sync).key === KEY && azOf(sync).trKey === TRKEY, azOf(sync));
      check(`${mode}: والجزءُ الذي قبله كتب عملَه`, !!sync.dump().settings.zones.wheel.actions);
    }
  }

  console.log("\n[5] ملفُّ النسخة الاحتياطية بلا المفتاحين — ولو بقيا في sync");
  {
    const sync = makeArea({ settings: legacySettings({ key: KEY, trKey: TRKEY }), "sp:x.com": { enabled: true, mappings: [] } });
    const local = makeArea({ dubAzKeys: { key: KEY, trKey: TRKEY } });
    const ctx = load(sync, local, EXPORT + "\nvar __downloads = [], __statuses = [];" +
      "function downloadJSON(name, payload) { __downloads.push(payload); }" +
      "function setBackupStatus(k, m) { __statuses.push([k, m]); }");
    await ctx.exportAllSettings();
    const out = ctx.__downloads[0];
    const text = JSON.stringify(out || {});
    check("صُدِّر ملفٌّ واحد", ctx.__downloads.length === 1);
    check("لا مفتاحَ في نصّ الملفّ كلِّه", !!out && !text.includes(KEY) && !text.includes(TRKEY), out && out.data);
    check("والمنطقةُ والصوتُ وبقيّةُ الحساب فيه",
      out?.data?.settings?.dub?.azure?.region === "westeurope" && !!out?.data?.["sp:x.com"], out && out.data);
    check("وsync نفسُه لم يُمسّ بالتصدير", azOf(sync).key === KEY && sync.sets() === 0);
  }

  console.log("\n[6] البوب-أب: الحفظ يكتب المفتاحين في local وحدَه، والقراءة منه");
  {
    const fields = {
      dubEngine: { value: "azure" }, dubVoice: { value: "", dataset: {} }, dubSource: { value: "azure" },
      dubVolume: { value: "70" }, dubRate: { value: "auto" }, dubWait: { checked: true },
      dubAzKey: { value: KEY }, dubAzRegion: { value: "West Europe" }, dubAzTrKey: { value: TRKEY }, dubAzTrRegion: { value: "uaenorth" }
    };
    const sync = makeArea({ settings: { blockedHosts: [] } }), local = makeArea({});
    const ctx = load(sync, local, POPUP + "\nvar __statuses = [];" +
      "function setStatus(k, m) { __statuses.push([k, m]); }");
    ctx.$ = (id) => fields[id];
    ctx.navigator = { userAgentData: { platform: "macOS" }, userAgent: "" };
    const saved = await ctx.saveDubPrefs(false, true);
    check("الحفظُ نجح", !!saved, ctx.__statuses);
    check("sync بلا مفتاح", noSecretsIn(azOf(sync)) && !JSON.stringify(sync.dump()).includes(KEY), azOf(sync));
    check("والمنطقةُ مُطبَّعةٌ في sync", azOf(sync).region === "westeurope", azOf(sync));
    check("local فيه المفتاحان", local.dump().dubAzKeys?.key === KEY && local.dump().dubAzKeys?.trKey === TRKEY, local.dump());
    check("وما يُرجعه الحفظُ يحمل المفتاحين لمن بعده («احفظ واختبر»)", saved?.azure?.key === KEY && saved?.azure?.trKey === TRKEY, saved);
    const pr = await ctx.dubPrefs();
    check("dubPrefs تقرأ المفتاحين من local", pr.azure.key === KEY && pr.azure.trKey === TRKEY && pr.azure.region === "westeurope", pr.azure);

    // نسخةٌ أقدم تركت مفتاحاً في sync: يُقرأ احتياطاً، وأوّلُ حفظٍ لضابطٍ آخر (لا حقولِ Azure) ينقله
    const sync2 = makeArea({ settings: legacySettings({ key: OTHER, trKey: "" }) }), local2 = makeArea({});
    const ctx2 = load(sync2, local2, POPUP + "\nfunction setStatus() {}");
    ctx2.$ = (id) => fields[id];
    ctx2.navigator = ctx.navigator;
    const pr2 = await ctx2.dubPrefs();
    check("قبل الحفظ: المفتاحُ القديم يُقرأ احتياطاً فلا تنقطع الدبلجة", pr2.azure.key === OTHER, pr2.azure);
    await ctx2.saveDubPrefs(false, false);
    check("بعد حفظِ ضابطٍ آخر: انتقل إلى local وزال من sync",
      local2.dump().dubAzKeys?.key === OTHER && noSecretsIn(azOf(sync2)), { local: local2.dump(), sync: azOf(sync2) });

    // local يرفض ⇒ لا حفظَ ولا حذف، ويُقال السبب
    const sync3 = makeArea({ settings: legacySettings({ key: OTHER }) }), local3 = makeArea({}, "throw");
    const ctx3 = load(sync3, local3, POPUP + "\nvar __statuses = []; function setStatus(k, m) { __statuses.push([k, m]); }");
    ctx3.$ = (id) => fields[id];
    ctx3.navigator = ctx.navigator;
    const saved3 = await ctx3.saveDubPrefs(false, true);
    check("local يرفض ⇒ الحفظُ يُعلن فشله", saved3 === null && ctx3.__statuses.some(([k]) => k === "bad"), ctx3.__statuses);
    check("وsync بمفتاحه القديم كما هو", azOf(sync3).key === OTHER && sync3.sets() === 0, azOf(sync3));
  }

  console.log("\n[7] #169ح — `local` يُحصر في الإضافة قبل أن يُكتب فيه سرّ (سكربتُ المحتوى لا يقرؤه ولا يُبلَّغ بتغيّره)");
  {
    const sync = makeArea({ settings: legacySettings({ key: KEY, trKey: TRKEY }) }), local = makeArea({});
    await load(sync, local).migrateAll();
    const acc = firstOf(local, "access"), set = firstOf(local, "set");
    check("migrateAll يحصر local (TRUSTED_CONTEXTS)", acc >= 0 && local.log[acc][1] === "TRUSTED_CONTEXTS", local.log);
    check("⭐ والحصرُ قبل أوّل كتابةٍ للمفتاحين", acc >= 0 && set > acc, local.log);
    const sync2 = makeArea({ settings: {} }), local2 = makeArea({});
    await load(sync2, local2).migrateAll();
    check("ويُحصر في كلّ تثبيتٍ وتحديث ولو بلا مفتاح (مفتاحٌ حُفظ قبل الحصر يُحصر)", firstOf(local2, "access") >= 0 && local2.sets() === 0, local2.log);
    // متصفّحٌ لا يحصر: لا يُكتب السرّ، ويبقى حيث كان، ويُقال السبب
    const sync3 = makeArea({ settings: legacySettings({ key: KEY, trKey: TRKEY }) }), local3 = makeArea({}, "open");
    const ctx3 = load(sync3, local3);
    const w = await ctx3.writeAzKeys({ key: KEY, trKey: TRKEY });
    check("⛔ بلا حصر ⇐ writeAzKeys يرفض ويُسمّي السبب ولا يكتب", w && w.ok === false && /كروم|حصر/.test(w.message || "") && local3.sets() === 0, { w, log: local3.log });
    const r3 = await ctx3.migrateAll();
    check("⛔ والهجرةُ بلا حصر لا تنقل (azureKeys.ok=false) والمفتاحان في sync كما كانا — لا يُفقد مفتاح",
      r3.azureKeys && r3.azureKeys.ok === false && azOf(sync3).key === KEY && local3.sets() === 0, { r: r3.azureKeys, az: azOf(sync3) });
    // ⭐ مراجعةُ #169ح الثانية: **والحصرُ يُطلب لسرٍّ لا لفراغ** — البوب-أب يكتب المفتاحين مع كلّ حفظٍ للدبلجة، فمتصفّحٌ لا يحصر
    // كان يرفض حفظَ الحجم لمن لا مفتاحَ له ⇒ مفتاحان فارغان يُكتبان، **ومفتاحٌ واحدٌ يكفي لرفضه** (لا يُخفَّف الرفضُ للسرّ)
    const local4 = makeArea({}, "open"), ctx4 = load(makeArea({ settings: {} }), local4);
    const e4 = await ctx4.writeAzKeys({ key: "", trKey: "" });
    check("⭐ بلا حصر ومفتاحان فارغان ⇐ يُكتبان (حفظُ الدبلجة لا يُرفض لمن لا مفتاحَ له)", e4 && e4.ok === true && local4.sets() === 1, { e4, log: local4.log });
    const s4 = local4.sets(), t4 = await ctx4.writeAzKeys({ key: "", trKey: TRKEY });
    check("⛔ وبلا حصر ومفتاحُ المترجم وحدَه ⇐ يُرفض ولا يُكتب", t4 && t4.ok === false && local4.sets() === s4, { t4, log: local4.log });
  }

  console.log(`\n${fail === 0 ? "✅" : "❌"} نجح ${pass} / فشل ${fail}\n`);
  process.exit(fail ? 1 : 0);
})();
