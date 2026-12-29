-- Feedback from anyone, read only by whoever runs the site. Run once, after
-- 007_own_scores.sql. Then say once who that is, with the email address of the
-- account, which is not kept in this file:
--   insert into choir_internal.site_owner select id from auth.users where email='...';
begin;
create table choir_internal.site_owner(
 user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.choir_feedback(
 id uuid primary key default gen_random_uuid(),
 message text not null check (length(trim(message)) between 1 and 2000),
 contact text not null default '' check (length(contact) <= 200),
 device text not null default '' check (length(device) <= 200),
 -- JPEG files in base64, made small by the page before they are sent.
 screenshots text[] not null default '{}' check (cardinality(screenshots) <= 3),
 size int not null,
 created_at timestamptz not null default now()
);
create index on public.choir_feedback(created_at);
alter table choir_internal.site_owner enable row level security;
alter table public.choir_feedback enable row level security;
revoke all on choir_internal.site_owner, public.choir_feedback from public,anon,authenticated;

create function choir_internal.owns_site() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from choir_internal.site_owner where user_id=(select auth.uid()));
$$;
-- Nobody signs in to write, so what one person could do to the others is limited
-- instead: thirty an hour together, and 100 MB in all. Who wrote is not recorded.
create function public.send_choir_feedback(message text, contact text, device text, screenshots text[]) returns void
language plpgsql volatile security definer set search_path='' as $$
declare
 shot text;
 total int := 0;
begin
 foreach shot in array coalesce(screenshots,'{}') loop
  if shot is null or length(shot) > 800000 or substr(shot,1,4) <> '/9j/' or shot !~ '^[A-Za-z0-9+/]+=*$' then
   raise exception 'bad screenshot';
  end if;
  total := total + length(shot);
 end loop;
 perform pg_advisory_xact_lock(hashtext('choir_feedback'));
 if (select count(*) from public.choir_feedback f where f.created_at > now() - interval '1 hour') >= 30 then
  raise exception 'feedback busy';
 end if;
 if (select coalesce(sum(f.size),0) from public.choir_feedback f) + total > 100000000 then
  raise exception 'feedback full';
 end if;
 insert into public.choir_feedback(message,contact,device,screenshots,size)
 values (trim(send_choir_feedback.message),trim(coalesce(send_choir_feedback.contact,'')),coalesce(send_choir_feedback.device,''),coalesce(send_choir_feedback.screenshots,'{}'),total+1000);
end $$;
-- null for everyone but the owner, who gets a list without the pictures.
create function public.my_choir_feedback() returns jsonb
language sql stable security definer set search_path='' as $$
 select case when choir_internal.owns_site() then (
  select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'message',f.message,'contact',f.contact,'device',f.device,'shots',cardinality(f.screenshots),'sent',f.created_at) order by f.created_at desc,f.id),'[]'::jsonb)
  from public.choir_feedback f) end;
$$;
create function public.choir_feedback_screenshots(feedback uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select to_jsonb(f.screenshots) from public.choir_feedback f where f.id=feedback and choir_internal.owns_site();
$$;
create function public.delete_choir_feedback(feedback uuid) returns void
language sql volatile security definer set search_path='' as $$
 delete from public.choir_feedback f where f.id=feedback and choir_internal.owns_site();
$$;
revoke all on function choir_internal.owns_site(), public.send_choir_feedback(text,text,text,text[]), public.my_choir_feedback(),
 public.choir_feedback_screenshots(uuid), public.delete_choir_feedback(uuid) from public,anon,authenticated;
grant execute on function public.send_choir_feedback(text,text,text,text[]) to anon,authenticated;
grant execute on function public.my_choir_feedback(), public.choir_feedback_screenshots(uuid), public.delete_choir_feedback(uuid) to authenticated;
commit;
