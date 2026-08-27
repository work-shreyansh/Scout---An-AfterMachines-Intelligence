import type { Vertical } from "@/lib/radar/constants";

export interface SearchRequest {
  query: string;
  vertical: Vertical;
  limit: number;
  monitoringTermId?: string;
}

export interface SearchResult {
  provider: string;
  providerResultId?: string;
  title: string;
  url: string;
  domain?: string;
  snippet?: string;
  highlights?: string[];
  publishedAt?: string;
  author?: string;
  score?: number;
  metadata?: Record<string, unknown>;
}

export interface SearchProvider {
  name: string;
  search(request: SearchRequest): Promise<SearchResult[]>;
}
