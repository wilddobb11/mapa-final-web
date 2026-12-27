-- Accounts, their roles and their images, with the limits of each plan. Everything is closed: an account
-- reads its own rows and writes only through the functions of this file, which check owner and limits.
-- The codes they raise are translated by src/cloud/messages.js.

create table public.settings (
  only_row boolean primary key default true check (only_row),
  max_accounts integer not null,
  -- What fits in the whole project, below what its plan gives (500 MB of database, 1 GB of files): a full
  -- database would stop everybody.
  max_text_bytes bigint not null,
  max_file_bytes bigint not null
);
insert into public.settings (max_accounts, max_text_bytes, max_file_bytes) values (200, 314572800, 943718400);

create table public.plans (
  id text primary key,
  name text not null,
  max_roles integer not null,
  max_characters integer not null,
  max_scenes integer not null,
  max_maps integer not null,
  max_role_bytes integer not null, -- the text of a role, without images
  max_image_bytes integer not null,
  max_text_bytes integer not null, -- all the roles, without images: they take room in the database, the scarcest
  max_account_bytes bigint not null -- roles and images together
);
insert into public.plans values ('free', 'Gratis', 10, 150, 60, 8, 3145728, 2097152, 10485760, 26214400);

create table public.accounts (
  user_id uuid primary key references auth.users on delete cascade,
  plan_id text not null default 'free' references public.plans,
  created_at timestamptz not null default now()
);

-- The id is unique inside its account only: a guest can copy the same role to two accounts.
create table public.roles (
  owner uuid not null references public.accounts on delete cascade,
  id uuid not null,
  name text not null,
  characters integer not null,
  maps integer not null,
  scenes integer not null,
  bytes integer not null,
  revision integer not null,
  modified_at timestamptz not null default now(),
  content text not null, -- the exported file, as text so that its size is the one the page counts
  primary key (owner, id)
);

-- Permissions to upload an image. The files themselves are in storage.objects.
create table public.images (
  owner uuid not null,
  role_id uuid not null,
  id text not null,
  bytes integer not null, -- the size announced; once uploaded only the real one counts
  created_at timestamptz not null default now(),
  primary key (owner, role_id, id),
  foreign key (owner, role_id) references public.roles on delete cascade
);

alter table public.settings enable row level security;
alter table public.plans enable row level security;
alter table public.accounts enable row level security;
alter table public.roles enable row level security;
alter table public.images enable row level security;

revoke all on public.settings, public.plans, public.accounts, public.roles, public.images from anon, authenticated;
grant select on public.plans, public.accounts, public.roles, public.images to authenticated;

create policy "everybody reads the plans" on public.plans for select to authenticated using (true);
create policy "one's own account" on public.accounts for select to authenticated using (user_id = (select auth.uid()));
create policy "one's own roles" on public.roles for select to authenticated using (owner = (select auth.uid()));
create policy "one's own images" on public.images for select to authenticated using (owner = (select auth.uid()));

-- The places taken: who did not confirm the email loses theirs after a day, so that invented emails do not
-- keep the registration closed.
create function public.places_taken() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from auth.users where email_confirmed_at is not null or created_at > now() - interval '1 day'
$$;

-- Every new user gets an account of the free plan, while there is room. Several at once could pass the limit by
-- a few: making them wait for each other would stop the log ins too when the emails are slow.
create function public.create_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where email_confirmed_at is null and created_at <= now() - interval '1 day';
  -- The new one is already counted.
  if public.places_taken() > (select max_accounts from public.settings) then
    raise exception 'registration_closed';
  end if;
  insert into public.accounts (user_id) values (new.id);
  return new;
end $$;
create trigger create_account after insert on auth.users for each row execute function public.create_account();

create function public.registration_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.places_taken() < (select max_accounts from public.settings)
$$;

create function public.image_stored(p_owner uuid, p_role uuid, p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from storage.objects where bucket_id = 'images' and name = p_owner || '/' || p_role || '/' || p_id || '.png')
$$;

