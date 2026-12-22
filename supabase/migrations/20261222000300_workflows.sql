begin;
set local search_path=public;
create function wc.provision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.users(id,username,display_name) values(new.id,'u_'||left(replace(new.id::text,'-',''),28),'New member');
 insert into public.accounts(user_id) values(new.id);
 insert into public.user_settings(user_id) values(new.id);
 return new;
end $$;
create trigger provision after insert on auth.users for each row execute function wc.provision();

create function wc.start_hub() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.parent_hub_id is not null and exists(select from public.hubs where id=new.parent_hub_id and parent_hub_id is not null) then raise exception 'Only one level of sub-hubs'; end if;
 insert into public.hub_members(hub_id,user_id,role) values(new.id,new.owner_id,'owner');
 return new;
end $$;
create trigger initialize after insert on hubs for each row execute function wc.start_hub();
create function wc.count_members() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.hubs set member_count=member_count+
 case when new.status in ('active','muted') then 1 else 0 end-
 case when old.status in ('active','muted') then 1 else 0 end where id=coalesce(new.hub_id,old.hub_id);
 return null;
end $$;
create trigger count_members after insert or delete or update of status on hub_members for each row execute function wc.count_members();

create function wc.join_hub(h uuid) returns text language plpgsql security definer set search_path='' as $$
declare mode text; s text:='active';
begin
 if not wc.active() then raise insufficient_privilege; end if;
 select type into strict mode from public.hubs where id=h for update;
 if mode='invite' then
 delete from public.hub_invites where hub_id=h and user_id=auth.uid() and expires_at>now();
 if not found then raise insufficient_privilege; end if;
 elsif mode='request' then s:='pending'; end if;
 insert into public.hub_members(hub_id,user_id,status) values(h,auth.uid(),s);
 return s;
end $$;

create function wc.revise() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.post_versions(post_id,snapshot) values(old.id,to_jsonb(old));
 new.edited_at=now(); new.updated_at=now(); new.link_preview=null; return new;
end $$;
create trigger history before update of title,body,link_url,tags on posts for each row execute function wc.revise();
create function wc.options_required() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.type='poll' and (select count(*) from public.poll_options where post_id=new.id) not between 2 and 6 then raise exception 'Poll requires 2–6 options'; end if; return null;
end $$;
create constraint trigger options_required after insert on posts deferrable initially deferred for each row execute function wc.options_required();

create function wc.nest() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.parent_id is not null then
 select depth+1 into strict new.depth from public.comments where id=new.parent_id and post_id=new.post_id and removed_at is null;
 end if; return new;
end $$;
create trigger nest before insert on comments for each row execute function wc.nest();
create function wc.tally() returns trigger language plpgsql security definer set search_path='' as $$
declare delta int; t uuid;
begin
 if tg_table_name='comments' then
 delta=case when tg_op<>'DELETE' and new.removed_at is null then 1 else 0 end-case when tg_op<>'INSERT' and old.removed_at is null then 1 else 0 end;
 update public.posts set comment_count=comment_count+delta,
 accepted_answer_id=case when new.removed_at is not null and accepted_answer_id=new.id then null else accepted_answer_id end
 where id=coalesce(new.post_id,old.post_id);
 else
 delta=coalesce(new.value,0)-coalesce(old.value,0); t=coalesce(new.target_id,old.target_id);
 case coalesce(new.target_type,old.target_type)
 when 'post' then update public.posts set score=score+delta where id=t;
 when 'comment' then update public.comments set score=score+delta where id=t;
 when 'resource' then update public.resources set vote_score=vote_score+delta where id=t;
 end case;
 end if;return null;
