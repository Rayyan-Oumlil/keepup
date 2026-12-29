-- View-only links. A share is a copy of one screen: it never leads back to the project or its owner.
create table private.shares (
  id text primary key,
  -- Proves that whoever changes or removes the link is the one who made it.
  key_hash text not null,
  name text not null check (char_length(name) between 1 and 80),
  spec jsonb not null check (octet_length(spec::text) <= 2000000),
  visitor text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index shares_visitor_day on private.shares (visitor, created_at);

create function public.create_share(secret text, visitor text, share_id text, key_hash text, name text, spec jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  per_visitor constant integer := 20;
  everyone constant integer := 500;
  today timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
begin
  if not private.is_server(secret) then return 'refused'; end if;
  perform pg_advisory_xact_lock(hashtext('keepup:share'));
  if (select count(*) from private.shares s where s.created_at >= today) >= everyone
    or (select count(*) from private.shares s where s.created_at >= today and s.visitor = create_share.visitor) >= per_visitor then
    return 'limit';
  end if;
  insert into private.shares (id, key_hash, name, spec, visitor)
    values (create_share.share_id, create_share.key_hash, create_share.name, create_share.spec, create_share.visitor);
  return 'ok';
end $$;

create function public.update_share(secret text, share_id text, key_hash text, name text, spec jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_server(secret) then raise exception 'refused'; end if;
  update private.shares s set name = update_share.name, spec = update_share.spec, updated_at = now()
    where s.id = update_share.share_id and s.key_hash = update_share.key_hash;
  return found;
end $$;

create function public.remove_share(secret text, share_id text, key_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_server(secret) then raise exception 'refused'; end if;
  delete from private.shares s where s.id = remove_share.share_id and s.key_hash = remove_share.key_hash;
  return found;
end $$;

create function public.read_share(secret text, share_id text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_server(secret) then raise exception 'refused'; end if;
  return (select jsonb_build_object('name', s.name, 'spec', s.spec) from private.shares s where s.id = read_share.share_id);
end $$;

revoke all on function public.create_share(text, text, text, text, text, jsonb), public.update_share(text, text, text, text, jsonb),
  public.remove_share(text, text, text), public.read_share(text, text) from public;
grant execute on function public.create_share(text, text, text, text, text, jsonb), public.update_share(text, text, text, text, jsonb),
  public.remove_share(text, text, text), public.read_share(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
