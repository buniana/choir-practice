-- Sharing a binder with links and one passcode. Run once, after 001_choir.sql.
-- Nobody touches these tables directly: every read and write goes through the
-- functions below. Leaders are signed in; singers only have a link and passcode.
begin;
create schema if not exists choir_internal;
create table public.choir_binders (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null unique references auth.users(id) on delete cascade,
 title text not null check (length(trim(title)) between 1 and 40),
 -- Readable by its owner, who has to be able to repeat it to the choir.
 passcode text not null check (passcode ~ '^[0-9]{4}$'),
 -- Different wrong passcodes tried since tried_from.
 tried text[] not null default '{}',
 tried_from timestamptz not null default now(),
 created_at timestamptz not null default now()
);
create table public.choir_binder_scores (
 id uuid primary key default gen_random_uuid(),
 binder_id uuid not null references public.choir_binders(id) on delete cascade,
 -- The label this score has in the owner's browser.
 local_id text not null check (length(local_id) between 1 and 40),
 title text not null check (length(trim(title)) between 1 and 140),
 filename text not null check (length(filename) between 1 and 200 and filename ~* '[.](msc[zx]|musicxml|mxl|xml)$'),
 bars int not null check (bars between 1 and 100000),
 parts int not null check (parts between 1 and 1000),
 -- The original file as base64, at most 5 MB before encoding.
 content text not null check (length(content) between 1 and 7000000),
 -- Whether the link to the whole binder shows it. A score shared by a link of its
 -- own can still be hidden here.
 listed boolean not null,
 created_at timestamptz not null default clock_timestamp(),
 unique(binder_id,local_id),
 unique(id,binder_id)
);
create table public.choir_shares (
 id uuid primary key default gen_random_uuid(),
 binder_id uuid not null references public.choir_binders(id) on delete cascade,
 token text not null unique default replace(gen_random_uuid()::text,'-',''),
 -- A whole binder follows what its owner lists; otherwise only the chosen scores.
 whole boolean not null,
 created_at timestamptz not null default clock_timestamp(),
 unique(id,binder_id)
);
create table public.choir_share_scores (
 share_id uuid not null,
 score_id uuid not null,
 binder_id uuid not null,
 primary key(share_id,score_id),
 foreign key(share_id,binder_id) references public.choir_shares(id,binder_id) on delete cascade,
 foreign key(score_id,binder_id) references public.choir_binder_scores(id,binder_id) on delete cascade
);
create index choir_shares_binder on public.choir_shares(binder_id);
create index choir_share_scores_score on public.choir_share_scores(score_id);
alter table public.choir_binders enable row level security;
alter table public.choir_binder_scores enable row level security;
alter table public.choir_shares enable row level security;
alter table public.choir_share_scores enable row level security;
revoke all on public.choir_binders, public.choir_binder_scores, public.choir_shares, public.choir_share_scores
 from public,anon,authenticated;

-- For leaders ---------------------------------------------------------------
create function choir_internal.own_binder() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare b uuid;
begin
 select id into b from public.choir_binders where owner_id=(select auth.uid());
 if b is null then raise exception 'no binder'; end if;
 return b;
end $$;

create function public.my_choir_binder() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('title',b.title,'passcode',b.passcode,
  'scores',coalesce((select jsonb_agg(jsonb_build_object('local_id',c.local_id,'title',c.title,'listed',c.listed) order by c.created_at,c.id)
   from public.choir_binder_scores c where c.binder_id=b.id),'[]'::jsonb),
  'shares',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'token',s.token,'whole',s.whole,
    'scores',coalesce((select jsonb_agg(c.local_id order by c.created_at,c.id) from public.choir_share_scores x
      join public.choir_binder_scores c on c.id=x.score_id where x.share_id=s.id),'[]'::jsonb)) order by s.created_at,s.id)
   from public.choir_shares s where s.binder_id=b.id
    and (s.whole or exists(select 1 from public.choir_share_scores x where x.share_id=s.id))),'[]'::jsonb))
 from public.choir_binders b where b.owner_id=(select auth.uid());
$$;

create function public.save_choir_binder(new_title text, new_passcode text) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
begin
 if (select auth.uid()) is null then raise exception 'sign in first'; end if;
 insert into public.choir_binders as b (owner_id,title,passcode)
  values((select auth.uid()),trim(new_title),new_passcode)
 on conflict(owner_id) do update set title=excluded.title, passcode=excluded.passcode,
  tried=case when b.passcode=excluded.passcode then b.tried else '{}' end;
 return public.my_choir_binder();
end $$;

create function public.add_choir_score(score_local_id text, score_title text, score_filename text,
 score_bars int, score_parts int, score_content text, score_listed boolean) returns void
language plpgsql volatile security definer set search_path='' as $$
declare b uuid := choir_internal.own_binder();
begin
 -- One at a time per binder, so the limits below hold.
 perform 1 from public.choir_binders where id=b for update;
 if (select count(*)>=100 or coalesce(sum(length(content)),0)+length(score_content)>60000000
  from public.choir_binder_scores where binder_id=b and local_id<>score_local_id)
 then raise exception 'binder full'; end if;
 insert into public.choir_binder_scores(binder_id,local_id,title,filename,bars,parts,content,listed)
  values(b,score_local_id,score_title,score_filename,score_bars,score_parts,score_content,score_listed)
 on conflict(binder_id,local_id) do update set title=excluded.title, filename=excluded.filename,
  bars=excluded.bars, parts=excluded.parts, content=excluded.content, listed=excluded.listed or choir_binder_scores.listed;
