import { PageChrome } from "@/components/PageChrome";
import { fetchDashboardCounts } from "@/lib/supabase/data";

export default async function DashboardPage() {
  const counts = await fetchDashboardCounts();
  return (
    <PageChrome title="Dashboard">
      <section className="grid metrics">
        <Metric label="Signals today" value={counts.signalsToday} />
        <Metric label="Accepted signals" value={counts.acceptedSignals} />
        <Metric label="Rejected signals" value={counts.rejectedSignals} />
        <Metric label="Priority opportunities" value={counts.priorityOpportunities} />
        <Metric label="Monitored companies" value={counts.monitoredCompanies} />
        <Metric label="Brave queries today" value={counts.latestRun?.brave_queries_used ?? 0} />
        <Metric label="AI items today" value={counts.latestRun?.ai_items_processed ?? 0} />
        <Metric label="Pages fetched today" value={counts.latestRun?.pages_fetched ?? 0} />
      </section>
      <section className="panel" style={{ marginTop: 16 }}>
        <h2>Latest workflow</h2>
        <p className="muted">{counts.latestRun?.status ?? "No runs yet"}</p>
      </section>
    </PageChrome>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
