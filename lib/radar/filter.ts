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
