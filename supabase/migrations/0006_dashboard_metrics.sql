-- Dashboard metrics RPCs using security invoker so Row-Level Security applies.
-- Agents see only their own leads; admins see all leads in their team.

create or replace function public.dashboard_summary(p_since timestamptz default null)
returns table (
  total_leads bigint,
  contacted_leads bigint,
  avg_first_response_seconds double precision
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    count(*)::bigint as total_leads,
    count(first_contacted_at)::bigint as contacted_leads,
    avg(extract(epoch from (first_contacted_at - created_at)))
      filter (where first_contacted_at is not null and first_contacted_at >= created_at)
      as avg_first_response_seconds
  from public.leads
  where p_since is null or created_at >= p_since;
$$;

create or replace function public.dashboard_leads_by_source(p_since timestamptz default null)
returns table (
  source text,
  lead_count bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    l.source,
    count(*)::bigint as lead_count
  from public.leads l
  where p_since is null or l.created_at >= p_since
  group by l.source
  order by lead_count desc, l.source asc;
$$;

create or replace function public.dashboard_stage_counts(p_since timestamptz default null)
returns table (
  stage_id uuid,
  stage_name text,
  stage_position int,
  lead_count bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    s.id as stage_id,
    s.name as stage_name,
    s.position as stage_position,
    count(l.id)::bigint as lead_count
  from public.pipeline_stages s
  left join public.leads l
    on l.stage_id = s.id
    and (p_since is null or l.created_at >= p_since)
  group by s.id, s.name, s.position
  order by s.position asc;
$$;

revoke all on function public.dashboard_summary(timestamptz) from public, anon;
grant execute on function public.dashboard_summary(timestamptz) to authenticated;

revoke all on function public.dashboard_leads_by_source(timestamptz) from public, anon;
grant execute on function public.dashboard_leads_by_source(timestamptz) to authenticated;

revoke all on function public.dashboard_stage_counts(timestamptz) from public, anon;
grant execute on function public.dashboard_stage_counts(timestamptz) to authenticated;
