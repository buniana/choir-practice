-- For a new Supabase project with verified email login. No scores are seeded.
begin;
create table public.choir_scores (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id),
 filename text not null check (length(filename) between 1 and 140 and filename ~* '[.]msc[zx]$'),
 created_at timestamptz not null default now()
);
create table public.choir_access (
 score_id uuid not null references public.choir_scores(id) on delete cascade,
 email text not null check (email=lower(trim(email)) and position('@' in email)>1 and length(email)<=254),
 primary key(score_id,email)
);
create index choir_scores_owner on public.choir_scores(owner_id);
alter table public.choir_scores enable row level security;
alter table public.choir_access enable row level security;
revoke all on public.choir_scores, public.choir_access from public,anon,authenticated;
grant select,insert,delete on public.choir_scores,public.choir_access to authenticated;

-- Read membership without exposing the roster or relying on editable metadata.
create schema if not exists choir_internal;
revoke all on schema choir_internal from public;
grant usage on schema choir_internal to authenticated;
create function choir_internal.invited(sid uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists (
  select 1 from public.choir_access a join auth.users u on lower(u.email)=a.email
  where a.score_id=sid and u.id=(select auth.uid()) and u.email_confirmed_at is not null
 );
$$;
revoke all on function choir_internal.invited(uuid) from public;
grant execute on function choir_internal.invited(uuid) to authenticated;

create policy score_read on public.choir_scores for select to authenticated
 using (owner_id=(select auth.uid()) or choir_internal.invited(id));
create policy score_create on public.choir_scores for insert to authenticated
 with check (owner_id=(select auth.uid()));
create policy score_delete on public.choir_scores for delete to authenticated
 using (owner_id=(select auth.uid()));
create policy manage_roster on public.choir_access for all to authenticated
 using (exists(select 1 from public.choir_scores s where s.id=score_id and s.owner_id=(select auth.uid())))
 with check (exists(select 1 from public.choir_scores s where s.id=score_id and s.owner_id=(select auth.uid())));

insert into storage.buckets(id,name,public,file_size_limit)
 values('choir-scores','choir-scores',false,12582912);
-- One immutable object per score. Reading the parent row also checks membership.
create policy choir_download on storage.objects for select to authenticated
 using (bucket_id='choir-scores' and exists (
  select 1 from public.choir_scores s where s.id::text=objects.name
 ));
create policy choir_upload on storage.objects for insert to authenticated
 with check (bucket_id='choir-scores' and exists (
  select 1 from public.choir_scores s where s.id::text=objects.name and s.owner_id=(select auth.uid())
 ));
create policy choir_remove on storage.objects for delete to authenticated
 using (bucket_id='choir-scores' and exists (
  select 1 from public.choir_scores s where s.id::text=objects.name and s.owner_id=(select auth.uid())
 ));
commit;
