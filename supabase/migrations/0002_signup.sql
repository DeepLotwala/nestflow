create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_team uuid;
  v_role user_role := 'admin';
  v_name text := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1));
begin
  if new.raw_app_meta_data ? 'team_id' then
    -- invited agent: set server-side only
    v_team := (new.raw_app_meta_data->>'team_id')::uuid;
    v_role := coalesce((new.raw_app_meta_data->>'role')::user_role, 'agent');
  else
    insert into teams (name)
    values (coalesce(nullif(trim(new.raw_user_meta_data->>'team_name'), ''), 'My team'))
    returning id into v_team;
    insert into pipeline_stages (team_id, name, position) values
      (v_team,'New',1),(v_team,'Contacted',2),(v_team,'Showing',3),(v_team,'Offer',4),
      (v_team,'Under Contract',5),(v_team,'Closed',6),(v_team,'Lost',7);
  end if;
  insert into profiles (id, team_id, role, full_name) values (new.id, v_team, v_role, v_name);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();