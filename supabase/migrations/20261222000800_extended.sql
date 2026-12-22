begin;
alter table public.files add column download_id uuid unique not null default gen_random_uuid();
grant insert(path,purpose,bytes,mime) on public.files to weconnect_api;
create policy add_document on public.files for insert to weconnect_api with check (
 wc.verified() and owner_id=auth.uid() and path like auth.uid()::text||'/%' and purpose in ('attachment','resource','resume') and mime='application/pdf'
);
create policy download on public.files for select to weconnect_api using(
 exists(select from public.job_applications a where a.resume_path=files.path and wc.hiring(a.job_id))
 or exists(select from public.messages m where m.attachment_path=files.path and wc.chat(m.conversation_id))
 or exists(select from public.resources r where r.file_path=files.path)
);
create function wc.throttle(action_name text) returns void language plpgsql security definer set search_path='' as $$
declare n int; cap int;
begin
 cap=case action_name when 'message' then 40 when 'report' then 8 when 'listing' then 12 when 'connect' then 24 else 0 end;
 if not wc.active() or cap=0 then raise insufficient_privilege;end if;
 insert into public.rate_limits as r(bucket,hits,expires_at) values(auth.uid()::text||action_name,1,now()+interval '10 minutes')
 on conflict(bucket) do update set hits=case when r.expires_at<=now() then 1 else r.hits+1 end,
 expires_at=case when r.expires_at<=now() then now()+interval '10 minutes' else r.expires_at end returning hits into n;
 if n>cap then raise exception 'rate_limit';end if;
end $$;
create function wc.signal() returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid; kind text; data jsonb;
begin
 if tg_table_name='messages' then
 select case when initiator=new.sender_id then recipient_id else initiator end into recipient
 from (select initiator,c.recipient recipient_id from public.conversations c where c.id=new.conversation_id) a;
 kind='system';data=jsonb_build_object('conversation',new.conversation_id,'label','New message');
 elsif tg_table_name='job_applications' then
 if tg_op='INSERT' then select posted_by into recipient from public.jobs where id=new.job_id;
 data=jsonb_build_object('job',new.job_id,'label','New application');
 else recipient=new.applicant_id;data=jsonb_build_object('job',new.job_id,'label','Application updated to '||new.stage);end if;
 kind='jobs';
 elsif tg_table_name='event_rsvps' and old.status='waitlisted' and new.status='going' then
 kind='events';recipient=new.user_id;data=jsonb_build_object('event',new.event_id,'label','A spot opened up. You are going!');
 end if;
 if recipient is not null then insert into public.notifications(user_id,type,payload) values(recipient,kind,data);end if;
 return null;
end $$;
create trigger dm_received after insert on public.messages for each row execute function wc.signal();
create trigger pipeline_changed after insert or update of stage on public.job_applications for each row execute function wc.signal();
create trigger spot_open after update on public.event_rsvps for each row execute function wc.signal();

create function wc.receipt(c uuid) returns timestamptz language sql stable security definer set search_path='' as $$
 select p.last_read_at from public.conversation_participants p join public.user_settings u using(user_id)
 where p.conversation_id=c and p.user_id<>auth.uid() and wc.chat(c) and u.visibility_settings->>'receipts'='true'
 and not exists(select from public.connections where requester_id in (p.user_id,auth.uid()) and addressee_id in (p.user_id,auth.uid()) and status='blocked')
