import { createSupabaseServerClient, hasSupabasePublicEnv } from "./server";

export async function requireUser() {
  if (!hasSupabasePublicEnv()) return { user: null, missingEnv: true };
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase!.auth.getUser();
  return { user: data.user, missingEnv: false };
}

export async function fetchTable<T>(table: string, select = "*", limit = 50): Promise<T[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase.from(table).select(select).limit(limit);
  if (error) return [];
  return (data ?? []) as T[];
}

export async function fetchDashboardCounts() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      signalsToday: 0,
      acceptedSignals: 0,
      rejectedSignals: 0,
      priorityOpportunities: 0,
      monitoredCompanies: 0,
      latestRun: null as null | {
        status: string;
        search_queries_used: number;
        ai_items_processed: number;
        pages_fetched: number;
        search_results_discovered: number;
        page_fetch_failures: number;
        companies_created: number;
        review_items_created: number;
      }
    };
  }

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const [signalsToday, acceptedSignals, rejectedSignals, priorityOpportunities, monitoredCompanies, latestRun] = await Promise.all([
    supabase.from("signals").select("id", { count: "exact", head: true }).gte("discovered_at", start.toISOString()),
    supabase.from("signals").select("id", { count: "exact", head: true }).eq("status", "accepted"),
    supabase.from("signals").select("id", { count: "exact", head: true }).eq("status", "rejected"),
    supabase.from("opportunities").select("id", { count: "exact", head: true }).gte("opportunity_score", 85).eq("active", true),
    supabase.from("companies").select("id", { count: "exact", head: true }),
    supabase
      .from("collector_runs")
      .select("status, search_queries_used, ai_items_processed, pages_fetched, search_results_discovered, page_fetch_failures, companies_created, review_items_created")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle()
  ]);

  return {
    signalsToday: signalsToday.count ?? 0,
    acceptedSignals: acceptedSignals.count ?? 0,
    rejectedSignals: rejectedSignals.count ?? 0,
    priorityOpportunities: priorityOpportunities.count ?? 0,
    monitoredCompanies: monitoredCompanies.count ?? 0,
    latestRun: latestRun.data ?? null
  };
}

export interface OpportunityViewRow {
  id: string;
  opportunity_score: number;
  evidence_confidence: number;
  why_now: string;
  problem_summary: string;
  recommended_solution: string;
  likely_buyer_title: string | null;
  next_action: string | null;
  scoring_detail: Record<string, unknown> | null;
  last_detected_at: string | null;
  company: {
    canonical_name: string;
    domain: string | null;
    vertical: string | null;
  } | null;
  opportunity_signals: Array<{
    signal: {
      id: string;
      discovered_at: string;
      signal_type: string;
      evidence_quote: string;
      observed_fact: string;
      source_item: {
        source_url: string;
        title: string | null;
      } | null;
    } | null;
  }>;
}

export async function fetchOpportunities(): Promise<OpportunityViewRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("opportunities")
    .select(`
      id,
      opportunity_score,
      evidence_confidence,
      why_now,
      problem_summary,
      recommended_solution,
      likely_buyer_title,
      next_action,
      scoring_detail,
      last_detected_at,
      company:companies(canonical_name,domain,vertical),
      opportunity_signals(
        signal:signals(
          id,
          discovered_at,
          signal_type,
          evidence_quote,
          observed_fact,
          source_item:source_items(source_url,title)
        )
      )
    `)
    .eq("active", true)
    .order("opportunity_score", { ascending: false })
    .limit(100);
  if (error) return [];
  return (data ?? []) as unknown as OpportunityViewRow[];
}

export interface SignalViewRow {
  id: string;
  discovered_at: string;
  vertical: string;
  signal_type: string;
  headline: string | null;
  evidence_quote: string;
  observed_fact: string | null;
  confidence: number;
  status: string;
  metadata: {
    evidence_summary?: string | null;
    automation_opportunity?: string | null;
    likely_buyer_title?: string | null;
    why_now?: string | null;
    recommended_next_action?: string | null;
    is_synthetic?: boolean | string | null;
  } | null;
  company: {
    canonical_name: string;
    domain: string | null;
    vertical: string | null;
  } | null;
  source_item: {
    source_url: string;
    title: string | null;
  } | null;
}

export async function fetchSignals(): Promise<SignalViewRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("signals")
    .select(`
      id,
      discovered_at,
      vertical,
      signal_type,
      headline,
      evidence_quote,
      observed_fact,
      confidence,
      status,
      metadata,
      company:companies(canonical_name,domain,vertical),
      source_item:source_items(source_url,title)
    `)
    .order("discovered_at", { ascending: false })
    .limit(100);
  if (error) return [];
  return (data ?? []) as unknown as SignalViewRow[];
}

export interface AutomationSettingsRow {
  id: string;
  daily_signal_goal_min: number;
  daily_signal_goal_max: number;
  run_intensity: string;
  quality_mode: string;
  max_search_queries_per_day: number;
  max_ai_items_per_day: number;
  max_pages_fetched_per_day: number;
  max_source_text_chars: number;
  active_verticals: string[];
  blocked_domains: string[];
  preferred_sources: string[];
  prompt_good_signal: string;
  prompt_reject_rules: string;
  prompt_company_fields: string;
  prompt_outreach_context: string;
  notes: string;
  updated_at: string;
}

export async function fetchAutomationSettings(): Promise<AutomationSettingsRow | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("automation_settings")
    .select("*")
    .eq("id", "default")
    .maybeSingle();
  if (error) return null;
  return data as AutomationSettingsRow | null;
}
