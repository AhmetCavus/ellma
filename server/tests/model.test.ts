import assert from "node:assert/strict";
import { test } from "node:test";
import { partialReply, toAgent } from "../src/assistant/model/agent.ts";
import { toClaude } from "../src/assistant/model/claude.ts";
import { createChatProvider, modelSettings } from "../src/assistant/model/config.ts";

test("without LLM_PROVIDER ellma keeps the local Ollama from OLLAMA_*", () => {
  const { settings, problems } = modelSettings({
    OLLAMA_URL: "http://ollama:11434",
    OLLAMA_MODEL: "qwen3.5:9b",
  });
  assert.deepEqual(problems, []);
  assert.deepEqual(settings, {
    provider: "local",
    protocol: "ollama",
    baseUrl: "http://ollama:11434",
    model: "qwen3.5:9b",
    keepAlive: "30m",
  });
  const provider = createChatProvider(settings!);
  assert.equal(provider.hosting, "local");
  assert.equal(provider.vendor, null);
});

test("the admin picks a hosted model with LLM_PROVIDER and LLM_MODEL", () => {
  const { settings } = modelSettings({
    LLM_PROVIDER: "claude",
    LLM_MODEL: "claude-opus-5-5",
    ANTHROPIC_API_KEY: "test-key",
    LLM_EFFORT: "low",
  });
  assert.equal(settings?.provider, "claude");
  const provider = createChatProvider(settings!);
  assert.equal(provider.modelId, "claude-opus-5-5");
  assert.equal(provider.hosting, "external");
  assert.equal(provider.vendor, "Anthropic");
  assert.ok(!provider.description.includes("test-key"));

  const openai = createChatProvider(
    modelSettings({ LLM_PROVIDER: "openai", LLM_MODEL: "gpt-5", OPENAI_API_KEY: "k" }).settings!,
  );
  assert.equal(openai.vendor, "OpenAI");
});

test("an OpenAI-compatible server in the LAN still counts as local", () => {
  const { settings } = modelSettings({
    LLM_PROVIDER: "local",
    LLM_LOCAL_PROTOCOL: "openai-compatible",
    LLM_BASE_URL: "http://192.168.1.20:8000/v1",
    LLM_MODEL: "Qwen/Qwen3-8B",
  });
  const provider = createChatProvider(settings!);
  assert.equal(provider.hosting, "local");
  assert.match(provider.description, /192\.168\.1\.20:8000/);
});

test("problems name the missing settings, never their values", () => {
  assert.deepEqual(modelSettings({ LLM_PROVIDER: "claude" }).problems, [
    "LLM_MODEL is required for LLM_PROVIDER=claude",
    "ANTHROPIC_API_KEY is required for LLM_PROVIDER=claude",
  ]);
  assert.match(modelSettings({ LLM_PROVIDER: "gemini" }).problems[0] ?? "", /one of local/);
  assert.match(
    modelSettings({
      LLM_PROVIDER: "claude",
      LLM_MODEL: "m",
      ANTHROPIC_API_KEY: "secret",
      LLM_EFFORT: "huge",
    }).problems.join(),
    /LLM_EFFORT/,
  );
  assert.ok(!modelSettings({ LLM_MAX_OUTPUT_TOKENS: "secret" }).problems.join().includes("secret"));
});

test("an agent gets the stable prompt as instructions, and its JSON becomes text and tool calls", () => {
  assert.equal(
    createChatProvider(modelSettings({ LLM_PROVIDER: "agent" }).settings!).hosting,
    "local",
  );
  const { instructions, turns } = toAgent(
    [
      { role: "system", content: "You are ellma." },
      { role: "user", content: "Hi" },
      { role: "assistant", content: "Hello!" },
      { role: "system", content: "Goals: Marathon" },
      { role: "user", content: "Add a step" },
      {
        role: "assistant",
        content: "",
        tool_calls: [{ function: { name: "add_task", arguments: { title: "Run" } } }],
      },
      { role: "tool", tool_name: "add_task", content: '{"ok":true}' },
    ],
    [],
  );
  assert.match(instructions, /^You are ellma\./);
  assert.deepEqual(
    turns.map((turn) => turn.role),
    ["user", "assistant", "user", "assistant", "user"],
  );
  assert.equal(turns[2]?.content, "Goals: Marathon\n\nAdd a step");
  assert.match(turns[3]?.content ?? "", /"name":"add_task"/);
  assert.equal(turns[4]?.content, 'Result of add_task: {"ok":true}');
  // Half-written escapes and emoji wait for the rest.
  assert.deepEqual(partialReply('{"actions": [], "reply": "Gut \\ud83d'), {
    text: "Gut ",
    end: null,
  });
  assert.deepEqual(partialReply('{"reply": "a\\"b\\'), { text: 'a"b', end: null });
  assert.equal(partialReply('{"reply": "fertig"').end, 18);
});

test("Claude gets the stable prompt as system, the snapshot as context and grouped tool results", () => {
  const replay = [
    { type: "thinking", thinking: "", signature: "sig" },
    { type: "tool_use", id: "toolu_1", name: "add_task", input: { title: "Run" } },
    { type: "tool_use", id: "toolu_2", name: "add_task", input: { title: "Read" } },
  ];
  const { system, messages } = toClaude([
    { role: "system", content: "You are ellma." },
    { role: "user", content: "Hi" },
    { role: "assistant", content: "Hello!" },
    { role: "system", content: "Goals: Marathon" },
    { role: "user", content: "Add two steps" },
    {
      role: "assistant",
      content: "",
      tool_calls: [
        { id: "toolu_1", function: { name: "add_task", arguments: { title: "Run" } } },
        { id: "toolu_2", function: { name: "add_task", arguments: { title: "Read" } } },
      ],
      replay,
    },
    { role: "tool", tool_name: "add_task", tool_call_id: "toolu_1", content: '{"ok":true}' },
    { role: "tool", tool_name: "add_task", tool_call_id: "toolu_2", content: '{"ok":true}' },
  ]);
  assert.equal(system, "You are ellma.");
  assert.deepEqual(
    messages.map((message) => message.role),
    ["user", "assistant", "user", "assistant", "user"],
  );
  const context = messages[2]?.content as { type: string; text?: string }[];
  assert.match(context[0]?.text ?? "", /Goals: Marathon/);
  assert.equal(context[1]?.text, "Add two steps");
  // Thinking and tool-use blocks go back exactly as Claude sent them.
  assert.equal(messages[3]?.content, replay);
  const results = messages[4]?.content as { type: string; tool_use_id: string }[];
  assert.deepEqual(
    results.map((block) => [block.type, block.tool_use_id]),
    [
      ["tool_result", "toolu_1"],
      ["tool_result", "toolu_2"],
    ],
  );
});
