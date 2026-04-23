import { Router, type IRouter, type Request, type Response } from "express";
import { db, callsTable } from "@workspace/db";
import { eq, sql, desc } from "drizzle-orm";
import {
  CreateCallBody,
  ReviewCallBody,
  GetCallParams,
  ReviewCallParams,
  ReclassifyCallParams,
  ListCallsQueryParams,
} from "@workspace/api-zod";
import { classifyCall, decideReviewStatus, OUTCOMES } from "../lib/classifier";
import seedCalls from "../lib/seed-calls.json" with { type: "json" };
import extraCalls from "../lib/extra-calls.json" with { type: "json" };

const router: IRouter = Router();

interface SeedRow {
  id: string;
  goal: string;
  transcript: string;
  metadata?: { duration_seconds?: number };
}

function serialize(row: typeof callsTable.$inferSelect) {
  return {
    id: row.id,
    goal: row.goal,
    transcript: row.transcript,
    durationSeconds: row.durationSeconds,
    systemOutcome: row.systemOutcome,
    finalOutcome: row.finalOutcome,
    confidence: row.confidence,
    reasoning: row.reasoning,
    secondaryOutcomes: row.secondaryOutcomes ?? [],
    reviewStatus: row.reviewStatus,
    reviewNotes: row.reviewNotes ?? undefined,
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

async function classifyAndInsert(input: {
  id?: string;
  goal: string;
  transcript: string;
  durationSeconds: number;
}) {
  const result = await classifyCall(input.goal, input.transcript);
  const reviewStatus = decideReviewStatus(result);
  const id = input.id ?? `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const [row] = await db
    .insert(callsTable)
    .values({
      id,
      goal: input.goal,
      transcript: input.transcript,
      durationSeconds: input.durationSeconds,
      systemOutcome: result.primary_outcome,
      confidence: result.confidence,
      reasoning: result.reasoning,
      secondaryOutcomes: result.secondary_outcomes,
      reviewStatus,
    })
    .onConflictDoNothing()
    .returning();

  return row;
}

router.get("/calls", async (req: Request, res: Response) => {
  const parsed = ListCallsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const filter = parsed.data.filter ?? "all";

  let rows;
  if (filter === "all") {
    rows = await db.select().from(callsTable).orderBy(desc(callsTable.createdAt));
  } else {
    rows = await db
      .select()
      .from(callsTable)
      .where(eq(callsTable.reviewStatus, filter))
      .orderBy(desc(callsTable.createdAt));
  }
  res.json(rows.map(serialize));
});

router.get("/calls/stats", async (_req: Request, res: Response) => {
  const rows = await db
    .select({
      reviewStatus: callsTable.reviewStatus,
      count: sql<number>`count(*)::int`,
    })
    .from(callsTable)
    .groupBy(callsTable.reviewStatus);

  const counts = { needs_review: 0, auto_handled: 0, reviewed: 0 };
  for (const r of rows) {
    if (r.reviewStatus in counts) {
      counts[r.reviewStatus as keyof typeof counts] = r.count;
    }
  }

  const byOutcomeRows = await db
    .select({
      outcome: callsTable.systemOutcome,
      count: sql<number>`count(*)::int`,
    })
    .from(callsTable)
    .groupBy(callsTable.systemOutcome);

  res.json({
    total: counts.needs_review + counts.auto_handled + counts.reviewed,
    needsReview: counts.needs_review,
    autoHandled: counts.auto_handled,
    reviewed: counts.reviewed,
    byOutcome: byOutcomeRows.filter((r) =>
      OUTCOMES.includes(r.outcome as (typeof OUTCOMES)[number]),
    ),
  });
});

router.get("/calls/:id", async (req: Request, res: Response) => {
  const parsed = GetCallParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [row] = await db
    .select()
    .from(callsTable)
    .where(eq(callsTable.id, parsed.data.id));
  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(serialize(row));
});

router.post("/calls", async (req: Request, res: Response) => {
  const parsed = CreateCallBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const row = await classifyAndInsert({
    id: parsed.data.id,
    goal: parsed.data.goal,
    transcript: parsed.data.transcript,
    durationSeconds: parsed.data.durationSeconds ?? 0,
  });
  if (!row) {
    res.status(409).json({ error: "Call with this id already exists" });
    return;
  }
  res.status(201).json(serialize(row));
});

router.post("/calls/:id/review", async (req: Request, res: Response) => {
  const params = ReviewCallParams.safeParse(req.params);
  const body = ReviewCallBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const [row] = await db
    .update(callsTable)
    .set({
      finalOutcome: body.data.finalOutcome,
      reviewNotes: body.data.notes,
      reviewStatus: "reviewed",
      reviewedAt: new Date(),
    })
    .where(eq(callsTable.id, params.data.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(serialize(row));
});

router.post("/calls/:id/reclassify", async (req: Request, res: Response) => {
  const parsed = ReclassifyCallParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [existing] = await db
    .select()
    .from(callsTable)
    .where(eq(callsTable.id, parsed.data.id));
  if (!existing) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const result = await classifyCall(existing.goal, existing.transcript);
  const reviewStatus = decideReviewStatus(result);
  const [row] = await db
    .update(callsTable)
    .set({
      systemOutcome: result.primary_outcome,
      confidence: result.confidence,
      reasoning: result.reasoning,
      secondaryOutcomes: result.secondary_outcomes,
      reviewStatus: existing.reviewStatus === "reviewed" ? "reviewed" : reviewStatus,
    })
    .where(eq(callsTable.id, parsed.data.id))
    .returning();
  res.json(serialize(row!));
});

router.post("/seed", async (_req: Request, res: Response) => {
  const all = [...(seedCalls as SeedRow[]), ...(extraCalls as SeedRow[])];
  const existing = await db.select({ id: callsTable.id }).from(callsTable);
  const have = new Set(existing.map((r) => r.id));
  const toInsert = all.filter((c) => !have.has(c.id));

  let inserted = 0;
  for (const call of toInsert) {
    try {
      const row = await classifyAndInsert({
        id: call.id,
        goal: call.goal,
        transcript: call.transcript,
        durationSeconds: call.metadata?.duration_seconds ?? 0,
      });
      if (row) inserted += 1;
    } catch (err) {
      // Skip rows that fail to classify, continue with others
      // eslint-disable-next-line no-console
      console.error("seed classify failed", call.id, err);
    }
  }
  res.json({ inserted });
});

export default router;
