import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { createConnection, type Connection } from "mongoose";

const JWT_SECRET = "integration-test-only-secret-5a1f0c2e9d7b";
const ADMIN_PASSWORD = "Admin-Test!#Only9";
/** The API's resource as yappio-auth would know it; tokens must name it as audience. */
const AUDIENCE = "https://ellma-api.test";

const uri = process.env.TEST_DB_URI ?? "";
if (!/^ellma_test_[A-Za-z0-9_]+$/.test(new URL(uri).pathname.slice(1))) {
  throw new Error("TEST_DB_URI must identify a separate ellma_test_* database.");
}
const port = 4600 + Math.floor(Math.random() * 300);
const base = `http://127.0.0.1:${port}`;
const origin = "http://localhost:5180";
let server: ChildProcess;
let database: Connection;
let serverLog = "";

/** A stand-in for yappio-auth: discovery and its public key on 127.0.0.1. */
const { privateKey, publicKey } = await generateKeyPair("ES256", { extractable: true });
const publicJwk = { ...(await exportJWK(publicKey)), kid: "test-key", alg: "ES256", use: "sig" };
const issuerServer = http.createServer((request, response) => {
  response.setHeader("content-type", "application/json");
  if (request.url === "/.well-known/openid-configuration") {
    response.end(JSON.stringify({ issuer, jwks_uri: `${issuer}/jwks` }));
  } else if (request.url === "/jwks") {
    response.end(JSON.stringify({ keys: [publicJwk] }));
  } else {
    response.writeHead(404).end();
  }
});
await new Promise<void>((resolve) => issuerServer.listen(0, "127.0.0.1", resolve));
const issuer = `http://127.0.0.1:${(issuerServer.address() as AddressInfo).port}`;

async function call(method: string, path: string, token?: string, body?: unknown) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, json: (await response.json().catch(() => null)) as any };
}

type Person = { sub: string; name: string; email: string; role: "user" | "admin" | "root" };

/** A person as yappio-auth registers them: a UUID as `sub`. */
function person(name: string, role: Person["role"] = "user"): Person {
  return { sub: randomUUID(), name, email: `${name}@example.test`, role };
}

/** An access token for ellma's API as yappio-auth issues it. */
function tokenFor(who: Person): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    iss: issuer,
    aud: AUDIENCE,
    sub: who.sub,
    app: "ellma",
    role: who.role,
    name: who.name,
    email: who.email,
    amr: ["pwd"],
    client_id: "ellma-web",
    scope: "openid",
    iat: now,
    exp: now + 600,
    jti: randomUUID(),
  })
    .setProtectedHeader({ alg: "ES256", typ: "at+jwt", kid: "test-key" })
    .sign(privateKey);
}

/** A new person and their token. */
function account(name: string): Promise<string> {
  return tokenFor(person(name));
}

/** "Account purged" for `sub`, as yappio-auth pushes it (RFC 8417). */
function accountDeletedEvent(sub: string): Promise<string> {
  return new SignJWT({
    iss: issuer,
    aud: AUDIENCE,
    iat: Math.floor(Date.now() / 1000),
    jti: randomUUID(),
    events: {
      "https://schemas.openid.net/secevent/risc/event-type/account-purged": {
        subject: { format: "iss_sub", iss: issuer, sub },
      },
    },
  })
    .setProtectedHeader({ alg: "ES256", typ: "secevent+jwt", kid: "test-key" })
    .sign(privateKey);
}

