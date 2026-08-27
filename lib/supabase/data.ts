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
