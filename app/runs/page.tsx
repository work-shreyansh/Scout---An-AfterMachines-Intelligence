import { PageChrome } from "@/components/PageChrome";
import { fetchTable } from "@/lib/supabase/data";

interface RunRow {
  id: string;
  workflow_instance_id: string | null;
  started_at: string;
  finished_at: string | null;
  status: string;
  items_seen: number;
  items_prefiltered: number;
  ai_items_processed: number;
  signals_created: number;
  opportunities_updated: number;
  errors: unknown;
}

export default async function RunsPage() {
  const rows = await fetchTable<RunRow>("collector_runs", "id,workflow_instance_id,started_at,finished_at,status,items_seen,items_prefiltered,ai_items_processed,signals_created,opportunities_updated,errors", 100);
  return (
    <PageChrome title="Runs">
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Start</th>
              <th>Finish</th>
              <th>Status</th>
              <th>Workflow ID</th>
              <th>Items</th>
              <th>Survivors</th>
              <th>AI</th>
              <th>Signals</th>
              <th>Opportunities</th>
              <th>Errors</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{new Date(row.started_at).toLocaleString()}</td>
                <td>{row.finished_at ? new Date(row.finished_at).toLocaleString() : ""}</td>
                <td>{row.status}</td>
                <td>{row.workflow_instance_id ?? ""}</td>
                <td>{row.items_seen}</td>
                <td>{row.items_prefiltered}</td>
                <td>{row.ai_items_processed}</td>
                <td>{row.signals_created}</td>
                <td>{row.opportunities_updated}</td>
                <td>{JSON.stringify(row.errors)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageChrome>
  );
}
