// Finds the page text with Defuddle, starts reading (on localhost pages, if enabled), and draws the seek bar.
import Defuddle from "defuddle";
import { DEFAULT_VOICE_ID } from "./engine/voices.js";

(() => {
  if (window.__localhostReaderMesm) return;
  window.__localhostReaderMesm = true;

  const DEFAULT_SETTINGS = {
    voice: DEFAULT_VOICE_ID,
    speed: 1,
    autoRead: false,
  };

  let preparedChunks = null;
  let prepDone = false;
  let lastState = { pos: 0, playing: false };
  let barUi = null;
  let isDragging = false;

  async function loadSettings() {
    const synced = await chrome.storage.sync.get(DEFAULT_SETTINGS);
    return {
      cfg: { voice: synced.voice, speed: Number(synced.speed) || 1 },
      autoRead: synced.autoRead,
    };
  }

  function isLocalhostPage() {
    return (
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) ||
      location.hostname.endsWith(".localhost")
    );
  }

  function htmlToSpeakableText(html, title) {
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const root = parsed.body;
    if (!root) return "";

    root.querySelectorAll("script, style, noscript, svg, template").forEach((node) => node.remove());

    // Replace multi-line code blocks with a spoken placeholder instead of reading raw syntax.
    root.querySelectorAll("pre").forEach((pre) => {
      const codeText = (pre.textContent || "").trim();
      if (codeText.includes("\n") || codeText.length > 100) {
        const note = parsed.createElement("p");
        note.textContent = "There's a code example here.";
        pre.replaceWith(note);
      }
    });

    // Drop superscript footnote markers (e.g. [1], ²) before extracting text.
    root.querySelectorAll("sup").forEach((sup) => {
      if (/^[\s[\]().,0-9a-z†‡*]+$/i.test((sup.textContent || "").trim())) {
        sup.remove();
      }
    });

    const blocks = [];
    const blockSelector = "h1, h2, h3, h4, h5, h6, p, li, blockquote, pre, dt, dd, figcaption";
    const candidates = root.querySelectorAll(blockSelector);

    for (const element of candidates) {
      // Skip containers that wrap other block elements so we don't duplicate text.
      if (element.querySelector(blockSelector)) continue;
      const lineText = (element.textContent || "").replace(/\s+/g, " ").trim();
      if (!lineText) continue;
      const isListItem = element.tagName === "LI";
      blocks.push({ text: lineText, isListItem });
    }

    let output = "";
    if (blocks.length) {
      for (let i = 0; i < blocks.length; i++) {
        if (i > 0) {
          const bothListItems = blocks[i - 1].isListItem && blocks[i].isListItem;
          output += bothListItems ? "\n" : "\n\n";
        }
        output += blocks[i].text;
      }
    } else {
      output = (root.textContent || "").replace(/\s+/g, " ").trim();
    }

    const cleanTitle = (title || "").replace(/\s+/g, " ").trim();
    if (cleanTitle && output && !output.toLowerCase().startsWith(cleanTitle.toLowerCase())) {
      output = `${cleanTitle}\n\n${output}`;
    }
    return output.trim();
  }

  function extractFallbackText() {
    const root = document.querySelector("main, article, [role=main]") || document.body;
    return root ? root.innerText.trim() : "";
  }

  function extractPageText() {
    try {
      const clonedDoc = document.cloneNode(true);
      const parsed = new Defuddle(clonedDoc, { url: location.href }).parse();
      if (parsed?.content) {
        const extracted = htmlToSpeakableText(parsed.content, parsed.title);
        if (extracted) return extracted;
      }
    } catch {
      // Fall back to main/body innerText on non-article pages.
    }
    return extractFallbackText();
  }

  async function waitForSettledText() {
    let previous = "";
    let stableCount = 0;
    for (let i = 0; i < 40; i++) {
      const current = extractFallbackText();
      stableCount = current && current === previous ? stableCount + 1 : 0;
      if (stableCount >= 4) return extractPageText();
      previous = current;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    return extractPageText();
  }

  function sendBackgroundCommand(cmd, extra = {}) {
    return chrome.runtime.sendMessage({ target: "bg", type: "cmd", cmd, ...extra });
  }

  async function sendCommand(cmd, extra = {}) {
    const response = await sendBackgroundCommand(cmd, extra);
    if (!response?.reload || !preparedChunks?.length) return;
    const resumeAt =
      cmd === "seek" ? extra.t : cmd === "skip" ? lastState.pos + extra.dt : lastState.pos;
    const { cfg } = await loadSettings();
    sendBackgroundCommand("load", {
      chunks: preparedChunks,
      more: !prepDone,
      startAt: Math.max(0, resumeAt),
      autoplay: cmd !== "pause",
      cfg,
    });
  }

  async function startReading() {
    showBar();
    preparedChunks = null;
    prepDone = false;
    renderState({
      pos: 0,
      total: 0,
      playing: true,
      buffering: true,
      ready: [],
      status: "Reading the page…",
    });

    const text = await waitForSettledText();
    if (!barUi) return;
    if (!text) {
      renderState({
        pos: 0,
        total: 0,
        playing: false,
        ready: [],
        err: "No text found on this page.",
      });
      return;
    }

    preparedChunks = [];
    const { cfg } = await loadSettings();
    sendBackgroundCommand("read", {
      text,
      cfg,
      autoplay: true,
    });
  }

  function formatTime(totalSeconds) {
    const rounded = Math.max(0, Math.round(totalSeconds || 0));
    const hours = Math.floor(rounded / 3600);
    const minutes = Math.floor((rounded % 3600) / 60);
    const seconds = String(rounded % 60).padStart(2, "0");
    return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
  }

  function showBar() {
    if (barUi) return;
    const host = document.createElement("localhost-reader-mesm");
    host.style.cssText =
      "all: initial; position: fixed; z-index: 2147483647; left: 0; right: 0; bottom: 16px; pointer-events: none;";
    const shadow = host.attachShadow({ mode: "closed" });
    shadow.innerHTML = `
      <style>
        .bar { pointer-events: auto; box-sizing: border-box; margin: 0 auto; width: min(640px, calc(100vw - 32px));
          display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 999px;
          background: rgba(24, 24, 27, .94); color: #f4f4f5; box-shadow: 0 6px 24px rgba(0,0,0,.35);
          font: 12px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
        button { all: unset; cursor: pointer; display: grid; place-items: center; width: 28px; height: 28px;
          border-radius: 50%; color: inherit; font-size: 13px; flex: none; }
        button:hover { background: rgba(255,255,255,.12); }
        button:focus-visible { outline: 2px solid #a1a1aa; }
        button.play { background: #f4f4f5; color: #18181b; }
        .track { flex: 1; min-width: 60px; position: relative; display: flex; flex-direction: column; gap: 3px; }
        input { -webkit-appearance: none; appearance: none; width: 100%; height: 4px; margin: 6px 0; border-radius: 2px;
          background: var(--bg, #3f3f46); outline: none; cursor: pointer; }
        input::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; border-radius: 50%; background: #f4f4f5; }
        .msg { position: absolute; left: 0; right: 0; top: -14px; font-size: 11px; color: #a1a1aa;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .msg.err { color: #fca5a5; }
        .time { font-variant-numeric: tabular-nums; color: #d4d4d8; flex: none; }
      </style>
      <div class="bar" role="toolbar" aria-label="Read aloud (mesm-tts)">
        <button class="back" title="Back 10 s" aria-label="Back 10 seconds">⟲</button>
        <button class="play" title="Play / pause" aria-label="Play or pause">▶</button>
        <button class="fwd" title="Forward 10 s" aria-label="Forward 10 seconds">⟳</button>
        <div class="track"><span class="msg" aria-live="polite"></span><input type="range" min="0" max="1" step="0.1" value="0" aria-label="Position" /></div>
        <span class="time">0:00 / 0:00</span>
        <button class="opts" title="Settings" aria-label="Settings">⚙</button>
        <button class="close" title="Stop" aria-label="Stop">✕</button>
      </div>`;

    const query = (selector) => shadow.querySelector(selector);
    barUi = {
      host,
      play: query(".play"),
      range: query("input"),
      time: query(".time"),
      msg: query(".msg"),
    };

    query(".back").onclick = () => sendCommand("skip", { dt: -10 });
    query(".fwd").onclick = () => sendCommand("skip", { dt: 10 });
    barUi.play.onclick = () => sendCommand("toggle");
    query(".opts").onclick = () => chrome.runtime.sendMessage({ target: "bg", type: "options" });
    query(".close").onclick = () => {
      sendCommand("stop");
      hideBar();
    };
    barUi.range.oninput = () => {
      isDragging = true;
      barUi.time.textContent = `${formatTime(barUi.range.value)} / ${formatTime(barUi.range.max)}`;
    };
    barUi.range.onchange = () => {
      isDragging = false;
      sendCommand("seek", { t: Number(barUi.range.value) });
    };

    document.documentElement.appendChild(host);
  }

  function hideBar() {
    barUi?.host.remove();
    barUi = null;
    preparedChunks = null;
  }

  function renderState(state) {
    if (!barUi) return;
    lastState = state;
    const total = state.total || 0;
    barUi.range.max = String(Math.max(total, 0.1));
    if (!isDragging) {
      barUi.range.value = String(state.pos || 0);
      barUi.time.textContent = `${formatTime(state.pos)} / ${total ? `~${formatTime(total)}` : "–"}`;
    }
    barUi.play.textContent = state.playing ? "❚❚" : "▶";

    const toPercent = (seconds) => `${((seconds / Math.max(total, 0.1)) * 100).toFixed(2)}%`;
    const stops = (state.ready || []).flatMap(([start, end]) => [
      `#3f3f46 ${toPercent(start)}`,
      `#71717a ${toPercent(start)}`,
      `#71717a ${toPercent(end)}`,
      `#3f3f46 ${toPercent(end)}`,
    ]);
    barUi.range.style.setProperty(
      "--bg",
      stops.length ? `linear-gradient(90deg, #3f3f46 0%, ${stops.join(", ")}, #3f3f46 100%)` : "#3f3f46",
    );
    barUi.msg.className = state.err ? "msg err" : "msg";
    barUi.msg.textContent = state.err || state.status || (state.buffering ? "Generating…" : state.note || "");
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "state") {
      if (message.state.closed) hideBar();
      else renderState(message.state);
    } else if (message.type === "chunks") {
      if (preparedChunks) preparedChunks.push(...message.chunks);
      if (message.done) prepDone = true;
    } else if (message.type === "toggle") {
      if (barUi && preparedChunks) sendCommand("toggle");
      else startReading();
    }
  });

  document.addEventListener(
    "keydown",
    (event) => {
      if (!barUi || !preparedChunks || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.composedPath()[0];
      if (target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName)) return;
      if (event.key === "ArrowLeft") sendCommand("skip", { dt: -5 });
      else if (event.key === "ArrowRight") sendCommand("skip", { dt: 5 });
      else return;
      event.preventDefault();
    },
    true,
  );

  addEventListener("pagehide", () => {
    if (barUi) chrome.runtime.sendMessage({ target: "bg", type: "pageGone" }).catch(() => {});
  });

  async function shouldAutoRead() {
    return isLocalhostPage() && (await loadSettings()).autoRead;
  }

  let currentHref = location.href;
  shouldAutoRead().then((enabled) => {
    if (enabled) startReading();
  });
  setInterval(async () => {
    if (location.href === currentHref) return;
    currentHref = location.href;
    if (await shouldAutoRead()) {
      startReading();
    } else if (barUi) {
      sendCommand("stop");
      hideBar();
    }
  }, 1000);
})();
