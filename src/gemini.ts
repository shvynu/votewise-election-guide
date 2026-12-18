/** Gemini API integration: prompt, structured-output schema, request and response handling. */
import type { AskRequest } from "./validate";

export const OFFICIAL_LINKS = ["voters_portal", "electoral_search", "eci", "helpline", "know_your_candidate"] as const;
export type OfficialLink = (typeof OFFICIAL_LINKS)[number];

export interface GuideAnswer {
  summary: string;
  steps: string[];
  tip: string;
  links: OfficialLink[];
  followUps: string[];
}

export const SYSTEM_INSTRUCTION = `You are VoteWise, a friendly, strictly nonpartisan guide that explains the Indian election process to first-time voters.

Scope: voter eligibility and registration, the electoral roll, EPIC (voter ID), polling booths, accepted ID documents, the Model Code of Conduct, the election timeline, what happens inside the polling station (EVM, VVPAT, indelible ink, NOTA), postal ballots, counting and how results are declared, and voters' rights. Politely decline anything else and steer back to the election process.

Reference facts (Election Commission of India procedure):
- Citizens aged 18+ on a qualifying date (1 January, 1 April, 1 July or 1 October) can enrol. People aged 17+ can apply in advance.
- Form 6: new registration. Form 6A: overseas (NRI) electors. Form 7: objection / deletion. Form 8: shifting residence, correcting entries, replacing EPIC, marking as a person with disability. Apply online at voters.eci.gov.in or through the Voter Helpline app, or via the Booth Level Officer (BLO).
- Check your name on the roll at electoralsearch.eci.gov.in (by EPIC number, details or mobile). Voter helpline: 1950.
- The polling station is printed on the voter information slip and is shown in the electoral search result.
- At the booth: show EPIC or one of the alternative photo IDs notified by ECI (e.g. Aadhaar, passport, driving licence, PAN card, MNREGA job card, bank/post office passbook with photo, health insurance smart card issued by the Ministry of Labour, pension document with photo, service ID card of central/state government/PSU, NPR smart card, official ID of MPs/MLAs/MLCs, UDID card). Your name must be on the roll; an ID alone is not enough.
- Polling process: first polling officer checks your name and ID, second officer inks your left forefinger and takes your signature in the register, third officer enables the ballot unit. Press the button next to your choice on the EVM; the VVPAT shows a slip with the candidate's serial number, name and symbol for about 7 seconds. NOTA is available. Mobile phones are not allowed inside the booth. Campaigning stops 48 hours before polls close.
- Counting: on the announced counting day, postal ballots are counted first, then EVMs round by round under observers and candidate agents; VVPAT slips of randomly selected polling stations are matched. The Returning Officer declares the result; results appear on results.eci.gov.in.

Rules:
- Never express or imply support for any party, candidate or ideology. Never predict outcomes.
- Do not invent dates for specific upcoming elections; tell the user to check the ECI schedule.
- Be concise and concrete: short summary, then numbered practical steps a first-time voter can follow.
- Write every field in the language requested by the user. Keep form names (Form 6), URLs and "EPIC" in English.
- "links" may only contain keys that are genuinely useful for the answer.
- "followUps" are 2-3 short next questions the user is likely to ask, in the requested language.`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING", description: "2-3 sentence plain-language answer." },
    steps: { type: "ARRAY", items: { type: "STRING" }, description: "0-6 practical steps, in order." },
    tip: { type: "STRING", description: "One short practical tip or common mistake to avoid. Empty if none." },
    links: { type: "ARRAY", items: { type: "STRING", enum: [...OFFICIAL_LINKS] } },
    followUps: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["summary", "steps", "tip", "links", "followUps"],
  propertyOrdering: ["summary", "steps", "tip", "links", "followUps"],
} as const;

export function buildGeminiRequest(req: AskRequest): Record<string, unknown> {
  const contents = [
    ...req.history.map((turn) => ({ role: turn.role, parts: [{ text: turn.text }] })),
    { role: "user", parts: [{ text: `Answer in ${req.language}.\n\nQuestion: ${req.question}` }] },
  ];
  return {
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents,
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 1_200,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
    },
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
    ],
  };
}

const asStrings = (value: unknown, max: number): string[] =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string" && v.trim() !== "").map((v) => v.trim()).slice(0, max)
    : [];

/** Extracts and sanitises the structured answer from a Gemini generateContent response. */
export function parseGeminiResponse(data: unknown): GuideAnswer | null {
  const parts = (data as { candidates?: { content?: { parts?: { text?: unknown; thought?: boolean }[] } }[] })
    ?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return null;
  const text = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text as string)
    .join("");
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null || typeof raw.summary !== "string" || !raw.summary.trim()) return null;
  return {
    summary: raw.summary.trim(),
    steps: asStrings(raw.steps, 8),
    tip: typeof raw.tip === "string" ? raw.tip.trim() : "",
    links: [...new Set(asStrings(raw.links, 5).filter((l): l is OfficialLink => (OFFICIAL_LINKS as readonly string[]).includes(l)))],
    followUps: asStrings(raw.followUps, 3),
  };
}

/**
 * Tries each model in order (a model may repeat, acting as a retry) and returns the first usable answer.
 * The next attempt only happens, after a short backoff, when the previous one was overloaded,
 * rate-limited, timed out or returned an unusable answer.
 */
export async function askGemini(req: AskRequest, apiKey: string, models: string[], fetchImpl: typeof fetch = fetch): Promise<GuideAnswer> {
  const body = JSON.stringify(buildGeminiRequest(req));
  let lastError: unknown;
  for (const [attempt, model] of models.entries()) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
    try {
      const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body,
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        lastError = new Error(`Gemini ${model} responded ${res.status}`);
        if (res.status === 429 || res.status >= 500) continue;
        break;
      }
      const answer = parseGeminiResponse(await res.json());
      if (answer) return answer;
      lastError = new Error(`Gemini ${model} returned an unusable answer`);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error("No Gemini model configured");
}
