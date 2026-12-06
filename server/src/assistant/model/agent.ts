import { agents, AgentError, type AgentMessage } from "yappio-ai";
import {
  AssistantUnavailable,
  shortDetail,
  type ChatMessage,
  type ChatProvider,
  type ChatTool,
  type ChatTurn,
  type ToolCall,
} from "./provider.js";

/** The name under which Yappai Host connects the agent to ellma. */
const CONNECTION = "assistant";
const TIMEOUT_MS = 5 * 60 * 1000;

/**
 * The agent answers in JSON, so that ellma keeps running the tools herself: actions first (they
 * are done before anything is said about them), then the reply, which is shown as it is written.
 */
export function answerSchema(tools: ChatTool[]): object {
  const reply = { type: "string" };
  if (tools.length === 0) {
    return {
      type: "object",
      properties: { reply },
      required: ["reply"],
      additionalProperties: false,
    };
  }
  const actions = {
    type: "array",
    maxItems: 5,
    items: {
      anyOf: tools.map(({ function: { name, parameters } }) => ({
        type: "object",
        properties: {
          name: { type: "string", enum: [name] },
          arguments: { ...parameters, additionalProperties: false },
        },
        required: ["name", "arguments"],
        additionalProperties: false,
      })),
    },
  };
  return {
    type: "object",
    properties: { actions, reply },
    required: ["actions", "reply"],
    additionalProperties: false,
  };
}

function toolInstructions(tools: ChatTool[]): string {
  if (tools.length === 0) {
    return 'Answer as JSON: {"reply": what you say}.';
  }
  const lines = tools.map(({ function: { name, description, parameters } }) => {
    const { properties, required } = parameters as {
      properties: Record<string, { description: string }>;
      required: string[];
    };
    const fields = Object.entries(properties).map(
      ([field, { description: hint }]) =>
        `${field}${required.includes(field) ? "" : " (optional)"}: ${hint}`,
    );
    return `- ${name}: ${description} ${fields.join("; ")}`;
  });
  return `Answer as JSON: {"actions": [{"name", "arguments"}], "reply": what you say}.
The tools are your actions:
${lines.join("\n")}
Without an action, actions is []. With actions, leave reply empty: you get their results first and then reply. Never say something was done before its result confirms it, and never repeat an action that succeeded.`;
}

/** The stable prompt becomes instructions; the snapshot joins the user's message. */
export function toAgent(messages: ChatMessage[], tools: ChatTool[]) {
  const instructions: string[] = [];
  const turns: AgentMessage[] = [];
  const add = (role: AgentMessage["role"], content: string) => {
    const last = turns.at(-1);
    if (last?.role === role) {
      last.content += `\n\n${content}`;
    } else if (content) {
      turns.push({ role, content });
    }
  };
  for (const message of messages) {
    if (message.role === "tool") {
      add("user", `Result of ${message.tool_name}: ${message.content}`);
    } else if (message.role === "assistant") {
      const actions = message.tool_calls?.map((call) => call.function);
      add(
        "assistant",
        actions?.length ? JSON.stringify({ actions, reply: message.content }) : message.content,
      );
    } else if (message.role === "system" && instructions.length === 0) {
      instructions.push(message.content);
    } else {
      add("user", message.content);
    }
  }
  return { instructions: [...instructions, toolInstructions(tools)].join("\n\n"), turns };
}

/** The reply as far as it has been written, without a half-written escape or emoji. */
export function partialReply(json: string): { text: string; end: number | null } {
  const match = /"reply"\s*:\s*"((?:[^"\\]|\\u[0-9a-fA-F]{4}|\\[^u])*)("?)/.exec(json);
  if (!match) {
    return { text: "", end: null };
  }
  const text = (JSON.parse(`"${match[1]}"`) as string).replace(/[\uD800-\uDBFF]$/, "");
  return { text, end: match[2] ? match.index + match[0].length : null };
}

/** Answers through an agent in Yappai Host, which brings its own instructions and model. */
export class AgentChatProvider implements ChatProvider {
  readonly modelId = CONNECTION;
  // Agents only reach models in the local network.
  readonly hosting = "local" as const;
  readonly vendor = null;
  readonly description = `agent "${CONNECTION}" in Yappai Host`;

  async available(signal: AbortSignal): Promise<boolean> {
    try {
      return await agents.get(CONNECTION).isReady({ signal });
    } catch {
      return false;
    }
  }

  async *streamChat(
    messages: ChatMessage[],
    tools: ChatTool[],
    signal: AbortSignal,
  ): AsyncGenerator<string, ChatTurn> {
    const { instructions, turns } = toAgent(messages, tools);
    let output = "";
    let shown = "";
    try {
      const stream = agents.get(CONNECTION).stream(turns, {
        instructions,
        jsonSchema: answerSchema(tools),
        timeoutMs: TIMEOUT_MS,
        signal,
      });
      for await (const piece of stream) {
        output += piece;
        const { text, end } = partialReply(output);
        if (text.length > shown.length) {
          yield text.slice(shown.length);
          shown = text;
        }
        // The reply comes last. Some models would go on writing spaces instead of closing.
        if (end !== null) {
          return { toolCalls: toolCalls(`${output.slice(0, end)}}`) };
        }
      }
    } catch (error) {
      if (signal.aborted) {
        throw signal.reason ?? error;
      }
      // A cut-off answer acts on nothing; the text so far stands.
      if (error instanceof AgentError && error.kind === "truncated" && shown) {
        return { toolCalls: [] };
      }
      const reason = error instanceof AgentError ? error.kind : "provider_error";
      throw new AssistantUnavailable(reason, shortDetail(error));
    }
    throw new AssistantUnavailable("provider_error", "the answer has no reply");
  }
}

function toolCalls(json: string): ToolCall[] {
  const { actions = [] } = JSON.parse(json) as { actions?: ToolCall["function"][] };
  return actions.map(({ name, arguments: values }) => ({ function: { name, arguments: values } }));
}
