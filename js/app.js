// app.js — runs the page: the buttons, showing the answer, read aloud and easy-read mode.

const $ = id => document.getElementById(id);
let level = "simple";
let last = null;   // the last answer, for Read aloud and Copy

function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const kid of kids) if (kid != null && kid !== false) node.append(kid);
  return node;
}

// ---------- The main button ----------
async function simplify() {
  const original = $("letter").value.trim();
  $("error").textContent = "";
  if (original.length < 40) { $("error").textContent = "Paste a letter first (or tap an example)."; return; }
  if (original.length > 8000) { $("error").textContent = "That letter is very long. Paste up to about 8,000 characters (2 pages)."; return; }

  stopSpeaking();
  const hidden = hidePrivate(original);                // 1. hide emails and phone numbers
  const btn = $("goBtn");
  btn.disabled = true;
  btn.textContent = "Simplifying…";
  btn.classList.add("busy");
  try {
    const answer = await askAI(hidden.safe, level);     // 2. ask the AI (through our Worker)
    // 3. put the real emails/phone numbers back, so you can use them
    answer.plain = restorePrivate(answer.plain, hidden.found);
    answer.actions.forEach(a => { for (const k of ["task", "date", "amount"]) a[k] = restorePrivate(a[k], hidden.found); });
    showResult(original, answer, hidden);               // 4. check the answer and show it
  } catch (e) {
    $("error").textContent = e.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Make it simple";
    btn.classList.remove("busy");
  }
}

// ---------- Show the answer ----------
// Writes text into a box, making dates and money bold, and marking any we
// couldn't find in the original letter with "Check this". Returns how many need checking.
function writeChecked(box, text, original) {
  const facts = checkFacts(original, text);
  let at = 0;
  const bad = new Set();
  for (const f of facts) {
    if (f.start > at) box.append(text.slice(at, f.start));
    if (f.ok) {
      box.append(el("strong", { class: "fact" }, f.text));
    } else {
      bad.add(f.text.toLowerCase());
      box.append(el("mark", { class: "check", title: "We couldn't find this in your letter" }, f.text,
        el("span", { class: "tag" }, " Check this")));
    }
    at = f.end;
  }
  if (at < text.length) box.append(text.slice(at));
  return { bad, all: facts.map(f => f.text.toLowerCase()) };
}

function showResult(original, answer, hidden) {
  last = answer;
  // Count each different date or amount once, even if it appears in several places
  const badSet = new Set(), allSet = new Set();
  const add = r => { r.bad.forEach(x => badSet.add(x)); r.all.forEach(x => allSet.add(x)); };

  // What you need to do
  $("actions").replaceChildren(...answer.actions.map((a, i) => {
    const task = el("span", { class: "task" });
    add(writeChecked(task, a.task, original));
    const chips = el("span", { class: "chips" });
    if (a.date && !a.task.includes(a.date)) { const c = el("span", { class: "chip" }, "📅 "); add(writeChecked(c, a.date, original)); chips.append(c); }
    if (a.amount && !a.task.includes(a.amount)) { const c = el("span", { class: "chip" }, "💷 "); add(writeChecked(c, a.amount, original)); chips.append(c); }
    return el("li", {}, el("label", { class: "action" },
      el("input", { type: "checkbox", "aria-label": `Done: ${a.task}` }),
      el("span", { class: "action-text" }, task, chips.childNodes.length ? chips : null)));
  }));
  $("noActions").hidden = answer.actions.length > 0;

  // In plain words: one paragraph per blank line
  const plain = $("plain");
  plain.replaceChildren();
  for (const para of answer.plain.split(/\n\s*\n/)) {
    if (!para.trim()) continue;
    const p = el("p");
    add(writeChecked(p, para.trim(), original));
    plain.append(p);
  }

  // Reading level before → after
  const before = readingGrade(original), after = readingGrade(answer.plain);
  $("gradeBefore").textContent = before ? `Grade ${before}` : "–";
  $("gradeAfter").textContent = after ? `Grade ${after}` : "–";
  $("gradeWords").textContent = before && after ? `From ${gradeWords(before)} to ${gradeWords(after)} to read` : "";

  // Did the AI keep the facts right?
  const bad = badSet.size, total = allSet.size;
  const box = $("checkBox");
  box.className = `check-box ${bad ? "warn" : "ok"}`;
  box.textContent = !total ? "ℹ️ No dates or money amounts to check."
    : bad ? `⚠️ ${bad} date${bad === 1 ? "" : "s"} or amount${bad === 1 ? "" : "s"} ${bad === 1 ? "isn't" : "aren't"} in your letter. ${bad === 1 ? "It's" : "They're"} marked “Check this”.`
    : `✅ All ${total} date${total === 1 ? "" : "s"} and amount${total === 1 ? "" : "s"} match your letter.`;

  // What we hid
  const parts = [];
  if (hidden.emails) parts.push(`${hidden.emails} email${hidden.emails === 1 ? "" : "s"}`);
  if (hidden.phones) parts.push(`${hidden.phones} phone number${hidden.phones === 1 ? "" : "s"}`);
  $("hidNote").textContent = parts.length ? `🔒 We hid ${parts.join(" and ")} before sending your letter to the AI.` : "";

  $("result").hidden = false;
  $("result").scrollIntoView({ behavior: "smooth", block: "start" });
  $("result").focus({ preventScroll: true });
}

