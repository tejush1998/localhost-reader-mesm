// Routes messages between page tabs (content.js) and the offscreen document, and
// opens/closes that document. Keeps no state of its own: Chrome stops this service
// worker after ~30 s without events.

let creating = null;

// Returns true when it had to create the document (the player starts empty).
async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return false;
  creating ??= chrome.offscreen
    .createDocument({
      url: "offscreen.html",
      // WORKERS, not AUDIO_PLAYBACK: Chrome closes AUDIO_PLAYBACK documents after 30 s of
      // silence, which would kill the model mid-download. The document closes itself when idle.
      reasons: ["WORKERS"],
      justification: "Runs the text-to-speech model and plays its audio",
    })
    .finally(() => (creating = null));
  await creating;
  return true;
}

// Debug log (last 300 lines) in chrome.storage.local under "debugLog".
let logQ = Promise.resolve();
function log(line) {
  const entry = `${new Date().toISOString().slice(11, 23)} ${line}`;
  logQ = logQ.then(async () => {
    const { debugLog = [] } = await chrome.storage.local.get("debugLog");
    debugLog.push(entry);
    await chrome.storage.local.set({ debugLog: debugLog.slice(-300) });
  });
}

const toPlayer = (msg) => chrome.runtime.sendMessage({ ...msg, target: "offscreen" }).catch(() => {});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.target !== "bg") return;

  if (msg.type === "log") {
    log(`[offscreen] ${msg.line}`);
    return;
  }

  if (msg.type === "toTab") {
    chrome.tabs.sendMessage(msg.tabId, msg.msg).catch(() => {});
    return;
  }

  if (msg.type === "idle") {
    log("[bg] closing offscreen: idle");
    chrome.offscreen.closeDocument().catch(() => {});
    return;
  }

  if (msg.type === "pageGone" && sender.tab) {
    tabGone(sender.tab.id);
    return;
  }

  if (msg.type === "options") {
    chrome.runtime.openOptionsPage();
    return;
  }

  if (msg.type === "cmd" && sender.tab) {
    log(`[bg] cmd ${msg.cmd} from tab ${sender.tab.id}`);
    (async () => {
      const created = await ensureOffscreen();
      // The document closed while idle: the tab re-sends its text and position.
      if (created) log("[bg] created offscreen document");
      if (created && msg.cmd !== "read" && msg.cmd !== "load") return sendResponse({ reload: true });
      await toPlayer({ ...msg, tabId: sender.tab.id });
      sendResponse({ ok: true });
    })();
    return true;
  }
});

async function tabGone(tabId) {
  log(`[bg] tabGone ${tabId}`);
  if (await chrome.offscreen.hasDocument()) toPlayer({ cmd: "tabGone", tabId });
}
chrome.tabs.onRemoved.addListener(tabGone);
// Navigating to another URL. (A reload or a page going away is reported by the content script.)
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.url) tabGone(tabId);
});

// Toolbar button: read the current page, or play/pause if it is already loaded.
chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.tabs.sendMessage(tab.id, { type: "toggle" });
  } catch {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    await chrome.tabs.sendMessage(tab.id, { type: "toggle" });
  }
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") chrome.runtime.openOptionsPage();
});
