import { normalizeCompanyName, normalizeDomain } from "./normalize";

export interface CompanyRecord {
  id: string;
  canonicalName: string;
  normalizedName: string;
  domain: string | null;
  atsIdentifier?: string | null;
}

export interface CompanyCandidate {
  name: string | null;
  domain: string | null;
  atsIdentifier?: string | null;
}

export type ResolutionResult =
  | { status: "matched"; companyId: string; reason: string; similarityScore: number }
  | { status: "create"; normalizedName: string; normalizedDomain: string | null; reason: string }
  | { status: "review"; proposedName: string; proposedDomain: string | null; similarityScore: number; reason: string };

function similarity(a: string, b: string): number {
  const left = new Set(a.split(/\s+/).filter(Boolean));
  const right = new Set(b.split(/\s+/).filter(Boolean));
  const intersection = [...left].filter((value) => right.has(value)).length;
  const union = new Set([...left, ...right]).size;
  return union === 0 ? 0 : intersection / union;
}

export function resolveCompany(candidate: CompanyCandidate, companies: CompanyRecord[]): ResolutionResult {
  const normalizedDomain = normalizeDomain(candidate.domain);
  const normalizedName = candidate.name ? normalizeCompanyName(candidate.name) : "";

  if (!normalizedName && !normalizedDomain) {
    return {
      status: "review",
      proposedName: candidate.name ?? "Unknown company",
      proposedDomain: null,
      similarityScore: 0,
      reason: "missing_company_identity"
    };
  }

  if (normalizedDomain) {
    const domainMatch = companies.find((company) => company.domain === normalizedDomain);
    if (domainMatch) return { status: "matched", companyId: domainMatch.id, reason: "canonical_domain", similarityScore: 1 };
  }

  if (candidate.atsIdentifier) {
    const atsMatch = companies.find((company) => company.atsIdentifier === candidate.atsIdentifier);
    if (atsMatch) return { status: "matched", companyId: atsMatch.id, reason: "external_company_id", similarityScore: 1 };
  }

  if (normalizedName) {
    const exactName = companies.find((company) => company.normalizedName === normalizedName);
    if (exactName) return { status: "matched", companyId: exactName.id, reason: "normalized_exact_name", similarityScore: 1 };
  }

  const fuzzy = companies
    .map((company) => ({ company, score: similarity(normalizedName, company.normalizedName) }))
    .sort((a, b) => b.score - a.score)[0];

  if (fuzzy && fuzzy.score >= 0.86 && normalizedDomain && fuzzy.company.domain === normalizedDomain) {
    return { status: "matched", companyId: fuzzy.company.id, reason: "normalized_name_supporting_domain", similarityScore: fuzzy.score };
  }

  if (fuzzy && fuzzy.score >= 0.5) {
    return {
      status: "review",
      proposedName: candidate.name ?? normalizedName,
      proposedDomain: normalizedDomain,
      similarityScore: fuzzy.score,
      reason: "uncertain_fuzzy_match"
    };
  }

  if (!normalizedName) {
    return {
      status: "review",
      proposedName: candidate.name ?? normalizedDomain ?? "Unknown company",
      proposedDomain: normalizedDomain,
      similarityScore: 0,
      reason: "domain_without_company_name"
    };
  }

  return { status: "create", normalizedName, normalizedDomain, reason: "no_existing_company_match" };
}
