import { PageChrome } from "@/components/PageChrome";
import { DailyGoalFields } from "@/components/DailyGoalFields";
import { fetchControlRoomData } from "@/lib/supabase/data";
import { hasSupabasePublicEnv } from "@/lib/supabase/server";
import {
  addMonitoringTerm,
  removeMonitoringTerm,
  restoreMonitoringTerm,
  triggerAutomationRun,
  updateAutomationSettings,
  updateMonitoringTermWeight,
  updateReviewStatus
} from "@/lib/supabase/radar-actions";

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

const markets = [
  ["finance", "Finance"],
  ["edtech", "Education"],
  ["medtech", "Healthcare"]
] as const;

const termGroups = [
  ["pain_keyword", "Problems"],
  ["trigger_keyword", "Triggers"],
  ["job_title", "Job titles"]
] as const;

export default async function ControlRoomPage({
  searchParams
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [controlData, query] = await Promise.all([fetchControlRoomData(), searchParams]);
  const { settings, terms, latestRun, reviewItems, loadError } = controlData;
  const value = { ...defaults, ...(settings ?? {}) };
  const configured = hasSupabasePublicEnv();
  const actionsDisabled = !configured || loadError;
  const activeVerticals = new Set(value.active_verticals ?? []);
  const triggerState = typeof query?.trigger === "string" ? query.trigger : null;
  const savedState = typeof query?.saved === "string" ? query.saved : null;
  const termState = typeof query?.term === "string" ? query.term : null;
  const removedTermId = typeof query?.id === "string" ? query.id : null;
  const reviewState = typeof query?.review === "string" ? query.review : null;
  const runActive = latestRun?.status === "running";

  return (
    <PageChrome title="Control Room" intro="Choose what Scout looks for. Leave the machinery to Scout.">
      <div className="control-room">
        <section className="run-strip" aria-labelledby="run-heading">
          <div>
            <div className="run-title-line">
              <h2 id="run-heading">Discovery</h2>
              <span className={`run-state run-${loadError ? "failed" : latestRun?.status ?? "idle"}`}>{loadError ? "Unavailable" : latestRun?.status ?? "Ready"}</span>
            </div>
            <p>
              {latestRun
                ? `Last run ${new Date(latestRun.started_at).toLocaleString()} · ${latestRun.signals_created} signals found`
                : "Runs each morning with the settings below."}
            </p>
          </div>
          <form action={triggerAutomationRun}>
            <button type="submit" disabled={actionsDisabled || runActive}>
              {!configured ? "Setup required" : loadError ? "Unavailable" : runActive ? "Scout is running" : "Run Scout now"}
            </button>
          </form>
        </section>

        {triggerState === "queued" ? <p className="notice success" role="status">Scout is running. New signals will appear in Signals.</p> : null}
        {triggerState === "already_running" ? <p className="notice success" role="status">Scout is already running. New signals will appear when it finishes.</p> : null}
        {triggerState === "failed" ? <p className="notice error" role="alert">Scout could not start. Check the Worker connection, then try again.</p> : null}
        {triggerState === "missing_env" ? <p className="notice error" role="alert">Scout cannot run until Supabase is configured.</p> : null}
        {triggerState === "missing_worker" ? <p className="notice error" role="alert">Scout’s automation connection is missing. Ask the technical founder to finish setup.</p> : null}
        {loadError ? <p className="notice error" role="alert">Scout could not load saved controls. Refresh before making changes.</p> : null}
        {savedState === "1" ? <p className="notice success" role="status">Discovery settings saved.</p> : null}
        {savedState === "error" ? <p className="notice error" role="alert">Settings were not saved. Try again.</p> : null}

        <form action={updateAutomationSettings} className="settings-form" id="settings">
          <section className="control-section" aria-labelledby="pace-heading">
            <div className="section-heading">
              <h2 id="pace-heading">Daily pace</h2>
              <p>Balanced defaults fit the usual one-to-two lead day.</p>
            </div>
            <div className="settings-grid four">
              <DailyGoalFields minimum={value.daily_signal_goal_min} target={value.daily_signal_goal_max} />
              <label>
                Search effort
                <select name="run_intensity" defaultValue={value.run_intensity}>
                  <option value="careful">Focused — fewer searches</option>
                  <option value="balanced">Balanced</option>
                  <option value="wide">Wide — explore more</option>
                </select>
              </label>
              <label>
                Evidence bar
                <select name="quality_mode" defaultValue={value.quality_mode}>
                  <option value="strict">High confidence</option>
                  <option value="balanced">Balanced</option>
                  <option value="exploratory">Explore early clues</option>
                </select>
              </label>
            </div>
          </section>

          <section className="control-section" aria-labelledby="markets-heading">
            <div className="section-heading">
              <h2 id="markets-heading">Markets</h2>
              <p>Scout searches only selected markets.</p>
            </div>
            <div className="market-options">
              {markets.map(([valueName, label]) => (
                <label key={valueName} className="market-option">
                  <input name="active_verticals" type="checkbox" value={valueName} defaultChecked={activeVerticals.has(valueName)} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </section>

          <details className="advanced-settings">
            <summary>
              <span>Advanced</span>
              <small>Judgment, sources and safety limits</small>
            </summary>
            <div className="advanced-content">
              <section>
                <div className="section-heading compact">
                  <h3>Judgment instructions</h3>
                  <p>Change these only when Scout repeatedly misunderstands a signal.</p>
                </div>
                <div className="prompt-stack">
                  <label>What counts as useful<textarea name="prompt_good_signal" rows={4} defaultValue={value.prompt_good_signal} /></label>
                  <label>What to reject<textarea name="prompt_reject_rules" rows={4} defaultValue={value.prompt_reject_rules} /></label>
                  <label>What company details to find<textarea name="prompt_company_fields" rows={4} defaultValue={value.prompt_company_fields} /></label>
                  <label>Founder outreach context<textarea name="prompt_outreach_context" rows={4} defaultValue={value.prompt_outreach_context} /></label>
                </div>
              </section>
              <section>
                <div className="section-heading compact">
                  <h3>Sources</h3>
                  <p>One source or domain per line.</p>
                </div>
                <div className="settings-grid two">
                  <label>Prefer<textarea name="preferred_sources" rows={5} defaultValue={(value.preferred_sources ?? []).join("\n")} /></label>
                  <label>Avoid<textarea name="blocked_domains" rows={5} defaultValue={(value.blocked_domains ?? []).join("\n")} /></label>
                </div>
              </section>
              <section>
                <div className="section-heading compact">
                  <h3>Safety limits</h3>
                  <p>Caps keep each run predictable.</p>
                </div>
                <div className="settings-grid four">
                  <label>Searches<input name="max_search_queries_per_day" type="number" min="1" max="25" defaultValue={value.max_search_queries_per_day} /></label>
                  <label>AI reviews<input name="max_ai_items_per_day" type="number" min="1" max="30" defaultValue={value.max_ai_items_per_day} /></label>
                  <label>Pages opened<input name="max_pages_fetched_per_day" type="number" min="1" max="30" defaultValue={value.max_pages_fetched_per_day} /></label>
                  <label>Evidence length<input name="max_source_text_chars" type="number" min="1000" max="30000" step="500" defaultValue={value.max_source_text_chars} /></label>
                </div>
                <label className="notes-field">Team note<textarea name="notes" rows={3} defaultValue={value.notes} /></label>
              </section>
            </div>
          </details>

          <div className="form-footer">
            <span>{settings?.updated_at ? `Last saved ${new Date(settings.updated_at).toLocaleString()}` : "Using Scout defaults"}</span>
            <button type="submit" disabled={actionsDisabled}>{!configured ? "Setup required" : loadError ? "Unavailable" : "Save settings"}</button>
          </div>
        </form>

        <section className="control-section monitoring-section" id="search-terms" aria-labelledby="terms-heading">
          <div className="section-heading">
            <h2 id="terms-heading">What Scout watches for</h2>
            <p>Add phrases a good lead might mention. Remove anything noisy.</p>
          </div>

          {termState === "added" ? <p className="inline-feedback" role="status">Phrase added.</p> : null}
          {termState === "restored" ? <p className="inline-feedback" role="status">Phrase restored.</p> : null}
          {termState === "removed" ? (
            <div className="inline-feedback" role="status">
              <span>Phrase removed.</span>
              {removedTermId ? (
                <form action={restoreMonitoringTerm}>
                  <input type="hidden" name="id" value={removedTermId} />
                  <button type="submit" className="button-quiet">Undo</button>
                </form>
              ) : null}
            </div>
          ) : null}
          {termState === "error" ? <p className="inline-feedback error" role="alert">Phrase was not changed. Try again.</p> : null}

          <form action={addMonitoringTerm} className="add-term-form">
            <label>
              <span>Phrase</span>
              <input name="term" placeholder="e.g. manual reconciliation" required />
            </label>
            <label>
              <span>Market</span>
              <select name="vertical" defaultValue="finance">
                {markets.map(([valueName, label]) => <option key={valueName} value={valueName}>{label}</option>)}
              </select>
            </label>
            <label>
              <span>Kind</span>
              <select name="term_type" defaultValue="pain_keyword">
                {termGroups.map(([valueName, label]) => <option key={valueName} value={valueName}>{label}</option>)}
              </select>
            </label>
            <input type="hidden" name="weight" value="8" />
            <button type="submit" disabled={actionsDisabled}>{!configured ? "Setup required" : loadError ? "Unavailable" : "Add phrase"}</button>
          </form>

          {!loadError && terms.length === 0 ? <p className="term-blank">No phrases yet. Add one above to guide Scout.</p> : null}
          {terms.length > 0 ? <div className="term-markets">
            {markets.map(([vertical, label]) => (
              <section key={vertical} className="term-market">
                <h3>{label}</h3>
                {termGroups.map(([termType, groupLabel]) => {
                  const groupTerms = terms.filter((term) => term.vertical === vertical && term.term_type === termType);
                  if (groupTerms.length === 0) return null;
                  return (
                    <div key={termType} className="term-group">
                      <h4>{groupLabel}</h4>
                      <div className="term-chips">
                        {groupTerms.map((term) => (
                          <form key={term.id} action={removeMonitoringTerm} className="term-chip">
                            <input type="hidden" name="id" value={term.id} />
                            <span>{term.term}</span>
                            <button type="submit" aria-label={`Remove ${term.term}`}>Remove</button>
                          </form>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </section>
            ))}
          </div> : null}

          <details className="term-priority">
            <summary>Fine-tune phrase priority</summary>
            <div className="priority-list">
              {terms.map((term) => (
                <form key={term.id} action={updateMonitoringTermWeight} className="priority-row">
                  <input type="hidden" name="id" value={term.id} />
                  <label htmlFor={`weight-${term.id}`}>{term.term}<span>{term.vertical} · {term.term_type.replace("_", " ")}</span></label>
                  <input id={`weight-${term.id}`} name="weight" type="range" min="1" max="20" defaultValue={term.weight} aria-label={`Priority for ${term.term}`} />
                  <button type="submit" className="button-secondary">Save</button>
                </form>
              ))}
            </div>
          </details>
        </section>

        {reviewItems.length > 0 || reviewState ? (
          <details className="review-queue" id="company-review">
            <summary>Company matches <span>{reviewItems.length}</span></summary>
            <div className="review-content">
              <p>Scout paused these discoveries because the company identity was unclear.</p>
              {reviewState === "updated" ? <p className="inline-feedback" role="status">Company match reviewed.</p> : null}
              {reviewState === "error" ? <p className="inline-feedback error" role="alert">Review was not saved. Try again.</p> : null}
              <div className="review-list">
                {reviewItems.map((item) => (
                  <article key={item.id} className="review-item">
                    <div>
                      <h3>{item.proposed_name}</h3>
                      <p>{item.proposed_domain || "No domain"} · {item.reason.replaceAll("_", " ")}</p>
                    </div>
                    <div className="review-actions">
                      <form action={updateReviewStatus}>
                        <input type="hidden" name="id" value={item.id} />
                        <input type="hidden" name="status" value="rejected" />
                        <button type="submit" className="button-quiet" disabled={actionsDisabled}>Dismiss</button>
                      </form>
                      <form action={updateReviewStatus}>
                        <input type="hidden" name="id" value={item.id} />
                        <input type="hidden" name="status" value="accepted" />
                        <button type="submit" className="button-secondary" disabled={actionsDisabled}>Mark reviewed</button>
                      </form>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </details>
        ) : null}
      </div>
    </PageChrome>
  );
}
