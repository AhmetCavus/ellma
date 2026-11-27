import { z } from "zod";
import {
  AssistantUnavailable,
  type ChatMessage,
  type ChatProvider,
  type ChatTool,
  type ChatTurn,
  type ToolCall,
} from "./provider.js";

const chunkSchema = z.object({
  message: z
    .object({
      content: z.string().optional(),
      tool_calls: z
        .array(
          z.object({
            function: z.object({
              name: z.string(),
              arguments: z.union([z.record(z.unknown()), z.string()]),
            }),
          }),
        )
        .optional(),
    })
    .optional(),
  done: z.boolean().optional(),
  error: z.string().optional(),
});

export function parseArguments(value: Record<string, unknown> | string): Record<string, unknown> {
  if (typeof value !== "string") {
    return value;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export type OllamaOptions = {
  baseUrl: string;
  model: string;
  keepAlive: string;
  apiKey?: string;
};

/** Ollama's native chat API: a self-hosted open-weight model. */
export class OllamaProvider implements ChatProvider {
  readonly hosting = "local" as const;
  readonly vendor = null;
  readonly modelId: string;
  readonly description: string;
  private readonly baseUrl: string;

  constructor(private readonly options: OllamaOptions) {
    this.modelId = options.model;
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.description = `ollama at ${new URL(this.baseUrl).host} (${options.model})`;
  }

  private headers(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      ...(this.options.apiKey ? { Authorization: `Bearer ${this.options.apiKey}` } : {}),
    };
  }

  async available(signal: AbortSignal): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, { headers: this.headers(), signal });
      if (!response.ok) {
        return false;
      }
      const body = (await response.json()) as { models?: { name?: string; model?: string }[] };
      const wanted = this.modelId.includes(":") ? this.modelId : `${this.modelId}:latest`;
      return (body.models ?? []).some((model) => (model.name ?? model.model) === wanted);
    } catch {
      return false;
    }
  }

  async *streamChat(
    messages: ChatMessage[],
    tools: ChatTool[],
    signal: AbortSignal,
  ): AsyncGenerator<string, ChatTurn> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({
          model: this.modelId,
          messages: messages.map((message) =>
            message.role === "assistant"
              ? {
                  role: "assistant",
                  content: message.content,
                  ...(message.tool_calls?.length
                    ? {
                        tool_calls: message.tool_calls.map(({ function: call }) => ({
                          function: call,
                        })),
                      }
                    : {}),
                }
              : message.role === "tool"
                ? { role: "tool", content: message.content, tool_name: message.tool_name }
                : message,
          ),
          tools: tools.length > 0 ? tools : undefined,
          stream: true,
          think: false,
          keep_alive: this.options.keepAlive,
          options: { temperature: 0.6, num_ctx: 6144 },
        }),
        signal,
      });
    } catch (error) {
      if (signal.aborted) {
        throw error;
      }
      throw new AssistantUnavailable("unreachable");
    }
    if (!response.ok || !response.body) {
      throw new AssistantUnavailable(`status_${response.status}`);
    }
    const toolCalls: ToolCall[] = [];
    const decoder = new TextDecoder();
    let buffer = "";
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) {
          continue;
        }
        const chunk = chunkSchema.safeParse(JSON.parse(line));
        if (!chunk.success) {
          continue;
        }
        if (chunk.data.error) {
          throw new AssistantUnavailable("model_error", chunk.data.error);
        }
        const content = chunk.data.message?.content;
        if (content) {
          yield content;
        }
        for (const call of chunk.data.message?.tool_calls ?? []) {
          toolCalls.push({
            function: {
              name: call.function.name,
              arguments: parseArguments(call.function.arguments),
            },
          });
        }
      }
    }
    return { toolCalls };
  }
}
