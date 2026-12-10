-- Restrict applicant URL columns to http:// and https:// schemes.
--
-- Previously `0001_hiring.sql` only checked `length(col) <= 300`, which allowed
-- a direct PostgREST INSERT with the public anon key to bypass client-side
-- `parseLink` validation and store `data:`, `javascript:`, or custom protocol
-- handler URIs. Because the browser is untrusted, the CHECK constraint is the
-- real boundary.
--
-- Every statement below is idempotent and safe to replay on both live data and
-- a fresh project.

-- ------------------------------------------------------------------
-- 1. Clean any legacy rows that violate the new constraint so ALTER
--    TABLE does not abort on live data (null rather than inventing a
--    URL, following the pattern in 0005_desk_admin.sql).
-- ------------------------------------------------------------------
update public.applications
  set github_url = null
where github_url is not null
  and not (length(github_url) <= 300 and github_url ~* '^https?://');

update public.applications
  set linkedin_url = null
where linkedin_url is not null
  and not (length(linkedin_url) <= 300 and linkedin_url ~* '^https?://');

update public.applications
  set portfolio_url = null
where portfolio_url is not null
  and not (length(portfolio_url) <= 300 and portfolio_url ~* '^https?://');

-- ------------------------------------------------------------------
-- 2. Replace length-only CHECK constraints with scheme + length checks
-- ------------------------------------------------------------------
alter table public.applications drop constraint if exists applications_github_url_check;
alter table public.applications
  add constraint applications_github_url_check
  check (github_url is null or (length(github_url) <= 300 and github_url ~* '^https?://'));

alter table public.applications drop constraint if exists applications_linkedin_url_check;
alter table public.applications
  add constraint applications_linkedin_url_check
  check (linkedin_url is null or (length(linkedin_url) <= 300 and linkedin_url ~* '^https?://'));

alter table public.applications drop constraint if exists applications_portfolio_url_check;
alter table public.applications
  add constraint applications_portfolio_url_check
  check (portfolio_url is null or (length(portfolio_url) <= 300 and portfolio_url ~* '^https?://'));
