alter table teams add column slug text;

update teams
set slug = coalesce(nullif(trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')), ''), 'team')
           || '-' || substr(replace(id::text, '-', ''), 1, 6)
where slug is null;

alter table teams alter column slug set not null;
alter table teams add constraint teams_slug_key unique (slug);

create or replace function public.set_team_slug()
returns trigger language plpgsql as $$
begin
  if new.slug is null or new.slug = '' then
    new.slug := coalesce(nullif(trim(both '-' from regexp_replace(lower(new.name), '[^a-z0-9]+', '-', 'g')), ''), 'team')
                || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
  end if;
  return new;
end $$;

create trigger teams_set_slug before insert on teams
  for each row execute function public.set_team_slug();