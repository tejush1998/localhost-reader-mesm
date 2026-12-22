// The offscreen document: mesm-tts speech engine + Web Audio player + text preparation.
// Closes itself after idle time so browser memory is always freed when not reading.

import { prepare } from "./text/prepare.js";
import { SAMPLE_RATE } from "./engine/mesm.js";

const IDLE_CLOSE_MS = 60_000;
const STOPPED_CLOSE_MS = 10_000;
const LOOKAHEAD_SECONDS = 60;
const KEEP_BEHIND_SECONDS = 120;

const audioContext = new AudioContext();

function debugLog(...args) {
  const line = args.map((item) => (typeof item === "string" ? item : JSON.stringify(item))).join(" ");
  chrome.runtime.sendMessage({ target: "bg", type: "log", line }).catch(() => {});
}

self.addEventListener("error", (event) => {
  debugLog("window error:", String(event.message), event.filename, event.lineno);
});
self.addEventListener("unhandledrejection", (event) => {
  debugLog("unhandled rejection:", String(event.reason?.stack || event.reason));
});
debugLog("offscreen started (mesm-tts)");

let activeSession = null;
let enginePromise = null;
let loadedVoiceId = null;
let lastActiveAt = Date.now();
let preparingCount = 0;

// ---- worker client ----

let worker = null;
let nextRequestId = 0;
const pendingRequests = new Map();

function callWorker(message, transferables) {
  const requestId = ++nextRequestId;
  return new Promise((resolve, reject) => {
    pendingRequests.set(requestId, { resolve, reject });
    worker.postMessage({ ...message, id: requestId }, transferables || []);
  });
}

function getEngine(session) {
  const requestedVoice = session?.cfg.voice;
  if (!enginePromise || (requestedVoice && loadedVoiceId && loadedVoiceId !== requestedVoice)) {
    if (!worker) {
      worker = new Worker("engine.js", { type: "module" });
      worker.onmessage = ({ data: message }) => {
        if (message.type === "loading") {
          debugLog("loading voice", message.voice, "downloaded:", message.downloaded);
          if (!message.downloaded) {
            setStatus(activeSession, "Downloading voice (one time)…");
          }
          return;
        }
        if (message.type === "progress") {
          if (message.total) {
            const percent = Math.round((message.got / message.total) * 100);
            setStatus(activeSession, `Downloading voice (one time)… ${percent}%`);
          }
          return;
        }
        const pending = pendingRequests.get(message.id);
        if (!pending) return;
        pendingRequests.delete(message.id);
        if (message.ok) {
          pending.resolve(message);
        } else {
          debugLog("engine error:", message.error, message.stack);
          pending.reject(new Error(message.error));
        }
      };
      worker.onerror = (event) => debugLog("worker error:", String(event.message));
    }

    loadedVoiceId = requestedVoice;
    enginePromise = callWorker({ type: "load", voice: requestedVoice }).then((result) => {
      loadedVoiceId = result.voice;
      return {
        device: result.device,
        speak: async (text, cfg) =>
          (await callWorker({ type: "speak", text, speed: cfg.speed })).wave,
      };
    });

    enginePromise.catch(() => {
      enginePromise = null;
      loadedVoiceId = null;
      worker?.terminate();
      worker = null;
    });
  }
  return enginePromise;
}

function setStatus(session, text) {
  if (!session || session !== activeSession) return;
  session.status = text;
  pushState();
}

// ---- session ----

function createSession(message) {
  return {
    tabId: message.tabId,
    cfg: message.cfg,
    chunks: message.chunks.map((text) => ({ text, buf: null, dur: null })),
    idx: 0,
    frac: 0,
    playing: false,
    src: null,
    startedAt: 0,
    fetching: false,
    retry: null,
    cps: 14,
    err: null,
    status: null,
    note: message.note || null,
    more: Boolean(message.more),
    waiting: false,
  };
}

function chunkDuration(session, index) {
  const chunk = session.chunks[index];
  return chunk.buf?.duration ?? chunk.dur ?? chunk.text.length / session.cps;
}

function startTimeOf(session, index) {
  let seconds = 0;
  for (let i = 0; i < index; i++) {
    seconds += chunkDuration(session, i);
  }
  return seconds;
}

function totalDuration(session) {
  return startTimeOf(session, session.chunks.length);
}

function currentPosition(session) {
  if (!session.chunks.length) return 0;
  if (session.src) {
    return startTimeOf(session, session.idx) + (audioContext.currentTime - session.startedAt);
  }
  return startTimeOf(session, session.idx) + session.frac * chunkDuration(session, session.idx);
}

// ---- generation ----

