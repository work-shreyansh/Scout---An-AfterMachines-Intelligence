# Discovery automation

Last verified: 2026-08-30

Entrypoint: `automation/src/workflow.ts`. Pure rules: `lib/radar/`. Privileged Supabase access: `automation/src/storage/supabase.ts`.

## Workflow

1. `load-config`: create `collector_runs` record.
2. `discover`: load `automation_settings`, active `monitoring_terms`, active `company_sources`; run collectors within limits.
3. `dedupe-prefilter`: normalize, reject weak/duplicate items.
4. `fetch-and-archive`: fetch readable pages; archive evidence in R2.
5. `extract-signals`: structured OpenAI extraction.
6. `validate-and-store`: write source, resolve company, queue uncertainty, store signal, record query/term use.
7. `score-opportunities`: update internal opportunity aggregation.
8. `finalize-run`: persist counters/errors.

Scheduled and manual triggers create the same Workflow. Steps must remain bounded, retry-safe and resumable. Storage writes need stable conflict keys. Review-queue writes de-duplicate a source/reason pair before insert.

Current run telemetry is accumulated in memory across step closures. Do not raise retry limits or treat counters as an accounting ledger until telemetry is derived from durable step outputs. Business records use stable conflict keys; new side effects must do the same. Do not move provider secrets or privileged clients into the web app.

## Evidence invariants

- Source URL and normalized URL remain attached.
- Evidence quote must be verbatim in fetched/archive text.
- R2 object key and content hash preserve auditability.
- Missing company identity or vertical enters `entity_review_queue`; never invent it.

## Targeted validation

- Pure scoring/filtering/resolution: `npm test`.
- Worker types/bundle: `npm run radar:worker:build`.
- Synthetic local flow: start `npm run radar:dev`, then `npm run radar:trigger`.
- Schema/storage edits: `npm run docs:schema`, local/live query, RLS review.
