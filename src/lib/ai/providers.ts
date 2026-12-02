import "server-only";
import { DRAFTS_JSON_SCHEMA, systemPrompt, userPrompt, type DraftInput } from "./prompt";

/** Each provider call returns the parsed {drafts: string[]} object (validated by the caller). */
export type Attempt = { name: string; run: (input: DraftInput, signal: AbortSignal) => Promise<unknown> };

/** HTTP error from an AI provider; `retriable` = overloaded/rate-limited/5xx, worth trying again or elsewhere. */
export class AiHttpError extends Error {
  constructor(
    public provider: string,
    public status: number,
    body: string,
  ) {
    super(`${provider} ${status}: ${body.slice(0, 200)}`);
  }
  get retriable() {
    return this.status === 429 || this.status >= 500;
  }
}

function gemini(model: string): Attempt {
  return {
    name: `gemini:${model}`,
    run: async (input, signal) => {
      const key = process.env.GEMINI_API_KEY;
      if (!key) throw new Error("GEMINI_API_KEY not set");
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        signal,
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt(input) }] },
          contents: [{ role: "user", parts: [{ text: userPrompt(input) }] }],
          generationConfig: {
            temperature: 0.95,
            maxOutputTokens: 800,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: { drafts: { type: "ARRAY", items: { type: "STRING" } } },
              required: ["drafts"],
            },
          },
        }),
      });
      if (!res.ok) throw new AiHttpError(`Gemini(${model})`, res.status, await res.text());
      const json = await res.json();
      const text: string | undefined = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
      if (!text) throw new Error("Gemini returned no text");
      return JSON.parse(text);
    },
  };
}

/** Groq (OpenAI-compatible chat completions, JSON mode). Fast inference — the default provider. */
function groq(model: string): Attempt {
  return {
    name: `groq:${model}`,
    run: async (input, signal) => {
      const key = process.env.GROQ_API_KEY;
      if (!key) throw new Error("GROQ_API_KEY not set");
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal,
        headers: { "content-type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt(input) },
            { role: "user", content: userPrompt(input) },
          ],
          response_format: { type: "json_object" },
          temperature: 1.0,
          max_completion_tokens: 1200,
          // gpt-oss models reason before answering; keep it short so the customer isn't kept waiting.
          ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
        }),
      });
      if (!res.ok) throw new AiHttpError(`Groq(${model})`, res.status, await res.text());
      const json = await res.json();
      const text: string | undefined = json?.choices?.[0]?.message?.content;
      if (!text) throw new Error("Groq returned no text");
      return JSON.parse(text);
    },
  };
}

const claude: Attempt = {
  name: "claude",
  run: async (input, signal) => {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new Error("ANTHROPIC_API_KEY not set");
    const model = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";
    // Forced tool call = guaranteed structured JSON.
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal,
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 1000,
        temperature: 1,
        system: systemPrompt(input),
        messages: [{ role: "user", content: userPrompt(input) }],
        tools: [{ name: "submit_drafts", description: "Return the 3 review drafts.", input_schema: DRAFTS_JSON_SCHEMA }],
        tool_choice: { type: "tool", name: "submit_drafts" },
      }),
    });
    if (!res.ok) throw new AiHttpError("Claude", res.status, await res.text());
    const json = await res.json();
    const block = json?.content?.find((c: { type: string }) => c.type === "tool_use");
    if (!block) throw new Error("Claude returned no tool_use block");
    return block.input;
  },
};

const list = (v: string | undefined, fallback: string) =>
  (v || fallback)
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);

/**
 * Ordered list of providers to try. AI_PROVIDER (groq | gemini | claude, default groq) goes first;
 * every other provider that has an API key set is kept as an automatic backup.
 * GROQ_MODEL / GEMINI_MODEL may be comma-separated lists: later models are used when earlier ones fail.
 */
export function providerChain(): Attempt[] {
  const byName: Record<string, Attempt[]> = {
    groq: process.env.GROQ_API_KEY ? list(process.env.GROQ_MODEL, "openai/gpt-oss-120b,llama-3.3-70b-versatile").map(groq) : [],
    gemini: process.env.GEMINI_API_KEY ? list(process.env.GEMINI_MODEL, "gemini-3.8-flash").map(gemini) : [],
    claude: process.env.ANTHROPIC_API_KEY ? [claude] : [],
  };
  const first = (process.env.AI_PROVIDER || "groq").toLowerCase();
  const order = [first, ...["groq", "gemini", "claude"].filter((n) => n !== first)];
  return order.flatMap((n) => byName[n] ?? []);
}
