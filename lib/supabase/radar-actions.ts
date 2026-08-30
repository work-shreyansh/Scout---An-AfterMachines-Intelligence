"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./server";

const verticals = new Set(["finance", "edtech", "medtech"]);
const termTypes = new Set(["job_title", "pain_keyword", "trigger_keyword"]);
const signalStatuses = new Set(["candidate", "accepted", "rejected", "needs_review"]);
const reviewStatuses = new Set(["accepted", "rejected"]);
const runIntensities = new Set(["careful", "balanced", "wide"]);
const qualityModes = new Set(["strict", "balanced", "exploratory"]);
const automationVerticals = new Set(["finance", "edtech", "medtech"]);

function numberInRange(value: FormDataEntryValue | null, fallback: number, min: number, max: number): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}

function linesToList(value: FormDataEntryValue | null): string[] {
  return String(value ?? "")
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export async function addMonitoringTerm(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/control-room?term=error#search-terms");
  const vertical = String(formData.get("vertical"));
  const termType = String(formData.get("term_type"));
  const term = String(formData.get("term") ?? "").trim();
  const weight = Math.max(1, Math.min(20, Number(formData.get("weight") ?? 5)));
  if (!verticals.has(vertical) || !termTypes.has(termType) || !term) redirect("/control-room?term=error#search-terms");
  const { error } = await supabase.from("monitoring_terms").upsert({
    vertical,
    term_type: termType,
    term,
    weight: Number.isFinite(weight) ? weight : 8,
    active: true
  }, { onConflict: "vertical,term_type,normalized_term" });
  revalidatePath("/control-room");
  redirect(`/control-room?term=${error ? "error" : "added"}#search-terms`);
}

export async function updateMonitoringTermWeight(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/control-room?term=error#search-terms");
  const weight = Math.max(1, Math.min(20, Number(formData.get("weight") ?? 5)));
  const { error } = await supabase
    .from("monitoring_terms")
    .update({ weight })
    .eq("id", String(formData.get("id")));
  revalidatePath("/control-room");
  redirect(`/control-room?term=${error ? "error" : "updated"}#search-terms`);
}

export async function removeMonitoringTerm(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/control-room?term=error#search-terms");
  const { error } = await supabase
    .from("monitoring_terms")
    .update({ active: false })
    .eq("id", String(formData.get("id")));
  revalidatePath("/control-room");
  const id = String(formData.get("id"));
  redirect(`/control-room?term=${error ? "error" : "removed"}&id=${encodeURIComponent(id)}#search-terms`);
}

export async function restoreMonitoringTerm(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/control-room?term=error#search-terms");
  const { error } = await supabase
    .from("monitoring_terms")
    .update({ active: true })
    .eq("id", String(formData.get("id")));
  revalidatePath("/control-room");
  redirect(`/control-room?term=${error ? "error" : "restored"}#search-terms`);
}

export async function updateSignalStatus(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/signals?changed=error");
  const status = String(formData.get("status"));
  const id = String(formData.get("id"));
  const previousStatus = String(formData.get("previous_status") ?? "candidate");
  if (!signalStatuses.has(status) || !signalStatuses.has(previousStatus) || !id) redirect("/signals?changed=error");
  const { error } = await supabase.from("signals").update({ status }).eq("id", id);
  revalidatePath("/signals");
  redirect(`/signals?changed=${error ? "error" : status}&id=${encodeURIComponent(id)}&previous=${encodeURIComponent(previousStatus)}`);
}

export async function updateReviewStatus(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/control-room?review=error#company-review");
  const status = String(formData.get("status"));
  if (!reviewStatuses.has(status)) redirect("/control-room?review=error#company-review");
  const { error } = await supabase
    .from("entity_review_queue")
    .update({ status, reviewed_at: new Date().toISOString() })
    .eq("id", String(formData.get("id")));
  revalidatePath("/control-room");
  redirect(`/control-room?review=${error ? "error" : "updated"}#company-review`);
}

export async function updateAutomationSettings(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/control-room?saved=error#settings");
  const { data: userData } = await supabase.auth.getUser();
  const runIntensity = String(formData.get("run_intensity"));
  const qualityMode = String(formData.get("quality_mode"));
  const activeVerticals = formData.getAll("active_verticals").map(String).filter((vertical) => automationVerticals.has(vertical));
  const dailySignalGoalMin = numberInRange(formData.get("daily_signal_goal_min"), 1, 0, 20);
  const dailySignalGoalMax = Math.max(dailySignalGoalMin, numberInRange(formData.get("daily_signal_goal_max"), 2, 1, 50));
  const values = {
    id: "default",
    daily_signal_goal_min: dailySignalGoalMin,
    daily_signal_goal_max: dailySignalGoalMax,
    run_intensity: runIntensities.has(runIntensity) ? runIntensity : "balanced",
    quality_mode: qualityModes.has(qualityMode) ? qualityMode : "balanced",
    max_search_queries_per_day: numberInRange(formData.get("max_search_queries_per_day"), 3, 1, 25),
    max_ai_items_per_day: numberInRange(formData.get("max_ai_items_per_day"), 4, 1, 30),
    max_pages_fetched_per_day: numberInRange(formData.get("max_pages_fetched_per_day"), 4, 1, 30),
    max_source_text_chars: numberInRange(formData.get("max_source_text_chars"), 10000, 1000, 30000),
    active_verticals: activeVerticals.length ? activeVerticals : ["finance"],
    blocked_domains: linesToList(formData.get("blocked_domains")),
    preferred_sources: linesToList(formData.get("preferred_sources")),
    prompt_good_signal: String(formData.get("prompt_good_signal") ?? "").trim(),
    prompt_reject_rules: String(formData.get("prompt_reject_rules") ?? "").trim(),
    prompt_company_fields: String(formData.get("prompt_company_fields") ?? "").trim(),
    prompt_outreach_context: String(formData.get("prompt_outreach_context") ?? "").trim(),
    notes: String(formData.get("notes") ?? "").trim(),
    updated_by: userData.user?.id ?? null
  };
  const { error } = await supabase.from("automation_settings").upsert(values, { onConflict: "id" });
  revalidatePath("/control-room");
  redirect(`/control-room?saved=${error ? "error" : "1"}#settings`);
}

export async function triggerAutomationRun() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/control-room?trigger=missing_env");
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) redirect("/login");

  const cutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { data: runningRun } = await supabase
    .from("collector_runs")
    .select("id")
    .eq("status", "running")
    .gte("started_at", cutoff)
    .limit(1)
    .maybeSingle();
  if (runningRun) redirect("/control-room?trigger=already_running");

  const workerUrl = process.env.AUTOMATION_WORKER_URL;
  if (!workerUrl) redirect("/control-room?trigger=missing_worker");
  const response = await fetch(`${workerUrl.replace(/\/$/, "")}/trigger`, {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15000)
  }).catch(() => null);
  if (!response) redirect("/control-room?trigger=failed");
  if (!response.ok) redirect(`/control-room?trigger=failed&status=${response.status}`);
  const payload = await response.json().catch(() => null) as { instanceId?: string } | null;
  revalidatePath("/signals");
  revalidatePath("/control-room");
  redirect(`/control-room?trigger=queued&id=${encodeURIComponent(payload?.instanceId ?? "")}`);
}
