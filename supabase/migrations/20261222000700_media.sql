begin;
create table public.community_images(
 id uuid primary key default gen_random_uuid(),
 path text unique not null references public.files(path) on delete cascade,
 owner_id uuid not null references public.users on delete cascade,
 post_id uuid references public.posts on delete cascade,
 hub_id uuid references public.hubs on delete cascade,
 profile_id uuid references public.users on delete cascade,
 alt varchar(240) not null check(trim(alt)<>''),
 created_at timestamptz not null default now(),
 check(num_nonnulls(post_id,hub_id,profile_id)=1)
);
alter table public.community_images enable row level security;
revoke all on public.community_images from public,anon,authenticated,weconnect_api;
grant select on public.community_images to weconnect_api;
grant all on public.community_images to service_role;
create policy view_image on public.community_images for select to weconnect_api using (
 hub_id is not null or (profile_id is not null and wc.profile(profile_id)) or (post_id is not null and wc.thread(post_id))
);
create index post_media on public.community_images(post_id,created_at);
create unique index hub_cover on public.community_images(hub_id);
create unique index profile_image on public.community_images(profile_id);
create function wc.add_image(k text,t uuid,f text,n int,description text) returns void language plpgsql security definer set search_path='' as $$
declare pos int;
begin
 if not wc.verified() or f not like auth.uid()::text||'/%' or n not between 1 and 5242880 then raise insufficient_privilege;end if;
 if k='post' then
 perform from public.posts where id=t and author_id=auth.uid() and wc.thread(t,true) and created_at>=now()-interval '15 minutes' for update;
 if not found then raise insufficient_privilege;end if;
 select count(*)+1 into pos from public.post_images where post_id=t;
 elsif k='hub' and wc.staff(t,true) then delete from public.community_images where hub_id=t;
 elsif k='profile' and t=auth.uid() then delete from public.community_images where profile_id=t;
 else raise insufficient_privilege;end if;
 insert into public.files(path,owner_id,purpose,mime,bytes,alt) values(f,auth.uid(),'image','image/webp',n,description);
 if k='post' then insert into public.post_images(post_id,position,path) values(t,pos,f);end if;
 insert into public.community_images(path,owner_id,post_id,hub_id,profile_id,alt) values(f,auth.uid(),case when k='post' then t end,case when k='hub' then t end,case when k='profile' then t end,description);
end $$;
revoke execute on function wc.add_image(text,uuid,text,int,text) from public,anon,authenticated;
grant execute on function wc.add_image(text,uuid,text,int,text) to weconnect_api;
commit;
