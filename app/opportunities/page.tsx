import { PageChrome } from "@/components/PageChrome";
import { fetchOpportunities } from "@/lib/supabase/data";
import { priorityLabel } from "@/lib/radar/scoring";

export default async function OpportunitiesPage() {
  const rows = await fetchOpportunities();
  return (
    <PageChrome title="Opportunities">
      <div className="opportunity-list">
        {rows.map((row) => {
          const signals = row.opportunity_signals.map((link) => link.signal).filter(Boolean);
          const source = signals[0]?.source_item;
          return (
            <article className="opportunity" key={row.id}>
              <div className="opportunity-head">
                <div>
                  <h2>{row.company?.canonical_name ?? "Unresolved company"}</h2>
                  <p className="muted">
                    {[row.company?.vertical, row.company?.domain].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span className="score">{row.opportunity_score}<small>{priorityLabel(row.opportunity_score)}</small></span>
              </div>
              <div className="opportunity-grid">
                <Field label="Detected pain" value={row.problem_summary} />
                <Field label="Why now" value={row.why_now} />
                <Field label="Recommended automation" value={row.recommended_solution} />
                <Field label="Likely buyer" value={row.likely_buyer_title ?? "Not enough evidence yet"} />
                <Field label="Next action" value={row.next_action ?? "Review evidence before outreach."} />
                <Field label="Freshness" value={row.last_detected_at ? new Date(row.last_detected_at).toLocaleDateString() : "No date"} />
              </div>
              <div className="evidence-row">
                <span className="badge">Evidence {Math.round(row.evidence_confidence * 100)}%</span>
                {source ? <a href={source.source_url} target="_blank" rel="noreferrer">{source.title ?? source.source_url}</a> : null}
              </div>
              {signals.length ? (
                <ul className="signal-list">
                  {signals.slice(0, 4).map((signal) => (
                    <li key={signal!.id}>
                      <strong>{signal!.signal_type}</strong>
                      <span>{signal!.evidence_quote}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          );
        })}
      </div>
    </PageChrome>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="field">
      <span>{label}</span>
      <p>{value}</p>
    </div>
  );
}
