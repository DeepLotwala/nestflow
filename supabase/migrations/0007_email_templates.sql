-- M7-1: Email templates and lead email opt-out flag.

alter table public.leads
  add column email_opt_out boolean not null default false;

create table public.email_templates (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  name text not null,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.email_templates (team_id);

alter table public.email_templates enable row level security;

create policy email_templates_select on public.email_templates for select
  using (team_id = public.current_team_id());

create policy email_templates_admin_insert on public.email_templates for insert
  with check (team_id = public.current_team_id() and public.is_team_admin());

create policy email_templates_admin_update on public.email_templates for update
  using (team_id = public.current_team_id() and public.is_team_admin())
  with check (team_id = public.current_team_id() and public.is_team_admin());

create policy email_templates_admin_delete on public.email_templates for delete
  using (team_id = public.current_team_id() and public.is_team_admin());

grant select, insert, update, delete on public.email_templates to authenticated;
grant all on public.email_templates to service_role;
