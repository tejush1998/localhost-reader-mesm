// Runs mesm-tts synthesis off the offscreen player's main thread.
import { MesmEngine, isVoiceDownloaded } from "./mesm.js";
import { findVoice } from "./voices.js";

let activeEngine = null;
let loadedVoiceId = null;

self.onmessage = async ({ data: message }) => {
  try {
    if (message.type === "load") {
      const voice = findVoice(message.voice);
      if (!activeEngine || loadedVoiceId !== voice.id) {
        const downloaded = await isVoiceDownloaded(voice.id);
        self.postMessage({ type: "loading", voice: voice.id, downloaded });
        activeEngine = await MesmEngine.load({
          voiceId: voice.id,
          onProgress: (receivedBytes, totalBytes) => {
            self.postMessage({ type: "progress", got: receivedBytes, total: totalBytes });
          },
        });
        loadedVoiceId = voice.id;
      }
      self.postMessage({ id: message.id, ok: true, device: activeEngine.device, voice: loadedVoiceId });
    } else if (message.type === "speak") {
      const wave = await activeEngine.speak(message.text, { speed: message.speed ?? 1 });
      self.postMessage({ id: message.id, ok: true, wave }, [wave.buffer]);
    }
  } catch (err) {
    self.postMessage({
      id: message.id,
      ok: false,
      error: String(err?.message || err),
      stack: String(err?.stack || ""),
    });
  }
};
