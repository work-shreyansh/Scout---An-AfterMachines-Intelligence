"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "./server";

export async function addMonitoringTerm(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  await supabase.from("monitoring_terms").insert({
    vertical: String(formData.get("vertical")),
    term_type: String(formData.get("term_type")),
    term: String(formData.get("term")),
    weight: Number(formData.get("weight") ?? 5),
    active: true
  });
  revalidatePath("/monitoring");
}

export async function updateMonitoringTerm(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  await supabase
    .from("monitoring_terms")
    .update({
      active: formData.get("active") === "true",
      weight: Number(formData.get("weight") ?? 5)
    })
    .eq("id", String(formData.get("id")));
  revalidatePath("/monitoring");
}

export async function updateSignalStatus(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  await supabase.from("signals").update({ status: String(formData.get("status")) }).eq("id", String(formData.get("id")));
  revalidatePath("/signals");
}

export async function updateReviewStatus(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  await supabase
    .from("entity_review_queue")
    .update({ status: String(formData.get("status")), reviewed_at: new Date().toISOString() })
    .eq("id", String(formData.get("id")));
  revalidatePath("/review");
}
