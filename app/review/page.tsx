import { PageChrome } from "@/components/PageChrome";
import { fetchTable } from "@/lib/supabase/data";
import { updateReviewStatus } from "@/lib/supabase/radar-actions";

interface ReviewRow {
  id: string;
  proposed_name: string;
  proposed_domain: string | null;
  similarity_score: number | null;
  reason: string;
  status: string;
  created_at: string;
}

export default async function ReviewPage() {
  const rows = await fetchTable<ReviewRow>("entity_review_queue", "id,proposed_name,proposed_domain,similarity_score,reason,status,created_at", 100);
  return (
    <PageChrome title="Review">
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Created</th>
              <th>Name</th>
              <th>Domain</th>
              <th>Similarity</th>
              <th>Reason</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{new Date(row.created_at).toLocaleDateString()}</td>
                <td>{row.proposed_name}</td>
                <td>{row.proposed_domain ?? ""}</td>
                <td>{row.similarity_score ?? ""}</td>
                <td>{row.reason}</td>
                <td>
                  <form action={updateReviewStatus} className="inline-form">
                    <input type="hidden" name="id" value={row.id} />
                    <select name="status" defaultValue={row.status}>
                      <option value="pending">pending</option>
                      <option value="accepted">accepted</option>
                      <option value="rejected">rejected</option>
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