function nextMissingChunkIndex(session) {
  const limit = currentPosition(session) + LOOKAHEAD_SECONDS;
  let start = startTimeOf(session, session.idx);
  for (let i = session.idx; i < session.chunks.length; i++) {
    if (i > session.idx && start >= limit) return -1;
    if (!session.chunks[i].buf) return i;
    start += chunkDuration(session, i);
  }
  return -1;
}

function forgetOldAudio(session) {
  const cutoff = currentPosition(session) - KEEP_BEHIND_SECONDS;
  let elapsed = 0;
  for (let i = 0; i < session.idx; i++) {
    const duration = chunkDuration(session, i);
    if (elapsed + duration < cutoff && session.chunks[i].buf) {
      session.chunks[i].dur = session.chunks[i].buf.duration;
      session.chunks[i].buf = null;
    }
    elapsed += duration;
  }
}

async function pumpGeneration(session) {
  if (session !== activeSession || session.fetching || session.err) return;
  const chunkIndex = nextMissingChunkIndex(session);
  if (chunkIndex < 0) return;

  session.fetching = true;
  lastActiveAt = Date.now();
  try {
    const engine = await getEngine(session);
    if (session.status) setStatus(session, null);

    const startedAt = performance.now();
    const wave = await engine.speak(session.chunks[chunkIndex].text, session.cfg);
    const elapsedMs = Math.round(performance.now() - startedAt);
    debugLog(
      `chunk ${chunkIndex}/${session.chunks.length}: ${session.chunks[chunkIndex].text.length} chars -> ${(wave.length / SAMPLE_RATE).toFixed(1)}s audio in ${elapsedMs}ms (${engine.device})`,
    );

    if (session !== activeSession) return;
    const buffer = audioContext.createBuffer(1, Math.max(wave.length, 1), SAMPLE_RATE);
    buffer.copyToChannel(wave, 0);
    session.chunks[chunkIndex].buf = buffer;

    const generatedChunks = session.chunks.filter((chunk) => chunk.buf);
    const totalChars = generatedChunks.reduce((sum, chunk) => sum + chunk.text.length, 0);
    const totalSecs = generatedChunks.reduce((sum, chunk) => sum + chunk.buf.duration, 0);
    session.cps = totalChars / Math.max(totalSecs, 0.1);

    if (session.playing && !session.src && session.idx === chunkIndex) {
      startChunkPlayback(session);
    }
  } catch (err) {
    if (session !== activeSession) return;
    session.err = `Speech failed: ${err.message || err}`;
    debugLog("generation error:", String(err?.stack || err));
    session.retry = setTimeout(() => {
      if (session !== activeSession) return;
      session.err = null;
      pumpGeneration(session);
    }, 5000);
  } finally {
    session.fetching = false;
  }

  forgetOldAudio(session);
  pushState();
  pumpGeneration(session);
}

// ---- playback ----

function stopSource(session) {
  if (!session.src) return;
  session.src.onended = null;
  session.src.stop();
  session.src = null;
}

function startChunkPlayback(session) {
  stopSource(session);
  const buffer = session.chunks[session.idx].buf;
  if (!buffer) return pumpGeneration(session);

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.connect(audioContext.destination);

  const offset = Math.min(session.frac * buffer.duration, buffer.duration);
  source.start(0, offset);
  session.startedAt = audioContext.currentTime - offset;
  session.src = source;

  source.onended = () => {
    if (session.src !== source) return;
    session.src = null;
    if (session.idx + 1 >= session.chunks.length) {
      session.frac = 1;
      if (session.more) session.waiting = true;
      else session.playing = false;
    } else {
      session.idx++;
      session.frac = 0;
      startChunkPlayback(session);
    }
    pushState();
  };
  pumpGeneration(session);
}

function seekTo(session, targetSeconds) {
  const clamped = Math.max(0, Math.min(targetSeconds, totalDuration(session) - 0.05));
  let index = 0;
  let start = 0;
  while (index < session.chunks.length - 1 && start + chunkDuration(session, index) <= clamped) {
    start += chunkDuration(session, index);
    index++;
  }
  stopSource(session);
  session.waiting = false;
  session.idx = index;
  session.frac = (clamped - start) / chunkDuration(session, index);
  if (session.playing) startChunkPlayback(session);
  else pumpGeneration(session);
}

function playSession(session) {
  if (session.idx === session.chunks.length - 1 && session.frac >= 1 && session.more) {
    session.playing = true;
    session.waiting = true;
    return;
  }
  if (session.idx === session.chunks.length - 1 && session.frac >= 1) {
    session.idx = 0;
    session.frac = 0;
  }
  session.playing = true;
  startChunkPlayback(session);
}

function pauseSession(session) {
  if (session.src) {
    session.frac = (audioContext.currentTime - session.startedAt) / session.src.buffer.duration;
  }
  stopSource(session);
  session.playing = false;
  session.waiting = false;
}

