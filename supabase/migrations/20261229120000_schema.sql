-- Tables, limits and triggers. Access rules are in the next migration.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.post_status as enum ('draft', 'live', 'needs_info', 'blocked', 'hidden');
create type public.work_mode as enum ('remote', 'onsite', 'hybrid');
create type public.charges_fee as enum ('no', 'yes', 'not_sure');
create type public.check_result as enum ('SCAM', 'CANT_SAY', 'MIGHT_BE_SCAM', 'GOOD_TO_GO');
create type public.identifier_type as enum ('upi', 'phone', 'url');
create type public.report_type as enum ('asked_for_money', 'fake_company', 'wrong_details', 'asked_for_otp', 'other');
create type public.payment_stage as enum ('before_interview', 'after_interview', 'after_offer', 'after_joining');
create type public.scam_type as enum ('fake_internship', 'payment_request', 'otp_or_bank_details', 'phishing_link', 'other');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  branch text not null default '' check (char_length(branch) <= 80),
  year smallint check (year between 1 and 5),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.checks (
  id uuid primary key default gen_random_uuid(),
  internship_id uuid,
  user_id uuid not null references public.profiles (id) on delete cascade,
  result public.check_result not null,
  risk_score smallint check (risk_score between 0 and 100),
  -- For scam checker results this holds rule ids only, never message text.
  reasons jsonb not null default '[]' check (jsonb_typeof(reasons) = 'array'),
  missing jsonb not null default '[]' check (jsonb_typeof(missing) = 'array'),
  model_version text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.internships (
  id uuid primary key default gen_random_uuid(),
  poster_id uuid not null references public.profiles (id) on delete cascade,
  -- Text fields may be empty, so an incomplete post can be saved and finished later.
  company text not null default '' check (char_length(company) <= 120),
  role text not null default '' check (char_length(role) <= 120),
  description text not null default '' check (char_length(description) <= 5000),
  field text not null default '' check (char_length(field) <= 60),
  mode public.work_mode,
  location text not null default '' check (char_length(location) <= 120),
  stipend text not null default '' check (char_length(stipend) <= 80),
  is_paid boolean,
  deadline date,
  contact text not null default '' check (char_length(contact) <= 200),
  application_link text not null default '' check (char_length(application_link) <= 500 and (application_link = '' or application_link ~* '^https?://[^\s]+$')),
  charges_fee public.charges_fee not null,
  fee_amount numeric(10, 2) check (fee_amount > 0),
  fee_reason text check (char_length(fee_reason) <= 200),
  status public.post_status not null default 'draft',
  last_check_id uuid references public.checks (id) on delete set null,
  -- Goes up with every content change, so a check of old text can never publish new text.
  revision integer not null default 1,
  times_hidden smallint not null default 0,
  money_report_count integer not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fee_details_given check (charges_fee <> 'yes' or (fee_amount is not null and char_length(fee_reason) > 0))
);
alter table public.checks add foreign key (internship_id) references public.internships (id) on delete cascade;

create index internships_board on public.internships (created_at desc) where status = 'live';
create index internships_poster on public.internships (poster_id);
create index internships_last_check on public.internships (last_check_id);
create index checks_user on public.checks (user_id, created_at desc);
create index checks_internship on public.checks (internship_id);

create table public.post_reports (
  id uuid primary key default gen_random_uuid(),
  internship_id uuid not null references public.internships (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  type public.report_type not null,
  reason text not null default '' check (char_length(reason) <= 500),
  stage public.payment_stage,
  amount numeric(10, 2) check (amount > 0),
  upi_id text check (upi_id ~ '^[a-z0-9][a-z0-9._-]*@[a-z][a-z0-9]+$' and char_length(upi_id) <= 130),
  -- How often the post had been hidden when this report was made. Only reports from the current round count.
  round smallint not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (internship_id, reporter_id)
);
create index post_reports_reporter on public.post_reports (reporter_id);

create table public.identifier_reports (
  id uuid primary key default gen_random_uuid(),
  type public.identifier_type not null,
  value text not null check (char_length(value) between 3 and 500 and value !~ '\s'),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  scam_type public.scam_type not null default 'other',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (type, value, reporter_id),
  constraint value_is_normalised check (
    case type
      when 'phone' then value ~ '^[6-9][0-9]{9}$'
      when 'upi' then value ~ '^[a-z0-9][a-z0-9._-]*@[a-z][a-z0-9]+$'
      else value !~* '^(https?:|www\.)' and value like '%.%'
    end
  )
);
create index identifier_reports_reporter on public.identifier_reports (reporter_id);

-- Identifiers from posts the bot blocked. Kept apart from student reports and never counted as one.
create table public.bot_flags (
  id uuid primary key default gen_random_uuid(),
  internship_id uuid not null references public.internships (id) on delete cascade,
  type public.identifier_type not null,
  value text not null check (char_length(value) between 3 and 500),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (internship_id, type, value)
);
create index bot_flags_value on public.bot_flags (type, value);

create table private.allowed_email_domains (domain text primary key check (domain = lower(domain) and domain !~ '[@\s]'));
create table private.check_usage (user_id uuid not null references public.profiles (id) on delete cascade, used_at timestamptz not null default now());
create index check_usage_user on private.check_usage (user_id, used_at);

-- ---------------------------------------------------------------- Accounts

-- The website checks the domain too, but the sign-up endpoint can be called directly.
-- An empty list means nobody can sign up. Demo accounts carry a flag only the server can set.
create function private.check_email_domain() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.email is not distinct from old.email then return null; end if;
  if exists (
    select 1 from auth.users u where u.id = new.id
      and coalesce(u.raw_app_meta_data ->> 'is_demo', '') <> 'true'
      and not exists (select 1 from private.allowed_email_domains d where d.domain = lower(split_part(u.email, '@', 2)))
  ) then
    raise exception 'email_domain_not_allowed' using errcode = 'P0001';
  end if;
  return null;
end $$;

-- Supabase sets the demo flag just after adding the row, so this waits for the end of the transaction.
create constraint trigger check_email_domain after insert or update of email on auth.users
deferrable initially deferred for each row execute function private.check_email_domain();

create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  given_year text := new.raw_user_meta_data ->> 'year';
begin
  insert into public.profiles (id, name, branch, year, is_demo) values (
    new.id,
    coalesce(nullif(left(btrim(new.raw_user_meta_data ->> 'name'), 80), ''), 'Student'),
    coalesce(left(btrim(new.raw_user_meta_data ->> 'branch'), 80), ''),
    case when given_year ~ '^[1-5]$' then given_year::smallint end,
    coalesce(new.raw_app_meta_data ->> 'is_demo', '') = 'true'
  );
  return new;
end $$;

create trigger create_profile after insert on auth.users
for each row execute function private.create_profile();

create function private.sync_demo_flag() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set is_demo = coalesce(new.raw_app_meta_data ->> 'is_demo', '') = 'true' where id = new.id;
  return null;
end $$;

create trigger sync_demo_flag after update of raw_app_meta_data on auth.users
for each row execute function private.sync_demo_flag();

-- ---------------------------------------------------------------- Posts

create function private.on_post_edit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.company, new.role, new.description, new.field, new.mode, new.location, new.stipend, new.is_paid, new.deadline,
      new.contact, new.application_link, new.charges_fee, new.fee_amount, new.fee_reason)
     is distinct from
     (old.company, old.role, old.description, old.field, old.mode, old.location, old.stipend, old.is_paid, old.deadline,
      old.contact, old.application_link, old.charges_fee, old.fee_amount, old.fee_reason) then
    new.revision := old.revision + 1;
    new.updated_at := now();
    -- Changed text has not been checked, so it leaves the board until it is.
    if old.status = 'live' then new.status := 'draft'; end if;
  end if;
  return new;
end $$;

create trigger on_post_edit before update on public.internships
for each row execute function private.on_post_edit();

-- ---------------------------------------------------------------- Reports

create function private.before_report() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  post public.internships;
begin
  -- The lock makes simultaneous reports wait for each other, so none is missed.
  select * into post from public.internships where id = new.internship_id for update;
  if post.poster_id = new.reporter_id then raise exception 'cannot_report_own_post'; end if;
  if tg_op = 'INSERT' then
    if post.status <> 'live' then raise exception 'post_not_live'; end if;
    new.round := post.times_hidden;
  end if;
  return new;
end $$;

create trigger before_report before insert or update on public.post_reports
for each row execute function private.before_report();

create function private.after_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.upi_id is not null then
    insert into public.identifier_reports (type, value, reporter_id, scam_type, is_demo)
    values ('upi', new.upi_id, new.reporter_id, 'payment_request', new.is_demo)
    on conflict (type, value, reporter_id) do nothing;
  end if;

  update public.internships set
    money_report_count = (select count(*) from public.post_reports where internship_id = new.internship_id and type = 'asked_for_money')
  where id = new.internship_id;

  update public.internships p set status = 'hidden', times_hidden = p.times_hidden + 1
  where p.id = new.internship_id and p.status = 'live'
    and (select count(*) from public.post_reports r where r.internship_id = p.id and r.round = p.times_hidden) >= 3;
  return null;
end $$;

create trigger after_report after insert or update on public.post_reports
for each row execute function private.after_report();

-- ---------------------------------------------------------------- Functions for the server only

-- Saves a check and moves the post to the matching status in one step.
create function public.apply_check(
  p_internship_id uuid, p_revision integer, p_result public.check_result, p_risk_score smallint,
  p_reasons jsonb, p_missing jsonb, p_model_version text, p_identifiers jsonb
) returns public.post_status
language plpgsql security definer set search_path = '' as $$
declare
  post public.internships;
  new_check uuid;
  new_status public.post_status;
begin
  select * into post from public.internships where id = p_internship_id for update;
  if not found then raise exception 'post_not_found'; end if;
  if post.revision <> p_revision then raise exception 'post_changed_during_check'; end if;

  insert into public.checks (internship_id, user_id, result, risk_score, reasons, missing, model_version, is_demo)
  values (post.id, post.poster_id, p_result, p_risk_score, p_reasons, p_missing, p_model_version, post.is_demo)
  returning id into new_check;

  new_status := case
    when post.times_hidden >= 2 then 'hidden'
    when p_result = 'SCAM' then 'blocked'
    when p_result = 'GOOD_TO_GO' then 'live'
    when post.status = 'hidden' then 'hidden'
    else 'needs_info'
  end;
  update public.internships set status = new_status, last_check_id = new_check where id = post.id;

  if p_result = 'SCAM' then
    insert into public.bot_flags (internship_id, type, value, is_demo)
    select post.id, (item ->> 'type')::public.identifier_type, item ->> 'value', post.is_demo
    from jsonb_array_elements(p_identifiers) item
    on conflict do nothing;
  end if;
  return new_status;
end $$;

-- How many different students reported each identifier, and whether the bot saw it in another blocked post.
create function public.match_identifiers(p_identifiers jsonb, p_exclude_internship uuid default null)
returns table (type public.identifier_type, value text, students integer, in_blocked_post boolean)
language sql stable security definer set search_path = '' as $$
  select i.type, i.value,
    (select count(*)::integer from public.identifier_reports r where r.type = i.type and r.value = i.value),
    exists (select 1 from public.bot_flags f where f.type = i.type and f.value = i.value and f.internship_id is distinct from p_exclude_internship)
  from (
    select distinct (item ->> 'type')::public.identifier_type as type, item ->> 'value' as value
    from jsonb_array_elements(p_identifiers) item
  ) i;
$$;

-- Uses one of the 20 checks allowed per hour. Returns false when none are left.
create function public.use_check(p_user_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  delete from private.check_usage where user_id = p_user_id and used_at < now() - interval '1 hour';
  if (select count(*) from private.check_usage where user_id = p_user_id) >= 20 then return false; end if;
  insert into private.check_usage (user_id) values (p_user_id);
  return true;
end $$;

create function public.set_allowed_email_domains(p_domains text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.allowed_email_domains where domain <> all (p_domains);
  insert into private.allowed_email_domains select distinct lower(btrim(d)) from unnest(p_domains) d where btrim(d) <> '' on conflict do nothing;
end $$;
