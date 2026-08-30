import { createSupabaseServerClient, hasSupabasePublicEnv } from "./server";

export async function requireUser() {
  if (!hasSupabasePublicEnv()) return { user: null, missingEnv: true };
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase!.auth.getUser();
  return { user: data.user, missingEnv: false };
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

export interface MonitoringTermRow {
  id: string;
  vertical: string;
  term_type: string;
  term: string;
  weight: number;
  active: boolean;
  last_searched_at: string | null;
}

export interface LatestRunRow {
  status: string;
  started_at: string;
  finished_at: string | null;
  signals_created: number;
  errors: unknown;
}

export interface ControlRoomData {
  settings: AutomationSettingsRow | null;
  terms: MonitoringTermRow[];
  latestRun: LatestRunRow | null;
  reviewItems: ReviewQueueRow[];
  loadError: boolean;
}

export interface ReviewQueueRow {
  id: string;
  proposed_name: string;
  proposed_domain: string | null;
  similarity_score: number | null;
  reason: string;
  created_at: string;
}

export async function fetchControlRoomData(): Promise<ControlRoomData> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { settings: null, terms: [], latestRun: null, reviewItems: [], loadError: false };
  const [settingsResult, termsResult, runResult, reviewResult] = await Promise.all([
    supabase.from("automation_settings").select("*").eq("id", "default").maybeSingle(),
    supabase
      .from("monitoring_terms")
      .select("id,vertical,term_type,term,weight,active,last_searched_at")
      .eq("active", true)
      .order("vertical")
      .order("term_type")
      .order("term")
      .limit(300),
    supabase
      .from("collector_runs")
      .select("status,started_at,finished_at,signals_created,errors")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("entity_review_queue")
      .select("id,proposed_name,proposed_domain,similarity_score,reason,created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(20)
  ]);
  return {
    settings: settingsResult.data as AutomationSettingsRow | null,
    terms: (termsResult.data ?? []) as MonitoringTermRow[],
    latestRun: runResult.data as LatestRunRow | null,
    reviewItems: (reviewResult.data ?? []) as ReviewQueueRow[],
    loadError: Boolean(settingsResult.error || termsResult.error || runResult.error || reviewResult.error)
  };
}
