# VoteWise — 3-minute demo script

**Live:** https://votewise.shamedihh.workers.dev · **Code:** https://github.com/shvynu/votewise-election-guide

## 0:00 – 0:30 · The problem
"Every year, millions of Indians turn eighteen. Their first vote should be exciting, but the first thing they meet is confusion: Which form? Is my name on the roll? Where is my booth? Can I vote without my voter ID card? The answers exist, but they are spread across many government pages written for officials, not first-time voters. VoteWise puts the whole journey in one place, in plain language, in your language."

## 0:30 – 1:00 · The voter journey
*Open the live app. Scroll to "Your voter journey".*
"Here is the full process as six steps: register, check the roll, find your booth, documents, polling day and results. I can move through them with the keyboard. Each step tells me what to do and when. When I finish a step I tick it, and the progress bar remembers it on my device."

## 1:00 – 1:30 · Am I ready?
*Enter a date of birth about 17 years and 10 months ago, choose "I have never registered", then Check.*
"I'm seventeen. VoteWise tells me I can already apply in advance with Form 6, and the exact qualifying date I'll join the roll. That's deterministic logic and runs entirely in the browser, so no personal data leaves the phone. If I'd moved cities, it would send me to Form 8 instead."

## 1:30 – 2:20 · Ask VoteWise, powered by Gemini
*Click "Ask a follow-up", then type: "I just moved to Pune for college. How do I vote there?" Then switch the language to Hindi and ask "Can I vote without my voter ID card?"*
"This is Gemini at work. It answers with a short summary, numbered steps, a practical tip and buttons to official ECI sites. Those links come from a whitelist: Gemini picks a key, never a URL, so it can't send anyone to a fake site. Now in Hindi: the same quality, in the user's language, across 12 Indian languages. The follow-up chips are generated too, so a nervous first-timer always knows what to ask next. And it is strictly nonpartisan: ask it who to vote for and it politely steers back to the process."

## 2:20 – 2:40 · Timeline
*Scroll to "How an election unfolds", click "Explain" on "Silence period".*
"From the announcement and the Model Code of Conduct to counting day. One tap and Gemini explains any stage simply."

## 2:40 – 3:00 · How KAIRO built it, and what's next
"KAIRO, my AI sprint engineer, built this live in under an hour: a TypeScript Cloudflare Worker that keeps the Gemini key server-side, validates and rate-limits every request and uses Gemini's structured JSON output, a no-framework front end with full keyboard and screen-reader support, and 21 automated tests. Next: voice questions for voters who prefer to speak, grounding with Google Search for live election schedules, and a polling-booth map with Google Maps. VoteWise: your first vote, step by step."
