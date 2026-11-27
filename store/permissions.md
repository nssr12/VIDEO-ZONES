# Permission justifications — Chrome Web Store, "Privacy practices" tab

One entry per permission left in `manifest.json`. Paste the text under each heading into the matching field.
`tabs` and `activeTab` were removed (#169ب · #169ج): the code does not need them.

## storage

Saves the user's own settings in `chrome.storage.sync` (zone actions, key and mouse remaps, per-site rules, blocked sites, subtitle style). If the user enters Azure keys for the optional dubbing feature, they are saved in `chrome.storage.local` on this device only.

## scripting

Injects the extension's own packaged scripts into the active tab, only when the user asks. This covers turning it on in a tab opened before install, finding the frame that holds the video for the volume booster, and starting the dubbing feature. No remote code is ever injected.

## Host permission: `<all_urls>`

The extension controls HTML5 video on any website that has one, not only YouTube. Its content script must run on every site and in embedded player frames. There it reads wheel, click and key events over the video, draws the 3×3 zone overlay, styles subtitles and boosts volume. Nothing it reads is sent anywhere, and the user can block any site from the popup.
