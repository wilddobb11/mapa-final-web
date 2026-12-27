-- An account deletes itself, in two calls with the removal of its files between them: they can only be removed
-- from outside. If it is cut, it can be repeated. It cannot be undone.

-- Deletes every role and the permissions to upload, and returns the files left, for the page to remove them.
create function public.delete_my_roles() returns setof text
language plpgsql security definer set search_path = '' as $$
begin
  perform from public.accounts where user_id = auth.uid() for update; -- not in the middle of a save
  if not found then raise exception 'not_found'; end if;
  delete from public.roles where owner = auth.uid();
  delete from public.images where owner = auth.uid();
  return query select name from storage.objects where bucket_id = 'images' and name like auth.uid() || '/%';
end $$;

-- Deletes the user, and with it the account and its sessions. Refused while there are roles or files: they
-- would be left without an owner, or another computer has just saved.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform from public.accounts where user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if exists (select from storage.objects where bucket_id = 'images' and name like auth.uid() || '/%')
    or exists (select from public.roles where owner = auth.uid()) then
    raise exception 'files_left';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.delete_my_roles(), public.delete_account() from public, anon, authenticated;
grant execute on function public.delete_my_roles(), public.delete_account() to authenticated;
