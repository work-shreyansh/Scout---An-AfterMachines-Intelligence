import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { MONITORING_TERM_SEEDS } from "@/lib/radar/taxonomy";
import { normalizeCompanyName } from "@/lib/radar/normalize";
import { prefilterItems } from "./filtering/prefilter";
import { collectors } from "./collectors";
import { loadLimits } from "./config";
import { archiveEvidence } from "./storage/r2";
import { createAutomationSupabase, insertRun, updateRun } from "./storage/supabase";
import { extractSignal } from "./extraction/openai";
import { scoreOpportunity } from "@/lib/radar/scoring";
import type { CollectedItem, CollectorContext, Env, RunCounters } from "./types";

interface WorkflowPayload {
  synthetic?: boolean;
}

interface DiscoveredContext {
  limits: ReturnType<typeof loadLimits>;
  collected: CollectedItem[];
}

type Survivor = ReturnType<typeof prefilterItems>[number];
type ArchivedSurvivor = Survivor & { archive: { key: string; hash: string }; text: string };

function emptyCounters(): RunCounters {
  return {
    itemsSeen: 0,
    itemsNew: 0,
    itemsPrefiltered: 0,
    aiItemsProcessed: 0,
    signalsCreated: 0,
    opportunitiesUpdated: 0,
    braveQueriesUsed: 0,
    pagesFetched: 0,
    errors: []
  };
}

