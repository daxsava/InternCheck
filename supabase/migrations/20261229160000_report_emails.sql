-- Students can report a sender's email address too. Many fake offers contain no link, number or UPI ID.
alter type public.identifier_type add value if not exists 'email';

-- Compared as text because a new enum value cannot be used in the transaction that adds it.
alter table public.identifier_reports drop constraint value_is_normalised;
alter table public.identifier_reports add constraint value_is_normalised check (
  case type::text
    when 'phone' then value ~ '^[6-9][0-9]{9}$'
    when 'upi' then value ~ '^[a-z0-9][a-z0-9._-]*@[a-z][a-z0-9]+$'
    when 'email' then value ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}$'
    else value !~* '^(https?:|www\.)' and value like '%.%'
  end
);
