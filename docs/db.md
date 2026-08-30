# Database

Last verified: 2026-08-30

Supabase Postgres is system of record. Migrations are imperative under `supabase/migrations/`. Applied migrations are immutable; add a new migration for schema changes.

## Ownership

- Discovery inputs: `monitoring_terms`, `automation_settings`, `company_sources`.
- Evidence/results: `source_items`, `companies`, `signals`, `opportunities`, `opportunity_signals`.
- Operations: `collector_runs`, `search_queries`, `entity_review_queue`.
- Query accounting: `record_search_query_run(...)`.

UI route removal does not authorize table removal. Workflow dependencies are listed in `docs/discovery-automation.md`.

## Access

- Authenticated web users read/update only through RLS policies.
- Automation uses Worker-only `SUPABASE_SECRET_KEY`.
- Browser receives publishable key only.
- New public tables require explicit Data API exposure/grants as configured by the project plus RLS.

## Schema reference

`docs/db-schema.md` is generated from committed migrations:

```bash
npm run docs:schema   # refresh after an intentional migration change
npm run docs:check    # fail when snapshot or focused docs drift
```

The snapshot reflects committed create/add-column statements and RLS enablement intent. It does not fully model later drops, renames, policies, grants, indexes, foreign keys or remote migration state. For production-sensitive work, inspect the exact migration and compare against live metadata; run advisors after migration.

## Change checklist

1. Locate exact callers with structural search.
2. Add migration; review constraints, indexes, foreign keys and deletion behavior.
3. Review RLS `USING` and `WITH CHECK`; UPDATE also needs SELECT access.
4. Update typed queries/actions.
5. Refresh schema snapshot and focused doc.
6. Verify local/live query plus typecheck/tests/build.
