-- M7-2: Append-only audit log triggers on leads, tasks, listings, and profiles.
-- Records only metadata and changed column names (never PII values).

alter table public.audit_log
  add column if not exists changed_fields text[];

create index if not exists audit_log_team_created_idx
  on public.audit_log (team_id, created_at desc);

create or replace function public.record_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb;
  v_old jsonb;
  v_team_id uuid;
  v_record_id uuid;
  v_user_id uuid;
  v_action text := lower(tg_op);
  v_changed_fields text[];
begin
  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
  else
    v_row := to_jsonb(new);
  end if;

  v_team_id := (v_row ->> 'team_id')::uuid;
  v_record_id := (v_row ->> 'id')::uuid;

  if v_team_id is null then
    return coalesce(new, old);
  end if;

  -- Skip logging if the parent team no longer exists (e.g. cascade delete).
  if tg_op = 'DELETE' and not exists (select 1 from public.teams where id = v_team_id) then
    return old;
  end if;

  -- Record auth.uid() only when it corresponds to an existing profile.
  select id into v_user_id
  from public.profiles
  where id = auth.uid();

  if tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    select array_agg(k order by k)
    into v_changed_fields
    from jsonb_object_keys(v_row) as k
    where (v_row -> k) is distinct from (v_old -> k)
      and k <> 'updated_at';

    if v_changed_fields is null or array_length(v_changed_fields, 1) is null then
      return new;
    end if;
  end if;

  insert into public.audit_log (team_id, user_id, table_name, record_id, action, changed_fields)
  values (v_team_id, v_user_id, tg_table_name, v_record_id, v_action, v_changed_fields);

  return coalesce(new, old);
end;
$$;

drop trigger if exists audit_leads_changes on public.leads;
create trigger audit_leads_changes
  after insert or update or delete on public.leads
  for each row execute function public.record_audit_log();

drop trigger if exists audit_tasks_changes on public.tasks;
create trigger audit_tasks_changes
  after insert or update or delete on public.tasks
  for each row execute function public.record_audit_log();

drop trigger if exists audit_listings_changes on public.listings;
create trigger audit_listings_changes
  after insert or update or delete on public.listings
  for each row execute function public.record_audit_log();

drop trigger if exists audit_profiles_changes on public.profiles;
create trigger audit_profiles_changes
  after insert or update or delete on public.profiles
  for each row execute function public.record_audit_log();

-- Ensure audit_log remains strictly append-only for normal users.
revoke insert, update, delete on public.audit_log from public, anon, authenticated;
grant select on public.audit_log to authenticated;
