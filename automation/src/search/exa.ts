import type { SearchProvider, SearchRequest, SearchResult } from "./provider";

interface ExaSearchResult {
  id?: string;
  title?: string;
  url?: string;
  publishedDate?: string;
  author?: string;
  score?: number;
  highlights?: string[];
  highlightScores?: number[];
  text?: string;
}

interface ExaSearchResponse {
  results?: ExaSearchResult[];
  requestId?: string;
  resolvedSearchType?: string;
  costDollars?: unknown;
  error?: string;
  tag?: string;
}

export function createExaSearchProvider(apiKey: string): SearchProvider {
  return {
    name: "exa",
    async search(request: SearchRequest): Promise<SearchResult[]> {
      const response = await fetch("https://api.exa.ai/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey
        },
        body: JSON.stringify({
          query: request.query,
          numResults: request.limit,
          type: "auto",
          moderation: true,
          contents: {
            text: false,
            highlights: {
              query: request.query,
              numSentences: 2,
              highlightsPerUrl: 2
            }
          }
        }),
        signal: AbortSignal.timeout(10000)
      });

      const json = (await response.json().catch(() => ({}))) as ExaSearchResponse;
      if (!response.ok) {
        throw new Error(json.tag ?? json.error ?? `exa_search_failed_${response.status}`);
      }

      return (json.results ?? []).flatMap((result) => {
        if (!result.url) return [];
        const highlights = result.highlights?.filter(Boolean) ?? [];
        const snippet = highlights[0] ?? result.text?.slice(0, 500);
        return [{
          provider: "exa",
          providerResultId: result.id,
          title: result.title ?? result.url,
          url: result.url,
          domain: safeHostname(result.url),
          snippet,
          highlights,
          publishedAt: result.publishedDate,
          author: result.author,
          score: result.score,
          metadata: {
            request_id: json.requestId ?? null,
            resolved_search_type: json.resolvedSearchType ?? null,
            highlight_scores: result.highlightScores ?? []
          }
        }];
      });
    }
  };
}

function safeHostname(url: string): string | undefined {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}
