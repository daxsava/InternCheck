-- A post hidden by student reports stays hidden until its text changes, whatever a recheck of the same text says.
alter table public.internships add column hidden_revision integer;
comment on column public.internships.hidden_revision is 'The revision that students reported when the post was last hidden.';

-- Reporting a post that no longer exists now gives the same answer as one that is off the board.
create or replace function private.before_report() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  post public.internships;
begin
  -- The lock makes simultaneous reports wait for each other, so none is missed.
  select * into post from public.internships where id = new.internship_id for update;
  if not found then raise exception 'post_not_live'; end if;
  if post.poster_id = new.reporter_id then raise exception 'cannot_report_own_post'; end if;
  if tg_op = 'INSERT' then
    if post.status <> 'live' then raise exception 'post_not_live'; end if;
    new.round := post.times_hidden;
  end if;
  return new;
end $$;

create or replace function private.after_report() returns trigger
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

  update public.internships p set status = 'hidden', times_hidden = p.times_hidden + 1, hidden_revision = p.revision
  where p.id = new.internship_id and p.status = 'live'
    and (select count(*) from public.post_reports r where r.internship_id = p.id and r.round = p.times_hidden) >= 3;
  return null;
end $$;

create or replace function public.apply_check(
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
    when post.status = 'hidden' and post.revision = post.hidden_revision then 'hidden'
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
