import { AgentChatProvider } from "./agent.js";
import { ClaudeProvider, type ClaudeOptions } from "./claude.js";
import { OllamaProvider } from "./ollama.js";
import { OpenAIChatProvider } from "./openaiChat.js";
import type { ChatProvider } from "./provider.js";

export const LLM_PROVIDERS = ["local", "openai", "claude", "agent"] as const;
export const LOCAL_PROTOCOLS = ["ollama", "openai-compatible"] as const;
const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

export type ModelSettings =
  | { provider: "agent" }
  | { provider: "openai"; model: string; apiKey: string; maxOutputTokens?: number }
  | {
      provider: "claude";
      model: string;
      apiKey: string;
      maxOutputTokens: number;
      effort?: ClaudeOptions["effort"];
    }
  | {
      provider: "local";
      protocol: "ollama";
      baseUrl: string;
      model: string;
      apiKey?: string;
      keepAlive: string;
    }
  | {
      provider: "local";
      protocol: "openai-compatible";
      baseUrl: string;
      model: string;
      apiKey?: string;
      maxOutputTokens?: number;
    };

/** Room Claude gets for a reply, thinking included, unless LLM_MAX_OUTPUT_TOKENS says otherwise. */
export const CLAUDE_DEFAULT_OUTPUT_TOKENS = 16_000;
export const DEFAULT_LOCAL_MODEL = "qwen3.5:4b";

const value = (env: NodeJS.ProcessEnv, name: string) => env[name]?.trim() || undefined;

function isHttpUrl(text: string): boolean {
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Reads which model ellma talks to. Without LLM_PROVIDER, ellma uses the local Ollama from
 * OLLAMA_* as before. Problems name settings only, never their values, so they are safe to log.
 */
export function modelSettings(env: NodeJS.ProcessEnv): {
  settings: ModelSettings | null;
  problems: string[];
} {
  const problems: string[] = [];
  const provider = value(env, "LLM_PROVIDER") ?? "local";
  const model = value(env, "LLM_MODEL");
  const maxText = value(env, "LLM_MAX_OUTPUT_TOKENS");
  const maxOutputTokens = maxText === undefined ? undefined : Number(maxText);
  if (
    maxOutputTokens !== undefined &&
    !(Number.isInteger(maxOutputTokens) && maxOutputTokens > 0)
  ) {
    problems.push("LLM_MAX_OUTPUT_TOKENS must be a positive whole number");
  }
  const limit = problems.length === 0 ? maxOutputTokens : undefined;

  if (!(LLM_PROVIDERS as readonly string[]).includes(provider)) {
    problems.push(`LLM_PROVIDER must be one of ${LLM_PROVIDERS.join(", ")}`);
    return { settings: null, problems };
  }

  if (provider === "agent") {
    // Model, address and limits are the agent's own, set in Yappai Host.
    return { settings: { provider }, problems };
  }

  if (provider === "openai" || provider === "claude") {
    const keyName = provider === "openai" ? "OPENAI_API_KEY" : "ANTHROPIC_API_KEY";
    const apiKey = value(env, keyName);
    if (!model) {
      problems.push(`LLM_MODEL is required for LLM_PROVIDER=${provider}`);
    }
    if (!apiKey) {
      problems.push(`${keyName} is required for LLM_PROVIDER=${provider}`);
    }
    const effort = value(env, "LLM_EFFORT");
    if (effort && !(EFFORTS as readonly string[]).includes(effort)) {
      problems.push(`LLM_EFFORT must be one of ${EFFORTS.join(", ")}`);
    }
    if (!model || !apiKey || problems.length > 0) {
      return { settings: null, problems };
    }
    return {
      settings:
        provider === "openai"
          ? { provider, model, apiKey, ...(limit ? { maxOutputTokens: limit } : {}) }
          : {
              provider,
              model,
              apiKey,
              maxOutputTokens: limit ?? CLAUDE_DEFAULT_OUTPUT_TOKENS,
              ...(effort ? { effort: effort as ClaudeOptions["effort"] } : {}),
            },
      problems,
    };
  }

  const protocol = value(env, "LLM_LOCAL_PROTOCOL") ?? "ollama";
  if (!(LOCAL_PROTOCOLS as readonly string[]).includes(protocol)) {
    problems.push(`LLM_LOCAL_PROTOCOL must be one of ${LOCAL_PROTOCOLS.join(", ")}`);
    return { settings: null, problems };
  }
  const apiKey = value(env, "LLM_API_KEY");
  if (protocol === "ollama") {
    const baseUrl =
      value(env, "LLM_BASE_URL") ?? value(env, "OLLAMA_URL") ?? "http://127.0.0.1:11434";
    if (!isHttpUrl(baseUrl)) {
      problems.push("LLM_BASE_URL (or OLLAMA_URL) must be an http or https address");
      return { settings: null, problems };
    }
    return {
      settings: {
        provider: "local",
        protocol,
        baseUrl,
        model: model ?? value(env, "OLLAMA_MODEL") ?? DEFAULT_LOCAL_MODEL,
        keepAlive: value(env, "OLLAMA_KEEP_ALIVE") ?? "30m",
        ...(apiKey ? { apiKey } : {}),
      },
      problems,
    };
  }
  const baseUrl = value(env, "LLM_BASE_URL");
  if (!baseUrl || !isHttpUrl(baseUrl)) {
    problems.push(
      "LLM_BASE_URL must be the server's http address, ending in /v1, for LLM_LOCAL_PROTOCOL=openai-compatible",
    );
  }
  if (!model) {
    problems.push("LLM_MODEL is required for LLM_LOCAL_PROTOCOL=openai-compatible");
  }
  if (!baseUrl || !model || problems.length > 0) {
    return { settings: null, problems };
  }
  return {
    settings: {
      provider: "local",
      protocol: "openai-compatible",
      baseUrl,
      model,
      ...(apiKey ? { apiKey } : {}),
      ...(limit ? { maxOutputTokens: limit } : {}),
    },
    problems,
  };
}

export function createChatProvider(settings: ModelSettings): ChatProvider {
  switch (settings.provider) {
    case "agent":
      return new AgentChatProvider();
    case "openai":
      return new OpenAIChatProvider({
        model: settings.model,
        apiKey: settings.apiKey,
        hosting: "external",
        ...(settings.maxOutputTokens ? { maxOutputTokens: settings.maxOutputTokens } : {}),
      });
    case "claude":
      return new ClaudeProvider({
        model: settings.model,
        apiKey: settings.apiKey,
        maxOutputTokens: settings.maxOutputTokens,
        ...(settings.effort ? { effort: settings.effort } : {}),
      });
    case "local":
      if (settings.protocol === "ollama") {
        return new OllamaProvider({
          baseUrl: settings.baseUrl,
          model: settings.model,
          keepAlive: settings.keepAlive,
          ...(settings.apiKey ? { apiKey: settings.apiKey } : {}),
        });
      }
      return new OpenAIChatProvider({
        model: settings.model,
        // The SDK needs a key; a server started without --api-key ignores it.
        apiKey: settings.apiKey ?? "not-set",
        hosting: "local",
        baseURL: settings.baseUrl,
        limitField: "max_tokens",
        ...(settings.maxOutputTokens ? { maxOutputTokens: settings.maxOutputTokens } : {}),
        extraBody: {
          temperature: 0.6,
          // Qwen3 and similar models think first unless the chat template is told not to.
          chat_template_kwargs: { enable_thinking: false },
        },
      });
  }
}
