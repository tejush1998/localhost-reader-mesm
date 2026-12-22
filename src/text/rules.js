// Rule-based cleanup, always on: free, instant and offline. Handles the common
// cases where a text-to-speech voice reads web text wrongly. The optional LLM pass
// (prepare.js) does the rest.

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
function twoDigits(n) {
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
}

// 1984 → nineteen eighty-four, 2024 → twenty twenty-four, 2005 → two thousand five, 1900 → nineteen hundred
export function sayYear(y) {
  const hi = Math.floor(y / 100);
  const lo = y % 100;
  if (y >= 2000 && y < 2010) return y === 2000 ? "two thousand" : `two thousand ${ONES[lo]}`;
  if (lo === 0) return `${twoDigits(hi)} hundred`;
  return `${twoDigits(hi)} ${lo < 10 ? "oh " + ONES[lo] : twoDigits(lo)}`;
}

const ABBREVIATIONS = [
  [/\be\.g\.,?/gi, "for example,"],
  [/\bi\.e\.,?/gi, "that is,"],
  [/\betc\.(?=\s+[a-z]|\s*[,;)]|\s*$)/gi, "and so on"],
  [/\betc\.(?=\s+[A-Z])/g, "and so on."],
  [/\bvs\.?(?=\s)/gi, "versus"],
  [/\bapprox\.(?=\s)/gi, "approximately"],
  [/\bet al\.,?/gi, "and colleagues"],
  [/\bFigs?\.(?=\s*\d)/g, "Figure"],
  [/\bNo\.(?=\s*\d)/g, "number"],
  [/\bDr\.(?=\s+[A-Z])/g, "Doctor"],
  [/\bMr\.(?=\s+[A-Z])/g, "Mister"],
  [/\bMrs\.(?=\s+[A-Z])/g, "Missus"],
  [/\bMs\.(?=\s+[A-Z])/g, "Miz"],
  [/\bSt\.(?=\s+[A-Z])/g, "Saint"],
];

