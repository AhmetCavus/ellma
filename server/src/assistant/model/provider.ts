/**
 * ellma's own interface to a chat model. The assistant service and the admin status depend
 * only on this file; each adapter keeps its SDK, authentication and streaming format to itself.
 */

export type ToolCall = {
  /** The provider's id for the call, when it has one (OpenAI, Claude). */
  id?: string;
  function: { name: string; arguments: Record<string, unknown> };
};

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | {
      role: "assistant";
      content: string;
      tool_calls?: ToolCall[];
      /** What the provider returned for this turn, handed back unchanged on the next request. */
      replay?: unknown;
    }
  | { role: "tool"; content: string; tool_name: string; tool_call_id?: string };

/** A tool in the Chat Completions shape; Ollama uses the same one. */
export type ChatTool = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

export type ChatTurn = { toolCalls: ToolCall[]; replay?: unknown };

/** Where the model runs: on infrastructure the operator controls, or at an outside provider. */
export type ModelHosting = "local" | "external";

export interface ChatProvider {
  /** The configured model, as the provider names it. */
  readonly modelId: string;
  readonly hosting: ModelHosting;
  /** Who runs an external model, for the privacy texts ("OpenAI", "Anthropic"). */
  readonly vendor: string | null;
  /** One line for the log and the admin overview; never a key. */
  readonly description: string;
  /** Whether the provider answers and serves that model. Never throws. */
  available(signal: AbortSignal): Promise<boolean>;
  /** Yields text deltas as they arrive and returns the tool calls the model asked for. */
  streamChat(
    messages: ChatMessage[],
    tools: ChatTool[],
    signal: AbortSignal,
  ): AsyncGenerator<string, ChatTurn>;
}

export class AssistantUnavailable extends Error {
  constructor(
    reason: string,
    /** The provider's own short message, for the log. */
    readonly detail = "",
  ) {
    super(`assistant_unavailable: ${reason}`);
  }
}

/** A provider message shortened for the log. */
export function shortDetail(value: unknown): string {
  const text = value instanceof Error ? value.message : typeof value === "string" ? value : "";
  return text.replace(/\s+/g, " ").trim().slice(0, 240);
}

let active: ChatProvider | null = null;

/** Called once at startup with the configured provider (tests may pass their own). */
export function useChatProvider(provider: ChatProvider): void {
  active = provider;
}

export function chatProvider(): ChatProvider {
  if (!active) {
    throw new Error("No chat provider configured; call useChatProvider at startup.");
  }
  return active;
}

/** Non-streaming convenience for short generations such as the daily note. */
export async function completeChat(messages: ChatMessage[], signal: AbortSignal): Promise<string> {
  const stream = chatProvider().streamChat(messages, [], signal);
  let text = "";
  for (;;) {
    const next = await stream.next();
    if (next.done) {
      return text;
    }
    text += next.value;
  }
}

let availability: { provider: ChatProvider; at: number; available: boolean } | null = null;

/** The provider's availability, checked at most every 30 seconds. */
export async function cachedAvailability(now = Date.now()): Promise<boolean> {
  const provider = chatProvider();
  if (availability && availability.provider === provider && now - availability.at < 30_000) {
    return availability.available;
  }
  const available = await provider.available(AbortSignal.timeout(4000));
  availability = { provider, at: now, available };
  return available;
}
