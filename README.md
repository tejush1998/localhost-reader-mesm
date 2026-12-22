# Aloud — Super-Light Local Web Page Reader

A Chrome / Brave extension that reads web pages aloud with surprisingly natural, clear neural voices—running natively inside your browser via [mesm-tts](https://huggingface.co/mesmertech/mesm-tts) WebAssembly.

It sounds miles better than built-in robotic browser voices while staying tiny and fast: 0.6–6.9 MB voice models (distilled from Kokoro-82M and Phonon), ~10 MB RAM, zero servers, zero API keys, and zero network calls while reading.

## How it compares

| Approach | Voice quality | Works offline | Model / runtime size | RAM usage | Account / API key |
|---|---|---|---|---|---|
| **Aloud (`mesm-tts` WASM)** | Natural neural (Kokoro-82M / Phonon distilled) | Yes (after 1-time weight cache) | **0.6–1.9 MB** Heart (smaller than a phone photo; 50×–150× smaller than ONNX) + ~40 KB WASM | **~10 MB** (<1 browser tab; 0 MB idle) | None |
| Built-in browser TTS (`speechSynthesis`) | Robotic / OS-dependent | Yes | Built-in | Low | None |
| Cloud TTS extensions | Natural neural | No (uploads every page) | Server-side | Low | Usually required / paid |
| Heavy local ONNX / WebGPU TTS | Natural neural | Yes | 80–300+ MB | Hundreds of MB | None |

## Features

- **One-click reading on any page:** Click the toolbar icon to start reading the current page, or click again to play/pause.
- **Clean article extraction:** Uses [Defuddle](https://github.com/kepano/defuddle) locally to strip navigation and clutter, replaces long code blocks with *"There's a code example here."*, and drops footnote superscripts.
- **Spoken-text cleanup:** Offline rule-based pass formats URLs, years, currency, abbreviations, ranges, snake_case/camelCase identifiers, and common acronyms (`AI`, `GPU`, `API`, etc.) so they sound natural instead of garbled.
- **Floating player bar:** Pill-shaped Shadow DOM seek bar with buffered-audio progress, ±10 s skip buttons, playback speed (`0.8x`–`2x`), and `←` / `→` keyboard shortcuts (±5 s).
- **Tiny footprint, zero idle RAM:** Runs synthesis in a Web Worker inside an MV3 offscreen document and automatically closes the offscreen document after idle time to free memory.
- **Optional localhost auto-read:** Can automatically start reading `localhost` / `127.0.0.1` pages on load (off by default, toggleable in Settings).

## Voices

| Voice ID | Description | Engine | Download |
|---|---|---|---|
| `heart_v2g` | Heart — Best quality (female, US, default) | pdn-v3 (Heart) | 1.9 MB |
| `heart_v3` | Heart — Balanced (female, US) | pdn-v3 (Heart) | 0.9 MB |
| `heart_v4` | Heart — Fastest / tiniest (female, US) | pdn-v3 (Heart) | 0.6 MB |
| `wren` | Wren — Built-in (female, US) | pv (Phonon) | 5.8 MB |
| `everly` | Everly — Soft (female, US) | pv (Phonon) | 5.8 MB |
| `hadley` | Hadley — Calm (female, US) | pv (Phonon) | 5.8 MB |
| `bryony` | Bryony — Warm (female, UK) | pv (Phonon) | 5.8 MB |
| `maeve` | Maeve — Bright (female, UK) | pv (Phonon) | 5.8 MB |
| `miles` | Miles — Resonant (male, US) | pv (Phonon) | 5.8 MB |
| `trevor` | Trevor — Lively (male, US) | pv (Phonon) | 5.8 MB |
| `edwin` | Edwin — Crisp (male, UK) | pv (Phonon) | 6.9 MB |
| `hugh` | Hugh — Gentle (male, UK) | pv (Phonon) | 5.8 MB |

## Build and load unpacked

```bash
npm install
npm run build
```

Then open `chrome://extensions` (or `brave://extensions`), turn on **Developer mode**, click **Load unpacked**, and pick the `dist/` folder.

## Privacy

Everything runs locally in your browser. Page content is never uploaded anywhere. The only external network request is a one-time download of the selected `.pdn` voice weights from Hugging Face. See [PRIVACY.md](PRIVACY.md).

## Credits and licenses

- Extension code: MIT ([LICENSE](LICENSE))
- Bundled `mesm-tts` WebAssembly engine, PLX2 lexicon, and tokenizer (`vendor/mesm/`): Apache-2.0 (see [vendor/mesm/v3/LICENSES.md](vendor/mesm/v3/LICENSES.md))
- Article extraction: [Defuddle](https://github.com/kepano/defuddle)
