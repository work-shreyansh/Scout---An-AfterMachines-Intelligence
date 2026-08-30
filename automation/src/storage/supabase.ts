import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { MONITORING_TERM_SEEDS } from "@/lib/radar/taxonomy";
import { normalizeDomain } from "@/lib/radar/normalize";
import type { Env } from "../types";
import type { CompanyRecord } from "@/lib/radar/resolution";
import type { AutomationSettings, MonitoringTerm } from "../types";
import type { Vertical } from "@/lib/radar/constants";

export function createAutomationSupabase(env: Env): SupabaseClient | null {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return null;
  return createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

function throwSupabaseError(stage: string, error: { message?: string; code?: string; details?: string; hint?: string }): never {
  const parts = [error.message, error.code, error.details, error.hint].filter(Boolean);
  throw new Error(`${stage}: ${parts.join(" | ") || "supabase_error"}`);
}

export async function insertRun(env: Env, workflowInstanceId: string | null): Promise<string | null> {
  const supabase = createAutomationSupabase(env);
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("collector_runs")
    .insert({ workflow_instance_id: workflowInstanceId, status: "running" })
    .select("id")
    .single();
  if (error) throwSupabaseError("collector_run_insert_failed", error);
  return data.id as string;
}

export async function updateRun(env: Env, runId: string | null, values: Record<string, unknown>): Promise<void> {
  if (!runId) return;
  const supabase = createAutomationSupabase(env);
  if (!supabase) return;
  const { error } = await supabase.from("collector_runs").update(values).eq("id", runId);
  if (error) throwSupabaseError("collector_run_update_failed", error);
}

export async function loadMonitoringTerms(env: Env): Promise<MonitoringTerm[]> {
  const supabase = createAutomationSupabase(env);
  if (!supabase) return MONITORING_TERM_SEEDS;
  const { data, error } = await supabase
    .from("monitoring_terms")
    .select("id,vertical,term_type,term,weight,last_searched_at")
    .eq("active", true);
  if (error) throwSupabaseError("monitoring_terms_load_failed", error);
  if (!data) return MONITORING_TERM_SEEDS;
  return data.map((row) => ({
    id: row.id as string,
    vertical: row.vertical,
    termType: row.term_type,
    term: row.term,
    weight: row.weight,
    lastSearchedAt: row.last_searched_at
  })) as MonitoringTerm[];
}

export async function loadAutomationSettings(env: Env): Promise<AutomationSettings | null> {
  const supabase = createAutomationSupabase(env);
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("automation_settings")
    .select(`
      daily_signal_goal_min,
      daily_signal_goal_max,
      run_intensity,
      quality_mode,
      max_search_queries_per_day,
      max_ai_items_per_day,
      max_pages_fetched_per_day,
      max_source_text_chars,
      active_verticals,
      blocked_domains,
      preferred_sources,
      prompt_good_signal,
      prompt_reject_rules,
      prompt_company_fields,
      prompt_outreach_context
    `)
    .eq("id", "default")
    .maybeSingle();
  if (error) {
    if (error.code === "42P01" || error.code === "42703") return null;
    throwSupabaseError("automation_settings_load_failed", error);
  }
  if (!data) return null;
  return {
    dailySignalGoalMin: Number(data.daily_signal_goal_min ?? 1),
    dailySignalGoalMax: Number(data.daily_signal_goal_max ?? 2),
    runIntensity: data.run_intensity,
    qualityMode: data.quality_mode,
    maxSearchQueriesPerDay: Number(data.max_search_queries_per_day ?? 3),
    maxAiItemsPerDay: Number(data.max_ai_items_per_day ?? 4),
    maxPagesFetchedPerDay: Number(data.max_pages_fetched_per_day ?? 4),
    maxSourceTextChars: Number(data.max_source_text_chars ?? 10000),
    activeVerticals: (data.active_verticals ?? []) as Vertical[],
    blockedDomains: (data.blocked_domains ?? []) as string[],
    preferredSources: (data.preferred_sources ?? []) as string[],
    promptGoodSignal: String(data.prompt_good_signal ?? ""),
    promptRejectRules: String(data.prompt_reject_rules ?? ""),
    promptCompanyFields: String(data.prompt_company_fields ?? ""),
    promptOutreachContext: String(data.prompt_outreach_context ?? "")
  };
}

export async function touchMonitoringTerms(env: Env, ids: string[]): Promise<void> {
  const supabase = createAutomationSupabase(env);
  const uniqueIds = [...new Set(ids.filter(Boolean))];
  if (!supabase || uniqueIds.length === 0) return;
  const { error } = await supabase.from("monitoring_terms").update({ last_searched_at: new Date().toISOString() }).in("id", uniqueIds);
  if (error) throwSupabaseError("monitoring_terms_touch_failed", error);
}

export async function recordSearchQueries(env: Env, queries: Array<{ query: string; vertical: Vertical; provider?: string }>): Promise<void> {
  const supabase = createAutomationSupabase(env);
  if (!supabase) return;
  const seen = new Set<string>();
  for (const record of queries) {
    const key = `${record.provider ?? "exa"}:${record.vertical}:${record.query}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const { error } = await supabase.rpc("record_search_query_run", {
      query_text: record.query,
      query_vertical: record.vertical,
      query_provider: record.provider ?? "exa"
    });
    if (error) throwSupabaseError("search_query_record_failed", error);
  }
}

export async function loadCompanyRecords(supabase: SupabaseClient): Promise<CompanyRecord[]> {
  const { data, error } = await supabase.from("companies").select("id,canonical_name,normalized_name,domain,ats_identifier");
  if (error) throwSupabaseError("company_records_load_failed", error);
  return (data ?? []).map((company) => ({
    id: company.id as string,
    canonicalName: company.canonical_name as string,
    normalizedName: company.normalized_name as string,
    domain: normalizeDomain(company.domain as string | null),
    atsIdentifier: (company.ats_identifier as string | null) ?? null
  }));
}
