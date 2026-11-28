-- NestFlow initial schema. Synthetic data only.
create extension if not exists "pgcrypto";

create type user_role as enum ('admin', 'agent');
create type lead_type as enum ('buyer', 'seller', 'relocation', 'other');
create type activity_type as enum ('note', 'call', 'email', 'sms', 'showing', 'status_change', 'system');

create table teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  team_id uuid not null references teams(id) on delete cascade,
  role user_role not null default 'agent',
  full_name text not null,
  created_at timestamptz not null default now()
);

create table pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete cascade,
  name text not null,
  position int not null,
  unique (team_id, position)
);

create table leads (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete cascade,
  assigned_to uuid references profiles(id) on delete set null,
  stage_id uuid references pipeline_stages(id) on delete set null,
  type lead_type not null default 'buyer',
  full_name text not null,
  email text,
  phone text,
  source text not null default 'website',
  budget_min numeric(12,2),
  budget_max numeric(12,2),
  timeline text,
  area_of_interest text,
  consent_contact boolean not null default false,
  consent_at timestamptz,
  first_contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (email is not null or phone is not null),
  check (budget_max is null or budget_min is null or budget_max >= budget_min)
);

create table activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  type activity_type not null,
  body text,
  created_at timestamptz not null default now()
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete cascade,
  lead_id uuid references leads(id) on delete cascade,
  assigned_to uuid references profiles(id) on delete set null,
  title text not null,
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table listings (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete cascade,
  address text not null,
  city text,
  price numeric(12,2),
  beds int,
  baths numeric(3,1),
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create table lead_listings (
  lead_id uuid not null references leads(id) on delete cascade,
  listing_id uuid not null references listings(id) on delete cascade,
  primary key (lead_id, listing_id)
);

create table audit_log (
  id bigint generated always as identity primary key,
  team_id uuid not null references teams(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  table_name text not null,
  record_id uuid,
  action text not null,
  created_at timestamptz not null default now()
);

create index on leads (team_id, assigned_to);
create index on leads (team_id, stage_id);
create index on activities (lead_id, created_at desc);
create index on tasks (team_id, assigned_to, due_at);
create index on listings (team_id);

-- Helper functions (security definer avoids RLS recursion on profiles)
create or replace function public.current_team_id()
returns uuid language sql stable security definer set search_path = public as $$
  select team_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_team_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- Row-Level Security
alter table teams enable row level security;
alter table profiles enable row level security;
alter table pipeline_stages enable row level security;
alter table leads enable row level security;
alter table activities enable row level security;
alter table tasks enable row level security;
alter table listings enable row level security;
alter table lead_listings enable row level security;
alter table audit_log enable row level security;

create policy teams_select on teams for select using (id = public.current_team_id());

create policy profiles_select on profiles for select using (team_id = public.current_team_id());
create policy profiles_admin_update on profiles for update
  using (team_id = public.current_team_id() and public.is_team_admin())
  with check (team_id = public.current_team_id() and public.is_team_admin());

create policy stages_select on pipeline_stages for select using (team_id = public.current_team_id());
create policy stages_admin_write on pipeline_stages for all
  using (team_id = public.current_team_id() and public.is_team_admin())
  with check (team_id = public.current_team_id() and public.is_team_admin());

-- Admins see all team leads; agents see only leads assigned to them
create policy leads_select on leads for select using (
  team_id = public.current_team_id() and (public.is_team_admin() or assigned_to = auth.uid())
);
create policy leads_insert on leads for insert with check (
  team_id = public.current_team_id() and (public.is_team_admin() or assigned_to = auth.uid())
);
create policy leads_update on leads for update
  using (team_id = public.current_team_id() and (public.is_team_admin() or assigned_to = auth.uid()))
  with check (team_id = public.current_team_id() and (public.is_team_admin() or assigned_to = auth.uid()));
create policy leads_delete on leads for delete using (
  team_id = public.current_team_id() and public.is_team_admin()
);

-- Activities and lead_listings inherit access through the lead (leads RLS applies in the subquery)
create policy activities_select on activities for select using (
  exists (select 1 from leads l where l.id = activities.lead_id)
);
create policy activities_insert on activities for insert with check (
  user_id = auth.uid() and exists (select 1 from leads l where l.id = activities.lead_id)
);

create policy lead_listings_all on lead_listings for all
  using (exists (select 1 from leads l where l.id = lead_listings.lead_id))
  with check (exists (select 1 from leads l where l.id = lead_listings.lead_id));

create policy tasks_select on tasks for select using (
  team_id = public.current_team_id() and (public.is_team_admin() or assigned_to = auth.uid())
);
create policy tasks_write on tasks for all
  using (team_id = public.current_team_id() and (public.is_team_admin() or assigned_to = auth.uid()))
  with check (team_id = public.current_team_id() and (public.is_team_admin() or assigned_to = auth.uid()));

create policy listings_select on listings for select using (team_id = public.current_team_id());
create policy listings_write on listings for all
  using (team_id = public.current_team_id())
  with check (team_id = public.current_team_id());

create policy audit_admin_select on audit_log for select using (
  team_id = public.current_team_id() and public.is_team_admin()
);

-- NOTE: the public lead-capture form must insert through a server route using the
-- service-role key (with validation and rate limiting), not through anonymous RLS access.
-- NOTE: creating a profile + team on signup is handled in application code or a trigger (backlog M1-4).
