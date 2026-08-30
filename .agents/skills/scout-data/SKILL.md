---
name: scout-data
description: Change Scout Supabase queries, actions, RLS, migrations, or table contracts using the compact schema reference and required drift checks.
---

# Scout data

Read `docs/db.md` and `docs/db-schema.md`. Use exact table/symbol search before opening migrations. Read a historical migration only when the named schema fact is absent from the generated reference.

Applied migrations are immutable. Add a migration for schema changes. Review constraints, indexes, foreign keys, deletion behavior and RLS. Keep service keys in Worker-only code; web writes use the signed-in client.

After an intentional migration change, run `npm run docs:schema`, inspect the diff, then `npm run docs:check`. Verify the affected query against local/live metadata when production correctness depends on applied state.
