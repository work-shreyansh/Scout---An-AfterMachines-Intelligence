import { DEFAULT_LIMITS } from "@/lib/radar/constants";
import type { Env } from "./types";

function intFromEnv(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadLimits(env: Env) {
  return {
    maxBraveQueriesPerDay: intFromEnv(env.MAX_BRAVE_QUERIES_PER_DAY, DEFAULT_LIMITS.maxBraveQueriesPerDay),
    maxAiItemsPerDay: intFromEnv(env.MAX_AI_ITEMS_PER_DAY, DEFAULT_LIMITS.maxAiItemsPerDay),
    maxPagesFetchedPerDay: intFromEnv(env.MAX_PAGES_FETCHED_PER_DAY, DEFAULT_LIMITS.maxPagesFetchedPerDay),
    maxSourceTextChars: intFromEnv(env.MAX_SOURCE_TEXT_CHARS, DEFAULT_LIMITS.maxSourceTextChars)
  };
}
