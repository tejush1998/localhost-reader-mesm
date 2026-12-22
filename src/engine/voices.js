// Voice catalog from mesmertech/mesm-tts (voices.json).
// Heart models run on the pdn-v3 engine; Phonon voices run on the pv engine.

export const DEFAULT_VOICE_ID = "heart_v2g";

export const VOICES = [
  {
    id: "heart_v2g",
    label: "Heart — Best quality (female, US, 1.9 MB)",
    engineKind: "v3",
    modelPath: "web/v3/models/v2g_v3.pdn",
    gainDb: 2.4,
    join: null,
  },
  {
    id: "heart_v3",
    label: "Heart — Balanced (female, US, 0.9 MB)",
    engineKind: "v3",
    modelPath: "web/v3/models/v3.pdn",
    gainDb: 2.4,
    join: null,
  },
  {
    id: "heart_v4",
    label: "Heart — Fastest / tiniest (female, US, 0.6 MB)",
    engineKind: "v3",
    modelPath: "web/v3/models/v4.pdn",
    gainDb: 2.4,
    join: null,
  },
  {
    id: "wren",
    label: "Wren — Built-in (female, US, 5.8 MB)",
    engineKind: "pv",
    modelPath: "web/voices/wren.pdn",
    gainDb: 1.4,
    join: { gap_scale: 0.787, lead_keep_s: 0.02 },
  },
  {
    id: "everly",
    label: "Everly — Soft (female, US, 5.8 MB)",
    engineKind: "pv",
    modelPath: "web/voices/everly.pdn",
    gainDb: 1.7,
    join: { gap_scale: 0.741, lead_keep_s: 0.02 },
  },
  {
    id: "hadley",
    label: "Hadley — Calm (female, US, 5.8 MB)",
    engineKind: "pv",
    modelPath: "web/voices/hadley.pdn",
    gainDb: 2.2,
    join: { gap_scale: 0.496, lead_keep_s: 0.02 },
  },
  {
    id: "bryony",
    label: "Bryony — Warm (female, UK, 5.8 MB)",
    engineKind: "pv",
    modelPath: "web/voices/bryony.pdn",
    gainDb: 0.1,
    join: { gap_scale: 0.75, lead_keep_s: 0.02 },
  },
  {
    id: "maeve",
    label: "Maeve — Bright (female, UK, 5.8 MB)",
    engineKind: "pv",
    modelPath: "web/voices/maeve.pdn",
    gainDb: 1.4,
    join: { gap_scale: 0.756, lead_keep_s: 0.02 },
  },
  {
    id: "miles",
    label: "Miles — Resonant (male, US, 5.8 MB)",
    engineKind: "pv",
    modelPath: "web/voices/miles.pdn",
    gainDb: 2.8,
    join: { gap_scale: 0.597, lead_keep_s: 0.02 },
  },
  {
    id: "trevor",
    label: "Trevor — Lively (male, US, 5.8 MB)",
    engineKind: "pv",
    modelPath: "web/voices/trevor.pdn",
    gainDb: 1.2,
    join: { gap_scale: 0.905, lead_keep_s: 0.02 },
  },
  {
    id: "edwin",
    label: "Edwin — Crisp (male, UK, 6.9 MB)",
    engineKind: "pv",
    modelPath: "web/voices/edwin.pdn",
    gainDb: -1.8,
    join: { gap_scale: 0.92, lead_keep_s: 0.02 },
  },
  {
    id: "hugh",
    label: "Hugh — Gentle (male, UK, 5.8 MB)",
    engineKind: "pv",
    modelPath: "web/voices/hugh.pdn",
    gainDb: -1.8,
    join: { gap_scale: 0.898, lead_keep_s: 0.02 },
  },
];

export function findVoice(voiceId) {
  return VOICES.find((voice) => voice.id === voiceId) || VOICES[0];
}
