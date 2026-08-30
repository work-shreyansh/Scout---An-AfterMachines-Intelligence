---
name: scout-navigation
description: Locate Scout code and assess change impact with minimal file reads. Use for route, symbol, ownership, dependency, or dead-code questions in this repository.
---

# Scout navigation

Read root `AGENTS.md`, then `ARCHITECTURE.md`. Do not list or scan the repository again.

Follow Scout policy: map, structural search, smallest relevant files, verify exact source, edit, targeted validation.

Start from the fast map in `AGENTS.md`. Search exact route, exported symbol, table, env key or workflow step with `rg`, excluding `.next`, `node_modules` and lockfiles. Read focused docs only when their named area matches the task.

For removals, prove both direct references and runtime registration absent. UI route removal never implies backend table removal.
