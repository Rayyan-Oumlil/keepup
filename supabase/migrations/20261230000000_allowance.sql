-- A failed drawing is given back, and the app can say how many are left today.
create function private.per_guest() returns integer language sql immutable as $$ select 20 $$;
create function private.per_user() returns integer language sql immutable as $$ select 100 $$;

create function private.is_server(secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.guest_secret g where g.hash = encode(sha256(convert_to(secret, 'UTF8')), 'hex'))
$$;

create or replace function public.take_guest_generation(secret text, visitor text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  all_guests constant integer := 400;
  today date := (now() at time zone 'utc')::date;
  mine integer;
  total integer;
begin
  if not private.is_server(secret) then return 'refused'; end if;
  perform pg_advisory_xact_lock(hashtext('keepup:guest'));
  select coalesce(sum(u.used), 0) into total from private.guest_usage u where u.day = today;
  select coalesce(sum(u.used), 0) into mine from private.guest_usage u where u.day = today and u.visitor = take_guest_generation.visitor;
  if mine >= private.per_guest() then return 'guest_limit'; end if;
  if total >= all_guests then return 'guests_full'; end if;
  insert into private.guest_usage as u (visitor, day, used) values (take_guest_generation.visitor, today, 1)
    on conflict on constraint guest_usage_pkey do update set used = u.used + 1;
  return 'ok';
end $$;

create or replace function public.take_generation() returns text
language plpgsql security definer set search_path = '' as $$
declare
  everyone constant integer := 800;
  today date := (now() at time zone 'utc')::date;
  mine integer;
  total integer;
begin
  if auth.uid() is null then return 'signed_out'; end if;
  perform pg_advisory_xact_lock(hashtext('keepup:generation'));
  select coalesce(sum(used), 0) into total from public.generation_usage where day = today;
  select coalesce(sum(used), 0) into mine from public.generation_usage where day = today and user_id = auth.uid();
  if mine >= private.per_user() then return 'user_limit'; end if;
  if total >= everyone then return 'site_limit'; end if;
  insert into public.generation_usage (user_id, day, used) values (auth.uid(), today, 1)
    on conflict (user_id, day) do update set used = public.generation_usage.used + 1;
  return 'ok';
end $$;

-- Both need the server's secret: a visitor who could call them would never run out.
create function public.give_back_generation(secret text, visitor text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'utc')::date;
begin
  if not private.is_server(secret) then raise exception 'refused'; end if;
  if auth.uid() is not null then
    update public.generation_usage g set used = g.used - 1 where g.user_id = auth.uid() and g.day = today and g.used > 0;
  else
    update private.guest_usage u set used = u.used - 1 where u.visitor = give_back_generation.visitor and u.day = today and u.used > 0;
  end if;
end $$;

create function public.generations_left(secret text, visitor text) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'utc')::date;
begin
  if not private.is_server(secret) then raise exception 'refused'; end if;
  if auth.uid() is not null then
    return greatest(0, private.per_user() - coalesce((select sum(g.used) from public.generation_usage g where g.user_id = auth.uid() and g.day = today), 0));
  end if;
  return greatest(0, private.per_guest() - coalesce((select sum(u.used) from private.guest_usage u where u.visitor = generations_left.visitor and u.day = today), 0));
end $$;

revoke all on function public.give_back_generation(text, text), public.generations_left(text, text) from public;
grant execute on function public.give_back_generation(text, text), public.generations_left(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
