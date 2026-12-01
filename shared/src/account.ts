import { z } from "zod";

/** Contracts for the signed-in account and the admin panel; accounts live in yappio-auth. */

export const ROLES = ["user", "admin", "root"] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

export const accountSchema = z.object({
  /** The person's `sub` in yappio-auth: an imported 24-character id or a UUID. */
  id: z.string().min(1).max(64),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
});
export type AccountInfo = z.infer<typeof accountSchema>;

/** Whether ellma's model runs on the operator's own servers or at an outside AI provider. */
export const modelHostingSchema = z.enum(["local", "external"]);
export type ModelHosting = z.infer<typeof modelHostingSchema>;

export const accountOptionsSchema = z.object({
  /** Public, so the landing page and privacy policy can say truthfully where answers come from. */
  assistant: z.object({ hosting: modelHostingSchema, vendor: z.string().nullable() }),
});
export type AccountOptions = z.infer<typeof accountOptionsSchema>;

export const adminOverviewSchema = z.object({
  /** People with records in ellma; their accounts live in yappio-auth. */
  users: z.number(),
  newUsersThisWeek: z.number(),
  activeUsersThisWeek: z.number(),
  goals: z.number(),
  tasks: z.number(),
  tasksDone: z.number(),
  focusSeconds: z.number(),
  focusSecondsThisWeek: z.number(),
  assistantMessages: z.number(),
  system: z.object({
    version: z.string(),
    model: z.string(),
    /** Where the model runs, e.g. "claude (claude-opus-5-5)"; never a key. */
    modelSource: z.string(),
    modelHosting: modelHostingSchema,
    modelReachable: z.boolean(),
  }),
});
export type AdminOverview = z.infer<typeof adminOverviewSchema>;
