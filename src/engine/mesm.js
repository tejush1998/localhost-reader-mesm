// mesm-tts runner: text -> plx2 phonemes -> pdn WebAssembly -> 24 kHz Float32Array.
// Supports both pdn-v3 (Heart v2g_v3/v3/v4) and pv (Phonon voices) using the shared
// compact lossless US-English PLX2 phonemizer (no onnxruntime-web, no eSpeak NG).

import { createEngine as createV3Engine, relaxedSimdSupported } from "../../vendor/mesm/v3/engine/pdn.mjs";
import { createEngine as createPvEngine } from "../../vendor/mesm/pv/engine/pdn.mjs";
import { parsePlx2 } from "../../vendor/mesm/v3/frontend/plx2.mjs";
import { loadTokenizer, tokenize } from "../../vendor/mesm/v3/frontend/tokenizer.mjs";
import { setEspeak } from "../../vendor/mesm/v3/frontend/espeak_chain.mjs";
import { useFullLexicon, g2p } from "../../vendor/mesm/v3/frontend/misaki_lite.mjs";
import { normJoin, joinParts } from "../../vendor/mesm/pv/flow.mjs";
import { findVoice } from "./voices.js";

export const SAMPLE_RATE = 24000;
const MAX_PHONEME_IDS = 500;
const HF_REPO_BASE = "https://huggingface.co/mesmertech/mesm-tts/resolve/main";
const CACHE_NAME = "mesm-tts-v1";
const PAUSE_MARKER = /\[(\d+(?:\.\d+)?)s\]/;
const EMPTY_LEXICON = {
  get: () => undefined,
  has: () => false,
  raw: () => undefined,
};

const ABBREVIATION_END =
  /(?:^|[\s"“(])(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|Prof|Rev|Gen|Gov|Sen|Rep|Capt|Lt|Col|Sgt|Adm|Mt|Ft|No|Nos|vs|etc|Inc|Ltd|Co|Corp|Bros|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|[A-Z]|(?:[A-Za-z]\.)+[A-Za-z])\.$/;

let frontendReadyPromise = null;

function assetUrl(relativePath) {
  return new URL(relativePath, self.location.href).href;
}

async function fetchBytes(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url} (HTTP ${response.status})`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

async function cachedFetchBytes(url, onProgress) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(url);
  if (cached) {
    return new Uint8Array(await cached.arrayBuffer());
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Download failed (${response.status}): ${url}`);
  }

  const totalBytes = Number(response.headers.get("content-length")) || 0;
  const reader = response.body.getReader();
  const chunks = [];
  let receivedBytes = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    receivedBytes += value.length;
    onProgress?.(receivedBytes, totalBytes);
  }

  const blob = new Blob(chunks);
  await cache.put(
    url,
    new Response(blob, { headers: { "content-type": "application/octet-stream" } }),
  );
  return new Uint8Array(await blob.arrayBuffer());
}

async function ensureFrontend() {
  if (!frontendReadyPromise) {
    frontendReadyPromise = (async () => {
      // PLX2 includes a built-in neural OOV G2P, so eSpeak is not required.
      setEspeak(async () => ({ phonemize: async (text) => text }));

      const [lexiconBytes, g2pWasmBytes, tokenizerResponse] = await Promise.all([
        fetchBytes(assetUrl("./mesm/v3/frontend/us.plx2")),
        fetchBytes(assetUrl("./mesm/v3/frontend/plx2_nn.wasm")).catch(() => null),
        fetch(assetUrl("./mesm/v3/frontend/tokenizer.json")),
      ]);

      if (!tokenizerResponse.ok) {
        throw new Error(`Failed to load tokenizer.json (HTTP ${tokenizerResponse.status})`);
      }

      loadTokenizer(await tokenizerResponse.json());
      const lexicon = parsePlx2(lexiconBytes, { wasmBytes: g2pWasmBytes });
      useFullLexicon(lexicon, EMPTY_LEXICON);
    })().catch((err) => {
      frontendReadyPromise = null;
      throw err;
    });
  }
  return frontendReadyPromise;
}

function splitSentences(text) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const sentences = [];
  const rawParts = normalized.split(/(?<=[.!?…]["”’')\]]*)\s+(?=[A-Z"“(\d])/);
  for (const part of rawParts) {
    if (sentences.length && ABBREVIATION_END.test(sentences[sentences.length - 1])) {
      sentences[sentences.length - 1] += ` ${part}`;
    } else {
      sentences.push(part);
    }
  }
  return sentences.map((sentence) => sentence.trim()).filter(Boolean);
}

