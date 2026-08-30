import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { normalizeCompanyName, normalizeDomain } from "@/lib/radar/normalize";
import { resolveCompany } from "@/lib/radar/resolution";
import { prefilterItems } from "./filtering/prefilter";
import { collectors } from "./collectors";
import { loadLimits } from "./config";
import { archiveEvidence } from "./storage/r2";
import {
  createAutomationSupabase,
  loadAutomationSettings,
  insertRun,
  loadCompanyRecords,
  loadMonitoringTerms,
  recordSearchQueries,
  touchMonitoringTerms,
  updateRun
} from "./storage/supabase";
import { fetchReadableWebpage } from "./fetching/webpage";
import { extractSignal } from "./extraction/openai";
import { detectCollision, scoreOpportunity } from "@/lib/radar/scoring";
import type { AutomationSettings, CollectedItem, CollectorContext, Env, MonitoringTerm, RunCounters } from "./types";

interface WorkflowPayload {
  synthetic?: boolean;
  triggeredBy?: "cron" | "manual";
  scheduledAt?: string;
  triggeredByUserId?: string;
}

interface DiscoveredContext {
  limits: ReturnType<typeof loadLimits>;
  settings: AutomationSettings | null;
  terms: MonitoringTerm[];
  collected: CollectedItem[];
  searchQueriesExecuted: Array<{ query: string; vertical: NonNullable<CollectedItem["vertical"]>; monitoringTermId?: string; provider: string }>;
  searchedMonitoringTermIds: string[];
  searchErrors: Array<{ provider: string; query: string; message: string }>;
}

interface StoreResult {
  stored: boolean;
  companyIds: string[];
  reason?: string;
}

type Survivor = ReturnType<typeof prefilterItems>[number];
type ArchivedSurvivor = Survivor & {
  archive: { key: string; hash: string };
  text: string;
  finalUrl: string;
  title: string | null;
  evidenceQuality: "fetched_page" | "snippet" | "collector_text";
  fetchStatus: number | null;
  contentType: string | null;
  fetchError: string | null;
};

const MAX_EXTRACTION_TEXT_CHARS = 4000;

