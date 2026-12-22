begin;
insert into auth.users(id,email,email_confirmed_at) select md5('phase4-'||i)::uuid,i||'@example.test',now() from generate_series(1,3)i;
update users set discoverable=true;
set local role weconnect_api;
do $$
declare a uuid:=md5('phase4-1')::uuid;b uuid:=md5('phase4-2')::uuid;c uuid:=md5('phase4-3')::uuid;h uuid;e uuid;chat uuid;p uuid;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 insert into hubs(name,slug,description,type,owner_id) values('Studio','studio','Design','request',a) returning id into h;
 insert into events(hub_id,title,description,starts_at,ends_at,timezone,location_type,capacity) values(h,'Private meeting','Team discussion',now()+interval '3 days',now()+interval '4 days','UTC','online',1) returning id into e;
 insert into event_access(event_id,online_url) values(e,'https://example.test/private');
 perform wc.rsvp(e,'going');
 insert into files(path,purpose,bytes,mime) values(a::text||'/doc.pdf','attachment',512,'application/pdf');
 chat=wc.send(b,'Hello');
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform wc.connect(a,'accept_chat');
 perform wc.join_hub(h);
 if exists(select from wc.search('Private','Events','')) then raise exception 'Private search leak';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform wc.moderate(h,'approve',b);
 perform wc.send(b,'For you',a::text||'/doc.pdf');
 if (select count(*) from wc.growth(h,7))<>7 then raise exception 'Missing growth';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if not exists(select from wc.search('Private','Events','')) then raise exception 'Member search failed';end if;
 if not exists(select from files) then raise exception 'Missing file';end if;
 if wc.rsvp(e,'going')<>'waitlisted' or exists(select from event_access) then raise exception 'Meeting leaked';end if;
 perform set_config('request.jwt.claim.sub',c::text,true);
 if exists(select from files) or wc.can_sign(a::text||'/doc.pdf') then raise exception 'Attachment leaked';end if;
 begin perform from public.claim_wc_reminders();raise exception 'Unprivileged reminder claim';exception when insufficient_privilege then null;end;
end $$;
reset role;
update delivery_queue set due_at=now()-interval '1 minute';
do $$
begin
 if (select count(*) from public.claim_wc_reminders())<>2 then raise exception 'Expected two emails';end if;
 if exists(select from public.claim_wc_reminders()) then raise exception 'Duplicate claim';end if;
 if (select count(*) from notifications where type='events')<>2 then raise exception 'Expected two in-app reminders';end if;
end $$;
rollback;