function splitPhonemes(phonemeString, maxLength = MAX_PHONEME_IDS) {
  const pieces = [];
  let remaining = phonemeString;

  while ([...remaining].length > maxLength) {
    const head = [...remaining].slice(0, maxLength).join("");
    let cutIndex = Math.max(
      ...[", ", "; ", ": ", "— ", "… "].map((delimiter) => head.lastIndexOf(delimiter)),
    );
    cutIndex = cutIndex > maxLength / 3 ? cutIndex + 1 : head.lastIndexOf(" ");
    if (cutIndex <= 0) {
      cutIndex = head.length;
    }
    pieces.push(remaining.slice(0, cutIndex).trim());
    remaining = remaining.slice(cutIndex).trim();
  }

  if (remaining) {
    pieces.push(remaining);
  }
  return pieces;
}

function applyGainAndSoftKnee(samples, gainLinear) {
  if (gainLinear === 1) return samples;
  for (let i = 0; i < samples.length; i++) {
    const scaled = samples[i] * gainLinear;
    const magnitude = Math.abs(scaled);
    samples[i] =
      magnitude <= 0.9
        ? scaled
        : Math.sign(scaled) * (0.9 + 0.1 * Math.tanh((magnitude - 0.9) / 0.1));
  }
  return samples;
}

function concatWaveforms(parts) {
  const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
  const combined = new Float32Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    combined.set(part, offset);
    offset += part.length;
  }
  return combined;
}

export function voiceModelUrl(voiceId) {
  const voice = findVoice(voiceId);
  return `${HF_REPO_BASE}/${voice.modelPath}`;
}

export async function isVoiceDownloaded(voiceId) {
  const cache = await caches.open(CACHE_NAME);
  return Boolean(await cache.match(voiceModelUrl(voiceId)));
}

export class MesmEngine {
  static async load({ voiceId, onProgress } = {}) {
    const voice = findVoice(voiceId);
    const relaxed = relaxedSimdSupported();
    const wasmFileName = relaxed ? "pdn_r.wasm" : "pdn.wasm";
    const wasmUrl =
      voice.engineKind === "v3"
        ? assetUrl(`./mesm/v3/engine/${wasmFileName}`)
        : assetUrl(`./mesm/pv/engine/${wasmFileName}`);

    const [, modelBytes] = await Promise.all([
      ensureFrontend(),
      cachedFetchBytes(voiceModelUrl(voice.id), onProgress),
    ]);

    const engine =
      voice.engineKind === "v3"
        ? await createV3Engine(modelBytes, { int8: 2, relaxed, warmup: true, wasm: wasmUrl })
        : await createPvEngine(modelBytes, { int8: false, relaxed, warmup: true, wasm: wasmUrl });

    const deviceLabel = `${voice.engineKind}/${relaxed ? "relaxed-simd" : "simd128"}`;
    return new MesmEngine(engine, voice, deviceLabel);
  }

  constructor(engine, voice, deviceLabel) {
    this.engine = engine;
    this.voice = voice;
    this.device = deviceLabel;
    this.gainLinear = 10 ** ((voice.gainDb ?? 0) / 20);
    this.joinConfig = normJoin(voice.join);
  }

  async synthesizeSegment(segmentText, speed) {
    const sentences = splitSentences(segmentText);
    const synthesizedParts = [];

    for (const sentence of sentences) {
      const phonemes = await g2p(sentence);
      for (const phonemePiece of splitPhonemes(phonemes)) {
        const ids = tokenize(phonemePiece);
        if (ids.length <= 2) continue;
        const rawWave = this.engine.synth(ids, speed);
        synthesizedParts.push(rawWave);
      }
    }

    if (!synthesizedParts.length) {
      return new Float32Array(0);
    }

    const joined = this.joinConfig
      ? joinParts(synthesizedParts, this.joinConfig)
      : concatWaveforms(synthesizedParts);
    return applyGainAndSoftKnee(joined, this.gainLinear);
  }

  async speak(text, { speed = 1 } = {}) {
    const outputParts = [];
    const pieces = text.split(/(\[\d+(?:\.\d+)?s\])/).filter((piece) => piece.trim());

    for (const piece of pieces) {
      const pauseMatch = piece.match(new RegExp(`^${PAUSE_MARKER.source}$`));
      if (pauseMatch) {
        const silenceSamples = Math.round(Number(pauseMatch[1]) * SAMPLE_RATE);
        outputParts.push(new Float32Array(silenceSamples));
        continue;
      }
      const wave = await this.synthesizeSegment(piece, speed);
      if (wave.length) {
        outputParts.push(wave);
      }
    }

    return concatWaveforms(outputParts);
  }
}
