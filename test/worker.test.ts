import { describe, expect, it, vi } from "vitest";
import { buildGeminiRequest, parseGeminiResponse } from "../src/gemini";
import { RateLimiter } from "../src/rateLimit";
import worker, { handleAsk, type Env } from "../src/worker";

const answer = {
  summary: "Yes, with another approved photo ID.",
  steps: ["Check your name on the roll.", "Carry Aadhaar or passport."],
  tip: "An ID alone is not enough.",
  links: ["electoral_search", "made_up_site"],
  followUps: ["How do I check the roll?"],
};
const geminiOk = () =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] }), { status: 200 });

const env = { ASSETS: { fetch: async () => new Response("asset") }, GEMINI_API_KEY: "test-key" } as unknown as Env;
let ip = 0;
const ask = (body: unknown, init: RequestInit = {}) =>
  new Request("https://votewise.test/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": `10.0.0.${++ip}` },
    body: typeof body === "string" ? body : JSON.stringify(body),
    ...init,
  });

describe("POST /api/ask", () => {
  it("returns a sanitised structured Gemini answer (main flow)", async () => {
    const fetchMock = vi.fn(async () => geminiOk());
    const res = await handleAsk(ask({ question: "Can I vote without voter ID?", language: "Hindi" }), env, fetchMock as typeof fetch);
    expect(res.status).toBe(200);
    const data: { summary: string; links: string[] } = await res.json();
    expect(data.summary).toBe(answer.summary);
    expect(data.links).toEqual(["electoral_search"]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain(":generateContent");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
    expect(String(init.body)).toContain("Answer in Hindi");
  });

  it("rejects bad methods, content types, JSON and oversize bodies", async () => {
    expect((await handleAsk(new Request("https://votewise.test/api/ask"), env)).status).toBe(405);
    expect((await handleAsk(ask("{}", { headers: { "Content-Type": "text/plain" } }), env)).status).toBe(415);
    expect((await handleAsk(ask("{oops"), env)).status).toBe(400);
    expect((await handleAsk(ask({ question: "x".repeat(9000) }), env)).status).toBe(413);
    expect((await handleAsk(ask({ question: "" }), env)).status).toBe(400);
  });

  it("retries the primary model, then falls back when Gemini is overloaded", async () => {
    const fetchMock = vi.fn(async (url: string) => (url.includes("primary") ? new Response("busy", { status: 503 }) : geminiOk()));
    const res = await handleAsk(
      ask({ question: "What is NOTA?" }),
      { ...env, GEMINI_MODEL: "primary", GEMINI_FALLBACK_MODEL: "backup" },
      fetchMock as unknown as typeof fetch,
    );
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      ...Array(6).fill(expect.stringContaining("primary")),
      expect.stringContaining("backup"),
    ]);
  }, 10_000);

  it("serves repeated first-turn questions from the cache, but never follow-ups", async () => {
    const store = new Map<string, string>();
    // Minimal in-memory stand-in for the two KV methods the Worker uses.
    const ANSWERS = {
      get: async (key: string) => (store.has(key) ? JSON.parse(store.get(key)!) : null),
      put: async (key: string, value: string) => void store.set(key, value),
    } as unknown as KVNamespace;
    const fetchMock = vi.fn(async () => geminiOk());
    const call = (body: unknown) => handleAsk(ask(body), { ...env, ANSWERS }, fetchMock as unknown as typeof fetch);
    expect((await call({ question: "What is NOTA?" })).headers.get("X-Cache")).toBeNull();
    const second = await call({ question: "what is  nota?" });
    expect(second.headers.get("X-Cache")).toBe("HIT");
    await call({ question: "What is NOTA?", history: [{ role: "user", text: "hi" }] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry on client errors and hides upstream errors from the client", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn(async () => new Response("quota details", { status: 400 }));
    const res = await handleAsk(ask({ question: "hi" }), env, fetchMock as unknown as typeof fetch);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain("quota");
    spy.mockRestore();
  });

  it("rate-limits a single client", async () => {
    const headers = { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.9" };
    const statuses: number[] = [];
    for (let i = 0; i < 13; i++) {
      const res = await handleAsk(ask({ question: "hi" }, { headers }), env, (async () => geminiOk()) as typeof fetch);
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 12).every((s) => s === 200)).toBe(true);
    expect(statuses[12]).toBe(429);
  });

  it("routes health, unknown API paths and static assets", async () => {
    expect((await worker.fetch(new Request("https://votewise.test/api/health"), env)).status).toBe(200);
    expect((await worker.fetch(new Request("https://votewise.test/api/nope"), env)).status).toBe(404);
    expect(await (await worker.fetch(new Request("https://votewise.test/"), env)).text()).toBe("asset");
  });
});

describe("Gemini helpers", () => {
  it("builds a JSON-schema request with history and the nonpartisan system instruction", () => {
    // Shape of the request body we build; checked here field by field.
    const body = buildGeminiRequest({ question: "q", language: "Tamil", history: [{ role: "user", text: "earlier" }] }) as unknown as {
      contents: unknown[];
      generationConfig: { responseMimeType: string };
      systemInstruction: { parts: { text: string }[] };
    };
    expect(body.contents).toHaveLength(2);
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.systemInstruction.parts[0].text).toContain("nonpartisan");
  });

  it("returns null for blocked or malformed responses", () => {
    expect(parseGeminiResponse({ candidates: [] })).toBeNull();
    expect(parseGeminiResponse({ candidates: [{ content: { parts: [{ text: "not json" }] } }] })).toBeNull();
    expect(parseGeminiResponse({ candidates: [{ content: { parts: [{ text: '{"summary":""}' }] } }] })).toBeNull();
  });
});

describe("RateLimiter", () => {
  it("resets after the window", () => {
    const limiter = new RateLimiter(1, 1000);
    expect(limiter.check("a", 0)).toBe(0);
    expect(limiter.check("a", 500)).toBe(1);
    expect(limiter.check("a", 1000)).toBe(0);
  });
});
