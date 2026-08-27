import { buildSearchQueries, rotateQueries } from "@/lib/radar/queries";
import type { Vertical } from "@/lib/radar/constants";
import type { CollectedItem, Collector, CollectorContext } from "../types";

interface BraveResult {
  title: string;
  url: string;
  description?: string;
  age?: string;
}

export const braveCollector: Collector = {
  name: "brave",
  async collect(context: CollectorContext): Promise<CollectedItem[]> {
    if (!context.env.BRAVE_SEARCH_API_KEY) return [];
    const generated = rotateQueries(buildSearchQueries(context.terms), Math.min(context.maxItems, Number(context.env.MAX_BRAVE_QUERIES_PER_DAY)));
    const items: CollectedItem[] = [];
    for (const query of generated) {
      if (items.length >= context.maxItems) break;
      context.runMetrics?.braveQueriesExecuted.push({
        query: query.query,
        vertical: query.vertical as Vertical,
        monitoringTermId: query.monitoringTermId
      });
      if (query.monitoringTermId) context.runMetrics?.searchedMonitoringTermIds.push(query.monitoringTermId);
      const url = new URL("https://api.search.brave.com/res/v1/web/search");
      url.searchParams.set("q", query.query);
      url.searchParams.set("count", "5");
      try {
        const response = await fetch(url, {
          headers: {
            Accept: "application/json",
            "X-Subscription-Token": context.env.BRAVE_SEARCH_API_KEY
          },
          signal: AbortSignal.timeout(10000)
        });
        if (!response.ok) continue;
        const json = (await response.json()) as { web?: { results?: BraveResult[] } };
        for (const result of json.web?.results ?? []) {
          items.push({
            sourceType: "brave",
            externalId: null,
            sourceUrl: result.url,
            title: result.title,
            snippet: result.description ?? null,
            text: `${result.title}\n${result.description ?? ""}`,
            companyName: null,
            companyDomain: null,
            vertical: query.vertical as CollectedItem["vertical"],
            publishedAt: null,
            metadata: { query: query.query, monitoring_term_id: query.monitoringTermId ?? null, evidence_quality: "snippet" }
          });
          if (items.length >= context.maxItems) break;
        }
      } catch {
        continue;
      }
    }
    return items;
  }
};
