alter table profiles
  add column accepts_leads boolean not null default true,
  add column last_assigned_at timestamptz;

create or replace function public.assign_lead_round_robin(p_lead_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_team uuid; v_assigned uuid; v_agent uuid;
begin
  select team_id, assigned_to into v_team, v_assigned from leads where id = p_lead_id for update;
  if v_team is null or v_assigned is not null then return v_assigned; end if;

  -- agents first, least recently assigned first; skip rows another transaction holds
  select id into v_agent from profiles
   where team_id = v_team and role = 'agent' and accepts_leads
   order by last_assigned_at nulls first, created_at
   limit 1 for update skip locked;

  -- no agent available: fall back to an admin
  if v_agent is null then
    select id into v_agent from profiles
     where team_id = v_team and role = 'admin' and accepts_leads
     order by last_assigned_at nulls first, created_at
     limit 1 for update skip locked;
  end if;
  if v_agent is null then return null; end if;

  update profiles set last_assigned_at = now() where id = v_agent;
  update leads set assigned_to = v_agent where id = p_lead_id;
  insert into tasks (team_id, lead_id, assigned_to, title, due_at)
    values (v_team, p_lead_id, v_agent, 'Contact new lead', now() + interval '5 minutes');
  insert into activities (lead_id, type, body) values (p_lead_id, 'system', 'Lead auto-assigned');
  return v_agent;
end $$;

revoke all on function public.assign_lead_round_robin(uuid) from public, anon, authenticated;
grant execute on function public.assign_lead_round_robin(uuid) to service_role;