// ---------- Read aloud (the browser's own voice, nothing is sent anywhere) ----------
const canSpeak = "speechSynthesis" in window;
function speakText() {
  if (!last) return "";
  const todo = last.actions.length ? "What you need to do. " + last.actions.map((a, i) =>
    `${i + 1}. ${a.task}${a.date && !a.task.includes(a.date) ? ". Date: " + a.date : ""}${a.amount && !a.task.includes(a.amount) ? ". Amount: " + a.amount : ""}.`).join(" ") : "";
  return `${todo} In plain words. ${last.plain}`.replace(/\s+/g, " ");
}
function toggleSpeak() {
  if (speechSynthesis.speaking) { stopSpeaking(); return; }
  const u = new SpeechSynthesisUtterance(speakText());
  u.rate = 0.9;                        // a little slower than normal is easier to follow
  u.lang = "en-GB";
  const voice = speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith("en"));
  if (voice) u.voice = voice;
  u.onend = u.onerror = () => { $("speakBtn").textContent = "🔊 Read aloud"; };
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
  $("speakBtn").textContent = "⏹ Stop";
}
function stopSpeaking() {
  if (canSpeak) speechSynthesis.cancel();
  $("speakBtn").textContent = "🔊 Read aloud";
}

// ---------- Copy ----------
async function copyResult() {
  if (!last) return;
  const text = (last.actions.length ? "What you need to do:\n" + last.actions.map(a =>
    `- ${a.task}${a.date && !a.task.includes(a.date) ? ` (${a.date})` : ""}${a.amount && !a.task.includes(a.amount) ? ` (${a.amount})` : ""}`).join("\n") + "\n\n" : "") +
    "In plain words:\n" + last.plain;
  try { await navigator.clipboard.writeText(text); showToast("Copied."); }
  catch { showToast("Couldn't copy here. Select the text and copy it yourself."); }
}

// ---------- Easy-read mode (dyslexia-friendly) ----------
function setEasy(on) {
  document.documentElement.classList.toggle("easy", on);
  $("easyBtn").setAttribute("aria-pressed", String(on));
  if (on && !document.getElementById("lexendFont")) {
    // Lexend is a free font designed to make reading easier. Only loaded when you turn this on.
    document.head.append(el("link", { id: "lexendFont", rel: "stylesheet",
      href: "https://fonts.googleapis.com/css2?family=Lexend:wght@400;600;700&display=swap" }));
  }
  try { localStorage.setItem("ris.easy", on ? "1" : "0"); } catch { /* fine */ }
}

// ---------- Toast ----------
let toastTimer;
function showToast(text) {
  const t = $("toast");
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2500);
}

// ---------- Wire up ----------
document.querySelectorAll(".seg button").forEach(b => b.addEventListener("click", () => {
  level = b.dataset.level;
  document.querySelectorAll(".seg button").forEach(x => x.setAttribute("aria-checked", String(x === b)));
}));
EXAMPLES.forEach(ex => $("exampleBtns").append(el("button", { class: "btn chip-btn", type: "button", onclick: () => {
  $("letter").value = ex.text;
  $("error").textContent = "";
  simplify();
} }, ex.label)));
$("goBtn").addEventListener("click", simplify);
$("copyBtn").addEventListener("click", copyResult);
if (canSpeak) $("speakBtn").addEventListener("click", toggleSpeak);
else $("speakBtn").hidden = true;
$("easyBtn").addEventListener("click", () => setEasy(!document.documentElement.classList.contains("easy")));
setEasy(document.documentElement.classList.contains("easy"));
