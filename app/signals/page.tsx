import { PageChrome } from "@/components/PageChrome";
import { updateSignalStatus } from "@/lib/supabase/radar-actions";
import { fetchTable } from "@/lib/supabase/data";

interface SignalRow {
  discovered_at: string;
  id: string;
  vertical: string;
  signal_type: string;
  headline: string;
  evidence_quote: string;
  confidence: number;
  status: string;
}

export default async function SignalsPage() {
  const rows = await fetchTable<SignalRow>("signals", "id,discovered_at,vertical,signal_type,headline,evidence_quote,confidence,status", 100);
  return (
    <PageChrome title="Signals">
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Vertical</th>
              <th>Type</th>
              <th>Headline</th>
              <th>Evidence</th>
              <th>Confidence</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{new Date(row.discovered_at).toLocaleDateString()}</td>
                <td>{row.vertical}</td>
                <td>{row.signal_type}</td>
                <td>{row.headline}</td>
                <td>{row.evidence_quote}</td>
                <td>{Math.round(row.confidence * 100)}%</td>
                <td>
                  <form action={updateSignalStatus} className="inline-form">
                    <input type="hidden" name="id" value={row.id} />
                    <select name="status" defaultValue={row.status}>
                      <option value="candidate">candidate</option>
                      <option value="accepted">accepted</option>
                      <option value="rejected">rejected</option>
                      <option value="needs_review">needs_review</option>
                    </select>
                    <button type="submit">Save</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageChrome>
  );
}
