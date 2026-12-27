-- Remove analytics events that identify a permanently deleted family or account.
create or replace function private.remove_deleted_tribe_events()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  delete from public.product_events where tribe_code = old.code;
  return old;
end;
$$;

create or replace function private.remove_deleted_user_events()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  delete from public.product_events where user_id = old.id;
  return old;
end;
$$;

revoke all on function private.remove_deleted_tribe_events() from public, anon, authenticated;
revoke all on function private.remove_deleted_user_events() from public, anon, authenticated;

drop trigger if exists tribes_remove_product_events on public.tribes;
create trigger tribes_remove_product_events after delete on public.tribes
for each row execute function private.remove_deleted_tribe_events();

drop trigger if exists users_remove_product_events on auth.users;
create trigger users_remove_product_events after delete on auth.users
for each row execute function private.remove_deleted_user_events();

