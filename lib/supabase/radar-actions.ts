"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./server";

const verticals = new Set(["finance", "edtech", "medtech"]);
const termTypes = new Set(["job_title", "pain_keyword", "trigger_keyword"]);
const signalStatuses = new Set(["candidate", "accepted", "rejected", "needs_review"]);
const reviewStatuses = new Set(["pending", "accepted", "rejected"]);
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
  if (!supabase) return;
  const vertical = String(formData.get("vertical"));
  const termType = String(formData.get("term_type"));
  const term = String(formData.get("term") ?? "").trim();
  const weight = Math.max(1, Math.min(20, Number(formData.get("weight") ?? 5)));
  if (!verticals.has(vertical) || !termTypes.has(termType) || !term) return;
  await supabase.from("monitoring_terms").insert({
    vertical,
    term_type: termType,
    term,
    weight,
    active: true
  });
  revalidatePath("/monitoring");
}

export async function updateMonitoringTerm(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  const weight = Math.max(1, Math.min(20, Number(formData.get("weight") ?? 5)));
  await supabase
    .from("monitoring_terms")
    .update({
      active: formData.get("active") === "true",
      weight
    })
    .eq("id", String(formData.get("id")));
  revalidatePath("/monitoring");
}

export async function updateSignalStatus(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  const status = String(formData.get("status"));
  if (!signalStatuses.has(status)) return;
  await supabase.from("signals").update({ status }).eq("id", String(formData.get("id")));
  revalidatePath("/signals");
}

export async function updateReviewStatus(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  const status = String(formData.get("status"));
  if (!reviewStatuses.has(status)) return;
  await supabase
    .from("entity_review_queue")
    .update({ status, reviewed_at: new Date().toISOString() })
    .eq("id", String(formData.get("id")));
  revalidatePath("/review");
}

export async function updateAutomationSettings(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  const { data: userData } = await supabase.auth.getUser();
  const runIntensity = String(formData.get("run_intensity"));
  const qualityMode = String(formData.get("quality_mode"));
  const activeVerticals = formData.getAll("active_verticals").map(String).filter((vertical) => automationVerticals.has(vertical));
  const values = {
    id: "default",
    daily_signal_goal_min: numberInRange(formData.get("daily_signal_goal_min"), 1, 0, 20),
    daily_signal_goal_max: numberInRange(formData.get("daily_signal_goal_max"), 2, 1, 50),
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
  await supabase.from("automation_settings").upsert(values, { onConflict: "id" });
  revalidatePath("/control-room");
}

export async function triggerAutomationRun() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/control-room?trigger=missing_env");
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) redirect("/login");

  const workerUrl = process.env.AUTOMATION_WORKER_URL ?? "https://sales-radar-automation.sales-radar.workers.dev";
  const response = await fetch(`${workerUrl.replace(/\/$/, "")}/trigger`, {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store"
  });
  if (!response.ok) redirect(`/control-room?trigger=failed&status=${response.status}`);
  const payload = await response.json().catch(() => null) as { instanceId?: string } | null;
  revalidatePath("/runs");
  redirect(`/control-room?trigger=queued&id=${encodeURIComponent(payload?.instanceId ?? "")}`);
}
