-- What the roles in the cloud need beyond accounts.sql: images also in WebP, uploaded before the role that
-- names them, never missing from it, and removed when nothing uses them any more.

-- Files are now "<account>/<role>/<image>", without extension: they can be of two types.
update storage.buckets set allowed_mime_types = array['image/png', 'image/webp'] where id = 'images';

-- The role may not be there yet: its images go first. A permission lasts one hour, used or not, and during it
-- the file is not taken for a leftover.
alter table public.images drop constraint images_owner_role_id_fkey;
alter table public.images add foreign key (owner) references public.accounts on delete cascade;

create or replace function public.image_stored(p_owner uuid, p_role uuid, p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from storage.objects where bucket_id = 'images' and name = p_owner || '/' || p_role || '/' || p_id)
$$;

create or replace function public.image_allowed(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.images where owner = auth.uid() and created_at > now() - interval '1 hour'
    and p_name = owner || '/' || role_id || '/' || id)
$$;

-- Asks permission to upload an image; false when it is already there and need not be sent. A file cannot be
-- measured while it arrives, so what a false size could gain is bounded: 10 permissions waiting at most, each
-- for one file of 2 MB, for one hour.
drop function public.allow_image(uuid, text, integer);
create function public.allow_image(p_role uuid, p_id text, p_bytes integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  plan public.plans;
begin
  if (p_role is not null and p_id ~ '^[A-Za-z0-9_-]{1,64}$' and p_bytes > 0) is not true then raise exception 'bad_image'; end if;
  perform from public.accounts where user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if public.image_stored(auth.uid(), p_role, p_id) then return false; end if;
  select p.* into plan from public.accounts a join public.plans p on p.id = a.plan_id where a.user_id = auth.uid();
  if p_bytes > plan.max_image_bytes then raise exception 'limit_image_bytes'; end if;

  delete from public.images where owner = auth.uid()
    and ((role_id = p_role and id = p_id) or created_at <= now() - interval '1 hour');
  if (select count(*) from public.images where owner = auth.uid() and not public.image_stored(owner, role_id, id)) >= 10 then
    raise exception 'too_many_images';
  end if;
  if public.used_bytes(auth.uid()) + p_bytes > plan.max_account_bytes then raise exception 'limit_account_bytes'; end if;
  if (select coalesce(sum((metadata ->> 'size')::bigint), 0) from storage.objects where bucket_id = 'images') + p_bytes
    > (select max_file_bytes from public.settings) then
    raise exception 'server_full';
  end if;
  insert into public.images (owner, role_id, id, bytes) values (auth.uid(), p_role, p_id, p_bytes);
  return true;
end $$;

-- A role is never stored naming an image that is not there: another computer would open it without its map.
create function public.check_images() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select from jsonb_path_query(new.content::jsonb, '$.imagenes[*].id') as i
             where not public.image_stored(new.owner, new.id, i #>> '{}')) then
    raise exception 'missing_image';
  end if;
  return new;
end $$;
create trigger check_images before insert or update of content on public.roles
  for each row execute function public.check_images();

create or replace function public.delete_role(p_id uuid) returns setof text
language plpgsql security definer set search_path = '' as $$
begin
  perform from public.accounts where user_id = auth.uid() for update; -- not in the middle of a save
  delete from public.roles where owner = auth.uid() and id = p_id;
  if not found then raise exception 'not_found'; end if;
  delete from public.images where owner = auth.uid() and role_id = p_id;
  return query select name from storage.objects where bucket_id = 'images' and name like auth.uid() || '/' || p_id || '/%';
end $$;

-- Whether a file of one's own is a leftover: no role names it and it is not being uploaded.
create function public.image_unused(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select split_part(p_name, '/', 1) = auth.uid()::text
    and not public.image_allowed(p_name)
    and not exists (select from public.roles where owner = auth.uid() and id::text = split_part(p_name, '/', 2)
      and position('"' || split_part(p_name, '/', 3) || '"' in content) > 0)
$$;

-- The leftovers of an account, for the page to remove them: replaced images, or a removal that was cut.
create function public.unused_files() returns setof text
language sql stable security definer set search_path = '' as $$
  select name from storage.objects
  where bucket_id = 'images' and name like auth.uid() || '/%' and public.image_unused(name)
$$;

-- Asked again when removing: meanwhile another computer may have saved a role that uses it.
drop policy "one's own files: delete" on storage.objects;
create policy "one's own files: delete leftovers" on storage.objects for delete to authenticated
  using (bucket_id = 'images' and public.image_unused(name));

revoke execute on function public.allow_image(uuid, text, integer), public.check_images(), public.image_unused(text), public.unused_files()
  from public, anon, authenticated;
grant execute on function public.allow_image(uuid, text, integer), public.image_unused(text), public.unused_files() to authenticated;
