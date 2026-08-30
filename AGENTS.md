# Scout agent guide

Scout is Aftermachines’ internal outreach discovery control plane. Product UI has two surfaces: `/signals` and `/control-room`. Start at `/signals`.

## Discovery policy

Use this sequence:

1. Map from this file and `ARCHITECTURE.md`.
2. Run structural search for exact symbols/routes/tables.
3. Read the smallest relevant files.
4. Verify the exact source of behavior.
5. Edit narrowly.
6. Run targeted validation, then wider checks only when warranted.

Do not broad-scan by default. Exclude `.next`, `node_modules`, lockfiles and generated output. Read old migrations only for a named schema question. Prefer `rg` with a path or glob over directory dumps.

## Fast map

- Signals UI: `app/signals/page.tsx`
- Control Room UI: `app/control-room/page.tsx`
- Shell/design: `app/layout.tsx`, `app/globals.css`, `components/`
- Server data/actions: `lib/supabase/`
- Discovery rules: `lib/radar/`
- Cloudflare workflow: `automation/src/workflow.ts`
- Search/Exa: `automation/src/search/`, `automation/src/collectors/search.ts`
- Current schema: `docs/db-schema.md`
- Product/design truth: `PRODUCT.md`, `DESIGN.md`
- Documentation index: `docs/README.md`

## Product invariants

- Keep only Signals and Control Room as primary surfaces.
- Show company, evidence, why it matters and action first.
- Use plain founder language. Hide internal tuning under Advanced.
- Preserve evidence provenance and human review.
- Keep secrets server-side.
- Scout discovers and controls. It does not send outreach.

## Architecture invariants

- Supabase remains system of record.
- Cloudflare Workflow remains discovery executor.
- Exa is behind the search-provider boundary.
- Warmbly/email/LinkedIn stay separate services behind provider APIs/webhooks.
- Never vendor provider source or add an outreach integration without an approved contract.
- Do not drop backend tables because a UI route disappeared.

## Validation

Run the narrowest useful command first:

```bash
npm run typecheck
npm run lint
npm test
npm run radar:worker:build
npm run build
npm run docs:check
```

UI work also needs desktop + mobile inspection. Schema changes need a new migration, refreshed `docs/db-schema.md`, RLS review and live/local verification.

## Local Scout skills

- `scout-navigation`: navigation and impact analysis
- `scout-discovery`: workflow, collectors and Exa changes
- `scout-data`: Supabase contracts and schema changes

Use only the skill matching the task. Do not load all three.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
