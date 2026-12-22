begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('weconnect','weconnect',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp','text/plain']);
-- No browser object policies. Only the isolated signing/upload worker uses Storage credentials.
create function wc.contact(u uuid) returns table(location text,email text) language sql stable security definer set search_path='' as $$
 select case when s.visibility_settings->>'location'='true' or u=auth.uid() then s.location end,
 case when (wc.active() and s.visibility_settings->>'email'='true') or u=auth.uid() then a.email::text end
 from public.user_settings s join auth.users a on a.id=s.user_id where s.user_id=u and wc.profile(u)
$$;
create function wc.connect(other uuid,op text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not wc.verified() or me=other then raise insufficient_privilege; end if;
 perform from public.users where id in (me,other) order by id for update;
 if op='block' then
 delete from public.connections where requester_id=other and addressee_id=me and status<>'blocked';
 insert into public.connections(requester_id,addressee_id,status) values(me,other,'blocked') on conflict(requester_id,addressee_id) do update set status='blocked';
 elsif op='unblock' then delete from public.connections where requester_id=me and addressee_id=other and status='blocked';
 elsif exists(select from public.connections where requester_id in (me,other) and addressee_id in (me,other) and status='blocked') then raise insufficient_privilege;
 elsif op='request' and wc.profile(other) then
 insert into public.connections(requester_id,addressee_id,status) values(me,other,'pending');
 elsif op='accept' then
 update public.connections set status='accepted' where requester_id=other and addressee_id=me and status='pending';
 if not found then raise insufficient_privilege; end if;
 elsif op='accept_chat' then
 update public.conversations set accepted_at=now() where initiator=other and recipient=me;
 if not found then raise insufficient_privilege; end if;
 else raise insufficient_privilege;
 end if;
end $$;
create function wc.send(other uuid,content text,f text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); c public.conversations; mutual boolean;
begin
 if not wc.verified() or me=other or (f is not null and not wc.owns_file(f,'attachment')) then raise insufficient_privilege; end if;
 perform from public.users where id in (me,other) order by id for update;
 if exists(select from public.connections where requester_id in (me,other) and addressee_id in (me,other) and status='blocked')
 or not exists(select from public.accounts where user_id=other and banned_at is null) then raise insufficient_privilege; end if;
 select * into c from public.conversations where initiator in (me,other) and recipient in (me,other) for update;
 if not found then
 if not wc.profile(other) or (wc.employer() and not exists(select from public.users where id=other and open_to_work)) then raise insufficient_privilege; end if;
 mutual=exists(select from public.connections where requester_id in (me,other) and addressee_id in (me,other) and status='accepted')
 or exists(select from public.hub_members a join public.hub_members b using(hub_id) where a.user_id=me and b.user_id=other and a.status='active' and b.status='active');
 if not mutual and f is not null then raise insufficient_privilege; end if;
 insert into public.conversations(initiator,recipient,accepted_at) values(me,other,case when mutual then now() end) returning * into c;
 insert into public.conversation_participants(conversation_id,user_id) values(c.id,me),(c.id,other);
 elsif c.accepted_at is null then raise insufficient_privilege;
 elsif wc.employer() and c.initiator=me and not exists(select from public.users where id=other and open_to_work) then raise insufficient_privilege;
 end if;
 insert into public.messages(conversation_id,sender_id,body,attachment_path) values(c.id,me,content,f);
 return c.id;
end $$;
create function wc.endorse(other uuid,skill uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not wc.verified() or not wc.profile(other) or not exists(
 select from public.posts p join public.comments c on c.post_id=p.id join public.hub_members m on m.hub_id=p.hub_id
 where m.user_id=other and m.status='active' and wc.contribute(p.hub_id) and p.removed_at is null and c.removed_at is null
 and ((p.author_id=auth.uid() and c.author_id=other) or (p.author_id=other and c.author_id=auth.uid())))
 then raise insufficient_privilege; end if;
 insert into public.endorsements(endorser_id,endorsee_id,skill_id) values(auth.uid(),other,skill);
end $$;
create function wc.can_sign(f text) returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select from public.files where path=f)
 or exists(select from public.job_applications where resume_path=f)
 or exists(select from public.messages where attachment_path=f)
 or exists(select from public.resources where file_path=f)
 or exists(select from public.post_images where path=f)
$$;
create function wc.hub_metrics(h uuid,days int) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare since_at timestamptz:=now()-make_interval(days=>days);
begin
 if not wc.staff(h,true) or days is null or days not in (7,30,90) then raise insufficient_privilege; end if;
 return jsonb_build_object(
 'joins',(select count(*) from public.hub_members where hub_id=h and status in ('active','muted') and joined_at>=since_at),
 'active',(select count(distinct user_id) from public.activity where hub_id=h and created_at>=since_at),
 'posts',(select count(*) from public.posts where hub_id=h and created_at>=since_at and removed_at is null),
 'going',(select count(*) from public.event_rsvps r join public.events e on r.event_id=e.id where e.hub_id=h and r.status='going' and r.created_at>=since_at),
 'applications',(select count(*) from public.job_applications a join public.jobs j on a.job_id=j.id where j.hub_id=h and a.created_at>=since_at));
end $$;
create function wc.record_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare h uuid;
begin
 if tg_table_name='posts' then h=new.hub_id; else select hub_id into h from public.posts where id=new.post_id; end if;
 insert into public.activity(user_id,hub_id,kind) values(new.author_id,h,tg_table_name);
 return null;
end $$;
create trigger posted after insert on public.posts for each row execute function wc.record_activity();
create trigger replied after insert on public.comments for each row execute function wc.record_activity();
revoke execute on all functions in schema wc from public;
grant execute on function wc.contact(uuid),wc.connect(uuid,text),wc.send(uuid,text,text),wc.endorse(uuid,uuid),wc.can_sign(text),wc.hub_metrics(uuid,int) to weconnect_api;
-- Publish inserts/updates via Supabase Realtime only when the publication is configured.
do $$
declare t text;
begin
 if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables) then
 foreach t in array array['messages','comments','notifications'] loop
 if not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t)
 then execute format('alter publication supabase_realtime add table public.%I',t); end if;
 end loop;
 end if;
end $$;
commit;
