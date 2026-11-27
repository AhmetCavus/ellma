import Anthropic from "@anthropic-ai/sdk";
import type {
  BetaContentBlockParam,
  BetaMessageParam,
  BetaToolResultBlockParam,
} from "@anthropic-ai/sdk/resources/beta/messages/messages";
import {
  AssistantUnavailable,
  shortDetail,
  type ChatMessage,
  type ChatProvider,
  type ChatTool,
  type ChatTurn,
  type ToolCall,
} from "./provider.js";

export type ClaudeOptions = {
  model: string;
  apiKey: string;
  maxOutputTokens: number;
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
};

/** Models that accept the server-side refusal fallback; others would reject the field. */
const FALLBACK_MODELS = /^claude-(fable-5-[12]|opus-5(-5)?|sonnet-5-5)$/;

/**
 * Turns ellma's messages into the Messages API's: the first system message becomes `system`,
 * later ones (the snapshot of the user's goals) become context in the user turn, assistant
 * turns are replayed exactly as Claude returned them, and tool results go back in one user
 * message after the turn that asked for them.
 */
export function toClaude(messages: ChatMessage[]): {
  system: string;
  messages: BetaMessageParam[];
} {
  const system: string[] = [];
  const result: BetaMessageParam[] = [];
  const userBlocks = (): BetaContentBlockParam[] => {
    const last = result.at(-1);
    if (last?.role === "user" && Array.isArray(last.content)) {
      return last.content;
    }
    const blocks: BetaContentBlockParam[] = [];
    result.push({ role: "user", content: blocks });
    return blocks;
  };
  for (const message of messages) {
    switch (message.role) {
      case "system":
        if (result.length === 0) {
          system.push(message.content);
        } else {
          userBlocks().push({ type: "text", text: `[Context from ellma]\n${message.content}` });
        }
        break;
      case "user":
        userBlocks().push({ type: "text", text: message.content });
        break;
      case "assistant": {
        const replay = message.replay as BetaContentBlockParam[] | undefined;
        const content: BetaContentBlockParam[] = replay ?? [
          ...(message.content ? [{ type: "text" as const, text: message.content }] : []),
          ...(message.tool_calls ?? []).map((call) => ({
            type: "tool_use" as const,
            id: call.id ?? call.function.name,
            name: call.function.name,
            input: call.function.arguments,
          })),
        ];
        if (content.length > 0) {
          result.push({ role: "assistant", content });
        }
        break;
      }
      case "tool": {
        const block: BetaToolResultBlockParam = {
          type: "tool_result",
          tool_use_id: message.tool_call_id ?? message.tool_name,
          content: message.content,
        };
        userBlocks().push(block);
        break;
      }
    }
  }
  return { system: system.join("\n\n"), messages: result };
}

/** Anthropic's Messages API, streamed, with ellma's tools as client tools. */
export class ClaudeProvider implements ChatProvider {
  readonly hosting = "external" as const;
  readonly vendor = "Anthropic";
  readonly modelId: string;
  readonly description: string;
  private readonly client: Anthropic;

  constructor(private readonly options: ClaudeOptions) {
    this.modelId = options.model;
    this.description = `claude (${options.model})`;
    this.client = new Anthropic({ apiKey: options.apiKey, maxRetries: 2, timeout: 5 * 60 * 1000 });
  }

  async available(signal: AbortSignal): Promise<boolean> {
    try {
      await this.client.models.retrieve(this.modelId, {}, { signal });
      return true;
    } catch {
      return false;
    }
  }

  async *streamChat(
    messages: ChatMessage[],
    tools: ChatTool[],
    signal: AbortSignal,
  ): AsyncGenerator<string, ChatTurn> {
    const { system, messages: conversation } = toClaude(messages);
    const fallback = FALLBACK_MODELS.test(this.modelId);
    const params: Parameters<Anthropic["beta"]["messages"]["stream"]>[0] = {
      model: this.modelId,
      max_tokens: this.options.maxOutputTokens,
      ...(system ? { system } : {}),
      messages: conversation,
      ...(tools.length > 0
        ? {
            tools: tools.map(({ function: tool }) => ({
              name: tool.name,
              description: tool.description,
              input_schema: tool.parameters as { type: "object" },
            })),
          }
        : {}),
      ...(this.options.effort ? { output_config: { effort: this.options.effort } } : {}),
      // A declined request is retried on a suitable model inside the same call.
      ...(fallback
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    };
    let final;
    try {
      const stream = this.client.beta.messages.stream(params, { signal });
      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          yield event.delta.text;
        }
      }
      final = await stream.finalMessage();
    } catch (error) {
      if (signal.aborted) {
        throw error;
      }
      throw this.translate(error);
    }
    if (final.stop_reason === "refusal") {
      throw new AssistantUnavailable("refused");
    }
    if (final.stop_reason === "max_tokens") {
      // A cut-off call would act on half an argument; the text so far stands.
      return { toolCalls: [] };
    }
    const toolCalls: ToolCall[] = [];
    for (const block of final.content) {
      if (block.type === "tool_use") {
        const input = block.input;
        toolCalls.push({
          id: block.id,
          function: {
            name: block.name,
            arguments:
              input && typeof input === "object" && !Array.isArray(input)
                ? (input as Record<string, unknown>)
                : {},
          },
        });
      }
    }
    // Thinking and tool-use blocks must come back unchanged in the next request of this turn.
    return { toolCalls, replay: final.content };
  }

  private translate(error: unknown): AssistantUnavailable {
    const detail = shortDetail(error);
    if (error instanceof Anthropic.APIConnectionError) {
      return new AssistantUnavailable("unreachable", detail);
    }
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError
    ) {
      return new AssistantUnavailable("auth", detail);
    }
    if (error instanceof Anthropic.NotFoundError) {
      return new AssistantUnavailable("model_not_found", detail);
    }
    if (error instanceof Anthropic.RateLimitError) {
      return new AssistantUnavailable("rate_limited", detail);
    }
    if (error instanceof Anthropic.BadRequestError) {
      return new AssistantUnavailable("bad_request", detail);
    }
    return new AssistantUnavailable("provider_error", detail);
  }
}