export class SalesRadarDailyWorkflow extends WorkflowEntrypoint<Env, WorkflowPayload> {
  async run(event: WorkflowEvent<WorkflowPayload>, step: WorkflowStep) {
    const counters = emptyCounters();
    const runId = await step.do("load-config", async () => {
      return insertRun(this.env, event.instanceId ?? null);
    });

    const context = await step.do<DiscoveredContext>("discover", { retries: { limit: 2, delay: "15 seconds", backoff: "exponential" }, timeout: "10 minutes" }, async () => {
      const limits = loadLimits(this.env);
      const supabase = createAutomationSupabase(this.env);
      const knownSources = supabase
        ? ((await supabase.from("company_sources").select("source_type,source_url,external_identifier,metadata").eq("active", true)).data ?? [])
        : [];
      const collectorContext: CollectorContext = {
        env: this.env,
        terms: MONITORING_TERM_SEEDS,
        knownSources: knownSources as CollectorContext["knownSources"],
        maxItems: limits.maxPagesFetchedPerDay
      };
      const collected: CollectedItem[] = [];
      if (event.payload?.synthetic) collected.push(syntheticItem());
      for (const collector of collectors) {
        try {
          const remaining = limits.maxPagesFetchedPerDay - collected.length;
          if (remaining <= 0) break;
          collected.push(...(await collector.collect({ ...collectorContext, maxItems: remaining })));
        } catch (error) {
          counters.errors.push({ stage: `collector:${collector.name}`, message: error instanceof Error ? error.message : "unknown_error" });
        }
      }
      counters.itemsSeen = collected.length;
      return { limits, collected };
    });

      const survivors = await step.do<Survivor[]>("dedupe-prefilter", async () => {
      const collectorContext: CollectorContext = {
        env: this.env,
        terms: MONITORING_TERM_SEEDS,
        knownSources: [],
        maxItems: context.limits.maxPagesFetchedPerDay
      };
      const seen = new Set<string>();
      const filtered = prefilterItems(context.collected, collectorContext).filter(({ item, result }) => {
        const key = item.externalId ? `${item.sourceType}:${item.externalId}` : result.normalizedUrl;
        if (seen.has(key)) return false;
        seen.add(key);
        return result.keep;
      });
      counters.itemsPrefiltered = filtered.length;
      return filtered.slice(0, context.limits.maxAiItemsPerDay);
    });

    const archived = await step.do<ArchivedSurvivor[]>("fetch-and-archive", { retries: { limit: 2, delay: "10 seconds", backoff: "exponential" }, timeout: "10 minutes" }, async () => {
      const rows = [];
      for (const survivor of survivors) {
        const trimmedText = survivor.result.normalizedText.slice(0, context.limits.maxSourceTextChars);
        const archive = await archiveEvidence(this.env, survivor.item.sourceType, trimmedText);
        rows.push({ ...survivor, archive, text: trimmedText });
        counters.pagesFetched += 1;
      }
      return rows;
    });

    const extracted = await step.do("extract-signals", { retries: { limit: 2, delay: "20 seconds", backoff: "exponential" }, timeout: "15 minutes" }, async () => {
      const results = [];
      for (const row of archived) {
        if (counters.aiItemsProcessed >= context.limits.maxAiItemsPerDay) break;
        const result = event.payload?.synthetic
          ? {
              ok: true as const,
              signal: {
                qualifies: true,
                vertical: "finance" as const,
                signal_type: "manual_reconciliation_hiring",
                company_name: "Synthetic Finance Co",
                company_domain: "synthetic.example",
                pain_category: "manual_reconciliation",
                observed_fact: "Hiring mentions manually reconcile bank statements.",
                evidence_quote: "manually reconcile bank statements",
                manual_work_present: true,
                urgency_present: true,
                recommended_solution_category: "finance_operations_automation",
                confidence: 0.93
              }
            }
          : await extractSignal(this.env, row.text);
        counters.aiItemsProcessed += 1;
        results.push({ ...row, extraction: result });
      }
      return results;
    });

    await step.do("validate-and-store", async () => {
      const supabase = createAutomationSupabase(this.env);
      if (!supabase) return { stored: false, reason: "supabase_env_missing" };
      for (const row of extracted) {
        if (!row.extraction.ok) continue;
        const signal = row.extraction.signal;
        const normalizedName = normalizeCompanyName(signal.company_name ?? row.item.companyName ?? "Unknown Company");
        const { data: company } = await supabase
          .from("companies")
          .upsert({
            canonical_name: signal.company_name ?? row.item.companyName ?? "Unknown Company",
            normalized_name: normalizedName,
            domain: signal.company_domain ?? row.item.companyDomain,
            vertical: signal.vertical === "unknown" ? row.item.vertical : signal.vertical,
            metadata: { is_synthetic: Boolean(event.payload?.synthetic) }
          }, { onConflict: "normalized_name" })
          .select("id")
          .single();
        if (!company) continue;
        const { data: sourceItem } = await supabase
          .from("source_items")
          .upsert({
            source_type: row.item.sourceType,
            external_id: row.item.externalId,
            source_url: row.item.sourceUrl,
            normalized_url: row.result.normalizedUrl,
            company_id: company.id,
            title: row.item.title,
            snippet: row.item.snippet,
            extracted_text: row.text,
            r2_object_key: row.archive.key,
            published_at: row.item.publishedAt,
            content_hash: row.archive.hash,
            processing_status: "accepted",
            metadata: { ...row.item.metadata, is_synthetic: Boolean(event.payload?.synthetic) }
          }, { onConflict: "normalized_url" })
          .select("id")
          .single();
        if (!sourceItem) continue;
        await supabase.from("signals").upsert({
          company_id: company.id,
          source_item_id: sourceItem.id,
          vertical: signal.vertical === "unknown" ? "finance" : signal.vertical,
          signal_type: signal.signal_type,
          headline: row.item.title ?? signal.observed_fact,
          evidence_quote: signal.evidence_quote,
          observed_fact: signal.observed_fact,
          pain_category: signal.pain_category,
          manual_work_present: signal.manual_work_present,
          urgency_present: signal.urgency_present,
          confidence: signal.confidence,
          published_at: row.item.publishedAt,
          status: signal.confidence >= 0.7 ? "candidate" : "needs_review",
          metadata: { recommended_solution_category: signal.recommended_solution_category, is_synthetic: Boolean(event.payload?.synthetic) }
        }, { onConflict: "company_id,source_item_id,signal_type" });
        counters.signalsCreated += 1;
      }
      return { stored: true };
    });

    await step.do("score-opportunities", async () => {
      const supabase = createAutomationSupabase(this.env);
      if (!supabase) return { scored: false };
      const { data: signals } = await supabase
        .from("signals")
        .select("company_id,vertical,manual_work_present,urgency_present,confidence,discovered_at,signal_type")
        .gte("discovered_at", new Date(Date.now() - 45 * 86400000).toISOString());
      const byCompany = new Map<string, typeof signals>();
      for (const signal of signals ?? []) {
        byCompany.set(signal.company_id, [...(byCompany.get(signal.company_id) ?? []), signal]);
      }
      for (const [companyId, companySignals] of byCompany) {
        if (!companySignals?.length) continue;
        const score = scoreOpportunity({
          vertical: companySignals[0].vertical,
          manualWorkPresent: companySignals.some((signal) => signal.manual_work_present),
          urgencyPresent: companySignals.some((signal) => signal.urgency_present),
          evidenceConfidence: Math.max(...companySignals.map((signal) => signal.confidence)),
          independentSignalTypes: [...new Set(companySignals.map((signal) => signal.signal_type))],
          sourceCount: companySignals.length,
          observedAt: new Date(companySignals[0].discovered_at),
          companyHasDomain: true,
          likelyBuyerKnown: false
        });
        await supabase.from("opportunities").upsert({
          company_id: companyId,
          stage: score.priorityLabel.toLowerCase(),
          opportunity_score: score.total,
          evidence_confidence: score.evidenceConfidence,
          icp_score: score.components.icp,
          pain_score: score.components.pain,
          signal_strength_score: score.components.signalStrength,
          urgency_score: score.components.urgency,
          solution_fit_score: score.components.solutionFit,
          economic_score: score.components.economic,
          accessibility_score: score.components.accessibility,
          why_now: score.reasons.join(", "),
          problem_summary: "Evidence indicates repetitive operational work.",
          recommended_solution: "Assess workflow automation fit.",
          last_scored_at: new Date().toISOString(),
          active: true
        }, { onConflict: "company_id" });
        counters.opportunitiesUpdated += 1;
      }
      return { scored: true };
    });

    await step.do("finalize-run", async () => {
      await updateRun(this.env, runId, {
        finished_at: new Date().toISOString(),
        status: counters.errors.length ? "completed_with_errors" : "completed",
        items_seen: counters.itemsSeen,
        items_new: counters.itemsNew,
        items_prefiltered: counters.itemsPrefiltered,
        ai_items_processed: counters.aiItemsProcessed,
        signals_created: counters.signalsCreated,
        opportunities_updated: counters.opportunitiesUpdated,
        brave_queries_used: counters.braveQueriesUsed,
        pages_fetched: counters.pagesFetched,
        errors: counters.errors
      });
      return counters;
    });
  }
}

function syntheticItem(): CollectedItem {
  return {
    sourceType: "synthetic",
    externalId: "synthetic-manual-reconciliation",
    sourceUrl: "https://synthetic.example/jobs/reconciliation-analyst",
    title: "Reconciliation Analyst",
    snippet: "Role requires manually reconcile bank statements during month-end close.",
    text: "Synthetic test source. Reconciliation Analyst will manually reconcile bank statements and reduce month-end backlog.",
    companyName: "Synthetic Finance Co",
    companyDomain: "synthetic.example",
    vertical: "finance",
    publishedAt: new Date().toISOString(),
    metadata: { is_synthetic: true }
  };
}

const worker = {
  async fetch() {
    return new Response("Sales Radar automation Worker. Use Wrangler Workflows commands to trigger runs.");
  }
};

export default worker;
