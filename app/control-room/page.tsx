import { PageChrome } from "@/components/PageChrome";
import { fetchAutomationSettings } from "@/lib/supabase/data";
import { triggerAutomationRun, updateAutomationSettings } from "@/lib/supabase/radar-actions";

const defaults = {
  daily_signal_goal_min: 1,
  daily_signal_goal_max: 2,
  run_intensity: "balanced",
  quality_mode: "balanced",
  max_search_queries_per_day: 3,
  max_ai_items_per_day: 4,
  max_pages_fetched_per_day: 4,
  max_source_text_chars: 10000,
  active_verticals: ["finance", "edtech", "medtech"],
  blocked_domains: ["monster.com", "randstadusa.com", "jobbank.gc.ca", "workflowza.zya.me"],
  preferred_sources: ["Company careers pages", "Greenhouse", "Lever", "Ashby", "Workable"],
  prompt_good_signal: "A good signal is company-specific evidence of manual work, reconciliation, billing, collections, data entry, operational backlog, hiring for repetitive operations, or workflow pain that could plausibly be automated.",
  prompt_reject_rules: "Reject generic job descriptions, salary pages, templates, career advice, vague company pages, weak evidence, missing company identity, and anything where the evidence quote is not verbatim in the source.",
  prompt_company_fields: "Extract company name, company domain, the operational pain, the likely buyer title, why this matters now, and the next research or outreach action.",
  prompt_outreach_context: "Prefer concise outputs useful for founder-led B2B outreach. Make the opportunity specific enough that a human can decide whether to research the company.",
  notes: ""
};

export default async function ControlRoomPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const settings = await fetchAutomationSettings();
  const query = await searchParams;
  const value = { ...defaults, ...(settings ?? {}) };
  const activeVerticals = new Set(value.active_verticals ?? []);
  const triggerState = typeof query?.trigger === "string" ? query.trigger : null;
  const triggerId = typeof query?.id === "string" ? query.id : "";

  return (
    <PageChrome title="Control Room">
      <div className="control-room">
        <section className="panel run-now-panel">
          <div className="section-heading">
            <h2>Run now</h2>
            <p className="muted">Start one real automation run using saved settings.</p>
          </div>
          {triggerState === "queued" ? <p className="notice success">Run started. Check Runs in a minute. {triggerId ? <span>{triggerId}</span> : null}</p> : null}
          {triggerState === "failed" ? <p className="notice error">Run could not start. Worker returned an error.</p> : null}
          {triggerState === "missing_env" ? <p className="notice error">Supabase env missing, so run cannot start.</p> : null}
          <form action={triggerAutomationRun}>
            <button type="submit">Trigger automation</button>
          </form>
        </section>

        <form action={updateAutomationSettings} className="control-room">
        <section className="panel">
          <div className="section-heading">
            <h2>Daily target</h2>
            <p className="muted">Choose how hard Scout should look each morning.</p>
          </div>
          <div className="settings-grid">
            <label>
              Minimum good signals
              <input name="daily_signal_goal_min" type="number" min="0" max="20" defaultValue={value.daily_signal_goal_min} />
            </label>
            <label>
              Ideal good signals
              <input name="daily_signal_goal_max" type="number" min="1" max="50" defaultValue={value.daily_signal_goal_max} />
            </label>
            <label>
              Search effort
              <select name="run_intensity" defaultValue={value.run_intensity}>
                <option value="careful">Careful</option>
                <option value="balanced">Balanced</option>
                <option value="wide">Wide</option>
              </select>
            </label>
            <label>
              Signal strictness
              <select name="quality_mode" defaultValue={value.quality_mode}>
                <option value="strict">Strict</option>
                <option value="balanced">Balanced</option>
                <option value="exploratory">Exploratory</option>
              </select>
            </label>
          </div>
        </section>

        <section className="panel">
          <div className="section-heading">
            <h2>Where to look</h2>
            <p className="muted">Pick markets, sources, and domains to avoid.</p>
          </div>
          <div className="checkbox-row">
            {["finance", "edtech", "medtech"].map((vertical) => (
              <label key={vertical} className="check-pill">
                <input name="active_verticals" type="checkbox" value={vertical} defaultChecked={activeVerticals.has(vertical)} />
                {vertical}
              </label>
            ))}
          </div>
          <div className="settings-grid two">
            <label>
              Preferred sources
              <textarea name="preferred_sources" rows={5} defaultValue={(value.preferred_sources ?? []).join("\n")} />
            </label>
            <label>
              Block these domains
              <textarea name="blocked_domains" rows={5} defaultValue={(value.blocked_domains ?? []).join("\n")} />
            </label>
          </div>
        </section>

        <section className="panel">
          <div className="section-heading">
            <h2>Signal instructions</h2>
            <p className="muted">Plain English rules for the AI reviewer. No API keys or secrets here.</p>
          </div>
          <div className="prompt-stack">
            <label>
              What counts as useful
              <textarea name="prompt_good_signal" rows={4} defaultValue={value.prompt_good_signal} />
            </label>
            <label>
              What to reject
              <textarea name="prompt_reject_rules" rows={4} defaultValue={value.prompt_reject_rules} />
            </label>
            <label>
              Company info to pull out
              <textarea name="prompt_company_fields" rows={4} defaultValue={value.prompt_company_fields} />
            </label>
            <label>
              Outreach context
              <textarea name="prompt_outreach_context" rows={4} defaultValue={value.prompt_outreach_context} />
            </label>
          </div>
        </section>

        <section className="panel">
          <div className="section-heading">
            <h2>Safety limits</h2>
            <p className="muted">Advanced, but still editable. Keep these modest unless signals dry up.</p>
          </div>
          <div className="settings-grid">
            <label>
              Search attempts
              <input name="max_search_queries_per_day" type="number" min="1" max="25" defaultValue={value.max_search_queries_per_day} />
            </label>
            <label>
              AI reviews
              <input name="max_ai_items_per_day" type="number" min="1" max="30" defaultValue={value.max_ai_items_per_day} />
            </label>
            <label>
              Pages to open
              <input name="max_pages_fetched_per_day" type="number" min="1" max="30" defaultValue={value.max_pages_fetched_per_day} />
            </label>
            <label>
              Evidence length
              <input name="max_source_text_chars" type="number" min="1000" max="30000" step="500" defaultValue={value.max_source_text_chars} />
            </label>
          </div>
          <label className="notes-field">
            Notes for the team
            <textarea name="notes" rows={3} defaultValue={value.notes} />
          </label>
          <div className="form-footer">
            {settings?.updated_at ? <span className="muted">Last saved {new Date(settings.updated_at).toLocaleString()}</span> : <span />}
            <button type="submit">Save control room</button>
          </div>
        </section>
        </form>
      </div>
    </PageChrome>
  );
}
