# LinkedIn post draft (do not publish without review)

Your first vote shouldn't start with confusion.

At PromptWars (Google for Developers × Hack2skill), the challenge was election process education. First-time voters in India have to piece together registration, the electoral roll, polling booths, ID documents, polling day and results from many different government pages.

So I built VoteWise, with KAIRO (my AI sprint engineer) doing the build live, in under an hour:

✅ A six-step voter journey you can tick off as you go
✅ An "Am I ready?" checker that tells you if you're eligible, when you join the roll, and which form you need (6, 6A or 8), all computed on your device
✅ An election timeline from announcement to counting day
✅ Ask VoteWise: a Gemini-powered assistant in 12 Indian languages, strictly nonpartisan, with structured answers and links that can only point to official ECI sites

Stack: Google Gemini API (structured JSON output plus a system instruction based on ECI procedure) · TypeScript on Cloudflare Workers · vanilla HTML/CSS/JS · Vitest

🔗 Live: https://votewise.shamedihh.workers.dev
💻 Code: https://github.com/shvynu/votewise-election-guide

#PromptWars #GoogleForDevelopers #Gemini #BuildInPublic #Hack2skill
