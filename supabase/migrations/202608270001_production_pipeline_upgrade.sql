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

do $$
begin
  if to_regclass('public.monitor_terms') is not null then
    execute $copy_terms$
      insert into public.monitoring_terms (vertical, term_type, term, weight, active)
      select vertical, term_type, term, coalesce(weight, 1), coalesce(active, true)
      from public.monitor_terms
      on conflict do nothing
    $copy_terms$;
  end if;
end;
$$;

alter table public.companies add column if not exists canonical_name text;
alter table public.companies add column if not exists normalized_name text;
alter table public.companies add column if not exists website_url text;
alter table public.companies add column if not exists ats_identifier text;
alter table public.companies add column if not exists metadata jsonb not null default '{}'::jsonb;
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'companies' and column_name = 'name') then
    execute 'alter table public.companies alter column name drop not null';
  end if;
end;
$$;

do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'companies' and column_name = 'name') then
    execute $companies_from_old$
      update public.companies
      set
        canonical_name = coalesce(canonical_name, name),
        normalized_name = coalesce(normalized_name, lower(regexp_replace(regexp_replace(coalesce(name, domain, id::text), '&', 'and', 'g'), '[^a-zA-Z0-9]+', ' ', 'g')))
      where canonical_name is null or normalized_name is null
    $companies_from_old$;
  else
    update public.companies
    set normalized_name = coalesce(normalized_name, lower(regexp_replace(regexp_replace(coalesce(canonical_name, domain, id::text), '&', 'and', 'g'), '[^a-zA-Z0-9]+', ' ', 'g')))
    where normalized_name is null;
  end if;

  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'companies' and column_name = 'ats_key') then
    execute 'update public.companies set ats_identifier = coalesce(ats_identifier, ats_key) where ats_identifier is null';
  end if;
end;
$$;

alter table public.companies alter column canonical_name set not null;
alter table public.companies alter column normalized_name set not null;
create unique index if not exists companies_normalized_name_key on public.companies(normalized_name);
create unique index if not exists companies_domain_key on public.companies(domain) where domain is not null;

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

do $$
begin
  if to_regclass('public.raw_items') is not null then
    execute $copy_raw_items$
      insert into public.source_items (company_id, source_type, source_url, normalized_url, external_id, title, extracted_text, content_hash, published_at, metadata)
      select company_id, source_type, source_url, source_url, external_id, title, content, content_hash, published_at, coalesce(metadata, '{}'::jsonb)
      from public.raw_items
      on conflict do nothing
    $copy_raw_items$;
  end if;
end;
$$;

alter table public.signals add column if not exists source_item_id uuid references public.source_items(id) on delete cascade;
alter table public.signals add column if not exists matched_term_id uuid references public.monitoring_terms(id) on delete set null;
alter table public.signals add column if not exists headline text;
alter table public.signals add column if not exists observed_fact text;
alter table public.signals add column if not exists pain_category text;
alter table public.signals add column if not exists manual_work_present boolean not null default false;
alter table public.signals add column if not exists urgency_present boolean not null default false;
alter table public.signals add column if not exists published_at timestamptz;
alter table public.signals add column if not exists discovered_at timestamptz not null default now();
alter table public.signals add column if not exists status text not null default 'candidate';
alter table public.signals add column if not exists metadata jsonb not null default '{}'::jsonb;
alter table public.signals add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'signals' and column_name = 'raw_item_id') then
    execute $signals_from_old$
      update public.signals s
      set
        source_item_id = coalesce(source_item_id, si.id),
        headline = coalesce(headline, summary, signal_type, 'Signal'),
        observed_fact = coalesce(observed_fact, summary, evidence_quote, 'Operational signal detected'),
        discovered_at = coalesce(discovered_at, observed_at, created_at, now())
      from public.source_items si
      where s.raw_item_id = si.id
    $signals_from_old$;
  end if;
end;
$$;

alter table public.opportunities add column if not exists evidence_confidence numeric(4,3) not null default 0;
alter table public.opportunities alter column evidence_confidence type numeric(4,3)
using case
  when evidence_confidence is null then 0
  when evidence_confidence > 1 then evidence_confidence / 100.0
  else evidence_confidence
