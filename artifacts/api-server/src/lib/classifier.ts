import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export const OUTCOMES = [
  "appointment_scheduled",
  "appointment_declined",
  "callback_requested",
  "payment_collected",
  "payment_promised",
  "payment_refused",
  "issue_resolved",
  "issue_unresolved",
  "escalation_required",
  "voicemail",
  "wrong_number",
  "no_connection",
  "do_not_call",
  "ambiguous",
] as const;

export type Outcome = (typeof OUTCOMES)[number];

export interface ClassificationResult {
  primary_outcome: Outcome;
  secondary_outcomes: Outcome[];
  confidence: number;
  reasoning: string;
  requires_review: boolean;
}

// Outcomes that should ALWAYS require human review regardless of confidence,
// because the cost of being wrong is high (compliance / customer relationship).
const ALWAYS_REVIEW: ReadonlySet<Outcome> = new Set([
  "do_not_call",
  "escalation_required",
  "ambiguous",
  "payment_refused",
  "wrong_number",
]);

const AUTO_HANDLE_THRESHOLD = 0.85;

const SYSTEM_PROMPT = `You are an analyst classifying customer call outcomes for an internal review tool.

You will receive the intended GOAL of the call and the TRANSCRIPT (which may be noisy, incomplete, or ambiguous).

Choose ONE primary outcome from this taxonomy:
- appointment_scheduled: caller agreed to a specific time/date
- appointment_declined: explicit refusal to schedule
- callback_requested: caller asked to be contacted later
- payment_collected: payment was actually completed
- payment_promised: caller said they will pay later but did not pay now
- payment_refused: caller explicitly refused to pay
- issue_resolved: support issue was confirmed fixed
- issue_unresolved: support issue still broken / customer dissatisfied
- escalation_required: customer demands manager / threatens / very upset
- voicemail: reached voicemail / answering machine
- wrong_number: reached the wrong person/business
- no_connection: empty transcript, dropped call, no audible interaction
- do_not_call: explicit opt-out / "stop calling me"
- ambiguous: outcome cannot be determined from the transcript

You may also list up to 2 secondary outcomes that ALSO apply (e.g. a dropped payment call could be "payment_promised" + "no_connection").

Provide a confidence score (0.0 to 1.0) reflecting how certain you are about the primary outcome based on the transcript.

Set requires_review=true when ANY of these apply:
- the transcript is short, noisy, cut off, or hard to interpret
- multiple outcomes plausibly apply
- the outcome has compliance/financial impact (do-not-call, refusal, escalation)
- the call partially succeeded (e.g. agreed then took it back)

Respond ONLY with JSON matching this exact shape:
{"primary_outcome": "...", "secondary_outcomes": ["...", "..."], "confidence": 0.0, "reasoning": "one or two sentences", "requires_review": true}`;

export async function classifyCall(
  goal: string,
  transcript: string,
): Promise<ClassificationResult> {
  const userMsg = `GOAL: ${goal}\n\nTRANSCRIPT:\n${transcript || "(empty)"}`;

  const completion = await openai.chat.completions.create({
    model: "gpt-5-mini",
    max_completion_tokens: 8192,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userMsg },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(raw) as Partial<ClassificationResult>;

  const primary = OUTCOMES.includes(parsed.primary_outcome as Outcome)
    ? (parsed.primary_outcome as Outcome)
    : "ambiguous";

  const secondary = (parsed.secondary_outcomes ?? [])
    .filter((o): o is Outcome => OUTCOMES.includes(o as Outcome))
    .slice(0, 2);

  const confidence = clamp(Number(parsed.confidence ?? 0), 0, 1);

  return {
    primary_outcome: primary,
    secondary_outcomes: secondary,
    confidence,
    reasoning: String(parsed.reasoning ?? "").slice(0, 1000),
    requires_review: Boolean(parsed.requires_review),
  };
}

export function decideReviewStatus(
  result: ClassificationResult,
): "needs_review" | "auto_handled" {
  if (result.requires_review) return "needs_review";
  if (ALWAYS_REVIEW.has(result.primary_outcome)) return "needs_review";
  if (result.confidence < AUTO_HANDLE_THRESHOLD) return "needs_review";
  return "auto_handled";
}

function clamp(n: number, lo: number, hi: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(lo, Math.min(hi, n));
}
