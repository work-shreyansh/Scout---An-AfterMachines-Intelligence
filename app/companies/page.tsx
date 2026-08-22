import { PageChrome } from "@/components/PageChrome";
import { fetchTable } from "@/lib/supabase/data";

interface CompanyRow {
  canonical_name: string;
  domain: string | null;
  vertical: string | null;
  careers_url: string | null;
  ats_type: string | null;
  created_at: string;
}

export default async function CompaniesPage() {
  const rows = await fetchTable<CompanyRow>("companies", "canonical_name,domain,vertical,careers_url,ats_type,created_at", 100);
  return (
    <PageChrome title="Companies">
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Domain</th>
              <th>Vertical</th>
              <th>Careers</th>
              <th>ATS</th>
              <th>Added</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.canonical_name}-${row.domain ?? ""}`}>
                <td>{row.canonical_name}</td>
                <td>{row.domain ?? ""}</td>
                <td>{row.vertical ?? ""}</td>
                <td>{row.careers_url ?? ""}</td>
                <td>{row.ats_type ?? ""}</td>
                <td>{new Date(row.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageChrome>
  );
}
