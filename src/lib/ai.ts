import { z } from "zod";

/**
 * Interchangeable LLM provider boundary.
 *
 * Any OpenAI-compatible chat-completions endpoint can be used:
 *   LLM_BASE_URL, LLM_API_KEY, LLM_MODEL, LLM_MAX_TOKENS
 *
 * When no key is configured, callers receive `source: "unavailable"` and are
 * expected to fall back to the deterministic rule-based engine. Every insight
 * surfaced in the UI carries its source so AI text is never mistaken for the
 * only signal (and rule-based text is never dressed up as AI).
 */

export interface AiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  maxTokens: number;
  timeoutMs: number;
}

export function aiConfig(): AiConfig | null {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) return null;
  return {
    baseUrl: (process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, ""),
    apiKey,
    model: process.env.LLM_MODEL ?? "gpt-4o-mini",
    maxTokens: Number(process.env.LLM_MAX_TOKENS ?? 700),
    timeoutMs: 12_000,
  };
}

export function aiEnabled(): boolean {
  return aiConfig() !== null;
}

export type AiResult<T> =
  | { ok: true; data: T; source: "ai" }
  | { ok: false; error: string; source: "ai" | "unavailable" };

interface ChatMessage {
  role: "system" | "user";
  content: string;
}

/** Minimal JSON extraction — tolerates fenced code blocks and leading prose. */
function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1]! : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("No JSON object in model output");
  return JSON.parse(candidate.slice(start, end + 1));
}

/**
 * Calls the model and validates the response against `schema`.
 * Failures (timeout, bad JSON, schema mismatch) are returned, never thrown,
 * so routes can degrade to the rule-based engine.
 */
export async function generateStructured<T>(
  messages: ChatMessage[],
  schema: z.ZodType<T>,
  options: { maxTokens?: number } = {},
): Promise<AiResult<T>> {
  const config = aiConfig();
  if (!config) return { ok: false, error: "No LLM credentials configured", source: "unavailable" };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.2,
        max_tokens: options.maxTokens ?? config.maxTokens,
        response_format: { type: "json_object" },
      }),
    });
    if (!response.ok) {
      return { ok: false, error: `LLM HTTP ${response.status}`, source: "ai" };
    }
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return { ok: false, error: "Empty model response", source: "ai" };
    const parsed = extractJson(content);
    const validated = schema.safeParse(parsed);
    if (!validated.success) {
      return {
        ok: false,
        error: `Schema mismatch: ${validated.error.issues[0]?.message ?? "invalid"}`,
        source: "ai",
      };
    }
    return { ok: true, data: validated.data, source: "ai" };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.name === "AbortError"
          ? "LLM request timed out"
          : error.message
        : "LLM request failed";
    return { ok: false, error: message, source: "ai" };
  } finally {
    clearTimeout(timer);
  }
}
