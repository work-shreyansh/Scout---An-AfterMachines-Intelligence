import { PageChrome } from "@/components/PageChrome";
import { fetchTable } from "@/lib/supabase/data";
import { priorityLabel } from "@/lib/radar/scoring";

interface OpportunityRow {
  company_id: string;
  opportunity_score: number;
  evidence_confidence: number;
  why_now: string;
  problem_summary: string;
  recommended_solution: string;
  likely_buyer_title: string | null;
  next_action: string | null;
}

export default async function OpportunitiesPage() {
  const rows = await fetchTable<OpportunityRow>("opportunities", "company_id,opportunity_score,evidence_confidence,why_now,problem_summary,recommended_solution,likely_buyer_title,next_action", 100);
  return (
    <PageChrome title="Opportunities">
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Score</th>
              <th>Evidence</th>
              <th>Why now</th>
              <th>Problem</th>
              <th>Solution</th>
              <th>Buyer</th>
              <th>Next action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.company_id}>
                <td>{row.company_id}</td>
                <td><span className="badge priority">{row.opportunity_score} {priorityLabel(row.opportunity_score)}</span></td>
                <td>{Math.round(row.evidence_confidence * 100)}%</td>
                <td>{row.why_now}</td>
                <td>{row.problem_summary}</td>
                <td>{row.recommended_solution}</td>
                <td>{row.likely_buyer_title ?? ""}</td>
                <td>{row.next_action ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageChrome>
  );
}