function emptyCounters(): RunCounters {
  return {
    itemsSeen: 0,
    itemsNew: 0,
    itemsPrefiltered: 0,
    aiItemsProcessed: 0,
    signalsCreated: 0,
    signalsDeduplicated: 0,
    opportunitiesUpdated: 0,
    opportunitiesCreated: 0,
    searchQueriesUsed: 0,
    searchResultsDiscovered: 0,
    pagesFetched: 0,
    pageFetchFailures: 0,
    openAiCalls: 0,
    companiesCreated: 0,
    companiesMatched: 0,
    reviewItemsCreated: 0,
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
      const settings = await loadAutomationSettings(this.env);
      const limits = loadLimits(this.env, settings);
      const supabase = createAutomationSupabase(this.env);
      const allTerms = await loadMonitoringTerms(this.env);
      const terms = settings?.activeVerticals?.length ? allTerms.filter((term) => settings.activeVerticals.includes(term.vertical)) : allTerms;
      const knownSources = supabase
        ? ((await supabase.from("company_sources").select("source_type,source_url,external_identifier,metadata").eq("active", true)).data ?? [])
        : [];
      const runMetrics: NonNullable<CollectorContext["runMetrics"]> = { searchQueriesExecuted: [], searchedMonitoringTermIds: [], searchErrors: [] };
      const collectorContext: CollectorContext = {
        env: this.env,
        terms,
        knownSources: knownSources as CollectorContext["knownSources"],
        maxItems: limits.maxPagesFetchedPerDay,
        settings: settings ?? undefined,
        runMetrics
      };
      const collected: CollectedItem[] = [];
      if (event.payload?.synthetic) collected.push(syntheticItem());
      if (!event.payload?.synthetic) {
        for (const collector of collectors) {
          try {
            const remaining = limits.maxPagesFetchedPerDay - collected.length;
            if (remaining <= 0) break;
            collected.push(...(await collector.collect({ ...collectorContext, maxItems: remaining })));
          } catch (error) {
            counters.errors.push({ stage: `collector:${collector.name}`, message: error instanceof Error ? error.message : "unknown_error" });
          }
        }
      }
      counters.itemsSeen = collected.length;
      counters.searchQueriesUsed = runMetrics.searchQueriesExecuted.length;
      counters.searchResultsDiscovered = collected.filter((item) => item.sourceType === "search").length;
      counters.errors.push(...runMetrics.searchErrors.map((error) => ({ stage: `search:${error.provider}`, message: `${error.query}: ${error.message}` })));
      return {
        limits,
        settings,
        terms,
        collected,
        searchQueriesExecuted: runMetrics.searchQueriesExecuted,
        searchedMonitoringTermIds: runMetrics.searchedMonitoringTermIds,
        searchErrors: runMetrics.searchErrors
      };
    });

      const survivors = await step.do<Survivor[]>("dedupe-prefilter", async () => {
      const collectorContext: CollectorContext = {
        env: this.env,
        terms: context.terms,
        knownSources: [],
        maxItems: context.limits.maxPagesFetchedPerDay,
        settings: context.settings ?? undefined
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
        const fetchedAt = new Date().toISOString();
        let text = survivor.result.normalizedText.slice(0, context.limits.maxSourceTextChars);
        let finalUrl = survivor.item.sourceUrl;
        let title = survivor.item.title;
        let evidenceQuality: ArchivedSurvivor["evidenceQuality"] = survivor.item.sourceType === "search" ? "snippet" : "collector_text";
        let fetchStatus: number | null = null;
        let contentType: string | null = null;
        let fetchError: string | null = null;

        if (survivor.item.sourceType === "search") {
          const fetched = await fetchReadableWebpage(survivor.item.sourceUrl, context.limits.maxSourceTextChars);
          finalUrl = fetched.finalUrl;
          fetchStatus = fetched.status;
          contentType = fetched.contentType;
          title = fetched.title ?? survivor.item.title;
          if (fetched.ok) {
            text = fetched.text;
            evidenceQuality = "fetched_page";
            counters.pagesFetched += 1;
          } else {
            fetchError = fetched.error ?? "fetch_failed";
            counters.pageFetchFailures += 1;
          }
        }

        const archive = await archiveEvidence(this.env, survivor.item.sourceType, text, {
          sourceUrl: survivor.item.sourceUrl,
          finalUrl,
          title,
          fetchedAt,
          evidenceQuality,
          contentType,
          fetchStatus
        });
        rows.push({ ...survivor, archive, text, finalUrl, title, evidenceQuality, fetchStatus, contentType, fetchError });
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
                evidence_summary: "Synthetic Finance Co is hiring for manual bank-statement reconciliation.",
                automation_opportunity: "Automate statement intake, transaction matching, exception review, and close reporting.",
                likely_buyer_title: "Controller",
                why_now: "Hiring evidence points to manual reconciliation workload during month-end close.",
                recommended_next_action: "Research the finance operations owner and accounting stack.",
                manual_work_present: true,
                urgency_present: true,
                recommended_solution_category: "finance_operations_automation",
                confidence: 0.93
          }
            }
          : await safeExtractSignal(this.env, row.text.slice(0, MAX_EXTRACTION_TEXT_CHARS), context.settings);
        counters.aiItemsProcessed += 1;
        if (!event.payload?.synthetic && this.env.OPENAI_API_KEY) counters.openAiCalls += 1;
        results.push({ ...row, extraction: result });
      }
      return results;
    });

    const stored = await step.do<StoreResult>("validate-and-store", async () => {
      const supabase = createAutomationSupabase(this.env);
      if (!supabase) return { stored: false, companyIds: [], reason: "supabase_env_missing" };
      const companies = await loadCompanyRecords(supabase);
      const touchedCompanyIds = new Set<string>();
      for (const row of extracted) {
        const { data: sourceItem, error: sourceError } = await supabase
          .from("source_items")
          .upsert({
            source_type: row.item.sourceType,
            external_id: row.item.externalId,
            source_url: row.finalUrl,
            normalized_url: row.result.normalizedUrl,
            title: row.title ?? row.item.title,
            snippet: row.item.snippet,
            extracted_text: row.text,
            r2_object_key: row.archive.key,
            published_at: row.item.publishedAt,
            content_hash: row.archive.hash,
            processing_status: row.extraction.ok ? "accepted" : "needs_review",
            metadata: {
              ...row.item.metadata,
              original_url: row.item.sourceUrl,
              evidence_quality: row.evidenceQuality,
              fetch_status: row.fetchStatus,
              fetch_error: row.fetchError,
              content_type: row.contentType,
              is_synthetic: Boolean(event.payload?.synthetic)
            }
          }, { onConflict: "normalized_url" })
          .select("id")
          .single();
        if (sourceError) {
          counters.errors.push({ stage: "source_item_upsert", message: sourceError.message });
          continue;
        }
        if (!sourceItem) continue;
        if (!row.extraction.ok) {
          counters.errors.push({ stage: "extraction", message: row.extraction.reason });
          continue;
        }
        const signal = row.extraction.signal;
        const finalVertical = signal.vertical === "unknown" ? row.item.vertical : signal.vertical;
        if (!finalVertical) {
          if (await enqueueReview(supabase, sourceItem.id, signal.company_name ?? row.item.companyName, signal.company_domain ?? row.item.companyDomain, 0, "unknown_vertical")) {
            counters.reviewItemsCreated += 1;
          }
          continue;
        }
        const normalizedDomain = normalizeDomain(signal.company_domain ?? row.item.companyDomain);
        const resolution = resolveCompany(
          { name: signal.company_name ?? row.item.companyName, domain: normalizedDomain, atsIdentifier: (row.item.metadata.board as string | undefined) ?? (row.item.metadata.site as string | undefined) ?? undefined },
          companies
        );
        if (resolution.status === "review") {
          if (await enqueueReview(supabase, sourceItem.id, resolution.proposedName, resolution.proposedDomain, resolution.similarityScore, resolution.reason)) {
            counters.reviewItemsCreated += 1;
          }
          continue;
        }
        const normalizedName = resolution.status === "create" ? resolution.normalizedName : normalizeCompanyName(signal.company_name ?? row.item.companyName ?? "");
        const { data: company, error: companyError } = resolution.status === "matched"
          ? await supabase.from("companies").select("id").eq("id", resolution.companyId).single()
          : await supabase
              .from("companies")
              .upsert({
                canonical_name: signal.company_name ?? row.item.companyName,
                normalized_name: normalizedName,
                domain: resolution.normalizedDomain,
                vertical: finalVertical,
                website_url: resolution.normalizedDomain ? `https://${resolution.normalizedDomain}` : null,
                metadata: { is_synthetic: Boolean(event.payload?.synthetic), resolution_reason: resolution.reason }
              }, { onConflict: "normalized_name" })
              .select("id")
              .single();
        if (companyError) {
          counters.errors.push({ stage: "company_resolution", message: companyError.message });
          continue;
        }
        if (!company) continue;
        touchedCompanyIds.add(company.id as string);
        if (resolution.status === "matched") counters.companiesMatched += 1;
        else counters.companiesCreated += 1;
        await supabase.from("source_items").update({ company_id: company.id, processing_status: "accepted" }).eq("id", sourceItem.id);
        const { data: existingSignal } = await supabase
          .from("signals")
          .select("id")
          .eq("company_id", company.id)
          .eq("source_item_id", sourceItem.id)
          .eq("signal_type", signal.signal_type)
          .maybeSingle();
        const { error: signalError } = await supabase.from("signals").upsert({
          company_id: company.id,
          source_item_id: sourceItem.id,
          vertical: finalVertical,
          signal_type: signal.signal_type,
          matched_term_id: (row.item.metadata.monitoring_term_id as string | null) ?? null,
          headline: row.title ?? row.item.title ?? signal.observed_fact,
          evidence_quote: signal.evidence_quote,
          observed_fact: signal.observed_fact,
          pain_category: signal.pain_category,
          manual_work_present: signal.manual_work_present,
          urgency_present: signal.urgency_present,
          confidence: signal.confidence,
          published_at: row.item.publishedAt,
          status: signal.confidence >= 0.7 ? "candidate" : "needs_review",
          metadata: {
            recommended_solution_category: signal.recommended_solution_category,
            evidence_summary: signal.evidence_summary,
            automation_opportunity: signal.automation_opportunity,
            likely_buyer_title: signal.likely_buyer_title,
            why_now: signal.why_now,
            recommended_next_action: signal.recommended_next_action,
            evidence_quality: row.evidenceQuality,
            is_synthetic: Boolean(event.payload?.synthetic)
          }
        }, { onConflict: "company_id,source_item_id,signal_type" });
        if (signalError) counters.errors.push({ stage: "signal_upsert", message: signalError.message });
        else if (existingSignal) counters.signalsDeduplicated += 1;
        else counters.signalsCreated += 1;
      }
      await touchMonitoringTerms(this.env, context.searchedMonitoringTermIds);
      await recordSearchQueries(this.env, context.searchQueriesExecuted);
      return { stored: true, companyIds: [...touchedCompanyIds] };
    });

    await step.do("score-opportunities", async () => {
      const supabase = createAutomationSupabase(this.env);
      if (!supabase) return { scored: false };
      const companyIds = [...new Set(stored.companyIds)];
      if (companyIds.length === 0) return { scored: true, reason: "no_companies_touched" };
      const { data: signals } = await supabase
        .from("signals")
        .select("id,company_id,source_item_id,vertical,manual_work_present,urgency_present,confidence,discovered_at,signal_type,observed_fact,pain_category,metadata")
        .in("company_id", companyIds)
        .gte("discovered_at", new Date(Date.now() - 45 * 86400000).toISOString());
      const { data: companyRows, error: companyRowsError } = await supabase.from("companies").select("id,domain").in("id", companyIds);
      if (companyRowsError) {
        counters.errors.push({ stage: "company_lookup", message: companyRowsError.message });
        return { scored: false };
      }
      const companyDomains = new Map((companyRows ?? []).map((company) => [company.id as string, company.domain as string | null]));
      const { data: opportunities, error: opportunitiesError } = await supabase
        .from("opportunities")
        .select("id,company_id")
        .eq("active", true)
        .in("company_id", companyIds);
      if (opportunitiesError) {
        counters.errors.push({ stage: "opportunity_lookup", message: opportunitiesError.message });
        return { scored: false };
      }
      const activeOpportunityByCompany = new Map((opportunities ?? []).map((opportunity) => [opportunity.company_id as string, opportunity.id as string]));
      const byCompany = new Map<string, typeof signals>();
      for (const signal of signals ?? []) {
        byCompany.set(signal.company_id, [...(byCompany.get(signal.company_id) ?? []), signal]);
      }
      for (const [companyId, companySignals] of byCompany) {
        if (!companySignals?.length) continue;
        const bestSignal = [...companySignals].sort((a, b) => Number(b.confidence) - Number(a.confidence))[0];
        const collision = detectCollision(companySignals.map((signal) => ({
          id: signal.id,
          signalType: signal.signal_type,
          sourceItemId: signal.source_item_id,
          discoveredAt: new Date(signal.discovered_at)
        })));
        const metadata = (bestSignal.metadata ?? {}) as Record<string, string | null>;
        const likelyBuyer = companySignals.map((signal) => (signal.metadata as Record<string, string | null> | null)?.likely_buyer_title).find(Boolean) ?? null;
        const score = scoreOpportunity({
          vertical: companySignals[0].vertical,
          manualWorkPresent: companySignals.some((signal) => signal.manual_work_present),
          urgencyPresent: companySignals.some((signal) => signal.urgency_present),
          evidenceConfidence: Math.max(...companySignals.map((signal) => signal.confidence)),
          independentSignalTypes: [...new Set(companySignals.map((signal) => signal.signal_type))],
          sourceCount: companySignals.length,
          observedAt: new Date(companySignals[0].discovered_at),
          companyHasDomain: Boolean(companyDomains.get(companyId)),
          likelyBuyerKnown: Boolean(likelyBuyer)
        });
        const opportunityValues = {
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
          why_now: metadata.why_now ?? score.reasons.join(", "),
          problem_summary: metadata.evidence_summary ?? bestSignal.observed_fact,
          recommended_solution: metadata.automation_opportunity ?? "Research this workflow and map the manual steps before outreach.",
          likely_buyer_title: likelyBuyer,
          next_action: metadata.recommended_next_action ?? "Review source evidence, confirm owner, and prepare a narrow automation hypothesis.",
          last_scored_at: new Date().toISOString(),
          scoring_detail: { reasons: score.reasons, collision, signal_count: companySignals.length },
          last_detected_at: bestSignal.discovered_at,
          active: true
        };
        const existingOpportunityId = activeOpportunityByCompany.get(companyId);
        const { data: opportunity, error: opportunityError } = existingOpportunityId
          ? await supabase.from("opportunities").update(opportunityValues).eq("id", existingOpportunityId).select("id").single()
          : await supabase.from("opportunities").insert(opportunityValues).select("id").single();
        if (opportunityError) {
          counters.errors.push({ stage: "opportunity_upsert", message: opportunityError.message });
          continue;
        }
        if (existingOpportunityId) counters.opportunitiesUpdated += 1;
        else counters.opportunitiesCreated += 1;
        if (opportunity) {
          for (const signal of companySignals) {
            await supabase.from("opportunity_signals").upsert({ opportunity_id: opportunity.id, signal_id: signal.id }, { onConflict: "opportunity_id,signal_id" });
          }
        }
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
        signals_deduplicated: counters.signalsDeduplicated,
        opportunities_updated: counters.opportunitiesUpdated,
        opportunities_created: counters.opportunitiesCreated,
        search_queries_used: counters.searchQueriesUsed,
        search_results_discovered: counters.searchResultsDiscovered,
        pages_fetched: counters.pagesFetched,
        page_fetch_failures: counters.pageFetchFailures,
        openai_calls: counters.openAiCalls,
        companies_created: counters.companiesCreated,
        companies_matched: counters.companiesMatched,
        review_items_created: counters.reviewItemsCreated,
        errors: counters.errors
      });
      return counters;
    });
  }
}

