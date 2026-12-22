# Localhost Reader (mesm-tts) privacy policy

_Last updated: 22 December 2026_

Localhost Reader (mesm-tts) has no server and no account. Its developer collects nothing: no analytics, no tracking, no telemetry, and no page content.

## What leaves your browser

**No page text, URLs, or browsing data ever leave your browser.** Article extraction and text-to-speech synthesis run 100% locally in WebAssembly.

The only external network request the extension makes is a one-time download of the voice model weight file (`.pdn`, 0.6–6.9 MB) you select in Settings from Hugging Face (`https://huggingface.co/mesmertech/mesm-tts` / `*.hf.co`). Once downloaded, the file is cached locally in your browser's Cache API and reused offline.

## What's stored on your device

- **Settings (`chrome.storage.sync`)**: your chosen voice, playback speed, and whether localhost auto-read is enabled.
- **Cached voice weights (Cache API)**: the `.pdn` voice files you have downloaded so they don't have to be fetched again.
- **Diagnostic log (`chrome.storage.local`)**: the last 300 local status lines (e.g., offscreen worker lifecycle events) for debugging. It never leaves your device.

## Permissions

- **`activeTab` and `scripting`**: lets the extension read the text of the current tab and display the playback bar when you click the toolbar button.
- **`offscreen`**: runs the WebAssembly text-to-speech worker and plays audio in an offscreen document, which closes automatically when idle.
- **`storage` and `unlimitedStorage`**: saves your settings and caches downloaded voice model files locally.
- **`localhost` / `127.0.0.1` content script**: enables the optional "Read localhost pages aloud as soon as they load" toggle (off by default).
- **`huggingface.co` and `*.hf.co` host permissions**: used solely to fetch the static `.pdn` voice weight files from `mesmertech/mesm-tts` (Hugging Face redirects file downloads to `*.hf.co` CDN hosts).

This extension does not sell, share, or transfer user data, and does not use data for advertising or any purpose outside reading web pages aloud locally.

## Contact

Questions or issues: <https://github.com/tejush1998/localhost-reader-mesm/issues>.
