# Code intelligence evaluation

Last verified: 2026-08-30

Codebase-Memory MCP was not callable in this session, absent from the exposed tool list and not configured in local Codex MCP settings. It was not installed.

Native repo navigation resolved three representative tasks from `AGENTS.md` plus one exact structural search each:

- root/default-route ownership: `app/page.tsx`, `app/layout.tsx`;
- monitoring-to-Control-Room impact: control page, Supabase data/actions, workflow term loader;
- signal-status impact: Signals page, server action, `signals` RLS contract.

Each task needed two to four source files after the map. No migration archaeology or broad rescan was needed. Adding an MCP without a measurable comparison would add context and maintenance cost.

Re-evaluate only when Codebase-Memory is already callable. Keep it only if the same tasks retain correct route/table/workflow dependencies while reducing file reads or tool calls by at least 30%. Remove it if indexing/setup context erases that gain.
