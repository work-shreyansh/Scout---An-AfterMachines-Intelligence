import Link from "next/link";
import { PageChrome } from "@/components/PageChrome";
import { updateSignalStatus } from "@/lib/supabase/radar-actions";
import { fetchSignals } from "@/lib/supabase/data";

const filters = [
  ["inbox", "Inbox"],
  ["saved", "Saved"],
  ["dismissed", "Dismissed"],
  ["all", "All"]
] as const;

type SignalFilter = (typeof filters)[number][0];

function inFilter(status: string, filter: SignalFilter) {
  if (filter === "inbox") return status === "candidate" || status === "needs_review";
  if (filter === "saved") return status === "accepted";
  if (filter === "dismissed") return status === "rejected";
  return true;
}

function statusLabel(status: string) {
  if (status === "accepted") return "Saved";
  if (status === "rejected") return "Dismissed";
  if (status === "needs_review") return "Review";
  return "New";
}

export default async function SignalsPage({
  searchParams
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [rows, query] = await Promise.all([fetchSignals(), searchParams]);
  const requested = typeof query?.view === "string" ? query.view : "inbox";
  const activeFilter = filters.some(([value]) => value === requested) ? requested as SignalFilter : "inbox";
  const visibleRows = rows.filter((row) => inFilter(row.status, activeFilter));
  const changed = typeof query?.changed === "string" ? query.changed : null;
  const changedId = typeof query?.id === "string" ? query.id : null;
  const previousStatus = typeof query?.previous === "string" && ["candidate", "accepted", "rejected", "needs_review"].includes(query.previous)
    ? query.previous
    : null;
  const changeMessage = changed === "accepted"
    ? "Signal saved."
    : changed === "rejected"
      ? "Signal dismissed."
      : changed === "candidate" || changed === "needs_review"
        ? "Signal moved to Inbox."
        : null;

  return (
    <PageChrome title="Signals" intro="Company evidence worth a founder’s attention.">
      {changed === "error" ? <p className="notice error" role="alert">Signal was not changed. Try again.</p> : null}
      {changeMessage ? (
        <div className="notice success action-feedback" role="status">
          <span>{changeMessage}</span>
          {changedId && previousStatus ? (
            <form action={updateSignalStatus}>
              <input type="hidden" name="id" value={changedId} />
              <input type="hidden" name="status" value={previousStatus} />
              <input type="hidden" name="previous_status" value={changed ?? "candidate"} />
              <button type="submit" className="button-quiet">Undo</button>
            </form>
          ) : null}
        </div>
      ) : null}
      <div className="signal-toolbar">
        <nav className="filter-tabs" aria-label="Filter signals">
          {filters.map(([value, label]) => {
            const count = rows.filter((row) => inFilter(row.status, value)).length;
            return (
              <Link
                key={value}
                href={value === "inbox" ? "/signals" : `/signals?view=${value}`}
                aria-current={activeFilter === value ? "page" : undefined}
              >
                {label}<span>{count}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {visibleRows.length === 0 ? (
        <section className="empty-state">
          <h2>{rows.length === 0 ? "Scout is ready for its first run" : `No ${activeFilter} signals`}</h2>
          <p>{rows.length === 0 ? "Start a discovery run. Strong evidence will land here." : "Nothing needs attention in this view."}</p>
          {rows.length === 0 ? <Link className="button" href="/control-room">Open Control Room</Link> : null}
        </section>
      ) : null}

      <div className="signals-list">
        {visibleRows.map((row) => {
          const companyName = row.company?.canonical_name ?? "Unknown company";
          const whyNow = row.metadata?.why_now || row.metadata?.evidence_summary || row.observed_fact;
          const evidence = row.evidence_quote || row.observed_fact || "Evidence needs review.";
          const buyer = row.metadata?.likely_buyer_title;
          const nextAction = row.metadata?.recommended_next_action;
          const sourceUrl = row.source_item?.source_url;
          return (
            <article key={row.id} className="signal-row">
              <header className="signal-heading">
                <div>
                  <h2>{companyName}</h2>
                  <p className="signal-context">
                    {[row.company?.domain, row.vertical, new Date(row.discovered_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <span className={`signal-status status-${row.status}`}>{statusLabel(row.status)}</span>
              </header>

              <div className="signal-body">
                <div className="evidence-block">
                  <span>Evidence</span>
                  <q>{evidence}</q>
                </div>
                <div className="signal-reason">
                  <span>Why it matters</span>
                  <p>{whyNow || row.headline || "Scout found company-specific operational work worth checking."}</p>
                </div>
                <dl className="signal-details">
                  <div>
                    <dt>Likely buyer</dt>
                    <dd>{buyer || "Needs research"}</dd>
                  </div>
                  <div>
                    <dt>Next step</dt>
                    <dd>{nextAction || "Confirm the owner and context before outreach."}</dd>
                  </div>
                </dl>
              </div>

              <footer className="signal-footer">
                <div>
                  {sourceUrl ? <a href={sourceUrl} target="_blank" rel="noreferrer">View source evidence</a> : <span className="muted">Source unavailable</span>}
                </div>
                <div className="signal-actions" aria-label={`Actions for ${companyName}`}>
                  {row.status !== "rejected" ? (
                    <form action={updateSignalStatus}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="status" value="rejected" />
                      <input type="hidden" name="previous_status" value={row.status} />
                      <button type="submit" className="button-quiet">Dismiss</button>
                    </form>
                  ) : null}
                  {row.status === "accepted" ? (
                    <form action={updateSignalStatus}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="status" value="candidate" />
                      <input type="hidden" name="previous_status" value={row.status} />
                      <button type="submit" className="button-secondary">Move to inbox</button>
                    </form>
                  ) : null}
                  {row.status === "rejected" ? (
                    <form action={updateSignalStatus}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="status" value="candidate" />
                      <input type="hidden" name="previous_status" value={row.status} />
                      <button type="submit" className="button-secondary">Restore</button>
                    </form>
                  ) : null}
                  {row.status !== "accepted" && row.status !== "rejected" ? (
                    <form action={updateSignalStatus}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="status" value="accepted" />
                      <input type="hidden" name="previous_status" value={row.status} />
                      <button type="submit">Save signal</button>
                    </form>
                  ) : null}
                </div>
              </footer>
            </article>
          );
        })}
      </div>
    </PageChrome>
  );
}
