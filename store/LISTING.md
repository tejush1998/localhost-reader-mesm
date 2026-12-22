# Chrome Web Store listing

Paste these into the Chrome Web Store Developer Dashboard. Upload `store/aloud-0.1.0.zip` as the package.

## Store listing tab

**Name** (from `manifest.json`):
`Aloud: Tiny Local Web Page Reader`

**Summary** (from `manifest.json`, 124/132 chars):
`Natural, clear offline read-aloud right in your browser. Tiny local WebAssembly voices—fast, zero servers, no network calls.`

**Category**: Accessibility *(or Productivity → Tools)*

**Language**: English

**Description**:

```
Listen to any web page aloud with natural, clear neural voices—running completely locally in your browser, with zero servers and zero network calls while reading.

Most offline browser readers sound robotic, and most good-sounding ones send your pages to a paid cloud API. Aloud gives you genuinely pleasant, expressive neural speech (powered by mesm-tts models distilled from Kokoro-82M and Phonon) right inside your browser tab via WebAssembly. Once a tiny voice model (0.6–6.9 MB) is cached once in your browser, everything runs 100% offline.

WHY ALOUD
• Surprisingly natural voice quality: crisp, expressive neural voices with smooth phrasing and natural pauses—not robotic system speech.
• Runs natively in your browser: powered by a tiny ~40 KB WebAssembly SIMD engine that works across Chrome, Brave, Edge, and other Chromium browsers with zero setup.
• Tiny, fast & lightweight: Heart voices are just 0.6 to 1.9 MB (smaller than a single phone photo—50× to 150× smaller than typical 80–300 MB local AI models), use ~10 MB of RAM (less than a single browser tab), and synthesize hundreds of times faster than real time on a single CPU core with no GPU needed.
• Zero network calls while reading: your pages never leave your machine. No server, no API key, no subscription, no telemetry.
• Zero idle RAM: automatically shuts down its background audio worker when you stop listening.

HOW IT COMPARES
• vs. Built-in browser voices: Both work offline, but built-in OS voices sound flat and robotic. Aloud runs neural voices distilled from Kokoro-82M and Phonon that actually sound pleasant for long articles.
• vs. Cloud read-aloud extensions: Cloud readers sound good, but they upload every page you open to a server and usually lock good voices behind accounts, subscriptions, or API keys. Aloud is free, open source, and makes zero network calls while reading.
• vs. Heavy local AI extensions: Full in-browser ONNX/WebGPU TTS models often require 80–300+ MB downloads and hundreds of megabytes of RAM. Aloud's ~40 KB WebAssembly engine (smaller than most website logos) and 0.6–1.9 MB Heart voices (~10 MB RAM, 0 MB idle) are roughly 50×–150× smaller and generate minutes of audio in seconds on a single CPU core—even on an 8 GB laptop with no GPU.

HOW IT WORKS
• Click the Aloud toolbar icon on any web page to start listening; click again to play or pause.
• A clean floating player bar appears at the bottom of the page with a seek slider, buffered progress bar, and ±10 s skip buttons.
• Press ← and → arrow keys while the bar is open to skip back or forward 5 seconds.
• Optional toggle in Settings to automatically read localhost / 127.0.0.1 pages as soon as they load (off by default).

BUILT FOR REAL ARTICLES
• Extracts clean article text locally with Defuddle to skip navbars, sidebars, and clutter.
• Replaces long code blocks with "There's a code example here." instead of reading raw syntax.
• Strips footnote markers and formats URLs, years, currency, abbreviations, and tech acronyms (AI, GPU, API, etc.) so they sound natural.

12 TINY IN-BROWSER VOICES
• Heart v3 models (US female, distilled from Kokoro-82M): 0.6–1.9 MB, fastest and lightest (~10 MB RAM).
• Phonon voices (US & UK, male and female — Wren, Everly, Hadley, Bryony, Maeve, Miles, Trevor, Edwin, Hugh): 5.8–6.9 MB each.
• Adjustable playback speed from 0.8x to 2x.

One-time voice download: selecting a voice downloads its static weight file once from Hugging Face and caches it locally in your browser. After that, zero network calls.

Open source (MIT, with Apache-2.0 mesm-tts engine): https://github.com/tejush1998/localhost-reader-mesm
```

**Graphics**:
- Store icon (128×128): `static/icons/icon128.png`
- Screenshots (1280×800): `store/screenshot-1-player.png`, `store/screenshot-2-settings.png`
- Small promo tile (440×280): `store/promo-small-440x280.png`

**Official URL / Homepage**: `https://github.com/tejush1998/localhost-reader-mesm`
**Support URL**: `https://github.com/tejush1998/localhost-reader-mesm/issues`

## Privacy practices tab

**Single purpose**:

```
Reads web pages aloud locally inside the user's browser using tiny WebAssembly text-to-speech voices (mesm-tts), with a floating playback bar and optional auto-read for localhost pages.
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
  `huggingface.co and *.hf.co are used solely to perform a one-time download of static binary voice model weight files (.pdn) from mesmertech/mesm-tts (Hugging Face redirects model downloads to *.hf.co CDN hosts). No user or page data is sent, and no network calls happen while reading. The localhost / 127.0.0.1 content script match enables the optional "Read localhost pages aloud as soon as they load" feature (disabled by default).`

- **Are you using remote code?**:
  **No, I am not using remote code.**
  *(All JavaScript and WebAssembly binaries — pdn.wasm, pdn_r.wasm, plx2_nn.wasm — are bundled directly inside the extension package. The extension only downloads static binary neural network weight tensors (.pdn data files) from Hugging Face.)*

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

read aloud, offline read aloud, local text to speech, offline tts, webassembly tts, wasm tts, tiny tts, fast tts, private text to speech, article reader, webpage reader, listen to articles, browser reader, mesm-tts, kokoro, no api key tts, no server tts
