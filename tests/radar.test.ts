import { describe, expect, it } from "vitest";
import { canSpend, spend } from "../lib/radar/budget";
import { collectWithIsolation } from "../lib/radar/collector";
import { COLLISION_WINDOW_DAYS } from "../lib/radar/constants";
import { signalDecay } from "../lib/radar/decay";
import { validateExtractedSignal } from "../lib/radar/extraction";
import { prefilterSource, sourceQualityGate } from "../lib/radar/filter";
import { canonicalizeUrl, evidenceQuoteExists, normalizeDomain, normalizeTerm, sha256Hex } from "../lib/radar/normalize";
import { buildSearchQueries, rotateQueries } from "../lib/radar/queries";
import { resolveCompany } from "../lib/radar/resolution";
import { detectCollision, scoreOpportunity } from "../lib/radar/scoring";
import { MONITORING_TERM_SEEDS } from "../lib/radar/taxonomy";

describe("normalization", () => {
  it("normalizes monitoring terms", () => {
    expect(normalizeTerm("  QuickBooks   Manual Entry ")).toBe("quickbooks manual entry");
  });

  it("canonicalizes URLs", () => {
    expect(canonicalizeUrl("https://WWW.Example.com/jobs/?b=2&utm_source=x&a=1#top")).toBe("https://example.com/jobs?a=1&b=2");
  });

  it("normalizes domains", () => {
    expect(normalizeDomain("https://www.Example.com/careers")).toBe("example.com");
  });

  it("hashes content consistently", async () => {
    await expect(sha256Hex("same")).resolves.toBe(await sha256Hex("same"));
  });
});

describe("prefilter", () => {
  it("matches exact job titles", () => {
    const result = prefilterSource(
      { sourceUrl: "https://example.com/job", title: "Reconciliation Analyst", text: "Finance team role." },
      MONITORING_TERM_SEEDS
    );
    expect(result.keep).toBe(true);
    expect(result.reasons.some((reason) => reason.startsWith("matched_title"))).toBe(true);
  });

  it("matches pain keywords and manual work", () => {
    const result = prefilterSource(
      { sourceUrl: "https://example.com/job", title: "Analyst", text: "Team must manually reconcile bank statements every week." },
      MONITORING_TERM_SEEDS
    );
    expect(result.keep).toBe(true);
    expect(result.reasons).toContain("manual_work_phrase");
  });

  it("rejects generic job-description content before AI spend", () => {
    const result = sourceQualityGate({
      sourceUrl: "https://hiring.monster.com/resources/job-descriptions/administrative/accounts-payable-clerk/",
      title: "Accounts Payable Clerk Job Description Template",
      text: "Use this template to write a job description."
    });
    expect(result).toEqual({ keep: false, reasons: ["generic_job_content"] });
  });

  it("rejects broad listing boards before AI spend", () => {
    const result = sourceQualityGate({
      sourceUrl: "https://www.jobbank.gc.ca/jobsearch/jobposting/49653409",
      title: "bookkeeper - Altona, MB - Job posting - Job Bank",
      text: "Posted by a licensed third-party for Employer details PIZZA HAVEN."
    });
    expect(result).toEqual({ keep: false, reasons: ["listing_board_source"] });
  });

  it("keeps ATS and company careers evidence", () => {
    expect(sourceQualityGate({
      sourceUrl: "https://boards.greenhouse.io/acme/jobs/123",
      title: "Reconciliation Analyst",
      text: "Apply for this role."
    }).keep).toBe(true);
    expect(sourceQualityGate({
      sourceUrl: "https://acme.com/careers/reconciliation-analyst",
      title: "Reconciliation Analyst",
      text: "We are hiring."
    }).keep).toBe(true);
  });
});

describe("extraction validation", () => {
  const validSignal = {
    qualifies: true,
    vertical: "finance",
    signal_type: "manual_reconciliation",
    company_name: "Acme",
    company_domain: "acme.com",
    pain_category: "reconciliation",
    observed_fact: "Manual reconciliation exists.",
    evidence_quote: "manually reconcile bank statements",
    evidence_summary: "Acme manually reconciles bank statements.",
    automation_opportunity: "Automate statement matching and exception routing.",
    likely_buyer_title: "Controller",
    why_now: "Manual reconciliation appears in current workflow evidence.",
    recommended_next_action: "Find finance operations owner.",
    manual_work_present: true,
    urgency_present: false,
    recommended_solution_category: "finance_automation",
    confidence: 0.8
  };

  it("validates verbatim evidence quotes", () => {
    expect(evidenceQuoteExists("We manually reconcile bank statements.", "manually reconcile bank statements")).toBe(true);
    expect(validateExtractedSignal("We manually reconcile bank statements.", validSignal).ok).toBe(true);
  });

  it("rejects missing evidence quotes", () => {
    const result = validateExtractedSignal("No matching evidence.", validSignal);
    expect(result).toEqual({ ok: false, reason: "evidence_quote_not_found" });
  });
});

