# Scout

Internal outreach discovery control plane for Aftermachines.

- `/signals`: review discovered evidence.
- `/control-room`: tune and run discovery.
- Scheduled discovery: Cloudflare Workflow at 00:30 UTC / 06:00 IST.
- System of record: Supabase. Evidence archive: Cloudflare R2. Search: Exa.

Start locally:

```bash
npm run dev
```

Validate:

```bash
npm run typecheck
npm run lint
npm test
npm run radar:worker:build
npm run build
npm run docs:check
```

Read `AGENTS.md` first for efficient navigation. See `docs/README.md` for product, automation, Exa, DB and future outreach boundaries. Never place service keys in public Next.js environment variables.
