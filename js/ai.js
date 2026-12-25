// ai.js — send the (already hidden) letter to our Cloudflare Worker, which asks Gemini.
// The site never talks to Google directly and never sees the API key.

async function askAI(safeText, level) {
  if (!WORKER_URL) {
    throw new Error("The AI helper isn't set up yet. Put your Cloudflare Worker address in js/config.js (see the README).");
  }
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 45000);
  let res;
  try {
    res = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: safeText, level }),
      signal: stop.signal,
    });
  } catch (e) {
    throw new Error(e.name === "AbortError"
      ? "The AI took too long to answer. Please try again."
      : "Couldn't reach the AI helper. Check your internet connection and try again.");
  } finally {
    clearTimeout(timer);
  }
  let data = null;
  try { data = await res.json(); } catch { /* not JSON */ }
  if (!res.ok || !data) throw new Error((data && data.error) || "The AI had a problem. Please try again.");
  return cleanAnswer(data);
}

// Never trust the shape of an answer: keep only text we expect
function cleanAnswer(data) {
  const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const plain = str(data.plain, 6000);
  const actions = (Array.isArray(data.actions) ? data.actions : []).slice(0, 15)
    .map(a => ({ task: str(a && a.task, 300), date: str(a && a.date, 80), amount: str(a && a.amount, 60) }))
    .filter(a => a.task);
  if (!plain) throw new Error("The AI's answer was empty. Please try again.");
  return { plain, actions };
}
