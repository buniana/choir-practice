-- Every binder can have a link of its own. Run once, after 004_link_passcodes.sql
-- and before the matching code goes live. Links already handed out keep working,
-- and so do pages from before this change.
--
-- A row in choir_binders stays what it was: the one place of an owner where every
-- uploaded score is kept once, and also the first binder. Any further binder is a
-- row in choir_groups that says which of those scores its link shows.
begin;
alter table public.choir_binders
 add column cover text not null default '07' check (cover ~ '^[0-9]{2}$');
create table public.choir_groups (
 id uuid primary key default gen_random_uuid(),
 binder_id uuid not null references public.choir_binders(id) on delete cascade,
 -- The label this binder has in the owner's browser.
 local_id text not null check (length(local_id) between 1 and 40 and local_id<>'main'),
 title text not null check (length(trim(title)) between 1 and 40),
 cover text not null check (cover ~ '^[0-9]{2}$'),
 created_at timestamptz not null default clock_timestamp(),
 unique(binder_id,local_id),
 unique(id,binder_id)
);
create table public.choir_group_scores (
 group_id uuid not null,
 score_id uuid not null,
 binder_id uuid not null,
 primary key(group_id,score_id),
 foreign key(group_id,binder_id) references public.choir_groups(id,binder_id) on delete cascade,
 foreign key(score_id,binder_id) references public.choir_binder_scores(id,binder_id) on delete cascade
);
create index choir_group_scores_score on public.choir_group_scores(score_id);
-- A link with a group shows that group; whole without one is the first binder.
alter table public.choir_shares add column group_id uuid,
 add foreign key(group_id,binder_id) references public.choir_groups(id,binder_id) on delete cascade,
 add check (whole or group_id is null);
create unique index choir_shares_group on public.choir_shares(group_id) where group_id is not null;
alter table public.choir_groups enable row level security;
alter table public.choir_group_scores enable row level security;
revoke all on public.choir_groups, public.choir_group_scores from public,anon,authenticated;

-- For leaders ---------------------------------------------------------------
-- As in 004. Pages from before this change know one binder, so they are not told
-- about links to the others.
create or replace function public.my_choir_binder() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('title',b.title,'passcode',b.passcode,
  'scores',coalesce((select jsonb_agg(jsonb_build_object('local_id',c.local_id,'title',c.title,'listed',c.listed) order by c.created_at,c.id)
   from public.choir_binder_scores c where c.binder_id=b.id),'[]'::jsonb),
  'shares',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'token',s.token,'whole',s.whole,'passcode',s.passcode,
    'scores',coalesce((select jsonb_agg(c.local_id order by c.created_at,c.id) from public.choir_share_scores x
      join public.choir_binder_scores c on c.id=x.score_id where x.share_id=s.id),'[]'::jsonb)) order by s.created_at,s.id)
   from public.choir_shares s where s.binder_id=b.id and s.group_id is null
    and (s.whole or exists(select 1 from public.choir_share_scores x where x.share_id=s.id))),'[]'::jsonb))
 from public.choir_binders b where b.owner_id=(select auth.uid());
$$;

-- The same with every binder: its scores are the ones its link shows.
create function public.my_choir_binders() returns jsonb
language sql stable security definer set search_path='' as $$
 select public.my_choir_binder()||jsonb_build_object('cover',b.cover,
  'binders',coalesce((select jsonb_agg(jsonb_build_object('local_id',g.local_id,'title',g.title,'cover',g.cover,
    'scores',coalesce((select jsonb_agg(c.local_id order by c.created_at,c.id) from public.choir_group_scores x
      join public.choir_binder_scores c on c.id=x.score_id where x.group_id=g.id),'[]'::jsonb)) order by g.created_at,g.id)
   from public.choir_groups g where g.binder_id=b.id),'[]'::jsonb),
  'shares',(public.my_choir_binder()->'shares')||coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'token',s.token,
    'whole',true,'passcode',s.passcode,'binder',g.local_id,'scores','[]'::jsonb) order by s.created_at,s.id)
   from public.choir_shares s join public.choir_groups g on g.id=s.group_id where s.binder_id=b.id),'[]'::jsonb))
 from public.choir_binders b where b.owner_id=(select auth.uid());
$$;

create function public.save_choir_cover(new_cover text) returns void
language sql volatile security definer set search_path='' as $$
 update public.choir_binders set cover=new_cover where id=choir_internal.own_binder();
$$;

