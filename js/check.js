// check.js — check the AI's work. AI can make mistakes, so we never just trust it.
// We find every DATE and AMOUNT OF MONEY in the AI's answer and look for the same one in
// the original letter. Anything we can't find there gets highlighted as "Check this".

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const MONTH = "(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)";
const ORD = "(?:st|nd|rd|th)?";
const YEAR = "(?:,?\\s+(\\d{4}))?";

const monthNum = name => MONTHS[name.slice(0, 3).toLowerCase()];
const fullYear = y => (y ? (y.length === 2 ? 2000 + +y : +y) : null);
const okDay = d => d >= 1 && d <= 31;

// Each pattern turns a match into one or more possible dates {d, m, y}
const DATE_PATTERNS = [
  // 12 March 2026, 3rd of March, 12 Mar
  { re: new RegExp(`\\b(\\d{1,2})${ORD}(?:\\s+of)?\\s+${MONTH}\\.?${YEAR}\\b`, "gi"),
    read: m => [{ d: +m[1], m: monthNum(m[2]), y: fullYear(m[3]) }] },
  // March 12, 2026 / March 12th
  { re: new RegExp(`\\b${MONTH}\\.?\\s+(\\d{1,2})${ORD}${YEAR}\\b`, "gi"),
    read: m => [{ d: +m[2], m: monthNum(m[1]), y: fullYear(m[3]) }] },
  // 12/03/2026 — could be 12 March (UK) or December 3 (US), so we accept either
  { re: /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/g,
    read: m => [{ d: +m[1], m: +m[2], y: fullYear(m[3]) }, { d: +m[2], m: +m[1], y: fullYear(m[3]) }].filter(x => x.m >= 1 && x.m <= 12) },
  // "the 14th" (a day with no month)
  { re: /\bthe\s+(\d{1,2})(?:st|nd|rd|th)\b/gi, read: m => [{ d: +m[1], m: null, y: null }] },
];

// Money: £12.50, $1,200, €5, Rs 500, 50p, 12 pounds, 30 cents
const MONEY_PATTERNS = [
  { re: /(?:£|\$|€|₹|\bRs\.?\s?|\bPKR\s?|\bUSD\s?|\bGBP\s?|\bEUR\s?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/gi,
    read: m => +m[1].replace(/,/g, "") * 100 + +(m[2] || "0").padEnd(2, "0") },
  { re: /\b(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s?(pounds?|dollars?|euros?|rupees?)\b/gi,
    read: m => +m[1].replace(/,/g, "") * 100 + +(m[2] || "0").padEnd(2, "0") },
  { re: /\b(\d+)\s?(p|pence|cents?)\b/gi, read: m => +m[1] },
];

// Find every date and amount in a text, with where it is: [{kind, text, start, end, dates|cents}]
function findFacts(text) {
  const hits = [];
  for (const p of DATE_PATTERNS) {
    for (const m of text.matchAll(p.re)) {
      const dates = p.read(m).filter(x => okDay(x.d));
      if (dates.length) hits.push({ kind: "date", text: m[0], start: m.index, end: m.index + m[0].length, dates });
    }
  }
  for (const p of MONEY_PATTERNS) {
    for (const m of text.matchAll(p.re)) {
      hits.push({ kind: "money", text: m[0], start: m.index, end: m.index + m[0].length, cents: p.read(m) });
    }
  }
  // If two hits overlap (like "the 14th" inside "the 14th of May"), keep the longer one
  hits.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const kept = [];
  for (const h of hits) if (!kept.length || h.start >= kept[kept.length - 1].end) kept.push(h);
  return kept;
}

// Are these two dates the same day? Missing months or years count as "could be".
const sameDate = (a, b) => a.d === b.d && (a.m == null || b.m == null || a.m === b.m) && (a.y == null || b.y == null || a.y === b.y);

// Check every fact in the AI's answer against the original letter.
// Returns the answer's facts, each with ok: true (found in the letter) or false (check this!)
function checkFacts(original, answer) {
  const inLetter = findFacts(original);
  const letterDates = inLetter.filter(f => f.kind === "date").flatMap(f => f.dates);
  const letterMoney = new Set(inLetter.filter(f => f.kind === "money").map(f => f.cents));
  return findFacts(answer).map(f => ({
    ...f,
    ok: f.kind === "money" ? letterMoney.has(f.cents) : f.dates.some(d => letterDates.some(l => sameDate(d, l))),
  }));
}
