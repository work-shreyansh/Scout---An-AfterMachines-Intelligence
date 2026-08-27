import { DEFAULT_LIMITS } from "@/lib/radar/constants";
import type { AutomationSettings, Env } from "./types";

function intFromEnv(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadLimits(env: Env, settings?: AutomationSettings | null) {
  return {
    maxSearchQueriesPerDay: settings?.maxSearchQueriesPerDay ?? intFromEnv(env.MAX_SEARCH_QUERIES_PER_DAY, DEFAULT_LIMITS.maxSearchQueriesPerDay),
    maxAiItemsPerDay: settings?.maxAiItemsPerDay ?? intFromEnv(env.MAX_AI_ITEMS_PER_DAY, DEFAULT_LIMITS.maxAiItemsPerDay),
    maxPagesFetchedPerDay: settings?.maxPagesFetchedPerDay ?? intFromEnv(env.MAX_PAGES_FETCHED_PER_DAY, DEFAULT_LIMITS.maxPagesFetchedPerDay),
    maxSourceTextChars: settings?.maxSourceTextChars ?? intFromEnv(env.MAX_SOURCE_TEXT_CHARS, DEFAULT_LIMITS.maxSourceTextChars)
  };
}
