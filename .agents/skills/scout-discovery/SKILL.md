---
name: scout-discovery
description: Change or diagnose Scout discovery automation, collectors, Exa search, extraction, evidence archiving, or workflow limits without rescanning unrelated app code.
---

# Scout discovery

Read `docs/discovery-automation.md`. Read `docs/exa.md` only for search/provider work. Use `ARCHITECTURE.md` for trust boundaries.

Keep pure rules in `lib/radar/`, orchestration in `automation/src/workflow.ts`, provider translation in its adapter and privileged Supabase access in `automation/src/storage/`.

Preserve source URL, verbatim evidence, R2 archive pointer, bounded work and retry-safe conflict keys. Never move Worker secrets into the web app.

Validate the narrow pure logic first. Then run `npm test` and `npm run radar:worker:build` for workflow changes. Use the synthetic local flow only when persistence/integration behavior changed.