-- The binder as it should be from now on. The scores are uploaded already.
create function public.save_choir_group(group_local_id text, new_title text, new_cover text, score_local_ids text[]) returns void
language plpgsql volatile security definer set search_path='' as $$
declare b uuid := choir_internal.own_binder(); g uuid; wanted uuid[];
begin
 perform 1 from public.choir_binders where id=b for update;
 select coalesce(array_agg(id),'{}') into wanted from public.choir_binder_scores
  where binder_id=b and local_id=any(score_local_ids);
 if cardinality(wanted)<>(select count(distinct i) from unnest(score_local_ids) i)
 then raise exception 'unknown score'; end if;
 if (select count(*) from public.choir_groups where binder_id=b and local_id<>group_local_id)>=100
 then raise exception 'too many binders'; end if;
 insert into public.choir_groups(binder_id,local_id,title,cover)
  values(b,group_local_id,trim(new_title),new_cover)
 on conflict(binder_id,local_id) do update set title=excluded.title, cover=excluded.cover
 returning id into g;
 delete from public.choir_group_scores where group_id=g and score_id<>all(wanted);
 insert into public.choir_group_scores(group_id,score_id,binder_id)
  select g,i,b from unnest(wanted) i on conflict do nothing;
end $$;

-- Its link goes with it. The scores stay for the other binders.
create function public.remove_choir_group(group_local_id text) returns void
language sql volatile security definer set search_path='' as $$
 delete from public.choir_groups
  where binder_id=choir_internal.own_binder() and local_id=group_local_id;
$$;

-- As in 004, and a link to another binder is not one to the first.
create or replace function public.create_choir_share(score_local_ids text[], link_passcode text) returns uuid
language plpgsql volatile security definer set search_path='' as $$
declare b uuid := choir_internal.own_binder(); wanted uuid[]; found_share uuid; code text;
begin
 select coalesce(link_passcode,passcode) into code from public.choir_binders where id=b for update;
 if score_local_ids is null then
  select id into found_share from public.choir_shares where binder_id=b and whole and group_id is null;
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

create function public.share_choir_group(group_local_id text, link_passcode text) returns uuid
language plpgsql volatile security definer set search_path='' as $$
declare b uuid := choir_internal.own_binder(); g uuid; found_share uuid; code text;
begin
 select coalesce(link_passcode,passcode) into code from public.choir_binders where id=b for update;
 select id into g from public.choir_groups where binder_id=b and local_id=group_local_id;
 if g is null then raise exception 'unknown binder'; end if;
 select id into found_share from public.choir_shares where group_id=g;
 if found_share is not null then return found_share; end if;
 if (select count(*) from public.choir_shares where binder_id=b)>=100 then raise exception 'too many links'; end if;
 insert into public.choir_shares(binder_id,whole,passcode,group_id) values(b,true,code,g) returning id into found_share;
 update public.choir_binders set passcode=code where id=b;
 return found_share;
end $$;

-- For singers ---------------------------------------------------------------
create or replace function choir_internal.shared_scores(share uuid) returns setof public.choir_binder_scores
language sql stable security definer set search_path='' as $$
 select c.* from public.choir_shares s join public.choir_binder_scores c on c.binder_id=s.binder_id
 where s.id=share and case
  when s.group_id is not null then exists(select 1 from public.choir_group_scores x where x.group_id=s.group_id and x.score_id=c.id)
  when s.whole then c.listed
  else exists(select 1 from public.choir_share_scores x where x.share_id=s.id and x.score_id=c.id) end;
$$;

-- As in 003, with the name and cover of the binder the link is for.
create or replace function public.open_choir_share(link_token text, code text default null) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare c record; r jsonb;
begin
 select * into c from choir_internal.check_share(link_token,code);
 if c.state='missing' then return jsonb_build_object('state','missing'); end if;
 select jsonb_build_object('state',c.state,'whole',s.whole,'title',coalesce(g.title,b.title),
  'cover',case when s.whole then coalesce(g.cover,b.cover) end,
  'first',(select title from choir_internal.shared_scores(s.id) order by created_at,id limit 1),
  'count',(select count(*) from choir_internal.shared_scores(s.id))) into r
  from public.choir_shares s join public.choir_binders b on b.id=s.binder_id
  left join public.choir_groups g on g.id=s.group_id where s.id=c.share;
 if c.state<>'open' then return r; end if;
 return r||jsonb_build_object('scores',coalesce((
  select jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'bars',x.bars,'parts',x.parts,'updated',x.updated_at) order by x.created_at,x.id)
  from choir_internal.shared_scores(c.share) x),'[]'::jsonb));
end $$;

revoke all on function public.my_choir_binders(), public.save_choir_cover(text),
 public.save_choir_group(text,text,text,text[]), public.remove_choir_group(text),
 public.share_choir_group(text,text) from public,anon,authenticated;
grant execute on function public.my_choir_binders(), public.save_choir_cover(text),
 public.save_choir_group(text,text,text,text[]), public.remove_choir_group(text),
 public.share_choir_group(text,text) to authenticated;
commit;
