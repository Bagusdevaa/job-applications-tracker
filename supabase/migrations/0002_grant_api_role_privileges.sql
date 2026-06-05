-- 0002_grant_api_role_privileges.sql
-- The 0001 schema was created through a CLI migration, so Supabase's API roles
-- were never granted table privileges. Every access (even via the service_role
-- key, which is correct and RLS-exempt) failed with
-- "permission denied for table ...". RLS is already enabled on all four tables,
-- so these grants only open *table-level* access — row access stays gated by
-- the existing policies, and service_role bypasses RLS as intended.
--
-- anon is intentionally omitted: there is no anonymous data access.

grant select, insert, update, delete
  on all tables in schema public
  to authenticated, service_role;

-- Apply the same to tables future migrations add, so this cannot recur.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
