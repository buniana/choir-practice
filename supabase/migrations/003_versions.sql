-- A new version of a score takes the place of the old one. Links point at the row,
-- so they keep working. Run once, after 002_sharing.sql.
begin;
alter table public.choir_binder_scores add column updated_at timestamptz;

create function public.replace_choir_score(old_local_id text, score_local_id text, score_filename text,
 score_bars int, score_parts int, score_content text) returns void
language plpgsql volatile security definer set search_path='' as $$
declare b uuid := choir_internal.own_binder(); target uuid;
begin
 perform 1 from public.choir_binders where id=b for update;
 select id into target from public.choir_binder_scores where binder_id=b and local_id=old_local_id;
 -- Asked again after an answer got lost: it is already under its new label.
 if target is null then
  select id into target from public.choir_binder_scores where binder_id=b and local_id=score_local_id;
 end if;
 if target is null then raise exception 'unknown score'; end if;
 if exists(select 1 from public.choir_binder_scores where binder_id=b and local_id=score_local_id and id<>target)
 then raise exception 'version exists'; end if;
 if (select coalesce(sum(length(content)),0)+length(score_content)>60000000
  from public.choir_binder_scores where binder_id=b and id<>target)
 then raise exception 'binder full'; end if;
 update public.choir_binder_scores set local_id=score_local_id, filename=score_filename, bars=score_bars,
  parts=score_parts, content=score_content, updated_at=clock_timestamp() where id=target;
end $$;

-- As in 002, and says when a score was last replaced.
create or replace function public.open_choir_share(link_token text, code text default null) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare c record; r jsonb;
begin
 select * into c from choir_internal.check_share(link_token,code);
 if c.state='missing' then return jsonb_build_object('state','missing'); end if;
 select jsonb_build_object('state',c.state,'whole',s.whole,'title',b.title,
  'first',(select title from choir_internal.shared_scores(s.id) order by created_at,id limit 1),
  'count',(select count(*) from choir_internal.shared_scores(s.id))) into r
  from public.choir_shares s join public.choir_binders b on b.id=s.binder_id where s.id=c.share;
 if c.state<>'open' then return r; end if;
 return r||jsonb_build_object('scores',coalesce((
  select jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'bars',x.bars,'parts',x.parts,'updated',x.updated_at) order by x.created_at,x.id)
  from choir_internal.shared_scores(c.share) x),'[]'::jsonb));
end $$;

revoke all on function public.replace_choir_score(text,text,text,int,int,text) from public,anon,authenticated;
grant execute on function public.replace_choir_score(text,text,text,int,int,text) to authenticated;
commit;
