import type { Vertical } from "./constants";
import type { MonitoringTermSeed } from "./taxonomy";

export interface SearchQueryRecord {
  query: string;
  vertical: Vertical;
  lastRunAt: Date | null;
  runCount: number;
  weight: number;
  monitoringTermId?: string;
}

type QueryTerm = MonitoringTermSeed & { id?: string; lastSearchedAt?: string | null };

export function buildSearchQueries(terms: QueryTerm[]): SearchQueryRecord[] {
  return terms
    .filter((term) => term.termType !== "job_title" || term.weight >= 8)
    .flatMap((term) => {
      const base = `"${term.term}"`;
      const variants = term.termType === "pain_keyword"
        ? [
            `${base} ("hiring" OR "careers" OR "job") -"job description" -template -salary`,
            `${base} ("greenhouse.io" OR "lever.co" OR "ashbyhq.com" OR "workable.com")`
          ]
        : [
            `${base} ("greenhouse.io" OR "lever.co" OR "ashbyhq.com" OR "workable.com")`,
            `${base} ("hiring" OR "careers") -"job description" -template -salary`
          ];
      return variants.map((query) => ({
        query,
        vertical: term.vertical,
        lastRunAt: term.lastSearchedAt ? new Date(term.lastSearchedAt) : null,
        runCount: 0,
        weight: term.weight,
        monitoringTermId: term.id
      }));
    });
}

export function rotateQueries(records: SearchQueryRecord[], limit: number, now = new Date()): SearchQueryRecord[] {
  const verticalCounts = new Map<string, number>();
  const sorted = [...records].sort((a, b) => {
    const aTime = a.lastRunAt?.getTime() ?? 0;
    const bTime = b.lastRunAt?.getTime() ?? 0;
    if (aTime !== bTime) return aTime - bTime;
    return b.weight - a.weight;
  });
  const selected: SearchQueryRecord[] = [];
  for (const record of sorted) {
    if (selected.length >= limit) break;
    const count = verticalCounts.get(record.vertical) ?? 0;
    const maxPerVertical = Math.ceil(limit / 3);
    if (count >= maxPerVertical && selected.length < limit - 2) continue;
    selected.push({ ...record, lastRunAt: now, runCount: record.runCount + 1 });
    verticalCounts.set(record.vertical, count + 1);
  }
  return selected;
}
