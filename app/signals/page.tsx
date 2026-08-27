import { PageChrome } from "@/components/PageChrome";
import { updateSignalStatus } from "@/lib/supabase/radar-actions";
import { fetchSignals } from "@/lib/supabase/data";

export default async function SignalsPage() {
  const rows = await fetchSignals();
  return (
    <PageChrome title="Signals">
      <div className="signals-list">
        {rows.length === 0 ? (
          <section className="panel empty-state">
            <h2>No signals yet</h2>
            <p className="muted">Run the automation once, then reviewed signals will appear here with company and evidence details.</p>
          </section>
        ) : null}
        {rows.map((row) => {
          const companyName = row.company?.canonical_name ?? "Unknown company";
          const whyNow = row.metadata?.why_now || row.metadata?.evidence_summary || row.observed_fact;
          const buyer = row.metadata?.likely_buyer_title;
          const nextAction = row.metadata?.recommended_next_action;
          const opportunity = row.metadata?.automation_opportunity;
          const sourceUrl = row.source_item?.source_url;
          return (
            <article key={row.id} className="signal-card">
              <div className="signal-main">
                <div className="signal-topline">
                  <span className="badge">{row.vertical}</span>
                  <span className={`badge ${row.status === "accepted" ? "accepted" : row.status === "rejected" ? "rejected" : ""}`}>{row.status.replace("_", " ")}</span>
                  <span className="muted">{new Date(row.discovered_at).toLocaleDateString()}</span>
                </div>
                <h2>{companyName}</h2>
                <p className="company-line">
                  {row.company?.domain ? row.company.domain : "No domain yet"}
                  {sourceUrl ? <> · <a href={sourceUrl} target="_blank" rel="noreferrer">Open source</a></> : null}
                </p>
                <h3>{row.headline || row.signal_type}</h3>
                <blockquote>{row.evidence_quote}</blockquote>
                {whyNow ? <p><strong>Why this matters:</strong> {whyNow}</p> : null}
                {opportunity ? <p><strong>Automation angle:</strong> {opportunity}</p> : null}
              </div>
              <aside className="signal-side">
                <div>
                  <span className="field-label">Confidence</span>
                  <strong>{Math.round(Number(row.confidence) * 100)}%</strong>
                </div>
                <div>
                  <span className="field-label">Likely buyer</span>
                  <strong>{buyer || "Needs review"}</strong>
                </div>
                <div>
                  <span className="field-label">Next action</span>
                  <p>{nextAction || "Review source, confirm owner, then decide outreach."}</p>
                </div>
                <form action={updateSignalStatus} className="status-form">
                  <input type="hidden" name="id" value={row.id} />
                  <select name="status" defaultValue={row.status}>
                    <option value="candidate">Candidate</option>
                    <option value="accepted">Useful</option>
                    <option value="rejected">Not useful</option>
                    <option value="needs_review">Needs review</option>
                  </select>
                  <button type="submit">Save</button>
                </form>
              </aside>
            </article>
          );
        })}
      </div>
    </PageChrome>
  );
}
