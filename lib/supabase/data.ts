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
      latestRun: null as null | { status: string; brave_queries_used: number; ai_items_processed: number; pages_fetched: number }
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
    supabase.from("collector_runs").select("status, brave_queries_used, ai_items_processed, pages_fetched").order("started_at", { ascending: false }).limit(1).maybeSingle()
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
