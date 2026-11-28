grant usage on schema public to authenticated;

grant select                         on public.teams, public.audit_log                to authenticated;
grant select, update                 on public.profiles                               to authenticated;
grant select, insert                 on public.activities                             to authenticated;
grant select, insert, update, delete on public.pipeline_stages, public.leads,
                                        public.tasks, public.listings,
                                        public.lead_listings                          to authenticated;

grant all on all tables in schema public to service_role;