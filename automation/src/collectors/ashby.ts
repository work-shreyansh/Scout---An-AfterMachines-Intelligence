import type { CollectedItem, Collector, CollectorContext } from "../types";

interface AshbyJob {
  id: string;
  title: string;
  jobUrl: string;
  descriptionHtml?: string;
  publishedAt?: string;
}

export const ashbyCollector: Collector = {
  name: "ashby",
  async collect(context: CollectorContext): Promise<CollectedItem[]> {
    const sources = context.knownSources.filter((source) => source.source_type === "ashby" && source.external_identifier);
    const items: CollectedItem[] = [];
    for (const source of sources) {
      if (items.length >= context.maxItems) break;
      try {
        const response = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${source.external_identifier}`, {
          signal: AbortSignal.timeout(10000)
        });
        if (!response.ok) continue;
        const json = (await response.json()) as { jobs?: AshbyJob[] };
        for (const job of json.jobs ?? []) {
          items.push({
            sourceType: "ashby",
            externalId: job.id,
            sourceUrl: job.jobUrl,
            title: job.title,
            snippet: null,
            text: stripHtml(job.descriptionHtml ?? job.title),
            companyName: (source.metadata.company_name as string | undefined) ?? null,
            companyDomain: (source.metadata.company_domain as string | undefined) ?? null,
            vertical: null,
            publishedAt: job.publishedAt ?? null,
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

function stripHtml(input: string): string {
  return input.replace(/<[^>]*>/g, " ");
}
