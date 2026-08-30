# Control Room

Last verified: 2026-08-30

Owner: `app/control-room/page.tsx`, `lib/supabase/data.ts`, `lib/supabase/radar-actions.ts`.

## Visible controls

Keep daily signal range, search effort, evidence bar and markets open. These describe outcomes founders understand.

Monitoring phrases use three friendly kinds:

- Problems = `pain_keyword`
- Triggers = `trigger_keyword`
- Job titles = `job_title`

Active phrases appear as removable chips grouped by market. Removal sets `active=false`; adding the same normalized phrase reactivates it. Exact weight tuning stays collapsed.

## Advanced

Judgment prompts, source preferences, blocked domains, safety limits, evidence length and team notes remain editable under Advanced. Never place secrets here; `automation_settings` is user-readable.

Daily goal max is normalized to be at least min. At least one market is always stored. Worker limits still cap actual requests.

Unclear company identities appear only when pending, under the secondary Company matches disclosure. This preserves the `entity_review_queue` operator path without making it a primary surface.

## Manual runs

`triggerAutomationRun()` sends the signed-in access token to `AUTOMATION_WORKER_URL/trigger`. The Worker verifies it with Supabase before creating a Workflow instance. UI feedback points back to Signals; detailed run rows remain backend telemetry.

## Change checks

- Never nest phrase action forms inside the main settings form.
- Keep raw budgets/prompts collapsed by default.
- Error copy names a recovery action.
- Terms, settings and run status still load when legacy routes only redirect.
