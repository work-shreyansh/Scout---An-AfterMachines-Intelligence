import type { CollectedItem, Collector, CollectorContext } from "../types";

interface LeverJob {
  id: string;
  text: string;
  hostedUrl: string;
  descriptionPlain?: string;
  createdAt?: number;
}

export const leverCollector: Collector = {
  name: "lever",
  async collect(context: CollectorContext): Promise<CollectedItem[]> {
    const sources = context.knownSources.filter((source) => source.source_type === "lever" && source.external_identifier);
    const items: CollectedItem[] = [];
    for (const source of sources) {
      if (items.length >= context.maxItems) break;
      try {
        const response = await fetch(`https://api.lever.co/v0/postings/${source.external_identifier}?mode=json`, {
          signal: AbortSignal.timeout(10000)
        });
        if (!response.ok) continue;
        const jobs = (await response.json()) as LeverJob[];
        for (const job of jobs) {
          items.push({
            sourceType: "lever",
            externalId: job.id,
            sourceUrl: job.hostedUrl,
            title: job.text,
            snippet: null,
            text: job.descriptionPlain ?? job.text,
            companyName: (source.metadata.company_name as string | undefined) ?? null,
            companyDomain: (source.metadata.company_domain as string | undefined) ?? null,
            vertical: null,
            publishedAt: job.createdAt ? new Date(job.createdAt).toISOString() : null,
            metadata: { site: source.external_identifier }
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
