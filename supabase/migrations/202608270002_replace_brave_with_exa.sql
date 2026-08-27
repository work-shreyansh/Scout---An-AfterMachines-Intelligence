alter table public.collector_runs add column if not exists search_queries_used integer not null default 0;

do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'collector_runs' and column_name = 'brave_queries_used') then
    execute 'update public.collector_runs set search_queries_used = greatest(search_queries_used, brave_queries_used)';
  end if;
end;
$$;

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
