# VoteWise — your first vote, step by step

**Live app:** https://votewise.shamedihh.workers.dev
**Repository:** https://github.com/shvynu/votewise-election-guide

Built for **PromptWars (Google for Developers × Hack2skill) — Election Process Education**.

## The problem

First-time voters in India find the election process confusing: how to register, how to check their name on the electoral roll, where their polling booth is, which documents to carry, what happens on polling day and how results are declared. The answers exist, but they are scattered across many government pages and written for administrators, not for an 18-year-old voting for the first time.

## The solution

VoteWise is a single, fast web app that walks a first-time voter through the whole process and answers their own questions in their own language, with a Gemini-powered assistant that stays nonpartisan and always points back to official Election Commission of India (ECI) sources.

## Features

| Feature | What it does |
| --- | --- |
| **Ask VoteWise (Gemini)** | Conversational assistant for any election-process question. Answers in 12 Indian languages (English, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Urdu) as a short summary, numbered steps, a practical tip, official links and suggested follow-up questions. Keeps short conversation context. |
| **Voter journey** | Interactive six-step guide: Register → Check the roll → Find your booth → Documents → Polling day → Results. Mark steps as done (saved on the device), and ask Gemini about any step in one tap. |
| **Am I ready to vote?** | Deterministic eligibility check from date of birth, citizenship and situation. Tells you whether you can apply now or in advance (17+), the exact qualifying date you join the roll (1 Jan / 1 Apr / 1 Jul / 1 Oct), and which form you need (Form 6, 6A or 8). Runs entirely in the browser; no personal data is sent anywhere. |
| **Election timeline** | From announcement and the Model Code of Conduct to nominations, campaign, the 48-hour silence period, polling and counting, each with an "Explain" button powered by Gemini. |

## How Google services are used

- **Gemini API (Google AI)** — the heart of the product. The Worker calls `generateContent` on the fast `gemini-3.5-flash-lite` (`GEMINI_MODEL`), retries it up to six times with backoff (overload errors return in about a second), then falls back to `gemini-3.8-flash` (`GEMINI_FALLBACK_MODEL`) when Gemini is overloaded, rate-limited or times out. Each call uses:
  - a **system instruction** that grounds the model in ECI procedure (forms, qualifying dates, accepted IDs, the three polling officers, EVM/VVPAT, NOTA, counting) and enforces strict nonpartisanship (no party/candidate opinions, no predictions, no invented election dates);
  - **structured output** (`responseMimeType: application/json` + `responseSchema`) so every answer is `{summary, steps[], tip, links[], followUps[]}` and renders as a clean, scannable card;
  - a **link whitelist**: Gemini can only choose from enum keys (`voters_portal`, `electoral_search`, `eci`, `helpline`, `know_your_candidate`); the browser maps them to real ECI URLs, so the model can never send users to a hallucinated or phishing link;
  - **multilingual answers** controlled per request, short conversation history for follow-ups, and **safety settings** for harassment, hate speech and dangerous content.

## Architecture

```
Browser (static HTML/CSS + vanilla ES modules, no framework)
   │  journey, checker, timeline run fully client-side
   │  POST /api/ask {question, language, history}
   ▼
Cloudflare Worker (TypeScript, src/worker.ts)
   ├─ validates method, content type, body size, schema   (src/validate.ts)
   ├─ per-IP rate limit (12 requests / minute)              (src/rateLimit.ts)
   ├─ Workers KV cache for first-turn answers (24 h)
   ├─ calls Gemini with schema + system instruction,        (src/gemini.ts)
   │  retries + model fallback on overload
   └─ sanitises the answer, hides upstream errors
   ▼
Google Gemini API (generativelanguage.googleapis.com)
```

Static assets are served by Workers Static Assets; only `/api/*` runs the Worker.

```
public/            index.html, styles.css, js/app.js (UI), js/checker.js (eligibility logic), js/content.js (guide content + link whitelist), _headers
src/               worker.ts, gemini.ts, validate.ts, rateLimit.ts
test/              vitest unit + API smoke tests
```

## Security

- The Gemini API key is a Cloudflare Worker **secret**; it never reaches the browser or git.
- Input validation: JSON only, 8 KB body cap, 500-character questions, whitelisted languages, history limited to 6 turns × 1,200 characters, control characters stripped.
- Per-IP rate limiting on the AI endpoint, 25 s upstream timeout, `maxOutputTokens` cap.
- Upstream errors are logged server-side and replaced with a generic message (and the 1950 helpline) for the user.
- Model output is rendered with `textContent` only (never `innerHTML`); links come from a fixed whitelist.
- Strict headers: Content-Security-Policy (`default-src 'self'`, no inline scripts or styles), `X-Frame-Options: DENY`, `nosniff`, HSTS, Referrer-Policy, Permissions-Policy.

## Accessibility

Semantic landmarks and headings, skip link, labelled form controls with error messages announced via `role="alert"`, ARIA tabs with arrow/Home/End keyboard support for the journey, `aria-live` chat log and results, visible focus rings, 44 px touch targets, high-contrast black/white/grey palette, `prefers-reduced-motion` support and a responsive layout down to 320 px.

## Efficiency

No front-end framework or build step: the whole UI is three small ES modules and one stylesheet. Static assets are cached at the edge with `Cache-Control`. First-turn Gemini answers (e.g. the journey and timeline "Explain" buttons) are cached per question and language for 24 hours in Cloudflare Workers KV, so common questions are instant and do not spend Gemini quota; follow-ups with conversation history are never cached. The eligibility checker and journey need no network calls. Gemini is only called on demand, with the fast Flash-Lite model.

## Run locally

Requires Node.js 20+.

```bash
npm install
echo "GEMINI_API_KEY=your-key" > .dev.vars   # git-ignored
npm run dev                                    # http://localhost:8787
```

## Test

```bash
npm test          # vitest: validation, eligibility checker, Gemini request/response, API smoke flow, rate limiting
npm run typecheck # tsc --noEmit
```

## Deploy

```bash
npx wrangler secret put GEMINI_API_KEY
npm run deploy
```

## Disclaimer

VoteWise is an independent educational guide and not an official ECI service. Always confirm on [voters.eci.gov.in](https://voters.eci.gov.in/) or call the Voter Helpline **1950**.

Built end to end by KAIRO, Anurag's AI sprint engineer, during PromptWars.
