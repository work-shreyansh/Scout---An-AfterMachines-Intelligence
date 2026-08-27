create extension if not exists pgcrypto;

create table if not exists public.monitoring_terms (
  id uuid primary key default gen_random_uuid(),
  vertical text not null check (vertical in ('finance', 'edtech', 'medtech')),
  term_type text not null check (term_type in ('job_title', 'pain_keyword', 'trigger_keyword')),
  term text not null,
  normalized_term text generated always as (lower(regexp_replace(btrim(term), '\s+', ' ', 'g'))) stored,
  weight integer not null default 1 check (weight between 1 and 20),
  active boolean not null default true,
  last_searched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (vertical, term_type, normalized_term)
);

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  canonical_name text not null,
  normalized_name text not null,
  domain text,
  vertical text check (vertical in ('finance', 'edtech', 'medtech')),
  website_url text,
  careers_url text,
  ats_type text check (ats_type is null or ats_type in ('greenhouse', 'ashby', 'lever')),
  ats_identifier text,
  country text,
  employee_count integer check (employee_count is null or employee_count >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (normalized_name),
  unique (domain)
);

create table if not exists public.company_sources (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  source_type text not null,
  source_url text not null,
  external_identifier text,
  active boolean not null default true,
  last_checked_at timestamptz,
  last_success_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_type, source_url)
);

create table if not exists public.search_queries (
  id uuid primary key default gen_random_uuid(),
  vertical text not null check (vertical in ('finance', 'edtech', 'medtech')),
  query text not null,
  search_provider text not null default 'exa',
  active boolean not null default true,
  last_run_at timestamptz,
  run_count integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (vertical, query, search_provider)
);

create table if not exists public.source_items (
  id uuid primary key default gen_random_uuid(),
  source_type text not null,
  external_id text,
  source_url text not null,
  normalized_url text not null,
  company_id uuid references public.companies(id) on delete set null,
  title text,
  snippet text,
  extracted_text text,
  r2_object_key text,
  published_at timestamptz,
  discovered_at timestamptz not null default now(),
  content_hash text,
  processing_status text not null default 'candidate',
  rejection_reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_type, external_id),
  unique (normalized_url)
);

create table if not exists public.signals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  source_item_id uuid not null references public.source_items(id) on delete cascade,
  vertical text not null check (vertical in ('finance', 'edtech', 'medtech')),
  signal_type text not null,
  matched_term_id uuid references public.monitoring_terms(id) on delete set null,
  headline text not null,
  evidence_quote text not null,
  observed_fact text not null,
  pain_category text,
  manual_work_present boolean not null default false,
  urgency_present boolean not null default false,
  confidence numeric(4,3) not null check (confidence >= 0 and confidence <= 1),
  published_at timestamptz,
  discovered_at timestamptz not null default now(),
  status text not null default 'candidate' check (status in ('candidate', 'accepted', 'rejected', 'needs_review')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, source_item_id, signal_type)
);

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  stage text not null default 'monitor',
  opportunity_score integer not null default 0 check (opportunity_score between 0 and 100),
  evidence_confidence numeric(4,3) not null default 0 check (evidence_confidence >= 0 and evidence_confidence <= 1),
  icp_score integer not null default 0,
  pain_score integer not null default 0,
  signal_strength_score integer not null default 0,
  urgency_score integer not null default 0,
  solution_fit_score integer not null default 0,
  economic_score integer not null default 0,
  accessibility_score integer not null default 0,
  why_now text not null default '',
  problem_summary text not null default '',
  recommended_solution text not null default '',
  likely_buyer_title text,
  estimated_value numeric(12,2),
  next_action text,
  scoring_detail jsonb not null default '{}'::jsonb,
  last_detected_at timestamptz,
  active boolean not null default true,
  last_scored_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
  ,
  unique (company_id)
);

create unique index if not exists opportunities_one_active_per_company_idx
  on public.opportunities(company_id)
  where active;