async function enqueueReview(
  supabase: ReturnType<typeof createAutomationSupabase>,
  sourceItemId: string,
  proposedName: string | null,
  proposedDomain: string | null,
  similarityScore: number,
  reason: string
) {
  if (!supabase) return false;
  const { data: existing } = await supabase
    .from("entity_review_queue")
    .select("id")
    .eq("source_item_id", sourceItemId)
    .eq("reason", reason)
    .in("status", ["pending", "accepted"])
    .limit(1)
    .maybeSingle();
  if (existing) return false;
  const { error } = await supabase.from("entity_review_queue").insert({
    source_item_id: sourceItemId,
    proposed_name: proposedName ?? proposedDomain ?? "Unknown company",
    proposed_domain: proposedDomain,
    similarity_score: similarityScore,
    reason
  });
  return !error;
}

async function safeExtractSignal(env: Env, text: string, settings: AutomationSettings | null): ReturnType<typeof extractSignal> {
  try {
    return await extractSignal(env, text, settings ? {
      goodSignal: settings.promptGoodSignal,
      rejectRules: settings.promptRejectRules,
      companyFields: settings.promptCompanyFields,
      outreachContext: settings.promptOutreachContext
    } : undefined);
  } catch (error) {
    return { ok: false as const, reason: error instanceof Error ? error.message : "openai_request_failed" };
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
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/trigger") {
      const authorization = request.headers.get("authorization") ?? "";
      const token = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : "";
      const supabase = createAutomationSupabase(env);
      if (!supabase || !token) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
      const id = `manual-${Date.now()}-${crypto.randomUUID()}`;
      await env.SALES_RADAR_DAILY_WORKFLOW.create({
        id,
        params: {
          triggeredBy: "manual",
          scheduledAt: new Date().toISOString(),
          triggeredByUserId: data.user.id
        }
      });
      return Response.json({ ok: true, instanceId: id });
    }

    return new Response("Sales Radar automation Worker.");
  },
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const scheduledAt = new Date(controller.scheduledTime).toISOString();
    const id = `daily-${scheduledAt.slice(0, 10)}`;
    ctx.waitUntil(env.SALES_RADAR_DAILY_WORKFLOW.create({ id, params: { triggeredBy: "cron", scheduledAt } }));
  }
};

export default worker;
