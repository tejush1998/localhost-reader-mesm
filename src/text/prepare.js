// Page text → speakable chunks using the local rule-based cleanup (no LLM required;
// article extraction is handled in content.js by Defuddle).
import { cleanText } from "./rules.js";

export const MAX_CHUNK = 280;

// Silence (seconds) after a line (list item, heading, single-line paragraph), after a
// paragraph followed by a blank line, and after a sentence that ends a chunk. The engine
// trims the edges of every clip, so all pauses between chunks come from these markers.
export const LINE_PAUSE = 0.5;
export const PARAGRAPH_PAUSE = 0.8;
export const SENTENCE_PAUSE = 0.35;

const PAUSE_MARKER = /\[[0-9.]+s\]$/;

export function chunkText(text, { firstMax = 80 } = {}) {
  const out = [];
  let cur = "";
  const flush = () => {
    let chunk = cur.trim();
    if (chunk && /[.!?…]["'”’)\]]*$/.test(chunk)) chunk += `[${SENTENCE_PAUSE}s]`;
    if (chunk) out.push(chunk);
    cur = "";
  };
  const lines = [];
  for (const [index, line] of text.split(/\n/).entries()) {
    if (line.trim()) lines.push({ text: line, pause: LINE_PAUSE });
    else if (index && lines.length) lines[lines.length - 1].pause = PARAGRAPH_PAUSE;
  }
  for (const [lineIndex, line] of lines.entries()) {
    let para = line.text.replace(/\s+/g, " ").trim();
    if (!/[.!?…:;]["'”’)\]]*$/.test(para)) para += "."; // pause after headings and list items
    // Split only where sentence punctuation is followed by a space, so "2.0" and "e.g." stay whole.
    // Rejoin dotted initialisms ("A.I.", "G.P.U.") so they don't trigger a sentence pause mid-sentence.
    const rawSentences = para.split(/(?<=[.!?…]["'”’)\]]*)\s+/);
    const sentences = [];
    for (const part of rawSentences) {
      if (sentences.length && /(?:^|[\s"“(])(?:[A-Za-z]\.){2,}$/.test(sentences[sentences.length - 1])) {
        sentences[sentences.length - 1] += ` ${part}`;
      } else {
        sentences.push(part);
      }
    }
    for (let sentence of sentences) {
      // The very first chunk decides how long the listener waits: if the opening
      // sentence is long, read up to its first comma on its own.
      if (!out.length && !cur && sentence.length > firstMax) {
        const commaOffset = sentence.slice(20, firstMax + 40).search(/[,;:] /);
        if (commaOffset >= 0) {
          out.push(sentence.slice(0, 20 + commaOffset + 1).trim());
          sentence = sentence.slice(20 + commaOffset + 1).trim();
        }
      }
      while (sentence.length > MAX_CHUNK * 2) {
        const spaceIndex = sentence.lastIndexOf(" ", MAX_CHUNK);
        const cut = spaceIndex > 0 ? spaceIndex : MAX_CHUNK;
        flush();
        out.push(sentence.slice(0, cut).trim());
        sentence = sentence.slice(cut);
      }
      // Chunks grow from short to MAX_CHUNK (80, 120, 180, 270…): the first audio arrives
      // sooner, and the player builds up a lead before chunks get long.
      if (cur && cur.length + sentence.length > Math.min(MAX_CHUNK, firstMax * 1.5 ** out.length)) flush();
      cur += sentence + " ";
    }
    if (lineIndex < lines.length - 1) {
      const marker = `[${line.pause}s]`;
      if (cur.trim()) cur = cur.trimEnd() + marker + " ";
      else if (out.length) out[out.length - 1] = out[out.length - 1].replace(PAUSE_MARKER, "") + marker;
    }
    if (cur.length > MAX_CHUNK / 3) flush();
  }
  flush();
  return out;
}

export async function prepare(text, onPart) {
  onPart(chunkText(cleanText(text)), { index: 0, count: 1, done: true });
}
