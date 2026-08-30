# Signals

Last verified: 2026-08-30

Owner: `app/signals/page.tsx`, `lib/supabase/data.ts`, `lib/supabase/radar-actions.ts`.

## Job

Signals is the default founder inbox. A row must make one decision possible without exposing pipeline internals.

Reading order:

1. company and freshness;
2. verbatim evidence;
3. why it matters;
4. likely buyer and next step;
5. source and decision.

Views map to stored status:

- Inbox: `candidate`, `needs_review`
- Saved: `accepted`
- Dismissed: `rejected`
- All: every status

Use UI copy New, Review, Saved and Dismissed. Database values remain stable for workflow compatibility.

## Data

`fetchSignals()` reads `signals` with `companies` and `source_items`. Extracted founder context lives in `signals.metadata`: `evidence_summary`, `why_now`, `likely_buyer_title`, `recommended_next_action`, `automation_opportunity`.

Never replace `evidence_quote` with a model summary. Preserve source URL. Status changes use the signed-in Supabase client and revalidate `/signals`.

## Change checks

- Inbox remains default, including `/` redirect.
- Company, evidence, why and action remain scannable at 390px.
- Save, dismiss and restore remain direct and reversible.
- Empty state links to Control Room.