end;
alter table public.opportunities add column if not exists icp_score integer not null default 0;
alter table public.opportunities add column if not exists pain_score integer not null default 0;
alter table public.opportunities add column if not exists signal_strength_score integer not null default 0;
alter table public.opportunities add column if not exists urgency_score integer not null default 0;
alter table public.opportunities add column if not exists solution_fit_score integer not null default 0;
alter table public.opportunities add column if not exists economic_score integer not null default 0;
alter table public.opportunities add column if not exists accessibility_score integer not null default 0;
alter table public.opportunities add column if not exists recommended_solution text not null default '';
alter table public.opportunities add column if not exists likely_buyer_title text;
alter table public.opportunities add column if not exists estimated_value numeric(12,2);
alter table public.opportunities add column if not exists next_action text;
alter table public.opportunities add column if not exists active boolean not null default true;
alter table public.opportunities add column if not exists last_scored_at timestamptz not null default now();
alter table public.opportunities add column if not exists scoring_detail jsonb not null default '{}'::jsonb;
alter table public.opportunities add column if not exists last_detected_at timestamptz;
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'opportunities' and column_name = 'solution') then
    execute 'update public.opportunities set recommended_solution = coalesce(nullif(recommended_solution, ''''), solution) where solution is not null';
  end if;
end;
$$;
create unique index if not exists opportunities_one_active_per_company_idx on public.opportunities(company_id) where active;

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

alter table public.collector_runs add column if not exists signals_deduplicated integer not null default 0;
alter table public.collector_runs add column if not exists opportunities_created integer not null default 0;
alter table public.collector_runs add column if not exists search_queries_used integer not null default 0;
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'collector_runs' and column_name = 'brave_queries_used') then
    execute 'update public.collector_runs set search_queries_used = greatest(search_queries_used, brave_queries_used)';
  end if;
end;
$$;
alter table public.collector_runs add column if not exists search_results_discovered integer not null default 0;
alter table public.collector_runs add column if not exists page_fetch_failures integer not null default 0;
alter table public.collector_runs add column if not exists openai_calls integer not null default 0;
alter table public.collector_runs add column if not exists companies_created integer not null default 0;
alter table public.collector_runs add column if not exists companies_matched integer not null default 0;
alter table public.collector_runs add column if not exists review_items_created integer not null default 0;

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

create index if not exists monitoring_terms_active_vertical_idx on public.monitoring_terms(active, vertical);
create index if not exists companies_domain_idx on public.companies(domain);
create index if not exists company_sources_company_id_idx on public.company_sources(company_id);
create index if not exists search_queries_active_last_run_idx on public.search_queries(active, last_run_at);
create index if not exists source_items_company_id_idx on public.source_items(company_id);
create index if not exists source_items_status_discovered_idx on public.source_items(processing_status, discovered_at desc);
create index if not exists source_items_content_hash_idx on public.source_items(content_hash);
create unique index if not exists signals_company_source_type_key on public.signals(company_id, source_item_id, signal_type);
create index if not exists signals_company_id_idx on public.signals(company_id);
create index if not exists signals_status_discovered_idx on public.signals(status, discovered_at desc);
create index if not exists opportunities_company_id_idx on public.opportunities(company_id);
create index if not exists entity_review_status_idx on public.entity_review_queue(status, created_at);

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

do $$
begin
  if to_regclass('public.monitor_terms') is not null then
    execute 'alter table public.monitor_terms enable row level security';
  end if;
  if to_regclass('public.raw_items') is not null then
    execute 'alter table public.raw_items enable row level security';
  end if;
  if to_regclass('public.contacts') is not null then
    execute 'alter table public.contacts enable row level security';
  end if;
  if to_regclass('public.outcomes') is not null then
    execute 'alter table public.outcomes enable row level security';
  end if;
end;
$$;

drop policy if exists "authenticated read monitoring_terms" on public.monitoring_terms;
create policy "authenticated read monitoring_terms" on public.monitoring_terms for select to authenticated using (true);
drop policy if exists "authenticated update monitoring_terms" on public.monitoring_terms;
create policy "authenticated update monitoring_terms" on public.monitoring_terms for update to authenticated using (true) with check (true);
drop policy if exists "authenticated insert monitoring_terms" on public.monitoring_terms;
create policy "authenticated insert monitoring_terms" on public.monitoring_terms for insert to authenticated with check (true);
drop policy if exists "authenticated read companies" on public.companies;
create policy "authenticated read companies" on public.companies for select to authenticated using (true);
drop policy if exists "authenticated read company_sources" on public.company_sources;
create policy "authenticated read company_sources" on public.company_sources for select to authenticated using (true);
drop policy if exists "authenticated read search_queries" on public.search_queries;
create policy "authenticated read search_queries" on public.search_queries for select to authenticated using (true);
drop policy if exists "authenticated read source_items" on public.source_items;
create policy "authenticated read source_items" on public.source_items for select to authenticated using (true);
drop policy if exists "authenticated read signals" on public.signals;
create policy "authenticated read signals" on public.signals for select to authenticated using (true);
drop policy if exists "authenticated update signals" on public.signals;
create policy "authenticated update signals" on public.signals for update to authenticated using (true) with check (true);
drop policy if exists "authenticated read opportunities" on public.opportunities;
create policy "authenticated read opportunities" on public.opportunities for select to authenticated using (true);
drop policy if exists "authenticated read opportunity_signals" on public.opportunity_signals;
create policy "authenticated read opportunity_signals" on public.opportunity_signals for select to authenticated using (true);
drop policy if exists "authenticated read collector_runs" on public.collector_runs;
create policy "authenticated read collector_runs" on public.collector_runs for select to authenticated using (true);
drop policy if exists "authenticated read entity_review_queue" on public.entity_review_queue;
create policy "authenticated read entity_review_queue" on public.entity_review_queue for select to authenticated using (true);
drop policy if exists "authenticated update entity_review_queue" on public.entity_review_queue;
create policy "authenticated update entity_review_queue" on public.entity_review_queue for update to authenticated using (true) with check (true);

alter table public.search_queries add column if not exists search_provider text not null default 'exa';
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'search_queries' and column_name = 'query_type') then
    execute 'update public.search_queries set search_provider = coalesce(nullif(search_provider, ''''), query_type, ''exa'')';
    execute 'alter table public.search_queries alter column query_type drop not null';
  end if;
end;
$$;
create unique index if not exists search_queries_provider_query_key on public.search_queries(vertical, query, search_provider);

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