end $$;
create trigger replies after insert or delete or update of removed_at on comments for each row execute function wc.tally();
create trigger scores after insert or delete or update of value on votes for each row execute function wc.tally();
create function wc.accept_answer(p uuid,c uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.posts set accepted_answer_id=c where id=p and type='question' and author_id=auth.uid() and wc.thread(p,true)
 and exists(select from public.comments where post_id=p and id=c and removed_at is null);
 if not found then raise insufficient_privilege; end if;
end $$;
create function wc.rsvp(e uuid,s text) returns text language plpgsql security definer set search_path='' as $$
declare ev public.events; prev text;
begin
 select * into strict ev from public.events where id=e for update;
 if not wc.contribute(ev.hub_id) or s not in ('going','interested','not_going') or ev.starts_at<=now()
 or (s<>'not_going' and ev.registration_deadline<=now()) then raise insufficient_privilege; end if;
 select status into prev from public.event_rsvps where event_id=e and user_id=auth.uid();
 if s='going' and prev is distinct from 'going' and ev.capacity<=(select count(*) from public.event_rsvps where event_id=e and status='going') then s='waitlisted'; end if;
 insert into public.event_rsvps(event_id,user_id,status) values(e,auth.uid(),s)
 on conflict(event_id,user_id) do update set status=excluded.status,created_at=case when event_rsvps.status=excluded.status then event_rsvps.created_at else now() end;
 if prev='going' and s<>'going' then
 update public.event_rsvps set status='going' where event_id=e and user_id=(
 select r.user_id from public.event_rsvps r join public.hub_members m on m.user_id=r.user_id and m.hub_id=ev.hub_id
 join public.accounts a on a.user_id=r.user_id where r.event_id=e and r.status='waitlisted' and m.status='active' and a.banned_at is null
 order by r.created_at,r.user_id limit 1);
 end if; return s;
end $$;
create function wc.remind() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from public.delivery_queue where event_id=new.event_id and user_id=new.user_id and sent_at is null;
 if new.status='going' then
 insert into public.delivery_queue(user_id,event_id,dedupe_key,due_at,kind)
 select new.user_id,new.event_id,new.event_id::text||':'||new.user_id::text||':'||hours||':'||channel,
 starts_at-make_interval(hours=>hours),channel from public.events cross join unnest(array[24,1]) hours cross join unnest(array['email','in_app']) channel
 where id=new.event_id and starts_at-make_interval(hours=>hours)>now() on conflict do nothing;
 end if;return null;
end $$;
create trigger reminder after insert or update of status on event_rsvps for each row execute function wc.remind();

create function wc.screen_job() returns trigger language plpgsql security definer set search_path='' as $$
begin
 new.company_verified=wc.employer() and exists(select from public.accounts where user_id=new.posted_by and verified_company=new.company_name);
 if concat_ws(' ',new.title,new.description,new.requirements) ~* '(upfront fee|pay to apply|wire transfer|gift cards?|send crypto)' then new.status='flagged'; end if; return new;
end $$;
create trigger screen before insert on jobs for each row execute function wc.screen_job();

-- Resolve the hub from the object, never trust a client-supplied routing hint.
create function wc.route_report() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 case new.target_type
 when 'post' then select hub_id into strict new.hub_id from public.posts where id=new.target_id;
 when 'comment' then select p.hub_id into strict new.hub_id from public.comments c join public.posts p on p.id=c.post_id where c.id=new.target_id;
 when 'job' then select hub_id into strict new.hub_id from public.jobs where id=new.target_id;
 when 'profile' then perform from public.users where id=new.target_id; if not found then raise insufficient_privilege; end if;
 when 'message' then perform from public.messages where id=new.target_id; if not found then raise insufficient_privilege; end if;
 end case;
 new.severity=case new.reason when 'scam' then 4 when 'harassment' then 4 when 'misinformation' then 3 when 'spam' then 2 else 1 end;
 return new;
end $$;
create trigger route before insert on reports for each row execute function wc.route_report();
create function wc.moderate(h uuid,op text,t uuid,r uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare subject uuid; item uuid; kind text;
begin
 if not wc.staff(h) then raise insufficient_privilege; end if;
 perform from public.hubs where id=h for update;
 if r is not null then
 select target_id,target_type into strict item,kind from public.reports where id=r and hub_id is not distinct from h and status='open' for update;
 subject=case kind when 'post' then (select author_id from public.posts where id=item)
 when 'comment' then (select author_id from public.comments where id=item)
 when 'job' then (select posted_by from public.jobs where id=item)
 when 'message' then (select sender_id from public.messages where id=item) else item end;
 if t is distinct from (case when op in ('warn','mute7','mute30','ban','platform_ban') then subject else item end) then raise insufficient_privilege; end if;
 end if;
 case
 when op='dismiss' and r is not null then null;
 when op in ('promote','demote') and wc.staff(h,true) then
 update public.hub_members set role=case op when 'promote' then 'moderator' else 'member' end where hub_id=h and user_id=t and role<>'owner' and status='active';
 when op='approve' then update public.hub_members set status='active',joined_at=now() where hub_id=h and user_id=t and status='pending';
 when op in ('mute7','mute30','ban','warn','unmute') then
 perform from public.hub_members where hub_id=h and user_id=t and (role='member' or (role='moderator' and wc.staff(h,true))) and status<>'banned';
 if not found then raise insufficient_privilege; end if;
 if op='warn' then insert into public.notifications(user_id,type,payload) values(t,'moderation',jsonb_build_object('hub',h,'action',op));
 else update public.hub_members set status=case op when 'ban' then 'banned' when 'unmute' then 'active' else 'muted' end,
 muted_until=case op when 'mute7' then now()+interval '7 days' when 'mute30' then now()+interval '30 days' end where hub_id=h and user_id=t and status<>'pending'; end if;
 when op='platform_ban' and wc.admin() then update public.accounts set banned_at=now() where user_id=t and not is_admin;
 when op in ('pin','unpin','lock','unlock','remove_post') then
 if op='pin' and (select count(*) from public.posts where hub_id=h and is_pinned and id<>t)>=2 then raise exception 'Two pins maximum'; end if;
 update public.posts set is_pinned=case when op='pin' then true when op in ('unpin','remove_post') then false else is_pinned end,
 is_locked=case when op='lock' then true when op='unlock' then false else is_locked end,
 removed_at=case when op='remove_post' then now() else removed_at end where hub_id=h and id=t and removed_at is null;
 when op='remove_comment' then update public.comments set removed_at=now() where id=t and post_id in (select id from public.posts where hub_id=h);
 when op in ('approve_resource','reject_resource') then update public.resources set status=case op when 'approve_resource' then 'approved' else 'rejected' end where id=t and hub_id=h;
 when op in ('close_job','approve_job') then update public.jobs set status=case op when 'close_job' then 'closed' else 'active' end where id=t and hub_id=h and (op='close_job' or status='flagged');
 else raise insufficient_privilege;
 end case;
 if not found then raise insufficient_privilege; end if;
 update public.reports set handled_by=auth.uid(),status=case op when 'dismiss' then 'dismissed' else 'actioned' end where id=r;
 insert into public.moderation_actions(actor_id,hub_id,action,target_id,report_id) values(auth.uid(),h,op,t,r);
end $$;
revoke execute on all functions in schema wc from public;
grant execute on function wc.join_hub(uuid),wc.rsvp(uuid,text),wc.moderate(uuid,text,uuid,uuid),wc.accept_answer(uuid,uuid) to weconnect_api;
commit;