end $$;

create function public.rename_choir_score(score_local_id text, new_title text) returns void
language sql volatile security definer set search_path='' as $$
 update public.choir_binder_scores set title=new_title
  where binder_id=choir_internal.own_binder() and local_id=score_local_id;
$$;

create function public.list_choir_score(score_local_id text, visible boolean) returns void
language sql volatile security definer set search_path='' as $$
 update public.choir_binder_scores set listed=visible
  where binder_id=choir_internal.own_binder() and local_id=score_local_id;
$$;

create function public.remove_choir_score(score_local_id text) returns void
language sql volatile security definer set search_path='' as $$
 delete from public.choir_binder_scores
  where binder_id=choir_internal.own_binder() and local_id=score_local_id;
$$;

-- No list shares the whole binder. Asking for the same again returns the same link.
create function public.share_choir_scores(score_local_ids text[] default null) returns uuid
language plpgsql volatile security definer set search_path='' as $$
declare b uuid := choir_internal.own_binder(); wanted uuid[]; found_share uuid;
begin
 perform 1 from public.choir_binders where id=b for update;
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
 insert into public.choir_shares(binder_id,whole) values(b,score_local_ids is null) returning id into found_share;
 insert into public.choir_share_scores(share_id,score_id,binder_id)
  select found_share,i,b from unnest(coalesce(wanted,'{}')) i;
 return found_share;
end $$;

create function public.stop_choir_share(share uuid) returns void
language sql volatile security definer set search_path='' as $$
 delete from public.choir_shares where id=share and binder_id=choir_internal.own_binder();
$$;

-- For singers ---------------------------------------------------------------
-- Fifteen different wrong passcodes in fifteen minutes pause a binder for the rest
-- of them, so four digits cannot be run through. The same wrong one counts once:
-- a whole choir opening last week's link must not lock itself out.
create function choir_internal.check_share(link_token text, code text, out share uuid, out binder uuid, out state text)
language plpgsql volatile security definer set search_path='' as $$
declare b public.choir_binders;
begin
 select s.id,s.binder_id into share,binder from public.choir_shares s where s.token=link_token
  and (s.whole or exists(select 1 from public.choir_share_scores x where x.share_id=s.id));
 if share is null then state:='missing'; return; end if;
 select * into b from public.choir_binders where id=binder for update;
 if b.tried_from<now()-interval '15 minutes' and b.tried<>'{}' then
  update public.choir_binders set tried='{}' where id=binder;
  b.tried:='{}';
 end if;
 if cardinality(b.tried)>=15 then state:='paused'; return; end if;
 if coalesce(code,'')='' then state:='passcode'; return; end if;
 if code=b.passcode then state:='open'; return; end if;
 state:='wrong';
 if code<>all(b.tried) then
  update public.choir_binders set tried=b.tried||left(code,8),
   tried_from=case when b.tried='{}' then now() else tried_from end where id=binder;
 end if;
end $$;

create function choir_internal.shared_scores(share uuid) returns setof public.choir_binder_scores
language sql stable security definer set search_path='' as $$
 select c.* from public.choir_shares s join public.choir_binder_scores c on c.binder_id=s.binder_id
 where s.id=share and (s.whole and c.listed or not s.whole and exists(
  select 1 from public.choir_share_scores x where x.share_id=s.id and x.score_id=c.id));
$$;

-- Before the passcode a link tells its title and how many scores, nothing else.
create function public.open_choir_share(link_token text, code text default null) returns jsonb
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
  select jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'bars',x.bars,'parts',x.parts) order by x.created_at,x.id)
  from choir_internal.shared_scores(c.share) x),'[]'::jsonb));
end $$;

create function public.open_choir_score(link_token text, score uuid, code text) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare c record; r jsonb;
begin
 select * into c from choir_internal.check_share(link_token,code);
 if c.state<>'open' then return jsonb_build_object('state',c.state); end if;
 select jsonb_build_object('state','open','title',x.title,'filename',x.filename,'content',x.content) into r
  from choir_internal.shared_scores(c.share) x where x.id=score;
 return coalesce(r,jsonb_build_object('state','missing'));
end $$;

-- New functions are open to everyone by default, so close them and name who may call.
revoke all on schema choir_internal from public,anon;
revoke all on function choir_internal.own_binder(), choir_internal.check_share(text,text),
 choir_internal.shared_scores(uuid) from public,anon,authenticated;
revoke all on function public.my_choir_binder(), public.save_choir_binder(text,text),
 public.add_choir_score(text,text,text,int,int,text,boolean), public.list_choir_score(text,boolean), public.rename_choir_score(text,text),
 public.remove_choir_score(text), public.share_choir_scores(text[]), public.stop_choir_share(uuid),
 public.open_choir_share(text,text), public.open_choir_score(text,uuid,text) from public,anon,authenticated;
grant execute on function public.my_choir_binder(), public.save_choir_binder(text,text),
 public.add_choir_score(text,text,text,int,int,text,boolean), public.list_choir_score(text,boolean), public.rename_choir_score(text,text),
 public.remove_choir_score(text), public.share_choir_scores(text[]), public.stop_choir_share(uuid) to authenticated;
grant execute on function public.open_choir_share(text,text), public.open_choir_score(text,uuid,text) to anon,authenticated;
commit;
