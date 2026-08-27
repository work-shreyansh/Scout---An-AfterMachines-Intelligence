import { z } from "zod";
import { evidenceQuoteExists } from "./normalize";

export const extractedSignalSchema = z.object({
  qualifies: z.boolean(),
  vertical: z.enum(["finance", "edtech", "medtech", "unknown"]),
  signal_type: z.string(),
  company_name: z.string().nullable(),
  company_domain: z.string().nullable(),
  pain_category: z.string().nullable(),
  observed_fact: z.string(),
  evidence_quote: z.string(),
  evidence_summary: z.string().nullable(),
  automation_opportunity: z.string().nullable(),
  likely_buyer_title: z.string().nullable(),
  why_now: z.string().nullable(),
  recommended_next_action: z.string().nullable(),
  manual_work_present: z.boolean(),
  urgency_present: z.boolean(),
  recommended_solution_category: z.string().nullable(),
  confidence: z.number().min(0).max(1)
});

export type ExtractedSignal = z.infer<typeof extractedSignalSchema>;

export function validateExtractedSignal(sourceText: string, value: unknown): { ok: true; signal: ExtractedSignal } | { ok: false; reason: string } {
  const parsed = extractedSignalSchema.safeParse(value);
  if (!parsed.success) return { ok: false, reason: "schema_validation_failed" };
  if (!parsed.data.qualifies) return { ok: false, reason: "ai_marked_not_qualified" };
  if (!evidenceQuoteExists(sourceText, parsed.data.evidence_quote)) return { ok: false, reason: "evidence_quote_not_found" };
  return { ok: true, signal: parsed.data };
}

export function buildExtractionPrompt(sourceText: string): string {
  return [
    "Use only supplied source text.",
    "Do not use outside knowledge.",
    "Do not invent facts, people, dates, companies, or domains.",
    "Distinguish observation from inference.",
    "Evidence quote must be verbatim from source text.",
    "If evidence is weak, set qualifies=false.",
    "Return company-specific operational pain, automation opportunity, likely buyer title, why now, and next action when inferable.",
    "Use null when evidence does not support a field.",
    "Never return generic placeholders.",
    "Never calculate opportunity score.",
    "",
    "Source text:",
    sourceText
  ].join("\n");
}
