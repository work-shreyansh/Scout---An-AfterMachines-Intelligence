# Scout architecture

Last verified: 2026-08-30

Scout is a control plane. Founders review evidence and tune discovery in Next.js. A Cloudflare Workflow performs discovery and writes results to Supabase. R2 keeps evidence snapshots.

## Runtime flow

```text
Founder
  ├─ Signals: review/save/dismiss evidence
  └─ Control Room: pace, markets, monitoring phrases, advanced rules, run now
         │
         ▼
Next.js server actions ── authenticated Supabase client
         │
         └─ POST /trigger ── Cloudflare Worker/Workflow
                                  │
             monitoring + settings│
                                  ▼
              collectors → Exa → page fetch → R2 archive
                                  │
                                  ▼
                  OpenAI extraction → validation/resolution
                                  │
                                  ▼
                signals + opportunities + run telemetry
```

## Ownership

- `app/`: product surfaces and compatibility redirects.
- `lib/supabase/`: authenticated web reads/writes. No service key.
- `lib/radar/`: pure normalization, filtering, scoring and resolution.
- `automation/src/`: privileged executor. Service key and provider secrets stay here.
- `supabase/migrations/`: imperative schema history. Applied files are immutable.

Canonical routes are `/signals`, `/control-room` and `/login`. `/dashboard`, `/opportunities`, `/companies`, `/monitoring`, `/runs` and `/review` remain redirect stubs for old bookmarks. Their backend tables remain active workflow dependencies.

## Trust boundaries

- Browser receives only Supabase public URL/publishable key.
- Web server actions use the signed-in user and RLS.
- Automation uses `SUPABASE_SECRET_KEY`; never expose it to Next.js public env.
- External evidence is untrusted input. Extraction must preserve verbatim evidence and source URL.
- Manual run requests require a valid Supabase access token at the Worker boundary.

## Provider boundaries

Search implements `SearchProvider` in `automation/src/search/provider.ts`; Exa is one adapter. Outreach is deliberately absent. Future email or LinkedIn execution must accept an approved, provider-neutral payload, return an idempotent receipt and emit webhook events. See `docs/outreach-integrations.md`.

## Change rules

- UI simplification never implies schema deletion.
- Change pure domain logic before orchestration when possible.
- Keep workflow steps resumable and bounded.
- Treat run counters as operational telemetry, not billing-grade accounting; derive them from durable step outputs before increasing retries.
- Add provider code behind an interface; no provider branching across product code.
- Update the focused doc that owns the change. Run `npm run docs:check`.
