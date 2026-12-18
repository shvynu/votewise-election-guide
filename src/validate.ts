/** Request validation for the /api/ask endpoint. Pure functions, no I/O. */

export const LANGUAGES = [
  "English",
  "Hindi",
  "Bengali",
  "Tamil",
  "Telugu",
  "Marathi",
  "Gujarati",
  "Kannada",
  "Malayalam",
  "Punjabi",
  "Odia",
  "Urdu",
] as const;

export type Language = (typeof LANGUAGES)[number];

export const LIMITS = {
  maxBodyBytes: 8_192,
  maxQuestionChars: 500,
  maxHistoryTurns: 6,
  maxHistoryChars: 1_200,
} as const;

export interface HistoryTurn {
  role: "user" | "model";
  text: string;
}

export interface AskRequest {
  question: string;
  language: Language;
  history: HistoryTurn[];
}

export type Validation<T> = { ok: true; value: T } | { ok: false; error: string };

/** Collapses control characters (keeps newlines) and trims. */
export function clean(text: string): string {
  return text.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ").trim();
}

export function validateAsk(input: unknown): Validation<AskRequest> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  const body = input as Record<string, unknown>;

  if (typeof body.question !== "string") {
    return { ok: false, error: "Please type a question." };
  }
  const question = clean(body.question);
  if (question.length === 0) return { ok: false, error: "Please type a question." };
  if (question.length > LIMITS.maxQuestionChars) {
    return { ok: false, error: `Questions can be up to ${LIMITS.maxQuestionChars} characters.` };
  }

  const language = body.language ?? "English";
  if (typeof language !== "string" || !(LANGUAGES as readonly string[]).includes(language)) {
    return { ok: false, error: "Unsupported language." };
  }

  const rawHistory = body.history ?? [];
  if (!Array.isArray(rawHistory)) return { ok: false, error: "History must be a list." };
  const history: HistoryTurn[] = [];
  for (const turn of rawHistory.slice(-LIMITS.maxHistoryTurns)) {
    if (typeof turn !== "object" || turn === null) return { ok: false, error: "Invalid history entry." };
    const { role, text } = turn as Record<string, unknown>;
    if ((role !== "user" && role !== "model") || typeof text !== "string") {
      return { ok: false, error: "Invalid history entry." };
    }
    const cleaned = clean(text).slice(0, LIMITS.maxHistoryChars);
    if (cleaned) history.push({ role, text: cleaned });
  }

  return { ok: true, value: { question, language: language as Language, history } };
}
