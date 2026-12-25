-- The owner's uploaded scores on another device. Run once, after
-- 006_delete_account.sql. Only reads, and only what the account uploaded itself.
begin;
-- The key stays when a score is replaced, so a device can tell a new version
-- from a new score.
create function public.my_choir_scores() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('key',c.id,'local_id',c.local_id,'title',c.title) order by c.created_at,c.id),'[]'::jsonb)
 from public.choir_binder_scores c join public.choir_binders b on b.id=c.binder_id
 where b.owner_id=(select auth.uid());
$$;
create function public.my_choir_score(score_key uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('local_id',c.local_id,'title',c.title,'filename',c.filename,'content',c.content)
 from public.choir_binder_scores c join public.choir_binders b on b.id=c.binder_id
 where b.owner_id=(select auth.uid()) and c.id=score_key;
$$;
revoke all on function public.my_choir_scores(), public.my_choir_score(uuid) from public,anon,authenticated;
grant execute on function public.my_choir_scores(), public.my_choir_score(uuid) to authenticated;
commit;
