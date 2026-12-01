import type { Model } from "mongoose";
import AssistantMessageModel from "./assistantMessage.model.js";
import DailyNoteModel from "./dailyNote.model.js";
import FocusSessionModel from "./focusSession.model.js";
import GoalModel from "./goal.model.js";
import TaskModel from "./task.model.js";

type OwnedCollection = { model: Model<{ ownerId: string }> };

/**
 * Every ellma collection whose records carry `ownerId`. When a person deletes their account
 * or leaves ellma, their records are removed from each collection listed here, so a new model
 * must be added to this list (a test fails for any `Ellma*` model with `ownerId` that is missing).
 */
export const OWNED_COLLECTIONS: readonly OwnedCollection[] = [
  AssistantMessageModel,
  DailyNoteModel,
  FocusSessionModel,
  GoalModel,
  TaskModel,
] as unknown as OwnedCollection[];

/** Removes everything a person has in ellma. Safe to run again. */
export async function deleteOwnedRecords(ownerId: string): Promise<void> {
  await Promise.all(OWNED_COLLECTIONS.map(({ model }) => model.deleteMany({ ownerId })));
}
