"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "./server";

const verticals = new Set(["finance", "edtech", "medtech"]);
const termTypes = new Set(["job_title", "pain_keyword", "trigger_keyword"]);
const signalStatuses = new Set(["candidate", "accepted", "rejected", "needs_review"]);
const reviewStatuses = new Set(["pending", "accepted", "rejected"]);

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