function appendChunks(session, texts, hasMore) {
  session.chunks.push(...texts.map((text) => ({ text, buf: null, dur: null })));
  session.more = hasMore;
  if (session.waiting && session.idx + 1 < session.chunks.length) {
    session.waiting = false;
    session.idx++;
    session.frac = 0;
    startChunkPlayback(session);
  } else if (session.waiting && !hasMore) {
    session.waiting = false;
    session.playing = false;
  } else {
    pumpGeneration(session);
  }
}

// ---- text preparation ----

async function readPage(message) {
  const session = (activeSession = createSession({ ...message, chunks: [], more: true }));
  if (message.autoplay) session.playing = true;
  session.waiting = true;
  setStatus(session, "Preparing the text…");
  getEngine(session);

  preparingCount++;
  try {
    await prepare(
      message.text,
      (chunks, info) => {
        if (session !== activeSession) return;
        if (info.note) session.note = info.note;
        if (session.status === "Preparing the text…") session.status = null;

        sendToTab(session.tabId, { type: "chunks", chunks, done: info.done });
        const wasEmpty = !session.chunks.length;
        if (wasEmpty) {
          session.chunks.push(...chunks.map((text) => ({ text, buf: null, dur: null })));
          session.more = !info.done;
          session.waiting = false;
          if (!session.chunks.length) return;
          if (message.startAt) seekTo(session, message.startAt);
          if (session.playing) startChunkPlayback(session);
          else pumpGeneration(session);
        } else {
          appendChunks(session, chunks, !info.done);
        }
        pushState();
      },
    );
  } finally {
    preparingCount--;
  }

  if (session === activeSession && !session.chunks.length) {
    session.playing = false;
    session.err = "Nothing worth reading on this page.";
    pushState();
  }
}

// ---- state reporting ----

function readyRanges(session) {
  const ranges = [];
  let cursor = 0;
  session.chunks.forEach((chunk, index) => {
    const duration = chunkDuration(session, index);
    if (chunk.buf) {
      const previous = ranges[ranges.length - 1];
      if (previous && Math.abs(previous[1] - cursor) < 1e-6) {
        previous[1] = cursor + duration;
      } else {
        ranges.push([cursor, cursor + duration]);
      }
    }
    cursor += duration;
  });
  return ranges;
}

function sendToTab(tabId, msg) {
  return chrome.runtime.sendMessage({ target: "bg", type: "toTab", tabId, msg }).catch(() => {});
}

function pushState() {
  if (!activeSession) return;
  const session = activeSession;
  sendToTab(session.tabId, {
    type: "state",
    state: {
      pos: currentPosition(session),
      total: totalDuration(session),
      playing: session.playing,
      buffering: session.playing && !session.src,
      ready: readyRanges(session),
      err: session.err,
      status: session.status,
      note: session.note,
    },
  });
}

setInterval(() => {
  if (activeSession?.playing) {
    lastActiveAt = Date.now();
    pumpGeneration(activeSession);
    pushState();
  }
  const idleForMs = Date.now() - lastActiveAt;
  const idleLimit = activeSession ? IDLE_CLOSE_MS : STOPPED_CLOSE_MS;
  if (!activeSession?.playing && !activeSession?.fetching && !preparingCount && idleForMs > idleLimit) {
    chrome.runtime.sendMessage({ target: "bg", type: "idle" }).catch(() => {});
  }
}, 1000);

function closeSession(session) {
  stopSource(session);
  clearTimeout(session.retry);
  sendToTab(session.tabId, { type: "state", state: { closed: true } });
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.target !== "offscreen") return;
  if (message.cmd !== "tabGone" || message.tabId === activeSession?.tabId) {
    lastActiveAt = Date.now();
  }

  if (message.cmd === "read" || message.cmd === "load") {
    if (activeSession) {
      stopSource(activeSession);
      clearTimeout(activeSession.retry);
      if (activeSession.tabId !== message.tabId) closeSession(activeSession);
    }
    if (message.cmd === "read") {
      readPage(message);
      return;
    }
    activeSession = createSession(message);
    if (message.startAt) seekTo(activeSession, message.startAt);
    if (message.autoplay) playSession(activeSession);
    else pumpGeneration(activeSession);
    pushState();
    return;
  }

  if (!activeSession || activeSession.tabId !== message.tabId) return;
  const session = activeSession;
  if (message.cmd === "toggle") {
    if (session.playing) pauseSession(session);
    else playSession(session);
  } else if (message.cmd === "seek") {
    seekTo(session, message.t);
  } else if (message.cmd === "skip") {
    seekTo(session, currentPosition(session) + message.dt);
  } else if (message.cmd === "stop" || message.cmd === "tabGone") {
    if (message.cmd === "stop") closeSession(session);
    else stopSource(session);
    clearTimeout(session.retry);
    activeSession = null;
    return;
  }
  pushState();
});
