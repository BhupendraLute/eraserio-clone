import { createOpenAICompatible } from '@ai-sdk/openai-compatible';

/**
 * AI provider configuration for Architecta AI.
 *
 * Points at an OpenAI-compatible endpoint — by default OpenCode Zen
 * (https://opencode.ai/zen/v1) running the free `big-pickle` model. Every
 * value can be overridden with environment variables, so swapping in another
 * OpenAI-compatible provider (e.g. plain OpenAI via
 * AI_BASE_URL=https://api.openai.com/v1 + an OPENAI_API_KEY) needs no code
 * changes.
 */
export const AI_BASE_URL =
  process.env.AI_BASE_URL ?? process.env.OPENCODE_ZEN_BASE_URL;

export const AI_API_KEY =
  process.env.AI_API_KEY ??
  process.env.OPENCODE_ZEN_API_KEY ??
  process.env.OPENCODE_API_KEY ??
  process.env.OPENAI_API_KEY;

export const AI_MODEL = process.env.AI_MODEL ?? 'big-pickle';

export const AI_PROVIDER_NAME = process.env.AI_PROVIDER_NAME ?? 'opencode-zen';

export function isAiConfigured(): boolean {
  return Boolean(AI_API_KEY && AI_BASE_URL);
}

/** Lazily builds the language model so an unset key never crashes imports. */
export function getAiModel() {
  return createOpenAICompatible({
    name: AI_PROVIDER_NAME,
    baseURL: AI_BASE_URL ?? '',
    apiKey: AI_API_KEY,
    // Groq and some OpenAI-compatible endpoints reject `reasoning_content` when
    // `@ai-sdk/openai-compatible` replays assistant tool-call turns in multi-step runs.
    // Also default GPT-OSS reasoning effort to `low` so reasoning tokens don't
    // exhaust the completion budget before tool calls or DSL output are emitted.
    transformRequestBody: (args) => {
      const next: Record<string, unknown> = { ...args };
      if (Array.isArray(args.messages)) {
        next.messages = args.messages.map((msg) => {
          if (msg && typeof msg === 'object' && 'reasoning_content' in msg) {
            const { reasoning_content: _omitted, ...rest } = msg as Record<string, unknown>;
            return rest;
          }
          return msg;
        });
      }
      if (
        next.reasoning_effort == null &&
        typeof next.model === 'string' &&
        next.model.includes('gpt-oss')
      ) {
        next.reasoning_effort = 'low';
      }
      return next;
    },
  })(AI_MODEL);
}
