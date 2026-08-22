import { PageChrome } from "@/components/PageChrome";
import { fetchTable } from "@/lib/supabase/data";
import { addMonitoringTerm, updateMonitoringTerm } from "@/lib/supabase/radar-actions";

interface TermRow {
  id: string;
  vertical: string;
  term_type: string;
  term: string;
  weight: number;
  active: boolean;
  last_searched_at: string | null;
}

export default async function MonitoringPage() {
  const rows = await fetchTable<TermRow>("monitoring_terms", "id,vertical,term_type,term,weight,active,last_searched_at", 300);
  const groups = ["finance", "edtech", "medtech"];
  return (
    <PageChrome title="Monitoring">
      <section className="panel" style={{ marginBottom: 16 }}>
        <h2>Add term</h2>
        <form action={addMonitoringTerm} className="inline-form">
          <select name="vertical" defaultValue="finance">
            <option value="finance">finance</option>
            <option value="edtech">edtech</option>
            <option value="medtech">medtech</option>
          </select>
          <select name="term_type" defaultValue="pain_keyword">
            <option value="job_title">job_title</option>
            <option value="pain_keyword">pain_keyword</option>
            <option value="trigger_keyword">trigger_keyword</option>
          </select>
          <input name="term" placeholder="Monitoring term" required />
          <input name="weight" type="number" min="1" max="20" defaultValue="8" />
          <button type="submit">Add</button>
        </form>
      </section>
      <div className="grid">
        {groups.map((vertical) => (
          <section className="panel" key={vertical}>
            <h2>{vertical}</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Term</th>
                    <th>Type</th>
                    <th>Weight</th>
                    <th>Active</th>
                    <th>Last searched</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.filter((row) => row.vertical === vertical).map((row) => (
                    <tr key={row.id}>
                      <td>{row.term}</td>
                      <td>{row.term_type}</td>
                      <td colSpan={2}>
                        <form action={updateMonitoringTerm} className="inline-form">
                          <input type="hidden" name="id" value={row.id} />
                          <input name="weight" type="number" min="1" max="20" defaultValue={row.weight} />
                          <select name="active" defaultValue={String(row.active)}>
                            <option value="true">active</option>
                            <option value="false">inactive</option>
                          </select>
                          <button type="submit">Save</button>
                        </form>
                      </td>
                      <td>{row.last_searched_at ? new Date(row.last_searched_at).toLocaleDateString() : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </PageChrome>
  );
}
