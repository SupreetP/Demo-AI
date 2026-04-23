# Call Review Console

AI-Assisted Call Review System: ingests call transcripts, classifies outcomes with an LLM, and lets ops users review/correct ambiguous cases.

## Stack

- **Monorepo**: pnpm workspaces, TypeScript 5.9, Node 24
- **Frontend** (`artifacts/call-review`): React + Vite, TanStack Query, Tailwind, shadcn/ui, wouter
- **Backend** (`artifacts/api-server`): Express 5, Drizzle ORM, Postgres
- **AI**: OpenAI (`gpt-5-mini`) via Replit AI Integrations
- **Contract**: OpenAPI in `lib/api-spec/openapi.yaml`, codegen via Orval

## Outcome Taxonomy

System-defined enum (see `artifacts/api-server/src/lib/classifier.ts`):
`appointment_scheduled`, `appointment_declined`, `callback_requested`, `payment_collected`, `payment_promised`, `payment_refused`, `issue_resolved`, `issue_unresolved`, `escalation_required`, `voicemail`, `wrong_number`, `no_connection`, `do_not_call`, `ambiguous`.

## Review Routing

LLM returns `{primary_outcome, secondary_outcomes, confidence, reasoning, requires_review}`. A call is auto-handled only if confidence ≥ 0.85, the model didn't flag it for review, and the outcome isn't in `ALWAYS_REVIEW` (do_not_call, escalation_required, ambiguous, payment_refused, wrong_number — high-cost-of-error categories).

## Key Commands

- `pnpm --filter @workspace/api-spec run codegen` — regenerate hooks/zod after spec change
- `pnpm --filter @workspace/db run push` — push schema
- `POST /api/seed` — load sample dataset (idempotent, classifies via LLM)