$$;
create function wc.view_profile(u uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if wc.active() and wc.profile(u) and u<>auth.uid() and not exists(select from public.activity where profile_id=u and user_id=auth.uid() and created_at>now()-interval '1 day') then
 insert into public.activity(user_id,profile_id,kind) values(auth.uid(),u,'view');end if;
end $$;
create function wc.views(days int) returns bigint language sql stable security definer set search_path='' as $$
 select count(*) from public.activity where profile_id=auth.uid() and kind='view' and created_at>=now()-make_interval(days=>days) and wc.active()
$$;
create function wc.growth(h uuid,days int) returns table(day date,joins bigint,contributors bigint,posts bigint) language plpgsql stable security definer set search_path='' as $$
begin
 if not wc.staff(h,true) or days not in (7,30,90) then raise insufficient_privilege;end if;
 return query select d::date,
 (select count(*) from public.hub_members where hub_id=h and joined_at>=d and joined_at<d+interval '1 day' and status in ('active','muted')),
 (select count(distinct user_id) from public.activity where hub_id=h and created_at>=d and created_at<d+interval '1 day'),
 (select count(*) from public.posts where hub_id=h and created_at>=d and created_at<d+interval '1 day' and removed_at is null)
 from generate_series(current_date-days+1,current_date,'1 day'::interval) d;
end $$;
-- A privileged scheduled worker claims only due reminders. Failed deliveries can be retried.
alter table public.delivery_queue add column leased_until timestamptz;
create function public.claim_wc_reminders() returns table(task uuid,address text,event uuid,title text,starts timestamptz)
language plpgsql security definer set search_path='' as $$
declare item record;
begin
 for item in select q.id,q.user_id,q.kind,q.event_id,e.title,e.starts_at,u.email
 from public.delivery_queue q join public.events e on e.id=q.event_id
 join public.event_rsvps r on r.event_id=e.id and r.user_id=q.user_id
 join public.hub_members m on m.user_id=q.user_id and m.hub_id=e.hub_id
 join public.accounts a on a.user_id=q.user_id join auth.users u on u.id=q.user_id
 left join public.hub_preferences pref on pref.hub_id=e.hub_id and pref.user_id=q.user_id
 where q.due_at<=now() and q.sent_at is null and q.attempts<5 and coalesce(q.leased_until,now())<=now()
 and r.status='going' and m.status='active' and a.banned_at is null and e.starts_at>now() and coalesce(pref.frequency,'all')='all'
 order by q.due_at limit 40 for update of q skip locked loop
 if item.kind='in_app' then
 insert into public.notifications(user_id,type,payload) values(item.user_id,'events',jsonb_build_object('event',item.event_id,'label','Starting soon · '||item.title));
 update public.delivery_queue set sent_at=now() where id=item.id;
 elsif item.kind='email' then
 update public.delivery_queue set leased_until=now()+interval '5 minutes',attempts=attempts+1 where id=item.id;
 task=item.id;address=item.email;event=item.event_id;title=item.title;starts=item.starts_at;return next;
 end if;
 end loop;
end $$;
revoke all on function public.claim_wc_reminders() from public,anon,authenticated,weconnect_api;
grant execute on function public.claim_wc_reminders() to service_role;
revoke execute on function wc.signal(),wc.receipt(uuid),wc.throttle(text),wc.view_profile(uuid),wc.views(int),wc.growth(uuid,int) from public,anon,authenticated;
grant execute on function wc.receipt(uuid),wc.throttle(text),wc.view_profile(uuid),wc.views(int),wc.growth(uuid,int) to weconnect_api;
commit;
create policy own_listing on public.jobs for select using(posted_by=auth.uid() and wc.employer() and wc.member(hub_id));
create function wc.attendees(e uuid) returns bigint language sql stable security definer set search_path='' as $$
 select count(*) from public.event_rsvps r join public.events v on v.id=r.event_id where v.id=e and r.status='going' and wc.visible(v.hub_id)
$$;
revoke all on function wc.attendees(uuid) from public;
grant execute on function wc.attendees(uuid) to weconnect_api;
create function wc.search(term text,section text,scope text) returns table(kind text,item uuid,label text,detail text,hub text,username text)
language sql stable security invoker set search_path=public,extensions,pg_temp as $$
 with docs as (
 select 'Hubs'::text k,id,name::text title,description::text info,slug::text s,''::text handle,search_vector vec from public.hubs
 union all select 'Members',id,display_name,concat('@',username,' ',headline),'',username,search_vector from public.users
 union all select 'Posts',p.id,p.title,p.body,h.slug,'',p.search_vector from public.posts p join public.hubs h on p.hub_id=h.id where p.removed_at is null
 union all select 'Jobs',j.id,j.title,j.company_name||' · '||j.location,h.slug,'',to_tsvector('english',j.title||' '||j.description) from public.jobs j join public.hubs h on j.hub_id=h.id where j.status='active' and j.expires_at>now()
 union all select 'Events',e.id,e.title,e.description,h.slug,'',to_tsvector('english',e.title||' '||e.description) from public.events e join public.hubs h on e.hub_id=h.id where e.ends_at>now()
 )
 select k,id,title,left(info,200),s,handle from docs where (section='All' or k=section) and (scope='' or s=scope)
 and (term='' or vec @@ websearch_to_tsquery('english',term) or strpos(lower(title||' '||handle),lower(term))>0 or title % term)
 order by ts_rank(vec,websearch_to_tsquery('english',term)) desc,similarity(title,term) desc,title,id limit 50
$$;
revoke execute on function wc.search(text,text,text) from public;
grant usage on schema extensions to weconnect_api;
grant execute on function wc.search(text,text,text) to weconnect_api;
create function wc.report_info(r uuid) returns table(subject uuid,excerpt text)
language sql stable security definer set search_path='' as $$
 select case target_type when 'post' then (select author_id from public.posts where id=target_id)
 when 'comment' then (select author_id from public.comments where id=target_id)
 when 'message' then (select sender_id from public.messages where id=target_id)
 when 'job' then (select posted_by from public.jobs where id=target_id) else target_id end,
 left(case target_type when 'post' then (select title||' · '||body from public.posts where id=target_id)
 when 'comment' then (select body from public.comments where id=target_id)
 when 'message' then (select body from public.messages where id=target_id)
 when 'job' then (select title||' · '||description from public.jobs where id=target_id)
 else (select display_name||' · '||coalesce(bio,'') from public.users where id=target_id) end,1000)
 from public.reports where id=r and status='open' and wc.staff(hub_id)
$$;
revoke execute on function wc.report_info(uuid) from public;
grant execute on function wc.report_info(uuid) to weconnect_api;