-- What an account takes: its roles, its files with their real size, even those of a role already deleted,
-- and the permissions still waiting for their file.
create function public.used_bytes(p_owner uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select (select coalesce(sum(bytes), 0) from public.roles where owner = p_owner)
    + (select coalesce(sum(coalesce((metadata ->> 'size')::bigint, 0)), 0) from storage.objects
       where bucket_id = 'images' and name like p_owner || '/%')
    + (select coalesce(sum(i.bytes), 0) from public.images i
       where i.owner = p_owner and i.created_at > now() - interval '1 hour' and not public.image_stored(i.owner, i.role_id, i.id))
$$;

create function public.my_usage() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('plan', to_jsonb(p), 'bytes', public.used_bytes(a.user_id),
    'roles', (select count(*) from public.roles r where r.owner = a.user_id))
  from public.accounts a join public.plans p on p.id = a.plan_id where a.user_id = auth.uid()
$$;

-- Saves a role from the revision it was read at; 0 creates it. The card data is counted here, never believed.
-- Over a limit only what adds is refused: a role can always be made smaller.
create function public.save_role(p_id uuid, p_content text, p_revision integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  plan public.plans;
  old public.roles;
  data jsonb;
  new_name text;
  n_characters integer;
  n_scenes integer;
  n_maps integer;
  n_bytes integer := octet_length(p_content);
  added integer;
begin
  -- The saves of one account go one by one.
  perform from public.accounts where user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  select p.* into plan from public.accounts a join public.plans p on p.id = a.plan_id where a.user_id = auth.uid();
  select * into old from public.roles where owner = auth.uid() and id = p_id;

  if p_id is null or p_content is null or p_revision is null or p_revision < 0 then raise exception 'bad_role'; end if;
  if n_bytes > plan.max_role_bytes and n_bytes > coalesce(old.bytes, 0) then raise exception 'limit_role_bytes'; end if;
  begin
    data := p_content::jsonb;
  exception when others then
    raise exception 'bad_role';
  end;
  if (jsonb_typeof(data) = 'object' and data ->> 'formato' = 'matriz-relaciones' and jsonb_typeof(data -> 'version') = 'number'
      and jsonb_typeof(data -> 'nombre') = 'string' and trim(data ->> 'nombre') <> ''
      and jsonb_typeof(data -> 'personajes') = 'array' and jsonb_typeof(data -> 'escenas') = 'array'
      and jsonb_typeof(coalesce(data -> 'mapas', '[]')) = 'array') is not true then
    raise exception 'bad_role';
  end if;
  new_name := data ->> 'nombre';
  n_characters := jsonb_array_length(data -> 'personajes');
  n_scenes := jsonb_array_length(data -> 'escenas');
  n_maps := jsonb_array_length(coalesce(data -> 'mapas', '[]'));
  if n_scenes = 0 then raise exception 'bad_role'; end if;
  if length(new_name) > 200 then raise exception 'limit_name'; end if;

  if old.id is null then
    if p_revision > 0 then raise exception 'not_found'; end if;
    if (select count(*) from public.roles where owner = auth.uid()) >= plan.max_roles then raise exception 'limit_roles'; end if;
  elsif old.revision <> p_revision then
    raise exception 'conflict';
  end if;
  if n_characters > plan.max_characters and n_characters > coalesce(old.characters, 0) then raise exception 'limit_characters'; end if;
  if n_scenes > plan.max_scenes and n_scenes > coalesce(old.scenes, 0) then raise exception 'limit_scenes'; end if;
  if n_maps > plan.max_maps and n_maps > coalesce(old.maps, 0) then raise exception 'limit_maps'; end if;
  added := n_bytes - coalesce(old.bytes, 0);
  if added > 0 then
    if (select coalesce(sum(bytes), 0) from public.roles where owner = auth.uid()) + added > plan.max_text_bytes then
      raise exception 'limit_text_bytes';
    end if;
    if public.used_bytes(auth.uid()) + added > plan.max_account_bytes then raise exception 'limit_account_bytes'; end if;
    if (select coalesce(sum(bytes), 0) from public.roles) + added > (select max_text_bytes from public.settings) then
      raise exception 'server_full';
    end if;
  end if;

  insert into public.roles as r (owner, id, name, characters, maps, scenes, bytes, revision, content)
  values (auth.uid(), p_id, new_name, n_characters, n_maps, n_scenes, n_bytes, 1, p_content)
  on conflict (owner, id) do update set name = excluded.name, characters = excluded.characters, maps = excluded.maps,
    scenes = excluded.scenes, bytes = excluded.bytes, content = excluded.content, revision = r.revision + 1, modified_at = now()
  returning * into old;
  return jsonb_build_object('revision', old.revision, 'modified_at', old.modified_at);
end $$;

-- Deletes a role and returns its files, for the page to remove them. Those left behind keep counting as space.
create function public.delete_role(p_id uuid) returns setof text
language plpgsql security definer set search_path = '' as $$
begin
  perform from public.accounts where user_id = auth.uid() for update; -- not in the middle of a save
  delete from public.roles where owner = auth.uid() and id = p_id;
  if not found then raise exception 'not_found'; end if;
  return query select name from storage.objects where bucket_id = 'images' and name like auth.uid() || '/' || p_id || '/%';
end $$;

-- Asks permission to upload an image, before sending it. A file cannot be measured while it arrives, so what a
-- false size could gain is bounded: 10 permissions waiting at most, each for one file of 2 MB, for one hour.
create function public.allow_image(p_role uuid, p_id text, p_bytes integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  plan public.plans;
begin
  if (p_id ~ '^[A-Za-z0-9_-]{1,64}$' and p_bytes > 0) is not true then raise exception 'bad_image'; end if;
  perform from public.accounts where user_id = auth.uid() for update;
  perform from public.roles where owner = auth.uid() and id = p_role;
  if not found then raise exception 'not_found'; end if;
  if public.image_stored(auth.uid(), p_role, p_id) then return; end if;
  select p.* into plan from public.accounts a join public.plans p on p.id = a.plan_id where a.user_id = auth.uid();
  if p_bytes > plan.max_image_bytes then raise exception 'limit_image_bytes'; end if;

  delete from public.images where owner = auth.uid()
    and ((role_id = p_role and id = p_id) or created_at <= now() - interval '1 hour' or public.image_stored(owner, role_id, id));
  if (select count(*) from public.images where owner = auth.uid()) >= 10 then raise exception 'too_many_images'; end if;
  if public.used_bytes(auth.uid()) + p_bytes > plan.max_account_bytes then raise exception 'limit_account_bytes'; end if;
  if (select coalesce(sum((metadata ->> 'size')::bigint), 0) from storage.objects where bucket_id = 'images') + p_bytes
    > (select max_file_bytes from public.settings) then
    raise exception 'server_full';
  end if;
  insert into public.images (owner, role_id, id, bytes) values (auth.uid(), p_role, p_id, p_bytes);
end $$;

-- Whether the file `p_name` can be uploaded now: "<account>/<role>/<image>.png" with permission.
create function public.image_allowed(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.images where owner = auth.uid() and created_at > now() - interval '1 hour'
    and p_name = owner || '/' || role_id || '/' || id || '.png')
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.registration_open() to anon, authenticated;
grant execute on function public.my_usage(), public.save_role(uuid, text, integer), public.delete_role(uuid),
  public.allow_image(uuid, text, integer), public.image_allowed(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', false, 2097152, array['image/png']);
-- No rule for changing: a stored image is never replaced.
create policy "one's own files: read" on storage.objects for select to authenticated
  using (bucket_id = 'images' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Only a plain upload: an address to upload later ("signed") would be used without passing this rule again.
create policy "one's own files: upload with permission" on storage.objects for insert to authenticated
  with check (bucket_id = 'images' and storage.allow_only_operation('object.upload') and public.image_allowed(name));
create policy "one's own files: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'images' and (storage.foldername(name))[1] = (select auth.uid())::text);
