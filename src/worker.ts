/** VoteWise Worker: serves the static app and the Gemini-backed /api/ask endpoint. */
import { askGemini } from "./gemini";
import { RateLimiter } from "./rateLimit";
import { LIMITS, validateAsk } from "./validate";

export interface Env {
  ASSETS: Fetcher;
  GEMINI_API_KEY: string;
  GEMINI_MODEL?: string;
  GEMINI_FALLBACK_MODEL?: string;
}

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
  try {
    // Gemini returns transient 503s under load: retry the fast model once, then try the fallback.
    const primary = env.GEMINI_MODEL || DEFAULT_MODEL;
    const models = [primary, primary, env.GEMINI_FALLBACK_MODEL || DEFAULT_FALLBACK_MODEL];
    const answer = await askGemini(parsed.value, env.GEMINI_API_KEY, models, fetchImpl);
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
