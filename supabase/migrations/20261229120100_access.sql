-- Who can read and write what. Everything is denied unless it is granted here.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

alter table public.profiles enable row level security;
alter table public.internships enable row level security;
alter table public.checks enable row level security;
alter table public.post_reports enable row level security;
alter table public.identifier_reports enable row level security;
alter table public.bot_flags enable row level security;
alter table private.allowed_email_domains enable row level security;
alter table private.check_usage enable row level security;

-- The server, using the secret key.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant execute on function public.apply_check, public.match_identifiers, public.use_check, public.set_allowed_email_domains to service_role;

-- Profiles: signed-in students can see who posted something, and edit their own details.
grant select on public.profiles to authenticated;
grant update (name, branch, year) on public.profiles to authenticated;
create policy "Signed-in students read profiles" on public.profiles for select to authenticated using (true);
create policy "Students edit their own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Posts: students write the content only. No grant covers status, checks, report counts or is_demo,
-- so a post cannot be published without going through the server's check.
grant select on public.internships to authenticated;
grant insert (poster_id, company, role, description, field, mode, location, stipend, is_paid, deadline, contact, application_link, charges_fee, fee_amount, fee_reason)
  on public.internships to authenticated;
grant update (company, role, description, field, mode, location, stipend, is_paid, deadline, contact, application_link, charges_fee, fee_amount, fee_reason)
  on public.internships to authenticated;
create policy "Students read live posts and their own" on public.internships for select to authenticated
  using (status = 'live' or poster_id = (select auth.uid()));
create policy "Students add their own drafts" on public.internships for insert to authenticated
  with check (poster_id = (select auth.uid()) and status = 'draft');
create policy "Students edit their own posts" on public.internships for update to authenticated
  using (poster_id = (select auth.uid())) with check (poster_id = (select auth.uid()) and status <> 'live');

-- Checks: your own, plus the current check of any live post. Written by the server only.
grant select on public.checks to authenticated;
create policy "Students read their own checks and live results" on public.checks for select to authenticated
  using (user_id = (select auth.uid()) or exists (select 1 from public.internships p where p.last_check_id = checks.id and p.status = 'live'));

-- Post reports: others never see who reported.
grant select on public.post_reports to authenticated;
grant insert (internship_id, reporter_id, type, reason, stage, amount, upi_id) on public.post_reports to authenticated;
grant update (type, reason, stage, amount, upi_id) on public.post_reports to authenticated;
create policy "Students read their own reports" on public.post_reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy "Students report posts" on public.post_reports for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "Students can change a report to a money request" on public.post_reports for update to authenticated
  using (reporter_id = (select auth.uid())) with check (reporter_id = (select auth.uid()) and type = 'asked_for_money');

-- Identifier reports: students see their own. Counts come from the server.
grant select on public.identifier_reports to authenticated;
grant insert (type, value, reporter_id, scam_type) on public.identifier_reports to authenticated;
create policy "Students read their own identifier reports" on public.identifier_reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy "Students report identifiers" on public.identifier_reports for insert to authenticated with check (reporter_id = (select auth.uid()));

-- bot_flags has no policy or grant for students.
