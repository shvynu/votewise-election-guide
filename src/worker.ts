/** VoteWise Worker: serves the static app and the Gemini-backed /api/ask endpoint. */
import { askGemini, type GuideAnswer } from "./gemini";
import { RateLimiter } from "./rateLimit";
import { LIMITS, validateAsk } from "./validate";

export interface Env {
  ASSETS: Fetcher;
  GEMINI_API_KEY: string;
  GEMINI_MODEL?: string;
  GEMINI_FALLBACK_MODEL?: string;
  /** Edge cache of first-turn answers (Workers KV). */
  ANSWERS?: KVNamespace;
}

const CACHE_TTL_SECONDS = 86_400;
/** Overload errors from the fast model come back in ~1-2 s, so several retries stay well under the fallback's cost. */
const PRIMARY_ATTEMPTS = 6;

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_FALLBACK_MODEL = "gemini-3.8-flash";
const limiter = new RateLimiter(12, 60_000);

const SECURITY_HEADERS: Record<string, string> = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

export function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...SECURITY_HEADERS, ...extra } });
}

/** Cache key for a first-turn question (SHA-256 keeps it short and within KV key limits). */
async function cacheKey(question: string, language: string): Promise<string> {
  const normalised = `${language}\n${question.toLowerCase().replace(/\s+/g, " ")}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalised));
  return `ask:v1:${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export async function handleAsk(request: Request, env: Env, fetchImpl: typeof fetch = fetch): Promise<Response> {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
  if (!request.headers.get("Content-Type")?.includes("application/json")) {
    return json({ error: "Content-Type must be application/json." }, 415);
  }
  const declared = Number(request.headers.get("Content-Length") ?? 0);
  if (declared > LIMITS.maxBodyBytes) return json({ error: "Request is too large." }, 413);

  const ip = request.headers.get("CF-Connecting-IP") ?? "anonymous";
  const retryAfter = limiter.check(ip);
  if (retryAfter > 0) {
    return json({ error: "Too many questions at once. Please wait a moment." }, 429, { "Retry-After": String(retryAfter) });
  }

  const raw = await request.text();
  if (raw.length > LIMITS.maxBodyBytes) return json({ error: "Request is too large." }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Request body must be valid JSON." }, 400);
  }
  const parsed = validateAsk(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  if (!env.GEMINI_API_KEY) return json({ error: "The assistant is not configured yet." }, 503);
  const { question, language, history } = parsed.value;
  // Follow-ups depend on conversation history and are never cached.
  const store = history.length === 0 ? env.ANSWERS : undefined;
  const key = await cacheKey(question, language);
  const hit = await store?.get<GuideAnswer>(key, "json");
  if (hit) return json(hit, 200, { "X-Cache": "HIT" });
  try {
    // Gemini returns transient 503s under load: retry the fast model with backoff, then try the fallback.
    const primary = env.GEMINI_MODEL || DEFAULT_MODEL;
    const models = [...Array<string>(PRIMARY_ATTEMPTS).fill(primary), env.GEMINI_FALLBACK_MODEL || DEFAULT_FALLBACK_MODEL];
    const answer = await askGemini(parsed.value, env.GEMINI_API_KEY, models, fetchImpl);
    await store?.put(key, JSON.stringify(answer), { expirationTtl: CACHE_TTL_SECONDS });
    return json(answer);
  } catch (err) {
    console.error("ask failed", err instanceof Error ? err.message : err);
    return json({ error: "VoteWise could not answer right now. Please try again, or call the Voter Helpline 1950." }, 502);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/ask") return handleAsk(request, env);
    if (pathname === "/api/health") return json({ ok: true });
    if (pathname.startsWith("/api/")) return json({ error: "Not found." }, 404);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
