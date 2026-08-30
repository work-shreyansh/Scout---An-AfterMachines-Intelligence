# Exa search

Last verified: 2026-08-30

Boundary: `automation/src/search/provider.ts`. Adapter: `automation/src/search/exa.ts`. Collector: `automation/src/collectors/search.ts`.

`SearchProvider.search()` accepts query, vertical, limit and optional monitoring-term ID. It returns provider-neutral URL, title, snippet/highlights, publication metadata and provider metadata. Downstream workflow code must not depend on Exa response fields.

Current Exa request uses `type: auto`, moderation, two highlight sentences and a 10-second timeout. `SEARCH_API_KEY` stays in Worker secrets. `SEARCH_PROVIDER=exa` selects the adapter.

Query generation starts from active monitoring terms. Limits come from saved automation settings, then Worker defaults. Blocked domains are filtered before evidence extraction.

When changing Exa:

- verify current Exa API contract before editing;
- adapt responses only in `exa.ts`;
- keep errors provider-tagged but secret-free;
- preserve request limits and timeout;
- add a new provider as another adapter, not branches throughout workflow code.
