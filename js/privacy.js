// privacy.js — hide emails and phone numbers BEFORE the letter is sent to the AI.
// "office@school.org" becomes "[EMAIL 1]", "0161 496 0123" becomes "[PHONE 1]".
// We keep a list of what we hid, so we can put the real ones back in the answer on your screen.

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// A phone number: starts with + or a digit, then digits, spaces, dashes or brackets, ends with a digit.
const PHONE_RE = /(?<![\w/.,:£$€₹])\+?\(?\d[\d\s\-()]{5,}\d(?![\w/:%])/g;

function hidePrivate(text) {
  const found = [];               // [{ tag: "[EMAIL 1]", value: "office@school.org" }]
  const counts = { EMAIL: 0, PHONE: 0 };
  const swap = kind => value => {
    const same = found.find(f => f.value === value);   // the same email twice gets the same tag
    if (same) return same.tag;
    const tag = `[${kind} ${++counts[kind]}]`;
    found.push({ tag, value, kind });
    return tag;
  };
  let safe = text.replace(EMAIL_RE, swap("EMAIL"));
  safe = safe.replace(PHONE_RE, match => {
    const digits = match.replace(/\D/g, "").length;
    if (digits < 7 || digits > 15) return match;       // too short or long to be a phone number
    if (/^(19|20)\d\d\s*(-|to)\s*(19|20)\d\d$/.test(match.trim())) return match; // "2025-2026" is years
    // Keep any space before/after the number outside the tag
    const lead = match.match(/^\s*/)[0], trail = match.match(/\s*$/)[0];
    return lead + swap("PHONE")(match.trim()) + trail;
  });
  return { safe, found, emails: counts.EMAIL, phones: counts.PHONE };
}

// Put the real emails and phone numbers back into the AI's answer
function restorePrivate(text, found) {
  let out = String(text);
  for (const f of found) out = out.split(f.tag).join(f.value);
  return out;
}
