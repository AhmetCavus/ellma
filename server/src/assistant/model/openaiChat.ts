import OpenAI from "openai";
import type {
  ChatCompletionCreateParamsStreaming,
  ChatCompletionMessageParam,
} from "openai/resources/chat/completions";
import { parseArguments } from "./ollama.js";
import {
  AssistantUnavailable,
  shortDetail,
  type ChatMessage,
  type ChatProvider,
  type ChatTool,
  type ChatTurn,
  type ModelHosting,
  type ToolCall,
} from "./provider.js";

export type OpenAIChatOptions = {
  model: string;
  apiKey: string;
  hosting: ModelHosting;
  /** Left out for api.openai.com; for vLLM, for example http://192.168.1.20:8000/v1. */
  baseURL?: string;
  maxOutputTokens?: number;
  /** The field the server reads that limit from. */
  limitField?: "max_completion_tokens" | "max_tokens";
  /** Runtime-specific request fields (temperature, chat template options). */
  extraBody?: Record<string, unknown>;
};

function toOpenAI(message: ChatMessage): ChatCompletionMessageParam {
  switch (message.role) {
    case "assistant":
      return {
        role: "assistant",
        content: message.content,
        ...(message.tool_calls?.length
          ? {
              tool_calls: message.tool_calls.map((call) => ({
                id: call.id ?? call.function.name,
                type: "function" as const,
                function: {
                  name: call.function.name,
                  arguments: JSON.stringify(call.function.arguments),
                },
              })),
            }
          : {}),
      };
    case "tool":
      return {
        role: "tool",
        tool_call_id: message.tool_call_id ?? message.tool_name,
        content: message.content,
      };
    default:
      return { role: message.role, content: message.content };
  }
}

/** The Chat Completions protocol: hosted OpenAI, or a self-hosted server such as vLLM. */
export class OpenAIChatProvider implements ChatProvider {
  readonly modelId: string;
  readonly hosting: ModelHosting;
  readonly vendor: string | null;
  readonly description: string;
  private readonly client: OpenAI;

  constructor(private readonly options: OpenAIChatOptions) {
    this.modelId = options.model;
    this.hosting = options.hosting;
    this.vendor = options.hosting === "external" ? "OpenAI" : null;
    this.description = options.baseURL
      ? `openai-compatible at ${new URL(options.baseURL).host} (${options.model})`
      : `openai (${options.model})`;
    this.client = new OpenAI({
      apiKey: options.apiKey,
      ...(options.baseURL ? { baseURL: options.baseURL } : {}),
      maxRetries: 2,
      timeout: 5 * 60 * 1000,
    });
  }

  async available(signal: AbortSignal): Promise<boolean> {
    try {
      // The list, not models/{id}: vLLM serves only the list, and its ids contain slashes.
      for await (const model of this.client.models.list({ signal })) {
        if (model.id === this.modelId) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  async *streamChat(
    messages: ChatMessage[],
    tools: ChatTool[],
    signal: AbortSignal,
  ): AsyncGenerator<string, ChatTurn> {
    const params: ChatCompletionCreateParamsStreaming = {
      model: this.modelId,
      messages: messages.map(toOpenAI),
      stream: true,
      ...(tools.length > 0 ? { tools } : {}),
    };
    if (this.options.maxOutputTokens) {
      Object.assign(params, {
        [this.options.limitField ?? "max_completion_tokens"]: this.options.maxOutputTokens,
      });
    }
    Object.assign(params, this.options.extraBody);

    const pending = new Map<number, { id?: string; name: string; arguments: string }>();
    let finish: string | null = null;
    try {
      const stream = await this.client.chat.completions.create(params, { signal });
      for await (const chunk of stream) {
        const choice = chunk.choices[0];
        if (!choice) {
          continue;
        }
        if (choice.delta?.content) {
          yield choice.delta.content;
        }
        for (const delta of choice.delta?.tool_calls ?? []) {
          const call = pending.get(delta.index) ?? { name: "", arguments: "" };
          if (delta.id) {
            call.id = delta.id;
          }
          call.name += delta.function?.name ?? "";
          call.arguments += delta.function?.arguments ?? "";
          pending.set(delta.index, call);
        }
        finish = choice.finish_reason ?? finish;
      }
    } catch (error) {
      if (signal.aborted) {
        throw error;
      }
      throw this.translate(error);
    }
    if (signal.aborted) {
      throw signal.reason ?? new Error("aborted");
    }
    if (finish === "length" || finish === "content_filter") {
      // A cut-off call would act on half an argument; the text so far stands.
      return { toolCalls: [] };
    }
    const toolCalls: ToolCall[] = [...pending.entries()]
      .sort(([left], [right]) => left - right)
      .filter(([, call]) => call.name)
      .map(([, call]) => ({
        ...(call.id ? { id: call.id } : {}),
        function: { name: call.name, arguments: parseArguments(call.arguments || "{}") },
      }));
    return { toolCalls };
  }

  private translate(error: unknown): AssistantUnavailable {
    const detail = shortDetail(error);
    if (error instanceof OpenAI.APIConnectionError) {
      return new AssistantUnavailable("unreachable", detail);
    }
    if (
      error instanceof OpenAI.AuthenticationError ||
      error instanceof OpenAI.PermissionDeniedError
    ) {
      return new AssistantUnavailable("auth", detail);
    }
    if (error instanceof OpenAI.NotFoundError) {
      return new AssistantUnavailable("model_not_found", detail);
    }
    if (error instanceof OpenAI.RateLimitError) {
      return new AssistantUnavailable("rate_limited", detail);
    }
    if (error instanceof OpenAI.BadRequestError) {
      return new AssistantUnavailable("bad_request", detail);
    }
    return new AssistantUnavailable("provider_error", detail);
  }
}
