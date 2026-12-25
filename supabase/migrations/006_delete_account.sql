-- Deleting one's own account. Run once, after 005_binders.sql.
-- Everything the account has on the server goes with it: binders, uploaded scores,
-- links and passcodes. Links stop working at once, and nothing can be brought back.
begin;
create function public.delete_choir_account() returns void
language plpgsql volatile security definer set search_path='' as $$
declare me uuid := (select auth.uid());
begin
 if me is null then raise exception 'sign in first'; end if;
 -- The tables of 001 do not follow the account by themselves.
 delete from public.choir_access a using auth.users u where u.id=me and a.email=lower(u.email);
 delete from public.choir_scores where owner_id=me;
 -- choir_binders and all that hangs on it do.
 delete from auth.users where id=me;
end $$;
revoke all on function public.delete_choir_account() from public,anon,authenticated;
grant execute on function public.delete_choir_account() to authenticated;
commit;