const SYMBOLS = [
  [/(?:~|≈|∼)\s*(?=[\d$€£])/g, "about "],
  [/\s*(?:→|⟶|=>|->)\s*/g, " to "],
  [/\s*←\s*/g, " from "],
  [/\s*≥\s*/g, " at least "],
  [/\s*≤\s*/g, " at most "],
  [/\s*±\s*/g, " plus or minus "],
  [/(?<=\d)\s*×\s*(?=\d)/g, " by "],
  [/(?<=\b\d+(?:\.\d+)?)\s?[x×](?!\w)/g, " times"],
  [/\s+&\s+/g, " and "],
  [/(?<=\d)\s*%/g, " percent"],
  [/(?<=\d)\s*°C\b/g, " degrees Celsius"],
  [/(?<=\d)\s*°F\b/g, " degrees Fahrenheit"],
  [/(?<=\d)\s*°/g, " degrees"],
  [/#(?=\d)/g, "number "],
  [/[•▪►▶◦·|]+/g, " "],
  [/\*{1,3}([^*\n]+)\*{1,3}/g, "$1"], // markdown emphasis
];

const MONEY_SCALE = { k: "thousand", K: "thousand", m: "million", M: "million", b: "billion", B: "billion", bn: "billion", tn: "trillion", T: "trillion" };
const CURRENCY = { $: "dollars", "€": "euros", "£": "pounds" };

// mesm-tts uses the compact us.plx2 + neural OOV G2P (no eSpeak NG), so many
// all-caps initialisms get pronounced like words ("AI" -> "aye", "GPU" -> "jpoo").
// Dotted form ("A.I.", "G.P.U.") makes misaki_lite spell them letter-by-letter.
const SPELLED_ACRONYMS = new RegExp(
  "\\b(" +
    [
      "AI", "AGI", "ASI", "API", "GPU", "CPU", "TPU", "NPU",
      "UI", "UX", "URL", "AWS", "GCP", "UK", "EU", "UN",
      "IPO", "CEO", "CFO", "CTO", "COO", "VC", "PE", "ML",
      "RL", "DL", "NLP", "MCP", "SDK", "CLI", "IDE", "OS",
      "VM", "PR", "CI", "CD", "DNS", "HTTP", "HTTPS", "SSH",
      "TLS", "SSL", "JWT", "PDF", "CSV", "BTC", "ETH", "ETF",
      "GDP", "CPI", "RBI", "SEC", "FTC", "DOJ", "FDA",
    ].join("|") +
    ")\\b",
  "g",
);

export function cleanText(text) {
  let t = text;

  // List markers at the start of a line ("- item", "* item", "1) item" stays).
  t = t.replace(/^[ \t]*[-*+•▪◦][ \t]+/gm, "");

  // Citations and footnote marks.
  t = t.replace(/\[(?:\d+(?:[–,-]\s*\d+)*|citation needed|[a-z]|note \d+|clarification needed|when\?|who\?)\]/gi, "");
  t = t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, "");
  t = t.replace(/\(([A-Z][A-Za-z-]+(?: et al\.)?(?: (?:and|&) [A-Z][A-Za-z-]+)?),? \d{4}[a-z]?\)/g, "");

  // URLs and emails → something sayable.
  t = t.replace(/\bhttps?:\/\/(?:www\.)?([^\s/?#]+)[^\s]*/g, (_, host) => host.replace(/\./g, " dot "));
  t = t.replace(/\bwww\.([^\s/]+)/g, (_, host) => host.replace(/\./g, " dot "));

  for (const [re, s] of ABBREVIATIONS) t = t.replace(re, s);

  t = t.replace(SPELLED_ACRONYMS, (acronym) => `${acronym.split("").join(".")}.`);

  // Money: $3.5B → 3.5 billion dollars, €20 → 20 euros.
  t = t.replace(/([$€£])\s?(\d[\d,]*(?:\.\d+)?)\s?(bn|tn|[kKmMbBT])?\b/g, (_, cur, num, scale) =>
    `${num}${scale ? " " + MONEY_SCALE[scale] : ""} ${CURRENCY[cur]}`,
  );

  for (const [re, s] of SYMBOLS) t = t.replace(re, s);

  // Ranges: 5–10 → 5 to 10, 1990–1995 → 1990 to 1995.
  t = t.replace(/(?<=\d)\s?[–—]\s?(?=\d)/g, " to ");

  // Versions: v3.11 → version 3 point 11.
  t = t.replace(/\bv(\d+(?:\.\d+)+)\b/gi, (_, v) => "version " + v.split(".").join(" point "));

  // Years: four digits from 1100 to 2099 that look like a year (not 1,000 or 2048 bits).
  t = t.replace(/(?<![\d.,$€£#-]|by )\b(1[1-9]\d\d|20\d\d)\b(?![.,]\d| by \d|\s?(?:%|percent|bits?|bytes?|[kKMG]B|px|ms|km|kg|people|users))/g, (m) => sayYear(Number(m)));
  t = t.replace(/\b(1[1-9]|20)(\d)0s\b/g, (m, a, b) => sayYear(Number(a + b + "0")) + "s").replace(/tys\b/g, "ties");

  // Thousands separators: 1,000,000 → 1000000 (otherwise read as "one, zero zero zero").
  t = t.replace(/\b(\d{1,3})((?:,\d{3})+)\b/g, (_, a, b) => a + b.replace(/,/g, ""));

  // Code identifiers: snake_case → snake case, camelCase → camel case.
  t = t.replace(/\b([a-z]+)_([a-z_]+)\b/g, (m) => m.replace(/_/g, " "));
  t = t.replace(/\b([a-z]+)([A-Z][a-z]+)+\b/g, (m) => m.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase());

  return t.replace(/[ \t]{2,}/g, " ").replace(/ +([,.;:!?])/g, "$1");
}
