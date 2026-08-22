import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Env } from "../types";

export function createAutomationSupabase(env: Env): SupabaseClient | null {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return null;
  return createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export async function insertRun(env: Env, workflowInstanceId: string | null): Promise<string | null> {
  const supabase = createAutomationSupabase(env);
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("collector_runs")
    .insert({ workflow_instance_id: workflowInstanceId, status: "running" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function updateRun(env: Env, runId: string | null, values: Record<string, unknown>): Promise<void> {
  if (!runId) return;
  const supabase = createAutomationSupabase(env);
  if (!supabase) return;
  const { error } = await supabase.from("collector_runs").update(values).eq("id", runId);
  if (error) throw error;
}
