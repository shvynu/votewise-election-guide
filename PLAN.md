# VoteWise — Plan

**User:** first-time voters in India (18–21, students, people who just moved cities).
**Problem:** registration, roll verification, booth lookup, ID documents, polling-day procedure and result declaration are scattered across many government pages and hard to follow.

## Core features
1. **Ask VoteWise (Gemini)** — conversational assistant, answers in 12 Indian languages, returns structured steps, a tip, official links (whitelisted) and follow-up questions.
2. **Voter Journey** — interactive 6-step guide (Register → Check roll → Find booth → Documents → Polling day → Results) with a saved progress checklist.
3. **Am I ready? checker** — deterministic eligibility + "which form do I need" (Form 6 / 6A / 8) from date of birth and situation.
4. **Election timeline** — announcement → nomination → campaign → silence period → polling → counting, each with one-tap "Explain" via Gemini.

## Gemini usage
Server-side call to the Gemini API (`generateContent`) with a nonpartisan system instruction grounded in ECI procedure, JSON-schema structured output, language control and short conversation history.

## Stack
TypeScript Cloudflare Worker (API + security) + static assets (semantic HTML, CSS, vanilla ES modules). Vitest for tests.

## Deploy
Cloudflare Workers with static assets; `GEMINI_API_KEY` as a Worker secret.
