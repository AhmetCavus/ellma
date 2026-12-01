import { z } from "zod";
import type { YappioAuth, YappioClient } from "yappio-client";
import {
  focusSessionSchema,
  focusStateSchema,
  goalSchema,
  removedSchema,
  taskSchema,
  type FocusStart,
  type ManualSession,
  type GoalInput,
  type TaskCreate,
  type TaskPatch,
} from "../contracts.js";
import { accountOptionsSchema, accountSchema, adminOverviewSchema } from "../account.js";
import {
  assistantMessageSchema,
  dailyNoteSchema,
  parseEventStream,
  type AssistantStreamEvent,
  type ChatRequest,
  type ClientClock,
} from "../assistant.js";

export const API_PREFIX = "/api/ellma";

export class EllmaApiError extends Error {
  constructor(
    public readonly status: number | null,
    public readonly code: string,
  ) {
    super(code);
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isNetwork(): boolean {
    return this.status === null;
  }
}

type Schema<T> = z.ZodType<T, z.ZodTypeDef, unknown>;

/** Thin typed boundary over Yappio's REST engine; it keeps auth headers and base URL. */
export class EllmaApi {
  constructor(
    private readonly client: YappioClient,
    private readonly baseUrl: string,
    /** yappio-auth's tokens, for the one call that does not go through the REST engine. */
    private readonly auth: Pick<YappioAuth, "getAccessToken">,
  ) {}

  assistantMessages() {
    return this.call("get", "/assistant/messages", z.array(assistantMessageSchema));
  }

  clearAssistantMessages() {
    return this.call("delete", "/assistant/messages", z.object({ cleared: z.number() }));
  }

  dailyNote(clock: ClientClock) {
    return this.call("post", "/assistant/daily", dailyNoteSchema, clock);
  }

  /**
   * Streams the assistant's reply. Yappio's REST engine buffers whole responses, so this one
   * call uses fetch with a token from yappio-auth, and retries a 401 once with a fresh one, as
   * the REST engine does.
   */
  async chat(
    request: ChatRequest,
    onEvent: (event: AssistantStreamEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const send = async (forceRefresh: boolean): Promise<Response | null> => {
      const token = await this.auth.getAccessToken({ forceRefresh }).catch((error: unknown) => {
        throw toApiError(error);
      });
      try {
        return await fetch(`${this.baseUrl}${API_PREFIX}/assistant/chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(request),
          signal,
        });
      } catch {
        if (signal?.aborted) {
          return null;
        }
        throw new EllmaApiError(null, "network");
      }
    };
    let response = await send(false);
    if (response?.status === 401) {
      response = await send(true);
    }
    if (response === null) {
      return;
    }
    if (!response.ok || !response.body) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new EllmaApiError(response.status, body?.error ?? "request_failed");
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const parsed = parseEventStream(buffer);
      buffer = parsed.rest;
      parsed.events.forEach(onEvent);
    }
    parseEventStream(`${buffer}\n\n`).events.forEach(onEvent);
  }

  listGoals() {
    return this.call("get", "/goals", z.array(goalSchema));
  }

  createGoal(input: GoalInput) {
    return this.call("post", "/goals", goalSchema, input);
  }

  updateGoal(id: string, input: GoalInput) {
    return this.call("put", `/goals/${id}`, goalSchema, input);
  }

  reorderGoals(ids: string[]) {
    return this.call("post", "/goals/order", z.array(goalSchema), { ids });
  }

  deleteGoal(id: string) {
    return this.call("delete", `/goals/${id}`, removedSchema);
  }

  goalTotals() {
    return this.call(
      "get",
      "/goals/totals",
      z.array(z.object({ goalId: z.string(), seconds: z.number() })),
    );
  }

  listTasks(from: string, to: string) {
    return this.call("get", `/tasks?${new URLSearchParams({ from, to })}`, z.array(taskSchema));
  }

  createTask(input: TaskCreate) {
    return this.call("post", "/tasks", taskSchema, input);
  }

  updateTask(id: string, patch: TaskPatch) {
    return this.call("patch", `/tasks/${id}`, taskSchema, patch);
  }

  deleteTask(id: string) {
    return this.call("delete", `/tasks/${id}`, removedSchema);
  }

  focusState() {
    return this.call("get", "/focus", focusStateSchema);
  }

  startFocus(input: FocusStart) {
    return this.call("post", "/focus/start", focusStateSchema, input);
  }

  stopFocus(completeTask: boolean) {
    return this.call("post", "/focus/stop", focusStateSchema, { completeTask });
  }

  listSessions(from: string, to: string) {
    return this.call(
      "get",
      `/focus/sessions?${new URLSearchParams({ from, to })}`,
      z.array(focusSessionSchema),
    );
  }

  logSession(input: ManualSession) {
    return this.call("post", "/focus/sessions", focusSessionSchema, input);
  }

  deleteSession(id: string) {
    return this.call("delete", `/focus/sessions/${id}`, removedSchema);
  }

  accountOptions() {
    return this.call("get", "/account/options", accountOptionsSchema);
  }

  account() {
    return this.call("get", "/account", accountSchema);
  }

  adminOverview() {
    return this.call("get", "/admin/overview", adminOverviewSchema);
  }

  private async call<T>(
    method: "get" | "post" | "put" | "patch" | "delete",
    path: string,
    schema: Schema<T>,
    body?: object,
  ): Promise<T> {
    const rest = this.client.rest();
    const url = `${API_PREFIX}${path}`;
    let response: unknown;
    try {
      response =
        method === "get" || method === "delete"
          ? await rest[method](url)
          : await rest[method](url, (body ?? {}) as Record<string, unknown>);
    } catch (error) {
      throw toApiError(error);
    }
    const envelope = z.object({ success: z.literal(true), data: z.unknown() }).safeParse(response);
    if (!envelope.success) {
      throw new EllmaApiError(500, "invalid_response");
    }
    return schema.parse(envelope.data.data);
  }
}

export function toApiError(error: unknown): EllmaApiError {
  if (error instanceof EllmaApiError) {
    return error;
  }
  // yappio-client has no tokens (signed out, or the refresh was rejected): as an expired session.
  if (error instanceof Error && (error as { code?: unknown }).code === "signed_out") {
    return new EllmaApiError(401, "signed_out");
  }
  const parsed = z
    .object({
      response: z.object({
        status: z.number(),
        data: z.object({ error: z.string().optional() }).passthrough().optional(),
      }),
    })
    .safeParse(error);
  if (parsed.success) {
    return new EllmaApiError(
      parsed.data.response.status,
      parsed.data.response.data?.error ?? "request_failed",
    );
  }
  return new EllmaApiError(null, "network");
}
