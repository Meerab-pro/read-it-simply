// readability.js — how hard is a text to read? Uses the Flesch-Kincaid Grade Level:
//   grade = 0.39 × (words per sentence) + 11.8 × (syllables per word) − 15.59
// Long sentences and long words make the grade go up. "Grade 5" means a 10-11 year old can read it.

// Count syllables in one English word, roughly: count groups of vowels, then fix common cases.
function syllables(word) {
  let w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|[^laeiouy]ed|[^laeiouy]e)$/, ""); // silent e: "make", "liked"
  w = w.replace(/^y/, "");
  const groups = w.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function textStats(text) {
  const clean = String(text)
    .replace(/\[(EMAIL|PHONE) \d+\]/g, "contact")     // a hidden email counts as one short word
    .replace(/[•▪◦✓☐]/g, " ")
    // Skip very short lines like headings, "Dear Parent," or "Yours faithfully": they aren't real sentences
    .split("\n").filter(line => (line.match(/[A-Za-z0-9]+/g) || []).length >= 4).join("\n");
  // A sentence ends at . ! ? or a line break (lists and headings count as their own sentence)
  const sentences = clean.split(/[.!?]+(?=\s|$)|\n+/).map(s => s.trim()).filter(s => /[A-Za-z0-9]/.test(s));
  const words = clean.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || [];
  const syl = words.reduce((s, w) => s + (/^\d/.test(w) ? 1 : syllables(w)), 0);
  return { sentences: sentences.length, words: words.length, syllables: syl };
}

// Returns a whole-number grade from 1 to 18, or null if there's too little text to judge
function readingGrade(text) {
  const s = textStats(text);
  if (s.words < 10 || !s.sentences) return null;
  const grade = 0.39 * (s.words / s.sentences) + 11.8 * (s.syllables / s.words) - 15.59;
  return Math.min(18, Math.max(1, Math.round(grade)));
}

// A friendly name for a grade
function gradeWords(g) {
  if (g == null) return "";
  if (g <= 5) return "easy";
  if (g <= 8) return "fairly easy";
  if (g <= 12) return "hard";
  return "very hard";
}