create table if not exists public.opportunity_signals (
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  signal_id uuid not null references public.signals(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (opportunity_id, signal_id)
);

create table if not exists public.collector_runs (
  id uuid primary key default gen_random_uuid(),
  workflow_instance_id text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running',
  items_seen integer not null default 0,
  items_new integer not null default 0,
  items_prefiltered integer not null default 0,
  ai_items_processed integer not null default 0,
  signals_created integer not null default 0,
  signals_deduplicated integer not null default 0,
  opportunities_updated integer not null default 0,
  opportunities_created integer not null default 0,
  search_queries_used integer not null default 0,
  search_results_discovered integer not null default 0,
  pages_fetched integer not null default 0,
  page_fetch_failures integer not null default 0,
  openai_calls integer not null default 0,
  companies_created integer not null default 0,
  companies_matched integer not null default 0,
  review_items_created integer not null default 0,
  errors jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb
);

create table if not exists public.entity_review_queue (
  id uuid primary key default gen_random_uuid(),
  source_item_id uuid not null references public.source_items(id) on delete cascade,
  proposed_company_id uuid references public.companies(id) on delete set null,
  proposed_name text not null,
  proposed_domain text,
  similarity_score numeric(4,3),
  reason text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists monitoring_terms_active_vertical_idx on public.monitoring_terms(active, vertical);
create index if not exists companies_domain_idx on public.companies(domain);
create index if not exists company_sources_company_id_idx on public.company_sources(company_id);
create index if not exists search_queries_active_last_run_idx on public.search_queries(active, last_run_at);
create index if not exists source_items_company_id_idx on public.source_items(company_id);
create index if not exists source_items_status_discovered_idx on public.source_items(processing_status, discovered_at desc);
create index if not exists source_items_content_hash_idx on public.source_items(content_hash);
create index if not exists signals_company_id_idx on public.signals(company_id);
create index if not exists signals_status_discovered_idx on public.signals(status, discovered_at desc);
create index if not exists opportunities_company_id_idx on public.opportunities(company_id);
create index if not exists entity_review_status_idx on public.entity_review_queue(status, created_at);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
  end;
$$;

drop trigger if exists monitoring_terms_set_updated_at on public.monitoring_terms;
create trigger monitoring_terms_set_updated_at before update on public.monitoring_terms for each row execute function public.set_updated_at();
drop trigger if exists companies_set_updated_at on public.companies;
create trigger companies_set_updated_at before update on public.companies for each row execute function public.set_updated_at();
drop trigger if exists company_sources_set_updated_at on public.company_sources;
create trigger company_sources_set_updated_at before update on public.company_sources for each row execute function public.set_updated_at();
drop trigger if exists search_queries_set_updated_at on public.search_queries;
create trigger search_queries_set_updated_at before update on public.search_queries for each row execute function public.set_updated_at();
drop trigger if exists source_items_set_updated_at on public.source_items;
create trigger source_items_set_updated_at before update on public.source_items for each row execute function public.set_updated_at();
drop trigger if exists signals_set_updated_at on public.signals;
create trigger signals_set_updated_at before update on public.signals for each row execute function public.set_updated_at();
drop trigger if exists opportunities_set_updated_at on public.opportunities;
create trigger opportunities_set_updated_at before update on public.opportunities for each row execute function public.set_updated_at();

alter table public.monitoring_terms enable row level security;
alter table public.companies enable row level security;
alter table public.company_sources enable row level security;
alter table public.search_queries enable row level security;
alter table public.source_items enable row level security;
alter table public.signals enable row level security;
alter table public.opportunities enable row level security;
alter table public.opportunity_signals enable row level security;
alter table public.collector_runs enable row level security;
alter table public.entity_review_queue enable row level security;

create policy "authenticated read monitoring_terms" on public.monitoring_terms for select to authenticated using (true);
create policy "authenticated update monitoring_terms" on public.monitoring_terms for update to authenticated using (true) with check (true);
create policy "authenticated insert monitoring_terms" on public.monitoring_terms for insert to authenticated with check (true);
create policy "authenticated read companies" on public.companies for select to authenticated using (true);
create policy "authenticated read company_sources" on public.company_sources for select to authenticated using (true);
create policy "authenticated read search_queries" on public.search_queries for select to authenticated using (true);
create policy "authenticated read source_items" on public.source_items for select to authenticated using (true);
create policy "authenticated read signals" on public.signals for select to authenticated using (true);
create policy "authenticated update signals" on public.signals for update to authenticated using (true) with check (true);
create policy "authenticated read opportunities" on public.opportunities for select to authenticated using (true);
create policy "authenticated read opportunity_signals" on public.opportunity_signals for select to authenticated using (true);
create policy "authenticated read collector_runs" on public.collector_runs for select to authenticated using (true);
create policy "authenticated read entity_review_queue" on public.entity_review_queue for select to authenticated using (true);
create policy "authenticated update entity_review_queue" on public.entity_review_queue for update to authenticated using (true) with check (true);

create or replace function public.record_search_query_run(query_text text, query_vertical text, query_provider text default 'exa')
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.search_queries
  set
    last_run_at = now(),
    run_count = run_count + 1,
    updated_at = now()
  where vertical = query_vertical
    and query = query_text
    and search_provider = query_provider;

  if found then
    return;
  end if;

  insert into public.search_queries (vertical, query, search_provider, active, last_run_at, run_count)
  values (query_vertical, query_text, query_provider, true, now(), 1);
exception
  when unique_violation then
  update public.search_queries
  set
    last_run_at = now(),
    run_count = run_count + 1,
    updated_at = now(),
    search_provider = query_provider
  where vertical = query_vertical
    and query = query_text;
end;
$$;

revoke all on function public.record_search_query_run(text, text, text) from public;
grant execute on function public.record_search_query_run(text, text, text) to service_role;
