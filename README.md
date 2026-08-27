# Scout by Aftermachines

Find companies with problems worth automating.

Architecture:

```text
Next.js dashboard
Supabase Postgres + Auth
Cloudflare Workflow automation
Cloudflare R2 evidence snapshots
OpenAI structured extraction
Exa search discovery
```

Daily schedule target:

```text
06:00 Asia/Kolkata
00:30 UTC
Cloudflare cron: 30 0 * * *
Config: automation/wrangler.jsonc
```

## Current Local Status

- Root Next.js app exists.
- Supabase migrations exist under `supabase/migrations/`.
- Seed file exists at `supabase/seed.sql`.
- Cloudflare Worker/Workflow exists at `automation/src/workflow.ts`.
- Wrangler config exists at `automation/wrangler.jsonc`.
- R2 binding name: `EVIDENCE_BUCKET`.
- R2 bucket name: `sales-radar-evidence`.
- No production deployment should happen before final verification and approval.

## Scout — Noob Operations Guide

### Start dashboard

Command:

```bash
npm run dev
```

Expected terminal output:

```text
Local: http://localhost:3000
```

Browser URL:

```text
http://localhost:3000/dashboard
```

### Stop dashboard

Press:

```text
Ctrl+C
```

### Start automation locally

Command:

```bash
npm run radar:dev
```

Expected URL:

```text
http://localhost:8787
```

### Trigger one local Workflow

Keep `npm run radar:dev` running in one terminal.

In second terminal:

```bash
npm run radar:trigger
```

### Inspect local Workflow

Command:

```bash
npm run radar:status
```

### Run tests

Command:

```bash
npm test
```

### Run lint

Command:

```bash
npm run lint
```

### Run typecheck

Command:

```bash
npm run typecheck
npx tsc -p automation/tsconfig.json --noEmit
```

### Inspect database

Open Supabase dashboard, select project `Sales Radar`, then open:

```text
Project > Table Editor
```

Use tables:

```text
monitoring_terms
companies
source_items
signals
opportunities
collector_runs
entity_review_queue
```

### View raw evidence

Open Cloudflare dashboard, select account owning Sales Radar, then open:

```text
R2 > sales-radar-evidence
```

Object keys use:

```text
YYYY/MM/DD/<source-type>/<content-hash>.txt
```

### View failed runs

Dashboard:

```text
/runs
```

Wrangler:

```bash
npm run radar:status
```

### Add a monitoring term

Dashboard:

```text
/monitoring
```

Steps:

1. Pick vertical.
2. Pick term type.
3. Enter term.
4. Set weight.
5. Click `Add`.

Duplicate logical terms are blocked by the database.

### Disable a monitoring term

Dashboard:

```text
/monitoring
```

Steps:

1. Find term.
2. Change active to inactive.
3. Click `Save`.

### Change daily search budget

Local env variable:

```text
MAX_SEARCH_QUERIES_PER_DAY=25
```

Cloudflare config default:

```text
automation/wrangler.jsonc
```

Cloudflare secret/config changes should not expose secret values.

### Change daily schedule

Config file:

```text
automation/wrangler.jsonc
```

Current schedule:

```json
"triggers": { "crons": ["30 0 * * *"] }
```

Meaning:

```text
00:30 UTC daily
06:00 Asia/Kolkata daily
```

### Deploy

Only after verification and explicit approval:

```bash
wrangler deploy --config automation/wrangler.jsonc
```

Do not deploy before Supabase project identity, Cloudflare account, secrets, R2, and local Workflow are verified.

### Secrets

Local dashboard `.env.local`:

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Local automation `automation/.dev.vars`:

```text
SUPABASE_URL=
SUPABASE_SECRET_KEY=
OPENAI_API_KEY=
OPENAI_SIGNAL_MODEL=gpt-5.6-luna
SEARCH_API_KEY=
SEARCH_PROVIDER=exa
CLOUDFLARE_API_TOKEN=
MAX_SEARCH_QUERIES_PER_DAY=25
MAX_AI_ITEMS_PER_DAY=75
MAX_PAGES_FETCHED_PER_DAY=150
MAX_SOURCE_TEXT_CHARS=30000
```

Cloudflare secrets:

```bash
wrangler secret put SUPABASE_URL --config automation/wrangler.jsonc
wrangler secret put SUPABASE_SECRET_KEY --config automation/wrangler.jsonc
wrangler secret put OPENAI_API_KEY --config automation/wrangler.jsonc
wrangler secret put SEARCH_API_KEY --config automation/wrangler.jsonc
```

Non-interactive Cloudflare commands also need `CLOUDFLARE_API_TOKEN` in the shell or CI secret store.

Next.js public env:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
```

Never use `NEXT_PUBLIC_` for service keys, OpenAI keys, search provider keys, or Cloudflare secrets.
