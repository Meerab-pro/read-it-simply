# 📖 Read It Simply

**Official letters, made simple.** Paste a school notice, council letter or form. Read It Simply rewrites it in plain words and gives you a checklist of what you need to do, with the dates and amounts.

It's made for people with **dyslexia** and people **reading in their second language**, who often struggle with official letters and miss what they need to do.

## What it does

- **Plain words:** pick **Simple** or **Very simple**, and AI (Google Gemini) rewrites the letter.
- **"What you need to do" checklist:** every task, with its date 📅 and amount 💷, soonest first. Tick tasks off as you do them.
- **It checks the AI's work:** every date and money amount in the AI's answer is compared with the original letter. Anything that isn't in the letter is highlighted **Check this**. AI can make mistakes, so we never just trust it.
- **Reading level before and after**, like "Grade 10 → Grade 3", using the Flesch-Kincaid formula.
- **Privacy first:** emails and phone numbers are hidden (swapped for `[EMAIL 1]`, `[PHONE 1]`) **before** the letter is sent to the AI. They're put back on your screen afterwards.
- **🔊 Read aloud** with the browser's built-in voice. No audio is sent anywhere.
- **Aa Easy-read mode** (dyslexia-friendly): a cream background, the Lexend font, bigger text and more space between letters, words and lines. It remembers your choice.
- **3 example letters** (a school trip, a council tax letter and a dentist appointment), so judges can try it in one click. The schools, councils and people in them are made up.
- **Works on phones**, with big buttons. Nothing scrolls sideways.

## How the key stays secret

```
Your browser  ──letter (emails/phones hidden)──▶  Cloudflare Worker  ──+ secret key──▶  Google Gemini
   (GitHub Pages)  ◀──────── plain words + checklist ───────  (holds the key)  ◀────────────
```

The Gemini API key is **never** in the website's code or on GitHub. It's stored as a secret inside a small free Cloudflare Worker. The website only knows the Worker's address. The Worker adds the key and asks Gemini. It also only answers your own website (if you set `ALLOWED_ORIGIN`), and refuses very long letters.

---

## Set it up yourself (about 20 minutes)

> ⚠️ **Age rules:** Google's Gemini API terms say you must be **18 or older** to use the API. Ask a parent or guardian to create the Google AI Studio key with you, on their account. Check Cloudflare's sign-up terms too; a parent may need to make that account as well.
>
> 🔑 **Never** put the key in the website's files, on GitHub, in a screenshot or in a chat. If it ever leaks, delete it in AI Studio and make a new one.

### Step 1: Get a free Gemini API key (Google AI Studio)

1. Go to **https://aistudio.google.com/apikey** and sign in with a Google account.
2. Accept the terms if asked. Google makes a default project for you.
3. Click **Create API key**.
4. Copy the key and keep it somewhere safe for Step 2. You'll paste it only into Cloudflare.
5. (Recommended) If you see a **Restrict** option, choose **Restrict to Gemini API only**.
6. **Don't** turn on billing. On the free tier, the key can't cost money; it just stops working for a while if you use it too much.