describe("company resolution", () => {
  const companies = [{ id: "1", canonicalName: "Acme Inc", normalizedName: "acme", domain: "acme.com", atsIdentifier: "acme" }];

  it("matches deterministic domain first", () => {
    expect(resolveCompany({ name: "Other", domain: "https://www.acme.com" }, companies)).toMatchObject({ status: "matched", reason: "canonical_domain" });
  });

  it("matches normalized exact name", () => {
    expect(resolveCompany({ name: "Acme Incorporated", domain: null }, companies)).toMatchObject({ status: "matched", reason: "normalized_exact_name" });
  });

  it("routes uncertain fuzzy matches to review", () => {
    expect(resolveCompany({ name: "Acme Finance", domain: null }, companies)).toMatchObject({ status: "review", reason: "uncertain_fuzzy_match" });
  });

  it("routes missing company identity to review instead of creating Unknown Company", () => {
    expect(resolveCompany({ name: null, domain: null }, companies)).toMatchObject({ status: "review", reason: "missing_company_identity" });
  });
});

describe("scoring and collision", () => {
  it("scores max at 100 and keeps evidence confidence separate", () => {
    const score = scoreOpportunity({
      vertical: "finance",
      manualWorkPresent: true,
      urgencyPresent: true,
      evidenceConfidence: 0.73,
      independentSignalTypes: ["hire", "manual_work", "growth"],
      sourceCount: 3,
      observedAt: new Date(),
      companyHasDomain: true,
      likelyBuyerKnown: true
    });
    expect(score.total).toBeLessThanOrEqual(100);
    expect(score.evidenceConfidence).toBe(0.73);
    expect(Object.values(score.components).reduce((sum, value) => sum + value, 0)).toBe(100);
  });

  it("applies simple decay rules", () => {
    const now = new Date("2026-08-22T00:00:00Z");
    expect(signalDecay(new Date("2026-08-20T00:00:00Z"), now).multiplier).toBe(1);
    expect(signalDecay(new Date("2026-07-10T00:00:00Z"), now).multiplier).toBe(0.4);
    expect(signalDecay(new Date("2026-06-01T00:00:00Z"), now).multiplier).toBe(0);
  });

  it("detects 45-day independent collision", () => {
    const now = new Date("2026-08-22T00:00:00Z");
    const result = detectCollision([
      { id: "1", signalType: "hire", sourceItemId: "a", discoveredAt: new Date(now.getTime() - 2 * 86400000) },
      { id: "2", signalType: "manual_work", sourceItemId: "b", discoveredAt: new Date(now.getTime() - COLLISION_WINDOW_DAYS * 86400000) }
    ], now);
    expect(result.collided).toBe(true);
  });

  it("does not let duplicate signals create fake collision", () => {
    const now = new Date("2026-08-22T00:00:00Z");
    const result = detectCollision([
      { id: "1", signalType: "hire", sourceItemId: "a", discoveredAt: now },
      { id: "2", signalType: "hire", sourceItemId: "a", discoveredAt: now }
    ], now);
    expect(result.collided).toBe(false);
  });
});

describe("budgets and query rotation", () => {
  it("generates company-evidence-biased search queries", () => {
    const queries = buildSearchQueries([{ vertical: "finance", termType: "pain_keyword", term: "accounts payable clerk", weight: 9 }]);
    expect(queries.map((record) => record.query).join("\n")).toContain("greenhouse.io");
    expect(queries.every((record) => !record.query.includes('"accounts payable clerk"') || /hiring|careers|greenhouse|lever|ashby|workable/i.test(record.query))).toBe(true);
  });

  it("enforces search daily budget", () => {
    expect(canSpend({ used: 24, limit: 25 })).toBe(true);
    expect(canSpend({ used: 25, limit: 25 })).toBe(false);
    expect(spend({ used: 24, limit: 25 })).toEqual({ used: 25, limit: 25 });
  });

  it("enforces AI daily budget", () => {
    expect(canSpend({ used: 75, limit: 75 })).toBe(false);
  });

  it("enforces page-fetch daily budget", () => {
    expect(canSpend({ used: 149, limit: 150 }, 2)).toBe(false);
  });

  it("caps search query rotation", () => {
    const selected = rotateQueries([
      { query: "a", vertical: "finance", lastRunAt: null, runCount: 0, weight: 9 },
      { query: "b", vertical: "edtech", lastRunAt: null, runCount: 0, weight: 9 },
      { query: "c", vertical: "medtech", lastRunAt: null, runCount: 0, weight: 9 }
    ], 2);
    expect(selected).toHaveLength(2);
  });
});

describe("collector reliability", () => {
  it("isolates collector failures", async () => {
    const result = await collectWithIsolation([
      { name: "bad", collect: async () => { throw new Error("timeout"); } },
      { name: "good", collect: async () => ["item"] }
    ]);
    expect(result.items).toEqual(["item"]);
    expect(result.errors).toEqual([{ collector: "bad", message: "timeout" }]);
  });
});

describe("seed safety", () => {
  it("has expected duplicate-safe term counts", () => {
    expect(MONITORING_TERM_SEEDS.filter((term) => term.vertical === "finance")).toHaveLength(29);
    expect(MONITORING_TERM_SEEDS.filter((term) => term.vertical === "edtech")).toHaveLength(23);
    expect(MONITORING_TERM_SEEDS.filter((term) => term.vertical === "medtech")).toHaveLength(19);
    const keys = new Set(MONITORING_TERM_SEEDS.map((term) => `${term.vertical}:${term.termType}:${normalizeTerm(term.term)}`));
    expect(keys.size).toBe(MONITORING_TERM_SEEDS.length);
  });
});
