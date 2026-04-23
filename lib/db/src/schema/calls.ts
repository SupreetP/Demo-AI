import { pgTable, text, integer, jsonb, real, timestamp } from "drizzle-orm/pg-core";

export const callsTable = pgTable("calls", {
  id: text("id").primaryKey(),
  goal: text("goal").notNull(),
  transcript: text("transcript").notNull(),
  durationSeconds: integer("duration_seconds").notNull().default(0),
  systemOutcome: text("system_outcome").notNull(),
  finalOutcome: text("final_outcome"),
  confidence: real("confidence").notNull().default(0),
  reasoning: text("reasoning").notNull().default(""),
  secondaryOutcomes: jsonb("secondary_outcomes").$type<string[]>().notNull().default([]),
  reviewStatus: text("review_status").notNull().default("needs_review"),
  reviewNotes: text("review_notes"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type CallRow = typeof callsTable.$inferSelect;
export type NewCallRow = typeof callsTable.$inferInsert;
