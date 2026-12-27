-- Keep RLS as the row-level boundary and grant authenticated users table access.
-- Without table grants, valid RLS policies still fail with PostgreSQL 42501.
grant usage on schema public to authenticated;
grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.applications to authenticated;
grant select, insert, update, delete on table public.interviews to authenticated;