before(async () => {
  database = await createConnection(uri, { serverSelectionTimeoutMS: 8000 }).asPromise();
  server = spawn("node", ["dist/index.js"], {
    cwd: new URL("../", import.meta.url),
    env: {
      ...process.env,
      DB_URI: uri,
      NODE_ENV: "test",
      PORT: String(port),
      JWT_SECRET,
      INITIAL_ADMIN_USER: "admin@example.test",
      INITIAL_ADMIN_PASS: ADMIN_PASSWORD,
      AUTH_ISSUER: issuer,
      ELLMA_API_URL: AUDIENCE,
      ALLOWED_ORIGINS: origin,
      OLLAMA_URL: process.env.OLLAMA_URL ?? "http://127.0.0.1:11434",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  server.stdout?.on("data", (chunk) => ((serverLog += chunk), (output += chunk)));
  server.stderr?.on("data", (chunk) => ((serverLog += chunk), (output += chunk)));
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      if ((await fetch(`${base}/yappio/health`)).ok) {
        return;
      }
    } catch {
      /* not yet listening */
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Server did not start:\n${output.replaceAll(uri, "[redacted]")}`);
});

after(async () => {
  if (process.env.SHOW_SERVER_LOG) console.log(serverLog);
  server?.kill("SIGTERM");
  await database?.dropDatabase();
  await database?.close();
  await new Promise((resolve) => issuerServer.close(resolve));
});

test("rejects foreign origins and anonymous access", async () => {
  const foreign = await fetch(`${base}/api/ellma/goals`, {
    headers: { Origin: "https://evil.test" },
  });
  assert.equal(foreign.status, 403);
  assert.equal((await call("GET", "/api/ellma/goals")).status, 401);
});

test("full goal → task → focus → review flow, isolated per user", async () => {
  const alice = await account("alice");
  const bob = await account("bob");

  const goal = await call("POST", "/api/ellma/goals", alice, {
    title: "Half marathon",
    weeklyTargetMinutes: 240,
    milestones: [{ id: "m1", title: "First 10k", doneAt: null }],
    tags: ["Health", " health ", "Running"],
  });
  assert.equal(goal.status, 200, JSON.stringify(goal.json));
  const goalId = goal.json.data.id;
  // Tags are the user's own words, kept once regardless of case and stored with the goal.
  assert.deepEqual(goal.json.data.tags, ["Health", "Running"]);
  const retagged = await call("PUT", `/api/ellma/goals/${goalId}`, alice, {
    ...goal.json.data,
    tags: ["Running"],
  });
  assert.equal(retagged.status, 200, JSON.stringify(retagged.json));
  assert.deepEqual((await call("GET", "/api/ellma/goals", alice)).json.data[0].tags, ["Running"]);
  assert.equal(
    (
      await call("PUT", `/api/ellma/goals/${goalId}`, alice, {
        ...goal.json.data,
        tags: ["x".repeat(31)],
      })
    ).status,
    400,
  );

  const task = await call("POST", "/api/ellma/tasks", alice, {
    title: "Run 5k",
    goalId,
    plannedOn: "2026-11-17",
  });
  assert.equal(task.status, 200, JSON.stringify(task.json));
  const taskId = task.json.data.id;

  // Bob can neither see nor touch Alice's data, nor link to her goal.
  assert.deepEqual((await call("GET", "/api/ellma/goals", bob)).json.data, []);
  assert.equal(
    (await call("PATCH", `/api/ellma/tasks/${taskId}`, bob, { done: true })).status,
    404,
  );
  assert.equal(
    (await call("POST", "/api/ellma/tasks", bob, { title: "Sneaky", goalId })).status,
    404,
  );
  assert.equal((await call("DELETE", `/api/ellma/goals/${goalId}`, bob)).status, 404);
  // Normal users must not reach Yappio's generic collection API.
  assert.equal((await call("GET", "/collection/EllmaTask", bob)).status, 403);

  const listed = await call("GET", "/api/ellma/tasks?from=2026-11-16&to=2026-11-22", alice);
  assert.equal(listed.json.data.length, 1);

  const started = await call("POST", "/api/ellma/focus/start", alice, { taskId });
  assert.equal(started.json.data.active.goalId, goalId);
  const restarted = await call("POST", "/api/ellma/focus/start", alice, { taskId: null });
  assert.equal(restarted.json.data.active.taskId, null);
  const state = await call("GET", "/api/ellma/focus", alice);
  assert.equal(state.json.data.active.id, restarted.json.data.active.id);

  await call("POST", "/api/ellma/focus/start", alice, { taskId });
  const stopped = await call("POST", "/api/ellma/focus/stop", alice, { completeTask: true });
  assert.equal(stopped.json.data.active, null);
  assert.ok(stopped.json.data.completedTask.doneAt);
  // The stop returns the session as saved, so the app can show the real time.
  assert.equal(stopped.json.data.stopped.taskId, taskId);
  assert.ok(stopped.json.data.stopped.endedAt);
  const nothingRunning = await call("POST", "/api/ellma/focus/stop", alice, {});
  assert.equal(nothingRunning.json.data.stopped, null);

  const logged = await call("POST", "/api/ellma/focus/sessions", alice, {
    goalId,
    startedAt: "2026-11-17T08:00:00.000Z",
    endedAt: "2026-11-17T09:30:00.000Z",
  });
  assert.equal(logged.status, 200, JSON.stringify(logged.json));
  const sessions = await call(
    "GET",
    "/api/ellma/focus/sessions?from=2026-11-16T00:00:00.000Z&to=2026-11-23T00:00:00.000Z",
    alice,
  );
  assert.ok(sessions.json.data.length >= 1);
  assert.equal(
    (
      await call(
        "GET",
        `/api/ellma/focus/sessions?from=2026-11-16T00:00:00.000Z&to=2026-11-23T00:00:00.000Z`,
        bob,
      )
    ).json.data.length,
    0,
  );
  const totals = await call("GET", "/api/ellma/goals/totals", alice);
  assert.ok(totals.json.data.find((row: any) => row.goalId === goalId).seconds >= 5400);

  // Deleting a goal keeps the task and the time but unlinks them.
  assert.equal((await call("DELETE", `/api/ellma/goals/${goalId}`, alice)).status, 200);
  const afterDelete = await call("GET", "/api/ellma/tasks?from=2026-11-16&to=2026-11-22", alice);
  assert.equal(afterDelete.json.data[0].goalId, null);
});

test("multiple focus splits its time evenly into one session per step", async () => {
  const carol = await account("carol");
  const dave = await account("dave");
  const goal = await call("POST", "/api/ellma/goals", carol, {
    title: "Write a book",
    weeklyTargetMinutes: 120,
  });
  const other = await call("POST", "/api/ellma/goals", carol, { title: "Garden" });
  const ids: string[] = [];
  for (const [title, goalId] of [
    ["Outline", goal.json.data.id],
    ["Chapter one", goal.json.data.id],
    ["Plant tulips", other.json.data.id],
  ]) {
    ids.push((await call("POST", "/api/ellma/tasks", carol, { title, goalId })).json.data.id);
  }
  // Someone else's step can't be part of your focus.
  assert.equal(
    (await call("POST", "/api/ellma/focus/start", dave, { taskIds: [ids[0], ids[1]] })).status,
    404,
  );
  const started = await call("POST", "/api/ellma/focus/start", carol, { taskIds: ids });
  assert.equal(started.status, 200, JSON.stringify(started.json));
  assert.deepEqual(started.json.data.active.taskIds, ids);
  assert.equal(started.json.data.active.taskId, ids[0]);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const stopped = await call("POST", "/api/ellma/focus/stop", carol, { completeTask: true });
  assert.deepEqual(stopped.json.data.stopped.taskIds, ids);
  assert.equal(stopped.json.data.completedTasks.length, 3);
  assert.ok(stopped.json.data.completedTasks.every((task: any) => task.doneAt));

  const from = new Date(Date.now() - 3600_000).toISOString();
  const to = new Date(Date.now() + 60_000).toISOString();
  const sessions = (await call("GET", `/api/ellma/focus/sessions?from=${from}&to=${to}`, carol))
    .json.data;
  assert.equal(sessions.length, 3);
  assert.deepEqual(
    sessions.map((session: any) => session.taskId),
    ids,
  );
  assert.ok(sessions.every((session: any) => session.taskIds.length === 0 && session.endedAt));
  // Back to back, covering exactly the time that ran, in equal parts.
  const span = Date.parse(sessions[2].endedAt) - Date.parse(sessions[0].startedAt);
  assert.equal(
    Date.parse(stopped.json.data.stopped.endedAt) - Date.parse(stopped.json.data.stopped.startedAt),
    span,
  );
  for (let index = 0; index < 3; index += 1) {
    if (index > 0) {
      assert.equal(sessions[index].startedAt, sessions[index - 1].endedAt);
    }
    const length = Date.parse(sessions[index].endedAt) - Date.parse(sessions[index].startedAt);
    assert.ok(Math.abs(length - span / 3) <= 1, `slice ${index} is a third (${length}/${span})`);
  }
  assert.equal(sessions[2].goalId, other.json.data.id);
});

test("validates input", async () => {
  const token = await account("carol");
  assert.equal((await call("POST", "/api/ellma/goals", token, { title: "" })).status, 400);
  assert.equal(
    (await call("GET", "/api/ellma/tasks?from=2026-01-01&to=2026-12-31", token)).status,
    400,
  );
  assert.equal((await call("PATCH", "/api/ellma/tasks/not-an-id", token, {})).status, 400);
});

test("accepts yappio-auth's tokens; Yappio's own login and generic API are closed", async () => {
  const ada = person("ada");
  const token = await tokenFor(ada);
  const account = await call("GET", "/api/ellma/account", token);
  assert.equal(account.status, 200, JSON.stringify(account.json));
  assert.deepEqual(account.json.data, {
    id: ada.sub,
    name: "ada",
    email: "ada@example.test",
    role: "user",
  });
  // A token for another API, or an old Yappio session token, opens nothing.
  const foreign = await new SignJWT({ iss: issuer, aud: "https://other-api.test", sub: ada.sub })
    .setProtectedHeader({ alg: "ES256", typ: "at+jwt", kid: "test-key" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(privateKey);
  assert.equal((await call("GET", "/api/ellma/goals", foreign)).status, 401);
  assert.equal(
    (await call("POST", "/authenticate", undefined, { email: "admin", password: ADMIN_PASSWORD }))
      .status,
    404,
  );
  for (const path of ["/collections", "/collection/EllmaGoal"]) {
    assert.equal((await call("GET", path, token)).status, 403, path);
  }
  // The landing page's facts stay public.
  const options = await call("GET", "/api/ellma/account/options");
  assert.equal(options.status, 200);
  assert.deepEqual(Object.keys(options.json.data), ["assistant"]);
});

test("admin panel: totals for admins only, counted from ellma's own records", async () => {
  const user = await account("ivan");
  await call("POST", "/api/ellma/goals", user, { title: "Private goal title" });
  await call("POST", "/api/ellma/tasks", user, { title: "Private step" });
  const admin = await tokenFor(person("root", "root"));

  assert.equal((await call("GET", "/api/ellma/admin/overview", user)).status, 403);
  const overview = await call("GET", "/api/ellma/admin/overview", admin);
  assert.equal(overview.status, 200, JSON.stringify(overview.json));
  assert.ok(overview.json.data.users >= 1 && overview.json.data.goals >= 1);
  assert.ok(overview.json.data.newUsersThisWeek >= 1);
  // Totals only: nothing a person wrote reaches the panel.
  assert.ok(!JSON.stringify(overview.json).includes("Private"));
  // People are administered on yappio-auth.
  assert.equal((await call("GET", "/api/ellma/admin/users", admin)).status, 404);
});

test("a deletion event from yappio-auth removes everything of that person", async () => {
  const jo = person("jo");
  const token = await tokenFor(jo);
  const goal = await call("POST", "/api/ellma/goals", token, { title: "Soon gone" });
  await call("POST", "/api/ellma/tasks", token, { title: "Also gone", goalId: goal.json.data.id });
  const other = await account("kim");
  await call("POST", "/api/ellma/goals", other, { title: "Stays" });

  const send = async () =>
    fetch(`${base}/yappio/auth/deletion-events`, {
      method: "POST",
      headers: { "content-type": "application/secevent+jwt" },
      body: await accountDeletedEvent(jo.sub),
    });
  assert.equal((await send()).status, 202);
  // Events can arrive twice; the second changes nothing.
  assert.equal((await send()).status, 202);
  const leftovers = await Promise.all(
    (await database.db!.listCollections().toArray())
      .filter((entry) => /^ellma/i.test(entry.name))
      .map((entry) => database.db!.collection(entry.name).countDocuments({ ownerId: jo.sub })),
  );
  assert.deepEqual(
    leftovers.filter((count) => count > 0),
    [],
  );
  assert.equal((await call("GET", "/api/ellma/goals", other)).json.data.length, 1);
});

test(
  "assistant streams a reply and acts through tools",
  { skip: !process.env.ASSISTANT_TEST, timeout: 240_000 },
  async () => {
    const token = await account("dora");
    await call("POST", "/api/ellma/goals", token, {
      title: "Run a half marathon",
      weeklyTargetMinutes: 180,
    });
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const tomorrowKey = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
    const started = Date.now();
    const response = await fetch(`${base}/api/ellma/assistant/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        message: "Please add the task 'Run 5k' to my half marathon goal for tomorrow.",
        locale: "en",
        today,
        utcOffsetMinutes: now.getTimezoneOffset(),
      }),
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /text\/event-stream/);
    const raw = await response.text();
    const events = raw
      .split("\n\n")
      .filter((block) => block.startsWith("data:"))
      .map((block) => JSON.parse(block.slice(5)));
    const actions = events.filter((event) => event.type === "action");
    const done = events.find((event) => event.type === "done");
    console.log(
      `assistant: ${((Date.now() - started) / 1000).toFixed(1)}s, ${events.length} events`,
    );
    console.log(`assistant reply: ${done?.message.content}`);
    console.log(`assistant actions: ${JSON.stringify(actions.map((event) => event.action))}`);
    assert.ok(done, raw.slice(0, 500));
    assert.ok(actions.some((event) => event.action.kind === "task_added"));
    const tasks = await call("GET", `/api/ellma/tasks?from=${today}&to=${tomorrowKey}`, token);
    const created = tasks.json.data.find((task: any) => /5k/i.test(task.title));
    assert.ok(created, JSON.stringify(tasks.json.data));
    assert.equal(created.plannedOn, tomorrowKey);
    assert.ok(created.goalId);
    const history = await call("GET", "/api/ellma/assistant/messages", token);
    assert.equal(history.json.data.length, 2);

    const daily = await call("POST", "/api/ellma/assistant/daily", token, {
      locale: "de",
      today,
      utcOffsetMinutes: now.getTimezoneOffset(),
    });
    console.log(`daily note (de): ${daily.json.data?.text}`);
    assert.equal(daily.status, 200);
    assert.ok(daily.json.data.text.length > 10);
  },
);
