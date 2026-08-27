create table if not exists public.automation_settings (
  id text primary key default 'default',
  daily_signal_goal_min integer not null default 1 check (daily_signal_goal_min between 0 and 20),
  daily_signal_goal_max integer not null default 2 check (daily_signal_goal_max between 1 and 50),
  run_intensity text not null default 'balanced' check (run_intensity in ('careful', 'balanced', 'wide')),
  quality_mode text not null default 'balanced' check (quality_mode in ('strict', 'balanced', 'exploratory')),
  max_search_queries_per_day integer not null default 3 check (max_search_queries_per_day between 1 and 25),
  max_ai_items_per_day integer not null default 4 check (max_ai_items_per_day between 1 and 30),
  max_pages_fetched_per_day integer not null default 4 check (max_pages_fetched_per_day between 1 and 30),
  max_source_text_chars integer not null default 10000 check (max_source_text_chars between 1000 and 30000),
  active_verticals text[] not null default array['finance', 'edtech', 'medtech'],
  blocked_domains text[] not null default array['monster.com', 'randstadusa.com', 'jobbank.gc.ca', 'workflowza.zya.me'],
  preferred_sources text[] not null default array['Company careers pages', 'Greenhouse', 'Lever', 'Ashby', 'Workable'],
  prompt_good_signal text not null default 'A good signal is company-specific evidence of manual work, reconciliation, billing, collections, data entry, operational backlog, hiring for repetitive operations, or workflow pain that could plausibly be automated.',
  prompt_reject_rules text not null default 'Reject generic job descriptions, salary pages, templates, career advice, vague company pages, weak evidence, missing company identity, and anything where the evidence quote is not verbatim in the source.',
  prompt_company_fields text not null default 'Extract company name, company domain, the operational pain, the likely buyer title, why this matters now, and the next research or outreach action.',
  prompt_outreach_context text not null default 'Prefer concise outputs useful for founder-led B2B outreach. Make the opportunity specific enough that a human can decide whether to research the company.',
  notes text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.automation_settings (id)
values ('default')
on conflict (id) do nothing;

drop trigger if exists automation_settings_set_updated_at on public.automation_settings;
create trigger automation_settings_set_updated_at
  before update on public.automation_settings
  for each row execute function public.set_updated_at();

alter table public.automation_settings enable row level security;

drop policy if exists "authenticated read automation_settings" on public.automation_settings;
create policy "authenticated read automation_settings"
  on public.automation_settings for select
  to authenticated
  using (true);

drop policy if exists "authenticated update automation_settings" on public.automation_settings;
create policy "authenticated update automation_settings"
  on public.automation_settings for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "authenticated insert automation_settings" on public.automation_settings;
create policy "authenticated insert automation_settings"
  on public.automation_settings for insert
  to authenticated
  with check (true);
