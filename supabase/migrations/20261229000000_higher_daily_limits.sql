create or replace function public.take_guest_generation(secret text, visitor text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  per_guest constant integer := 20;
  all_guests constant integer := 400;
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
create or replace function public.take_generation() returns text
language plpgsql security definer set search_path = '' as $$
declare
  per_user constant integer := 100;
  everyone constant integer := 800;
  today date := (now() at time zone 'utc')::date;
  mine integer;
  total integer;
begin
  if auth.uid() is null then return 'signed_out'; end if;
  perform pg_advisory_xact_lock(hashtext('keepup:generation'));
  select coalesce(sum(used), 0) into total from public.generation_usage where day = today;
  select coalesce(sum(used), 0) into mine from public.generation_usage where day = today and user_id = auth.uid();
  if mine >= per_user then return 'user_limit'; end if;
  if total >= everyone then return 'site_limit'; end if;
  insert into public.generation_usage (user_id, day, used) values (auth.uid(), today, 1)
    on conflict (user_id, day) do update set used = public.generation_usage.used + 1;
  return 'ok';
end $$;
