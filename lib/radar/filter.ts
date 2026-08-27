import type { MonitoringTermSeed } from "./taxonomy";
import { canonicalizeUrl, normalizeTerm, normalizeWhitespace } from "./normalize";

export interface SourceCandidate {
  sourceUrl: string;
  title?: string | null;
  text: string;
  publishedAt?: string | null;
}

export interface PrefilterResult {
  keep: boolean;
  score: number;
  reasons: string[];
  normalizedUrl: string;
  normalizedText: string;
}

export interface SourceQualityResult {
  keep: boolean;
  reasons: string[];
}

export interface SourceQualityOptions {
  blockedDomains?: string[];
  qualityMode?: "strict" | "balanced" | "exploratory";
}

const manualWorkPatterns = [
  /\bmanual(?:ly)?\b/i,
  /\bdata entry\b/i,
  /\breconcil(?:e|iation)\b/i,
  /\bspreadsheet\b/i,
  /\bcopy and paste\b/i,
  /\bbacklog\b/i,
  /\bturnaround time\b/i,
  /\border entry\b/i,
  /\binvoice processing\b/i,
  /\bPO entry\b/i
];

const atsDomains = [
  "greenhouse.io",
  "lever.co",
  "ashbyhq.com",
  "workable.com"
];

const genericContentDomains = [
  "monster.com",
  "randstadusa.com",
  "indeed.com",
  "glassdoor.com",
  "salary.com",
  "zippia.com",
  "betterteam.com",
  "resources.workable.com",
  "builtin.com"
];

const listingBoardDomains = [
  "jobbank.gc.ca",
  "ziprecruiter.com",
  "simplyhired.com",
  "workopolis.com",
  "careerbuilder.com",
  "snagajob.com",
  "workflowza.zya.me"
];

const genericContentPatterns = [
  /\bjob description\b/i,
  /\bjob descriptions\b/i,
  /\btemplate\b/i,
  /\bsalary\b/i,
  /\bcareer advice\b/i,
  /\bjob profile\b/i,
  /\bwhat does\b/i,
  /\bresume\b/i,
  /\binterview questions\b/i
];

const companyEvidencePatterns = [
  /\/careers?\b/i,
  /\/jobs?\b/i,
  /\/open-positions?\b/i,
  /\/positions?\b/i,
  /\/posting\b/i,
  /\/postings\b/i,
  /\bcareers?\b/i,
  /\bhiring\b/i,
  /\bapply\b/i
];

export function sourceQualityGate(candidate: SourceCandidate, options: SourceQualityOptions = {}): SourceQualityResult {
  let normalizedUrl: string;
  try {
    normalizedUrl = canonicalizeUrl(candidate.sourceUrl);
  } catch {
    return { keep: false, reasons: ["invalid_url"] };
  }
  const text = normalizeWhitespace(`${candidate.title ?? ""} ${candidate.text}`);
  const hostname = new URL(normalizedUrl).hostname;
  const blockedDomain = (options.blockedDomains ?? []).map((domain) => domain.trim().toLowerCase()).filter(Boolean)
    .some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
  const isAts = atsDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
  const listingBoard = listingBoardDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
  const genericDomain = genericContentDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
  const genericPage = genericContentPatterns.some((pattern) => pattern.test(`${normalizedUrl} ${text}`));
  const companyEvidence = isAts || companyEvidencePatterns.some((pattern) => pattern.test(`${normalizedUrl} ${text}`));

  if (blockedDomain) return { keep: false, reasons: ["blocked_domain"] };
  if (listingBoard) return { keep: false, reasons: ["listing_board_source"] };
  if (genericDomain && genericPage) return { keep: false, reasons: ["generic_job_content"] };
  if (!companyEvidence && options.qualityMode !== "exploratory") return { keep: false, reasons: ["missing_company_specific_source"] };
  return { keep: true, reasons: [isAts ? "ats_source" : "company_source"] };
}

export function prefilterSource(candidate: SourceCandidate, terms: MonitoringTermSeed[], now = new Date()): PrefilterResult {
  const normalizedUrl = canonicalizeUrl(candidate.sourceUrl);
  const normalizedText = normalizeWhitespace(`${candidate.title ?? ""} ${candidate.text}`);
  const lower = normalizeTerm(normalizedText);
  const reasons: string[] = [];
  let score = 0;

  for (const term of terms) {
    const termLower = normalizeTerm(term.term);
    if (term.termType === "job_title" && normalizeTerm(candidate.title ?? "").includes(termLower)) {
      score += 25 + term.weight;
      reasons.push(`matched_title: ${term.term}`);
    } else if (lower.includes(termLower)) {
      score += 12 + term.weight;
      reasons.push(`matched_${term.termType}: ${term.term}`);
    }
  }

  if (manualWorkPatterns.some((pattern) => pattern.test(normalizedText))) {
    score += 20;
    reasons.push("manual_work_phrase");
  }

  if (candidate.publishedAt) {
    const ageDays = Math.floor((now.getTime() - new Date(candidate.publishedAt).getTime()) / 86400000);
    if (ageDays <= 45) {
      score += 8;
      reasons.push("recent_source");
    } else {
      score -= 20;
      reasons.push("stale_source");
    }
  }

  if (/linkedin\.com|facebook\.com|instagram\.com/i.test(normalizedUrl)) {
    score = 0;
    reasons.push("unsupported_source");
  }

  const keep = score >= 35 && !reasons.includes("unsupported_source");
  if (!keep) reasons.push("below_relevance_threshold");
  return { keep, score: Math.max(0, Math.min(100, score)), reasons, normalizedUrl, normalizedText };
}
