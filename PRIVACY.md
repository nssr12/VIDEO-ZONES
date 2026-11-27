# VIDEO ZONES — Privacy Policy

**Effective date:** 2026-11-27

## In one paragraph

VIDEO ZONES has no servers. The developer does not collect, receive, store, sell or share any data about you. There is no analytics, no telemetry and no remote code: every script the extension runs ships inside the package. The extension sends something over the network only when you use the optional **Arabic dubbing** feature, and then only to the services listed below.

## Where your settings are stored

- **Settings** (zone actions, key and mouse remaps, per-site rules, blocked sites, subtitle style, player options): `chrome.storage.sync`, in your browser. If Chrome Sync is turned on in your browser, Chrome copies them to your Google account so they follow you to your other computers. That copying is done by Chrome under Google's terms; the developer has no access to it.
- **Azure keys** (only if you enter them for the dubbing feature): `chrome.storage.local`, on this device only. They are **not** synced to your Google account and are **not** included in the backup file. A key saved by an earlier version in synced storage is moved to local storage automatically and deleted from synced storage.
- **Backup file:** created only when you click *Export* on the settings page, and saved where your browser saves downloads. It holds your settings without the Azure keys.

## What the extension does on the pages you visit

To control videos on any website, its content script runs on every page and frame. It reads mouse, wheel and keyboard events over videos, draws its own overlay, applies subtitle styles and, when you use it, routes the video's sound through the volume booster. All of this happens inside your browser. Nothing it reads is stored or sent anywhere.

## The optional Arabic dubbing feature (works on YouTube)

Dubbing starts only when you press **Dub** in the extension's popup on a YouTube video page. Depending on the options you choose:

| Your choice | What is sent, and to whom |
|---|---|
| Source: **YouTube's Arabic captions** (default) | The extension sends no request of its own. It asks the YouTube player to show its Arabic auto-translated captions; the player downloads them from YouTube, as it does when you pick them yourself, and the extension reads them. |
| Source: **Chrome's translator** or **Azure translator** | The extension asks the YouTube player to load the video's captions, then makes **one request per video** of its own to **youtube.com**: the same caption request the player just made, with the same parameters, asking for the text format. It goes to YouTube with your YouTube cookies, exactly as the player's own request does. |
| Source: **Chrome's translator** (also the fallback when the Azure translator refuses) | The translation runs on your device. Chrome may download its translation model from Google the first time; that download is made by Chrome. |
| Source: **Azure translator** (your own Azure key) | The video's English caption text, and your translator key, to **Microsoft Translator** (`api.cognitive.microsofttranslator.com`). |
| Voice: **Azure voices** (your own Azure key) | Each Arabic sentence to be spoken, and your speech key, to **Microsoft Azure Speech** (`<your region>.tts.speech.microsoft.com`). |
| Voice: **device voices** | Speech is produced by your operating system. If you pick a voice that is not on your device (the popup marks these "(عبر الشبكة)", for example Chrome's Google voices), **Chrome itself** sends the text to Google to produce the audio. |
| Azure voice list · button **Save and test** | Your speech key goes to Azure Speech to list its Arabic voices (when the popup shows the Azure voices, and when you test). The test also sends the word "Hello" and your translator key to Microsoft Translator. |

The Azure requests are made by the extension's own background service worker, not by the YouTube page. The extension's script inside web pages never holds your keys and cannot read the storage where they are kept: only the extension's own pages and its background service worker can. Your Azure keys are sent only as a request header to those two Microsoft hosts, and never anywhere else. They are never shown in the extension's status lines and never logged. Microsoft processes what it receives under your own Azure subscription and Microsoft's terms.

While capturing captions, the extension briefly changes YouTube's own caption-language preference in that page's storage, then writes the previous values back. Those values never leave the page.

## Permissions

- **storage**: saves the settings and keys described above.
- **scripting**: injects the extension's own packaged scripts into the current tab when you ask it to. This happens when you activate it on a tab opened before installation, when it finds which frame holds the video for the volume booster, and when you press Dub.
- **Access to all sites**: video control works on any website that has a video, not only one site.

## Contact

Questions or concerns: open an issue at <https://github.com/nssr12/VIDEO-ZONES/issues>.

---

<div dir="rtl">

# VIDEO ZONES — سياسة الخصوصية

**تاريخ السريان:** 2026-11-27

## في فقرة

ليس لـVIDEO ZONES خوادم، ولا يجمع المطوّر أيّ بياناتٍ عنك ولا يستقبلها ولا يخزّنها ولا يبيعها ولا يشاركها. لا تحليلات، ولا قياس استخدام، ولا كود من بُعد: كلُّ سكربتٍ تشغّله الإضافة موجودٌ داخل حزمتها. ولا ترسل الإضافة شيئاً عبر الشبكة إلا حين تستعمل ميزة **الدبلجة العربية** الاختيارية، وإلى الجهات المذكورة أدناه وحدها.

## أين تُحفظ إعداداتك

- **الإعدادات** (أوامر المربّعات، وتحويل المفاتيح والفأرة، وقواعد المواقع، والمواقع المحظورة، وشكل الترجمة، وخيارات المشغّل): في `chrome.storage.sync` داخل متصفّحك. وإن كانت مزامنة كروم مفعّلةً عندك نسخها كروم إلى حسابك في Google لتصل إلى أجهزتك الأخرى. وهذا النسخ يقوم به كروم بشروط Google، ولا يصل إليه المطوّر.
- **مفتاحا Azure** (إن أدخلتهما لميزة الدبلجة فقط): في `chrome.storage.local` على هذا الجهاز وحده. **لا** يتزامنان مع حسابك في Google، و**لا** يدخلان ملف النسخة الاحتياطية. والمفتاح الذي حفظته نسخةٌ أقدم في التخزين المتزامن يُنقل تلقائياً إلى التخزين المحلي ويُحذف من المتزامن.
- **ملف النسخة الاحتياطية:** لا يُنشأ إلا حين تضغط «تصدير» في صفحة الإعدادات، ويُحفظ حيث يحفظ متصفّحك التنزيلات. وفيه إعداداتك بلا مفتاحَي Azure.

## ما تفعله الإضافة في الصفحات التي تزورها

لتتحكّم في الفيديو على أيّ موقع، يعمل سكربتها في كلّ صفحةٍ وإطار. فهو يقرأ حركة الفأرة والعجلة ولوحة المفاتيح فوق الفيديو، ويرسم طبقته فوقه، ويطبّق شكل الترجمة، ويمرّر صوت الفيديو عبر معزّز الصوت حين تستعمله. وكلُّ ذلك داخل متصفّحك، ولا يُخزَّن شيءٌ ممّا يقرؤه ولا يُرسل إلى أيّ جهة.

## ميزة الدبلجة العربية الاختيارية (تعمل على YouTube)

لا تبدأ الدبلجة إلا حين تضغط **«دبلِج»** في نافذة الإضافة على صفحة فيديو في YouTube. وما يُرسل يتبع اختياراتك:

| اختيارك | ما يُرسل، وإلى من |
|---|---|
| المصدر: **ترجمة YouTube العربية** (الافتراضي) | لا ترسل الإضافة طلباً من عندها. تطلب من مشغّل YouTube أن يعرض ترجمته العربية التلقائية، فينزّلها المشغّل من YouTube كما ينزّلها حين تختارها بنفسك، وتقرؤها الإضافة. |
| المصدر: **مترجم كروم** أو **مترجم Azure** | تطلب الإضافة من مشغّل YouTube أن يحمّل ترجمة الفيديو، ثمّ ترسل من عندها **طلباً واحداً لكلّ فيديو** إلى **youtube.com**: هو طلب الترجمة نفسه الذي أرسله المشغّل للتوّ، بالمعاملات نفسها، مع طلب صيغة النص. ويذهب إلى YouTube بكوكيز حسابك فيه، تماماً كما يذهب طلب المشغّل. |
| المصدر: **مترجم كروم** (وهو البديل أيضاً حين يرفض مترجم Azure) | الترجمة تجري على جهازك. وقد ينزّل كروم نموذج الترجمة من Google أوّل مرّة، وهذا التنزيل يقوم به كروم. |
| المصدر: **مترجم Azure** (بمفتاحك) | نصّ الترجمة الإنجليزية للفيديو، ومفتاح المترجم، إلى **Microsoft Translator** (`api.cognitive.microsofttranslator.com`). |
| الصوت: **أصوات Azure** (بمفتاحك) | كلّ جملةٍ عربية ستُنطق، ومفتاح الكلام، إلى **Microsoft Azure Speech** (`<منطقتك>.tts.speech.microsoft.com`). |
| الصوت: **أصوات الجهاز** | ينطقها نظام تشغيلك. وإن اخترت صوتاً ليس على جهازك (تكتب النافذة بجانبه «(عبر الشبكة)»، مثل أصوات Google في كروم) فـ**كروم نفسه** يرسل النصّ إلى Google ليصنع الصوت. |
| قائمة أصوات Azure · زرّ **«احفظ واختبر»** | يذهب مفتاح الكلام إلى Azure Speech ليعرض أصواته العربية (حين تعرض النافذة أصوات Azure، وحين تختبر). ويرسل الاختبار أيضاً كلمة «Hello» ومفتاح المترجم إلى Microsoft Translator. |

وطلبات Azure يرسلها عامل الخدمة الخاصّ بالإضافة في الخلفية، لا صفحةُ YouTube. وسكربت الإضافة داخل صفحات المواقع لا يحمل مفتاحيك ولا يستطيع قراءة المخزن الذي يُحفظان فيه: لا يقرؤه إلا صفحاتُ الإضافة نفسِها وعاملُ خدمتها. ولا يُرسل مفتاحا Azure إلا ترويسةً في طلبٍ إلى مضيفَي Microsoft هذين، ولا يُرسلان إلى أيّ مكانٍ آخر. ولا يظهران في أسطر الحالة ولا يُسجَّلان. وتعالج Microsoft ما يصلها باشتراكك أنت في Azure وبشروطها.

وأثناء التقاط الترجمة تغيّر الإضافة لحظةً تفضيلَ لغة الترجمة الذي يحفظه YouTube في تخزين تلك الصفحة، ثمّ تعيد القيم السابقة كما كانت. ولا تخرج هذه القيم من الصفحة.

## الصلاحيات

- **storage**: تحفظ الإعدادات والمفاتيح الموصوفة أعلاه.
- **scripting**: تحقن سكربتات الإضافة المحزومة معها في التبويب الحالي حين تطلب ذلك. ويقع هذا حين تفعّلها في تبويبٍ فُتح قبل التثبيت، وحين تبحث عن الإطار الذي فيه الفيديو لمعزّز الصوت، وحين تضغط «دبلِج».
- **الوصول إلى كلّ المواقع**: التحكّم في الفيديو يعمل على أيّ موقعٍ فيه فيديو، لا على موقعٍ واحد.

## التواصل

للأسئلة والملاحظات: افتح بلاغاً في <https://github.com/nssr12/VIDEO-ZONES/issues>.

</div>