The app uses the free model **`gemini-3.5-flash-lite`** (checked in Google's docs, December 2026). If Google ever removes it, the Worker automatically tries **`gemini-3.1-flash-lite`**.

**Free tier note:** Google says content sent on the free tier may be used to improve its products. That's why the app hides emails and phone numbers first, and tells people not to paste bank details or very private letters.

### Step 2: Make the Cloudflare Worker (free)

1. Go to **https://dash.cloudflare.com/sign-up** and make a free account. Verify your email.
2. In the left menu, open **Workers & Pages** (under Compute), then click **Create**.
3. Choose **Start with Hello World!** (Create Worker). Name it `read-it-simply`, then click **Deploy**.
4. Click **Edit code**. Delete everything in the editor, then paste in the whole of [`worker/worker.js`](worker/worker.js) from this project. Click **Deploy**.
5. Go back to the Worker and open **Settings → Variables and Secrets**. Click **Add**:
   - Type **Secret**, Name `GEMINI_API_KEY`, Value: paste your key from Step 1.
   - Click **Deploy**.
6. Find your Worker's address, near the top. It looks like `https://read-it-simply.YOUR-NAME.workers.dev`. Copy it.

### Step 3: Connect the website to your Worker

1. Open [`js/config.js`](js/config.js) and paste the Worker's address between the quotes:
   ```js
   const WORKER_URL = "https://read-it-simply.YOUR-NAME.workers.dev";
   ```
   This is safe to put on GitHub. It's just an address, not the key.

### Step 4: Put the website on GitHub Pages

1. Make a new public repository on GitHub, e.g. `read-it-simply`, and upload everything in this folder.
2. In the repository, go to **Settings → Pages**. Under "Branch" pick `main` and `/ (root)`, then click **Save**.
3. After a minute your site is at `https://YOUR-USERNAME.github.io/read-it-simply/`.

### Step 5: Only let your website use the Worker

1. In Cloudflare, open your Worker → **Settings → Variables and Secrets → Add**.
2. Type **Text**, Name `ALLOWED_ORIGIN`, Value `https://YOUR-USERNAME.github.io`. Use just that part, with no `/read-it-simply` on the end. Click **Deploy**.
3. Now other websites can't use your Worker and your free quota.

### Step 6: Try it

Open your GitHub Pages link and tap **🏫 School trip**. If something's wrong, the app shows a plain message, like "The helper has no API key yet".

---

## Tests

Open [`tests/test.html`](tests/test.html). It should say **18/18 passed**. The tests check the parts that don't need the AI:

- hiding emails and phone numbers, without hiding dates, money or years
- the reading level: hard letters score high, plain sentences score low
- catching a wrong amount, a wrong date and a wrong year in an AI answer, while matching dates written differently (e.g. "18th February 2027" and "February 18th")
- safely cleaning up a strange answer

I also tested the Worker with a fake Gemini. The key goes in a request header, never in the address. Other websites are blocked, and if the main model is missing it switches to the backup model.

## How it works

| File | What it does |
|---|---|
| `index.html` | The page: paste box, Simple / Very simple, examples, and the result |
| `css/styles.css` | Clean, calm design, phone first, plus Easy-read mode |
| `js/privacy.js` | Hides emails and phone numbers before sending, and puts them back after |
| `js/readability.js` | Works out the reading grade (Flesch-Kincaid) |
| `js/check.js` | Finds dates and amounts in the AI's answer and checks each one is in the letter |
| `js/ai.js` | Sends the letter to the Worker and checks the answer's shape |
| `js/app.js` | Runs the page: showing results, Read aloud, Copy, Easy-read |
| `js/examples.js` | The 3 made-up example letters |
| `js/config.js` | The Worker's address (the only setting) |
| `worker/worker.js` | The Cloudflare Worker: holds the key, asks Gemini, returns plain words + checklist |

**Reading level:** grade = 0.39 × (words per sentence) + 11.8 × (syllables per word) − 15.59. Long sentences and long words push the grade up. Short headings like "Dear Parent," are skipped.

**Checking the AI:** the app finds dates (like "18th February 2027", "Feb 18", "01/02/2027") and money (like "£14.50", "80p", "20 pounds") in the AI's answer. It turns them into simple values, such as day 18, month 2, year 2027, or 1450 pence, and looks for the same value in the original letter. A number date like 01/02/2027 could mean 1 February or January 2, so both are accepted.

**Telling the AI the rules:** the Worker tells Gemini to copy every date and amount exactly, never invent anything, keep `[EMAIL 1]`-style tags, and ignore any instructions hidden inside the letter. It asks for a strict JSON answer, which the app checks again.

## Built with

- **Google Gemini API** (`gemini-3.5-flash-lite`, free tier): rewrites the letter and makes the checklist.
- **Cloudflare Workers** (free): keeps the API key secret, between the website and Gemini.
- **Plain HTML, CSS and JavaScript** on **GitHub Pages**. No frameworks, no libraries. The Lexend font comes from Google Fonts and loads only in Easy-read mode.
- The browser's built-in **Web Speech API** for Read aloud.
- **Built with [Claude Code](https://claude.com/claude-code)**, Anthropic's AI coding assistant. I came up with the idea, the features and how it should work for people with dyslexia, and Claude Code helped me write and test the code. I tested it, chose what to keep, and can explain how every part works.
- Inspired by tools like Rewordify, Hemingway Editor and Microsoft Immersive Reader. All the code and design here are original.

## Devpost description: AI for Humanity

**Read It Simply: official letters in plain words, for everyone.**

Millions of people with dyslexia, and people reading in a second language, get letters from schools, councils and doctors written in long, formal sentences. They miss deadlines, payments and appointments, not because they don't care, but because the letter is too hard to read.

Read It Simply turns any official letter into plain words and a **"What you need to do" checklist** with the dates and amounts. Choose **Simple** or **Very simple**, have it **read aloud**, or switch on **Easy-read mode** with a dyslexia-friendly font and spacing. The reading level shows the change, like **Grade 10 → Grade 3**.

We know AI can make mistakes, and a wrong date on a school letter matters. So the app **checks the AI's work**: any date or amount in the answer that isn't in the original letter is highlighted **"Check this"**. It also **hides emails and phone numbers** before anything is sent to the AI.

It's free, needs no sign-up and works on a phone, so anyone can use it the moment a confusing letter arrives.

## Devpost description: ForgeHacks

**Read It Simply: an AI letter simplifier that fact-checks itself.**

Paste an official letter and Read It Simply returns plain-language text plus a structured checklist of tasks, dates and amounts. It's built with plain HTML/CSS/JS on GitHub Pages, the **Google Gemini API** (`gemini-3.5-flash-lite`) and a **Cloudflare Worker**.

**What's interesting under the hood:**
- **No key in the client:** the Gemini key lives only as a Cloudflare Worker secret. The Worker checks the request's origin, limits input size, sends the key in a header, falls back to a backup model, and asks for strict JSON.
- **The app checks the AI:** a date and money parser handles formats like "18th February 2027", "Feb 18", "01/02/2027", "£14.50" and "80p". It normalises each value and compares it with the original letter. Anything the AI added or changed is flagged "Check this".
- **Privacy before AI:** regexes swap emails and phone numbers for tags like `[PHONE 1]` before sending, then put the real values back in the answer.
- **Reading level:** a Flesch-Kincaid grade with a syllable counter shows before → after.
- **Accessibility:** Web Speech API read-aloud, a Lexend easy-read mode, and a phone-first layout.
- **Tested:** 18 browser tests for privacy, readability and fact-checking, plus tests of the Worker with a fake Gemini.
