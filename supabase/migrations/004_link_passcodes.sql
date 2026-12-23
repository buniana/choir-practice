-- Every link has a passcode of its own. Run once, after 003_versions.sql and
-- before the matching code goes live. Links already handed out keep the passcode
-- they had, and pages from before this change go on working.
begin;
alter table public.choir_shares
 add column passcode text check (passcode ~ '^[0-9]{4}$'),
 -- Different wrong passcodes tried on this link since tried_from.
 add column tried text[] not null default '{}',
 add column tried_from timestamptz not null default now();
update public.choir_shares s set passcode=b.passcode, tried=b.tried, tried_from=b.tried_from
 from public.choir_binders b where b.id=s.binder_id;
alter table public.choir_shares alter column passcode set not null;
-- From here on choir_binders.passcode is the one set last, only used by pages from
-- before this change. Its tried and tried_from are no longer used.

-- As in 002, with the passcode of every link.
create or replace function public.my_choir_binder() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('title',b.title,'passcode',b.passcode,
  'scores',coalesce((select jsonb_agg(jsonb_build_object('local_id',c.local_id,'title',c.title,'listed',c.listed) order by c.created_at,c.id)
   from public.choir_binder_scores c where c.binder_id=b.id),'[]'::jsonb),
  'shares',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'token',s.token,'whole',s.whole,'passcode',s.passcode,
    'scores',coalesce((select jsonb_agg(c.local_id order by c.created_at,c.id) from public.choir_share_scores x
      join public.choir_binder_scores c on c.id=x.score_id where x.share_id=s.id),'[]'::jsonb)) order by s.created_at,s.id)
   from public.choir_shares s where s.binder_id=b.id
    and (s.whole or exists(select 1 from public.choir_share_scores x where x.share_id=s.id))),'[]'::jsonb))
 from public.choir_binders b where b.owner_id=(select auth.uid());
$$;

-- The page only calls this for a new binder, which has no links yet. A page from
-- before this change also calls it to change the passcode, and promises that it
-- changes everywhere.
create or replace function public.save_choir_binder(new_title text, new_passcode text) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare b uuid; before text;
begin
 if (select auth.uid()) is null then raise exception 'sign in first'; end if;
 select passcode into before from public.choir_binders where owner_id=(select auth.uid()) for update;
 insert into public.choir_binders(owner_id,title,passcode)
  values((select auth.uid()),trim(new_title),new_passcode)
 on conflict(owner_id) do update set title=excluded.title, passcode=excluded.passcode
 returning id into b;
 if before<>new_passcode then
  update public.choir_shares set passcode=new_passcode, tried='{}' where binder_id=b;
 end if;
 return public.my_choir_binder();
end $$;

-- No list shares the whole binder. Asking for the same again returns the same link
-- with the passcode it has: only set_choir_passcode changes one that is in use.
create function public.create_choir_share(score_local_ids text[], link_passcode text) returns uuid
language plpgsql volatile security definer set search_path='' as $$
declare b uuid := choir_internal.own_binder(); wanted uuid[]; found_share uuid; code text;
begin
 select coalesce(link_passcode,passcode) into code from public.choir_binders where id=b for update;
 if score_local_ids is null then
  select id into found_share from public.choir_shares where binder_id=b and whole;
 else
  select array_agg(id order by id) into wanted from public.choir_binder_scores
   where binder_id=b and local_id=any(score_local_ids);
  if coalesce(cardinality(wanted),0)=0
   or cardinality(wanted)<>(select count(distinct i) from unnest(score_local_ids) i)
  then raise exception 'unknown score'; end if;
  select s.id into found_share from public.choir_shares s where s.binder_id=b and not s.whole
   and (select array_agg(x.score_id order by x.score_id) from public.choir_share_scores x where x.share_id=s.id)=wanted
   limit 1;
 end if;
 if found_share is not null then return found_share; end if;
 if (select count(*) from public.choir_shares where binder_id=b)>=100 then raise exception 'too many links'; end if;
 insert into public.choir_shares(binder_id,whole,passcode) values(b,score_local_ids is null,code) returning id into found_share;
 insert into public.choir_share_scores(share_id,score_id,binder_id)
  select found_share,i,b from unnest(coalesce(wanted,'{}')) i;
 update public.choir_binders set passcode=code where id=b;
 return found_share;
end $$;

-- For pages from before this change.
create or replace function public.share_choir_scores(score_local_ids text[] default null) returns uuid
language sql volatile security definer set search_path='' as $$
 select public.create_choir_share(score_local_ids,null);
$$;

create function public.set_choir_passcode(share uuid, new_passcode text) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare b uuid := choir_internal.own_binder();
begin
 update public.choir_shares s set passcode=new_passcode,
  tried=case when s.passcode=new_passcode then s.tried else '{}' end where s.id=share and s.binder_id=b;
 if not found then raise exception 'unknown link'; end if;
 update public.choir_binders set passcode=new_passcode where id=b;
 return public.my_choir_binder();
end $$;

-- As in 002, but wrong passcodes only pause the link they were tried on.
create or replace function choir_internal.check_share(link_token text, code text, out share uuid, out binder uuid, out state text)
language plpgsql volatile security definer set search_path='' as $$
declare l public.choir_shares;
begin
 select * into l from public.choir_shares s where s.token=link_token
  and (s.whole or exists(select 1 from public.choir_share_scores x where x.share_id=s.id)) for update;
 if l.id is null then state:='missing'; return; end if;
 share:=l.id; binder:=l.binder_id;
 if l.tried_from<now()-interval '15 minutes' and l.tried<>'{}' then
  update public.choir_shares set tried='{}' where id=l.id;
  l.tried:='{}';
 end if;
 if cardinality(l.tried)>=15 then state:='paused'; return; end if;
 if coalesce(code,'')='' then state:='passcode'; return; end if;
 if code=l.passcode then state:='open'; return; end if;
 state:='wrong';
 if code<>all(l.tried) then
  update public.choir_shares set tried=l.tried||left(code,8),
   tried_from=case when l.tried='{}' then now() else tried_from end where id=l.id;
 end if;
end $$;

revoke all on function public.create_choir_share(text[],text), public.set_choir_passcode(uuid,text) from public,anon,authenticated;
grant execute on function public.create_choir_share(text[],text), public.set_choir_passcode(uuid,text) to authenticated;
commit;
