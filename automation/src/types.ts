import type { SourceType, Vertical } from "@/lib/radar/constants";

export interface Env {
  ENVIRONMENT: string;
  SUPABASE_URL?: string;
  SUPABASE_SECRET_KEY?: string;
  OPENAI_API_KEY?: string;
  OPENAI_SIGNAL_MODEL: string;
  BRAVE_SEARCH_API_KEY?: string;
  MAX_BRAVE_QUERIES_PER_DAY: string;
  MAX_AI_ITEMS_PER_DAY: string;
  MAX_PAGES_FETCHED_PER_DAY: string;
  MAX_SOURCE_TEXT_CHARS: string;
  EVIDENCE_BUCKET: R2Bucket;
  SALES_RADAR_DAILY_WORKFLOW: Workflow;
}

export type MetadataValue = string | number | boolean | null;

export interface CollectedItem {
  sourceType: SourceType;
  externalId: string | null;
  sourceUrl: string;
  title: string | null;
  snippet: string | null;
  text: string;
  companyName: string | null;
  companyDomain: string | null;
  vertical: Vertical | null;
  publishedAt: string | null;
  metadata: Record<string, MetadataValue>;
}

export interface CollectorContext {
  env: Env;
  terms: Array<{ vertical: Vertical; termType: "job_title" | "pain_keyword" | "trigger_keyword"; term: string; weight: number }>;
  knownSources: Array<{ source_type: string; source_url: string; external_identifier: string | null; metadata: Record<string, MetadataValue> }>;
  maxItems: number;
}

export interface Collector {
  name: SourceType;
  collect(context: CollectorContext): Promise<CollectedItem[]>;
}

export interface RunCounters {
  itemsSeen: number;
  itemsNew: number;
  itemsPrefiltered: number;
  aiItemsProcessed: number;
  signalsCreated: number;
  opportunitiesUpdated: number;
  braveQueriesUsed: number;
  pagesFetched: number;
  errors: Array<{ stage: string; message: string }>;
}
