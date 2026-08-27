import { buildSearchQueries, rotateQueries } from "@/lib/radar/queries";
import { prefilterSource, sourceQualityGate } from "@/lib/radar/filter";
import type { CollectedItem, Collector, CollectorContext } from "../types";
import { createExaSearchProvider } from "../search/exa";

export const searchCollector: Collector = {
  name: "search",
  async collect(context: CollectorContext): Promise<CollectedItem[]> {
    const providerName = context.env.SEARCH_PROVIDER ?? "exa";
    if (providerName !== "exa" || !context.env.SEARCH_API_KEY) return [];

    const provider = createExaSearchProvider(context.env.SEARCH_API_KEY);
    const generated = rotateQueries(buildSearchQueries(context.terms), Math.min(context.maxItems, Number(context.env.MAX_SEARCH_QUERIES_PER_DAY)));
    const items: CollectedItem[] = [];

    for (const query of generated) {
      if (items.length >= context.maxItems) break;
      context.runMetrics?.searchQueriesExecuted.push({
        query: query.query,
        vertical: query.vertical,
        monitoringTermId: query.monitoringTermId,
        provider: provider.name
      });
      if (query.monitoringTermId) context.runMetrics?.searchedMonitoringTermIds.push(query.monitoringTermId);

      try {
        const results = await provider.search({ query: query.query, vertical: query.vertical, monitoringTermId: query.monitoringTermId, limit: 5 });
        for (const result of results) {
          const text = `${result.title}\n${result.snippet ?? ""}\n${result.highlights?.join("\n") ?? ""}`;
          const quality = sourceQualityGate(
            { sourceUrl: result.url, title: result.title, text },
            { blockedDomains: context.settings?.blockedDomains, qualityMode: context.settings?.qualityMode }
          );
          if (!quality.keep) continue;
          const cheapFilter = prefilterSource({ sourceUrl: result.url, title: result.title, text }, context.terms);
          if (!cheapFilter.keep) continue;
          items.push({
            sourceType: "search",
            externalId: result.providerResultId ?? null,
            sourceUrl: result.url,
            title: result.title,
            snippet: result.snippet ?? null,
            text,
            companyName: null,
            companyDomain: result.domain ?? null,
            vertical: query.vertical,
            publishedAt: result.publishedAt ?? null,
            metadata: {
              query: query.query,
              monitoring_term_id: query.monitoringTermId ?? null,
              evidence_quality: "snippet",
              search_provider: result.provider,
              provider_result_id: result.providerResultId ?? null,
              provider_score: result.score ?? null,
              provider_author: result.author ?? null,
              cheap_filter_score: cheapFilter.score,
              cheap_filter_reasons: cheapFilter.reasons.join(", "),
              source_quality_reasons: quality.reasons.join(", ")
            }
          });
          if (items.length >= context.maxItems) break;
        }
      } catch (error) {
        context.runMetrics?.searchErrors.push({
          provider: provider.name,
          query: query.query,
          message: error instanceof Error ? error.message : "search_failed"
        });
      }
    }
    return items;
  }
};
