create schema private;
create table private.guest_secret (hash text primary key);
-- Insert sha256(KEEPUP_GUEST_SECRET) here by hand: insert into private.guest_secret values ('<hex>');

create table private.guest_usage (
  visitor text not null,
  day date not null,
  used integer not null default 0,
  primary key (visitor, day)
);

-- Counts one generation for a visitor without an account. Only the app's server holds the secret.
create function public.take_guest_generation(secret text, visitor text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  -- One screen and five follow-ups.
  per_guest constant integer := 6;
  all_guests constant integer := 150;
  today date := (now() at time zone 'utc')::date;
  mine integer;
  total integer;
begin
  if not exists (select 1 from private.guest_secret g where g.hash = encode(sha256(convert_to(secret, 'UTF8')), 'hex')) then
    return 'refused';
  end if;
  perform pg_advisory_xact_lock(hashtext('keepup:guest'));
  select coalesce(sum(u.used), 0) into total from private.guest_usage u where u.day = today;
  select coalesce(sum(u.used), 0) into mine from private.guest_usage u where u.day = today and u.visitor = take_guest_generation.visitor;
  if mine >= per_guest then return 'guest_limit'; end if;
  if total >= all_guests then return 'guests_full'; end if;
  insert into private.guest_usage as u (visitor, day, used) values (take_guest_generation.visitor, today, 1)
    on conflict on constraint guest_usage_pkey do update set used = u.used + 1;
  return 'ok';
end $$;
revoke execute on function public.take_guest_generation(text, text) from public, authenticated;
grant execute on function public.take_guest_generation(text, text) to anon;
