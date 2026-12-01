import { createRequire } from "node:module";
import type { AdminOverview } from "@ellma/shared";
import { cachedAvailability, chatProvider } from "../assistant/model/provider.js";
import AssistantMessageModel from "../models/assistantMessage.model.js";
import FocusSessionModel from "../models/focusSession.model.js";
import GoalModel from "../models/goal.model.js";
import { OWNED_COLLECTIONS } from "../models/owned.js";
import TaskModel from "../models/task.model.js";

const WEEK = 7 * 24 * 60 * 60 * 1000;
const version = (createRequire(import.meta.url)("../../package.json") as { version: string })
  .version;

type FirstRecord = { _id: string; first: { getTimestamp(): Date } };

/**
 * When each person's first record here was made. Accounts live in yappio-auth, so ellma
 * counts the people who have records, and as new those whose first record is from the last
 * seven days.
 */
async function firstRecords(): Promise<Map<string, number>> {
  const rows = await Promise.all(
    OWNED_COLLECTIONS.map(({ model }) =>
      model.aggregate<FirstRecord>([{ $group: { _id: "$ownerId", first: { $min: "$_id" } } }]),
    ),
  );
  const firstSeen = new Map<string, number>();
  for (const { _id: owner, first } of rows.flat()) {
    const at = first.getTimestamp().getTime();
    firstSeen.set(owner, Math.min(at, firstSeen.get(owner) ?? at));
  }
  return firstSeen;
}

/** Totals only: the panel never shows what a person wrote, planned or said to Ellma. */
export async function overview(): Promise<AdminOverview> {
  const since = new Date(Date.now() - WEEK);
  const [firstSeen, goals, tasks, tasksDone, focus, assistantMessages, activeOwners, reachable] =
    await Promise.all([
      firstRecords(),
      GoalModel.model.countDocuments(),
      TaskModel.model.countDocuments(),
      TaskModel.model.countDocuments({ doneAt: { $ne: null } }),
      FocusSessionModel.model.aggregate<{ _id: boolean; ms: number }>([
        { $match: { endedAt: { $ne: null } } },
        {
          $group: {
            _id: { $gte: ["$startedAt", since] },
            ms: { $sum: { $subtract: ["$endedAt", "$startedAt"] } },
          },
        },
      ]),
      AssistantMessageModel.model.countDocuments({ role: "user" }),
      Promise.all([
        FocusSessionModel.model.distinct("ownerId", { startedAt: { $gte: since } }),
        TaskModel.model.distinct("ownerId", { createdAt: { $gte: since } }),
        AssistantMessageModel.model.distinct("ownerId", { createdAt: { $gte: since } }),
      ]),
      cachedAvailability(),
    ]);
  const recentMs = focus.find((row) => row._id)?.ms ?? 0;
  const earlierMs = focus.find((row) => !row._id)?.ms ?? 0;
  return {
    users: firstSeen.size,
    newUsersThisWeek: [...firstSeen.values()].filter((at) => at >= since.getTime()).length,
    activeUsersThisWeek: new Set(activeOwners.flat().map(String)).size,
    goals,
    tasks,
    tasksDone,
    focusSeconds: Math.floor((recentMs + earlierMs) / 1000),
    focusSecondsThisWeek: Math.floor(recentMs / 1000),
    assistantMessages,
    system: {
      version,
      model: chatProvider().modelId,
      modelSource: chatProvider().description,
      modelHosting: chatProvider().hosting,
      modelReachable: reachable,
    },
  };
}
