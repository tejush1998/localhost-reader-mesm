const DEFAULT_SETTINGS = {
  voice: "heart_v2g",
  speed: 1,
  autoRead: false,
};

const VOICES = [
  ["heart_v2g", "Heart — Best quality (female, US, 1.9 MB)"],
  ["heart_v3", "Heart — Balanced (female, US, 0.9 MB)"],
  ["heart_v4", "Heart — Fastest / tiniest (female, US, 0.6 MB)"],
  ["wren", "Wren — Built-in (female, US, 5.8 MB)"],
  ["everly", "Everly — Soft (female, US, 5.8 MB)"],
  ["hadley", "Hadley — Calm (female, US, 5.8 MB)"],
  ["bryony", "Bryony — Warm (female, UK, 5.8 MB)"],
  ["maeve", "Maeve — Bright (female, UK, 5.8 MB)"],
  ["miles", "Miles — Resonant (male, US, 5.8 MB)"],
  ["trevor", "Trevor — Lively (male, US, 5.8 MB)"],
  ["edwin", "Edwin — Crisp (male, UK, 6.9 MB)"],
  ["hugh", "Hugh — Gentle (male, UK, 5.8 MB)"],
];

const byId = (elementId) => document.getElementById(elementId);

for (const [voiceId, label] of VOICES) {
  byId("voice").add(new Option(label, voiceId));
}

chrome.storage.sync.get(DEFAULT_SETTINGS).then((stored) => {
  byId("voice").value = stored.voice;
  byId("speed").value = String(stored.speed);
  byId("autoRead").checked = stored.autoRead;
});

function showSaveMessage(text) {
  byId("saved").textContent = text;
  byId("saved").className = "";
  setTimeout(() => {
    byId("saved").textContent = "";
  }, 1500);
}

byId("save").onclick = async () => {
  await chrome.storage.sync.set({
    voice: byId("voice").value,
    speed: Number(byId("speed").value),
    autoRead: byId("autoRead").checked,
  });
  showSaveMessage("Saved");
};
