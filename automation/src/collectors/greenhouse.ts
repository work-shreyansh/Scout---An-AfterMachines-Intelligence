import type { CollectedItem, Collector, CollectorContext } from "../types";

interface GreenhouseJob {
  id: number;
  title: string;
  absolute_url: string;
  content?: string;
  updated_at?: string;
}

export const greenhouseCollector: Collector = {
  name: "greenhouse",
  async collect(context: CollectorContext): Promise<CollectedItem[]> {
    const sources = context.knownSources.filter((source) => source.source_type === "greenhouse" && source.external_identifier);
    const items: CollectedItem[] = [];
    for (const source of sources) {
      if (items.length >= context.maxItems) break;
      try {
        const response = await fetch(`https://boards-api.greenhouse.io/v1/boards/${source.external_identifier}/jobs?content=true`, {
          signal: AbortSignal.timeout(10000)
        });
        if (!response.ok) continue;
        const json = (await response.json()) as { jobs?: GreenhouseJob[] };
        for (const job of json.jobs ?? []) {
          items.push({
            sourceType: "greenhouse",
            externalId: String(job.id),
            sourceUrl: job.absolute_url,
            title: job.title,
            snippet: null,
            text: job.content ?? job.title,
            companyName: (source.metadata.company_name as string | undefined) ?? null,
            companyDomain: (source.metadata.company_domain as string | undefined) ?? null,
            vertical: null,
            publishedAt: job.updated_at ?? null,
            metadata: { board: source.external_identifier }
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
