# Chrome Web Store listing

Paste these into the Chrome Web Store Developer Dashboard. Upload `store/localhost-reader-mesm-0.1.0.zip` as the package.

## Store listing tab

**Name** (from `manifest.json`):
`Localhost Reader (mesm-tts)`

**Summary** (from `manifest.json`, 122/132 chars):
`Reads web pages aloud using mesm-tts WebAssembly voices entirely in your browser. Tiny footprint, no server, no account.`

**Category**: Accessibility (or Productivity → Tools)

**Language**: English

**Description**:

```
Listen to any web page aloud — completely offline in your browser, with no server, no API key, and no account.

Localhost Reader (mesm-tts) extracts clean article text locally and synthesizes natural speech right on your machine using mesm-tts WebAssembly voices. Voice models are only 0.6 to 6.9 MB, downloaded once from Hugging Face and cached in your browser.

HOW IT WORKS
• Click the toolbar icon on any web page to start listening; click again to play or pause.
• A floating player bar appears at the bottom of the page with a seek slider, buffered progress indicator, and ±10 s skip buttons.
• Use the ← and → arrow keys while the bar is open to skip back or forward 5 seconds.
• Optional toggle in Settings to automatically read localhost / 127.0.0.1 pages as soon as they load (off by default).

BUILT FOR REAL ARTICLES
• Cleans up pages locally with Defuddle to skip navigation menus, sidebars, and clutter.
• Replaces long code blocks with "There's a code example here." instead of reading raw syntax.
• Strips footnote markers and formats URLs, years, currency, abbreviations, and common tech acronyms (AI, GPU, API, etc.) so they sound natural.

12 TINY IN-BROWSER VOICES
• Heart v3 models (US female, distilled from Kokoro-82M): 0.6–1.9 MB, fast and lightweight (~10 MB RAM).
• Phonon voices (US & UK, male and female — Wren, Everly, Hadley, Bryony, Maeve, Miles, Trevor, Edwin, Hugh): 5.8–6.9 MB each.
• Adjustable playback speed from 0.8x to 2x.

PRIVATE & LIGHTWEIGHT BY DESIGN
• No backend server, no account, no analytics, no tracking.
• Page text never leaves your browser — all extraction and speech synthesis run locally in WebAssembly.
• Automatically closes its background audio worker after idle time so it uses zero RAM when you aren't listening.
• Open source (MIT, with Apache-2.0 mesm-tts engine): https://github.com/tejush1998/localhost-reader-mesm
```

**Graphics**:
- Store icon (128×128): `static/icons/icon128.png` (ready)
- Screenshots (1280×800 or 640×400, at least 1 required): capture 1–2 screenshots of the floating player bar over an article and the Settings page (`options.html`)
- Small promo tile (440×280, optional)
- Marquee promo tile (1400×560, optional)

**Official URL / Homepage**: `https://github.com/tejush1998/localhost-reader-mesm`
**Support URL**: `https://github.com/tejush1998/localhost-reader-mesm/issues`

## Privacy practices tab

**Single purpose**:

```
Reads web pages aloud entirely inside the user's browser using local WebAssembly text-to-speech voices (mesm-tts), with a floating playback bar and optional auto-read for localhost pages.
```

**Permission justifications**:

- **activeTab**:
  `Used when the user clicks the toolbar icon so the extension can read the current tab's visible article text and display the floating playback bar without requesting broad host permissions for every website.`

- **scripting**:
  `Used when the user clicks the toolbar icon on a non-localhost page to inject the content script (content.js) that extracts clean article text locally and renders the floating playback bar.`

- **offscreen**:
  `Creates an offscreen document (with the WORKERS reason) to run the WebAssembly text-to-speech engine in a Web Worker and play synthesized audio via Web Audio API, since MV3 service workers cannot play audio or hold long-lived WASM workers. The offscreen document closes itself when idle.`

- **storage**:
  `Saves user preferences (selected voice, playback speed, and localhost auto-read toggle) in chrome.storage.sync, and stores a rolling 300-line local debug log in chrome.storage.local.`

- **unlimitedStorage**:
  `Ensures the browser does not prematurely evict cached neural voice model files (0.6–6.9 MB each, stored in the Cache API) if the user tries multiple voices.`

- **Host permission use** (`https://huggingface.co/*`, `https://*.hf.co/*`, and `localhost` content script):
  `huggingface.co and *.hf.co are used solely to perform a one-time download of static binary voice model weight files (.pdn) from mesmertech/mesm-tts (Hugging Face redirects model downloads to *.hf.co CDN hosts). No user or page data is sent. The localhost / 127.0.0.1 content script match enables the optional "Read localhost pages aloud as soon as they load" feature (disabled by default).`

- **Are you using remote code?**:
  **No, I am not using remote code.**
  *(Justification if asked: All JavaScript and WebAssembly binaries — pdn.wasm, pdn_r.wasm, plx2_nn.wasm — are bundled directly inside the extension package. The extension only downloads static binary neural network weight tensors (.pdn data files) from Hugging Face.)*

**Data usage**:
- Leave **all** data collection checkboxes **unticked** (no user data or website content is collected or transmitted off-device).
- Tick all three certifications:
  - I do not sell or transfer user data to third parties, outside of the approved use cases
  - I do not use or transfer user data for purposes that are unrelated to my item's single purpose
  - I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL**:
`https://github.com/tejush1998/localhost-reader-mesm/blob/main/PRIVACY.md`

## Distribution tab

- **Visibility**: Public
- **Regions**: All regions

## Search keywords this listing targets

read aloud, text to speech, tts, offline tts, local tts, webassembly tts, wasm tts, mesm-tts, kokoro, article reader, webpage reader, listen to articles, browser reader, private text to speech, localhost reader, screen reader, voice reader, no api key tts
