create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  theme text not null check (char_length(theme) <= 40),
  history jsonb not null check (octet_length(history::text) <= 8000000),
  revision integer not null default 0,
  writer text check (char_length(writer) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_owner_updated on public.projects (user_id, updated_at desc);
alter table public.projects enable row level security;
create policy "owners read" on public.projects for select to authenticated using ((select auth.uid()) = user_id);
create policy "owners add" on public.projects for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "owners change" on public.projects for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owners delete" on public.projects for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.projects from anon;

create table public.generation_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  used integer not null default 0,
  primary key (user_id, day)
);
alter table public.generation_usage enable row level security;
revoke all on public.generation_usage from anon, authenticated;

-- Counts one generation for the caller. The limits live here, out of the client's reach.
create function public.take_generation() returns text
language plpgsql security definer set search_path = '' as $$
declare
  per_user constant integer := 30;
  everyone constant integer := 200;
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
revoke execute on function public.take_generation() from public, anon;
grant execute on function public.take_generation() to authenticated;
