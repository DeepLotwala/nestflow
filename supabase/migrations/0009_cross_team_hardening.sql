-- Cross-team reference hardening:
-- Ensure insert and update RLS policies verify that referenced records belong to the same team.

-- 1. leads: stage_id and assigned_to must belong to the lead's team_id
drop policy if exists leads_insert on public.leads;
create policy leads_insert on public.leads
  for insert
  with check (
    team_id = public.current_team_id()
    and (public.is_team_admin() or assigned_to = auth.uid())
    and (
      stage_id is null
      or exists (
        select 1
        from public.pipeline_stages s
        where s.id = stage_id
          and s.team_id = team_id
      )
    )
    and (
      assigned_to is null
      or exists (
        select 1
        from public.profiles p
        where p.id = assigned_to
          and p.team_id = team_id
      )
    )
  );

drop policy if exists leads_update on public.leads;
create policy leads_update on public.leads
  for update
  using (
    team_id = public.current_team_id()
    and (public.is_team_admin() or assigned_to = auth.uid())
  )
  with check (
    team_id = public.current_team_id()
    and (public.is_team_admin() or assigned_to = auth.uid())
    and (
      stage_id is null
      or exists (
        select 1
        from public.pipeline_stages s
        where s.id = stage_id
          and s.team_id = team_id
      )
    )
    and (
      assigned_to is null
      or exists (
        select 1
        from public.profiles p
        where p.id = assigned_to
          and p.team_id = team_id
      )
    )
  );

-- 2. tasks: lead_id and assigned_to must belong to the task's team_id
drop policy if exists tasks_write on public.tasks;
create policy tasks_write on public.tasks
  for all
  using (
    team_id = public.current_team_id()
    and (public.is_team_admin() or assigned_to = auth.uid())
  )
  with check (
    team_id = public.current_team_id()
    and (public.is_team_admin() or assigned_to = auth.uid())
    and (
      lead_id is null
      or exists (
        select 1
        from public.leads l
        where l.id = lead_id
          and l.team_id = team_id
      )
    )
    and (
      assigned_to is null
      or exists (
        select 1
        from public.profiles p
        where p.id = assigned_to
          and p.team_id = team_id
      )
    )
  );

-- 3. lead_listings: both lead_id and listing_id must belong to the caller's team and share team_id
drop policy if exists lead_listings_all on public.lead_listings;
create policy lead_listings_all on public.lead_listings
  for all
  using (
    exists (
      select 1
      from public.leads l
      join public.listings li on li.team_id = l.team_id
      where l.id = lead_listings.lead_id
        and li.id = lead_listings.listing_id
        and l.team_id = public.current_team_id()
    )
  )
  with check (
    exists (
      select 1
      from public.leads l
      join public.listings li on li.team_id = l.team_id
      where l.id = lead_listings.lead_id
        and li.id = lead_listings.listing_id
        and l.team_id = public.current_team_id()
    )
  );

-- 4. activities: lead_id must belong to the caller's team
drop policy if exists activities_insert on public.activities;
create policy activities_insert on public.activities
  for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.leads l
      where l.id = activities.lead_id
        and l.team_id = public.current_team_id()
    )
  );
