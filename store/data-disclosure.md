# Data disclosure — answers for the Chrome Web Store "Privacy practices" tab

Same facts as [PRIVACY.md](../PRIVACY.md). Every answer below comes from the shipped code (`fetch` calls in `content.js`, `popup.js` and `yt_dub_main.js`), and `tools/test-network-inventory.js` fails if a new network call appears that this page does not describe.

⚠️ The data-type names below are this file's wording. Match each one to the closest checkbox when filling the form, and re-check the labels in the dashboard itself: the official pages read for this did not list the form's exact labels.

## Single purpose

See [single-purpose.md](single-purpose.md).

## Permission justifications

See [permissions.md](permissions.md).

## Are you using remote code?

**No.** All JavaScript is in the package. The extension never uses `eval`, `new Function` or a `<script>` from another origin. Its network requests download data only: caption text, translations and audio clips. They never download code.

## What user data do you collect?

The developer has no server and receives nothing. The form asks what the extension *handles or transmits*, so the honest answers are:

| Data type | Ticked? | Why |
|---|---|---|
| Website content | **Yes** | Only with the optional dubbing, when the user turns it on. (1) The caption text of the YouTube video. It goes to Microsoft Translator (`api.cognitive.microsofttranslator.com`) when the user picks the Azure translator with their own key. Arabic sentences go to Microsoft Azure Speech (`<region>.tts.speech.microsoft.com`) when the user picks Azure voices. (2) One caption request per video to youtube.com, the same one the YouTube player makes, when the user picks a translating source. |
| Authentication information | **Yes** | Only if the user enters Azure keys. They are kept in `chrome.storage.local` on the device (restricted to the extension's own pages and service worker; content scripts cannot read it), read there by the extension's background service worker, and sent only as a request header to the two Microsoft hosts they belong to (`api.cognitive.microsofttranslator.com` and `<region>.tts.speech.microsoft.com`), to authenticate the user's own requests. They are never synced, never put in the backup file and never logged. |
| Personally identifiable information | No | Not read, stored or sent. |
| Health information | No | — |
| Financial and payment information | No | — |
| Personal communications | No | — |
| Location | No | — |
| Web history | No | Hosts are compared locally against the user's blocked-site list and rules. Nothing about visited pages is stored or sent. |
| User activity | No | Mouse, wheel and key events over a video are handled in the page and never recorded or sent. |

## Certifications (tick all three)

- **I do not sell or transfer user data to third parties, outside of the approved use cases.** True. Data goes to Microsoft only at the user's request, with the user's own key, to provide the feature the user asked for.
- **I do not use or transfer user data for purposes that are unrelated to my item's single purpose.** True. Caption text is sent only to translate and speak the video the user is watching.
- **I do not use or transfer user data to determine creditworthiness or for lending purposes.** True.

## Privacy policy URL

The public URL of `PRIVACY.md` on GitHub:
<https://github.com/nssr12/VIDEO-ZONES/blob/main/PRIVACY.md>. It works once this branch is merged into `main`.
