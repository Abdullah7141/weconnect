begin;
set local search_path=public;
create function wc.active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.accounts where user_id=auth.uid() and banned_at is null)
$$;
create function wc.verified() returns boolean language sql stable security definer set search_path='' as $$
 select wc.active() and exists(select from auth.users where id=auth.uid() and email_confirmed_at is not null)
$$;
create function wc.admin() returns boolean language sql stable security definer set search_path='' as $$
 select wc.verified() and exists(select from public.accounts where user_id=auth.uid() and is_admin)
$$;
create function wc.employer() returns boolean language sql stable security definer set search_path='' as $$
 select wc.verified() and exists(select from public.accounts a join auth.users u on a.user_id=u.id
 where a.user_id=auth.uid() and a.verified_at is not null and lower(split_part(u.email,'@',2))=a.verified_domain)
$$;
create function wc.member(h uuid,writing boolean default false) returns boolean language sql stable security definer set search_path='' as $$
 select wc.active() and exists(select from public.hub_members where hub_id=h and user_id=auth.uid()
 and (status='active' or (status='muted' and (not writing or muted_until<=now()))))
$$;
create function wc.staff(h uuid,owner_only boolean default false) returns boolean language sql stable security definer set search_path='' as $$
 select wc.admin() or (wc.verified() and exists(select from public.hub_members where hub_id=h and user_id=auth.uid()
 and status='active' and (role='owner' or (role='moderator' and not owner_only))))
$$;
create function wc.visible(h uuid) returns boolean language sql stable security definer set search_path='' as $$
 select wc.admin() or wc.member(h) or exists(select from public.hubs where id=h and type='public')
$$;
create function wc.contribute(h uuid) returns boolean language sql stable security definer set search_path='' as $$
 select wc.verified() and wc.member(h,true)
$$;
create function wc.profile(u uuid) returns boolean language sql stable security definer set search_path='' as $$
 select wc.admin() or (wc.active() and u=auth.uid()) or exists(select from public.users p join public.accounts a on a.user_id=p.id
 where p.id=u and a.banned_at is null and (p.discoverable or (p.open_to_work and wc.employer())))
$$;
create function wc.thread(p uuid,writing boolean default false) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.posts where id=p and removed_at is null and
 case when writing then wc.contribute(hub_id) and not is_locked else wc.visible(hub_id) end)
$$;
create function wc.target(k text,t uuid) returns boolean language sql stable security definer set search_path='' as $$
 select case k when 'post' then wc.thread(t,true)
 when 'comment' then exists(select from public.comments where id=t and removed_at is null and wc.thread(post_id,true))
 when 'resource' then exists(select from public.resources where id=t and status='approved' and wc.contribute(hub_id)) else false end
$$;
create function wc.chat(c uuid) returns boolean language sql stable security definer set search_path='' as $$
 select wc.active() and exists(select from public.conversations where id=c and auth.uid() in (initiator,recipient))
$$;
create function wc.hiring(j uuid) returns boolean language sql stable security definer set search_path='' as $$
 select wc.employer() and exists(select from public.jobs where id=j and posted_by=auth.uid() and wc.member(hub_id,true))
$$;
create function wc.owns_file(f text,k text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.files where path=f and owner_id=auth.uid() and purpose=k)
$$;
revoke execute on all functions in schema wc from public;
grant execute on all functions in schema wc to anon,authenticated,weconnect_api;
create policy directory on users for select using(wc.profile(id));
create policy personal on user_settings for select using(wc.active() and user_id=auth.uid());
create policy identity on accounts for select using(user_id=auth.uid() or wc.admin());
create policy dictionary on skills for select using(true);
create policy directory on user_skills for select using(wc.profile(user_id));
create policy catalog on hubs for select using(true);
create policy roster on hub_members for select using(wc.staff(hub_id) or (wc.active() and user_id=auth.uid()) or
 (status='active' and wc.visible(hub_id) and wc.profile(user_id)));
create policy invitation on hub_invites for select using(wc.staff(hub_id) or user_id=auth.uid());
create policy personal on hub_preferences for select using(user_id=auth.uid() and wc.active());
create policy feed on posts for select using((removed_at is null and wc.visible(hub_id)) or wc.staff(hub_id));
create policy history on post_versions for select using(exists(select from posts where id=post_id and wc.staff(hub_id)));
create policy discussion on comments for select using((removed_at is null and wc.thread(post_id)) or exists(select from posts where id=post_id and wc.staff(hub_id)));
create policy personal on votes for select using(user_id=auth.uid() and wc.active());
create policy personal on reactions for select using(user_id=auth.uid() and wc.active());
create policy poll on polls for select using(wc.thread(post_id));
create policy options on poll_options for select using(wc.thread(post_id));
create policy ballot on poll_votes for select using(user_id=auth.uid() and wc.thread(post_id));
create policy listing on events for select using(wc.visible(hub_id));
create policy attendee on event_rsvps for select using(exists(select from events e where e.id=event_id and
 (user_id=auth.uid() or e.host_id=auth.uid() or wc.staff(e.hub_id) or (status='going' and wc.profile(user_id)))));
create policy registered on event_access for select using(wc.active() and exists(select from events e where e.id=event_access.event_id and
 (e.host_id=auth.uid() or wc.staff(e.hub_id) or exists(select from event_rsvps r where r.event_id=e.id and r.user_id=auth.uid() and r.status='going' and wc.member(e.hub_id)))));
create policy board on jobs for select using((status='active' and expires_at>now() and wc.visible(hub_id)) or wc.hiring(id) or wc.staff(hub_id));
create policy own_uploads on files for select using(owner_id=auth.uid() and wc.active());
create policy illustrations on post_images for select using(wc.thread(post_id));
create policy candidates on job_applications for select using((applicant_id=auth.uid() and wc.active()) or wc.hiring(job_id));
create policy library on resources for select using((status='approved' and wc.visible(hub_id)) or wc.staff(hub_id) or (submitted_by=auth.uid() and wc.active()));
create policy parties on connections for select using(wc.active() and (requester_id=auth.uid() or (addressee_id=auth.uid() and status<>'blocked')));
create policy parties on conversations for select using(wc.chat(id));
create policy self on conversation_participants for select using(user_id=auth.uid() and wc.chat(conversation_id));
create policy parties on messages for select using(wc.chat(conversation_id));
create policy inbox on notifications for select using(user_id=auth.uid() and wc.active());
create policy queue on reports for select using(wc.staff(hub_id));
create policy audit on moderation_actions for select using(wc.admin());
create policy directory on endorsements for select using(wc.profile(endorsee_id) and wc.profile(endorser_id));
create policy bookmarks on saved_items for select using(user_id=auth.uid() and wc.active() and wc.thread(target_id));
create policy personal on activity for select using((user_id=auth.uid() and wc.active()) or wc.admin());
create policy catalog on plans for select using(true);
create policy billing on subscriptions for select using((user_id=auth.uid() and wc.active()) or wc.staff(hub_id,true));
create policy flags on feature_flags for select using(true);
create policy system on delivery_queue for select using(false);
create policy security on security_events for select using(wc.admin());
create policy system on rate_limits for select using(false);

-- Only the backend's constrained role may mutate. No blanket UPDATE or INSERT.
grant update(username,display_name,headline,bio,avatar_url,banner_url,role_title,industry,company,years_experience,portfolio_links,open_to_work,discoverable) on users to weconnect_api;
create policy edit on users for update to weconnect_api using(id=auth.uid() and wc.active());
grant update(location,visibility_settings,digest,onboarded_at) on user_settings to weconnect_api;
create policy edit on user_settings for update to weconnect_api using(user_id=auth.uid() and wc.active());
grant insert,delete on user_skills,hub_preferences,saved_items to weconnect_api;
create policy own on user_skills for all to weconnect_api using(user_id=auth.uid() and wc.active());
create policy own on hub_preferences for all to weconnect_api using(user_id=auth.uid() and wc.member(hub_id));
create policy own on saved_items for all to weconnect_api using(user_id=auth.uid() and wc.active() and wc.thread(target_id));
grant insert(slug,name,description,rules,type,parent_hub_id,owner_id,cover_url,tags,industry,location),
 update(slug,name,description,rules,type,cover_url,tags,industry,location) on hubs to weconnect_api;
create policy create_hub on hubs for insert to weconnect_api with check(owner_id=auth.uid() and wc.verified() and (parent_hub_id is null or wc.staff(parent_hub_id,true)));
create policy manage on hubs for update to weconnect_api using(wc.staff(id,true));
grant insert,delete on hub_invites to weconnect_api;
create policy invite on hub_invites for all to weconnect_api using(wc.staff(hub_id));
grant insert(hub_id,type,title,body,link_url,tags),update(title,body,link_url,tags) on posts to weconnect_api;
create policy publish on posts for insert to weconnect_api with check(author_id=auth.uid() and wc.contribute(hub_id));
create policy revise on posts for update to weconnect_api using(author_id=auth.uid() and wc.thread(id,true) and created_at>=now()-interval '15 minutes');
grant insert(post_id,parent_id,body) on comments to weconnect_api;
create policy reply on comments for insert to weconnect_api with check(author_id=auth.uid() and wc.thread(post_id,true));
grant insert(target_type,target_id,value),update(value),delete on votes to weconnect_api;
grant insert(target_type,target_id,reaction_type),delete on reactions to weconnect_api;
create policy vote on votes for all to weconnect_api using(user_id=auth.uid() and wc.target(target_type,target_id));
create policy react on reactions for all to weconnect_api using(user_id=auth.uid() and wc.target(target_type,target_id));
grant insert(post_id,option_id) on poll_votes to weconnect_api;
create policy cast_vote on poll_votes for insert to weconnect_api with check(wc.thread(post_id,true) and exists(select from polls p where p.post_id=poll_votes.post_id and (deadline is null or deadline>now())));
grant insert(post_id,deadline) on polls to weconnect_api;
grant insert(post_id,position,label) on poll_options to weconnect_api;
grant insert(post_id,position,path) on post_images to weconnect_api;
create policy poll_create on polls for insert to weconnect_api with check(exists(select from posts where id=post_id and type='poll' and author_id=auth.uid() and wc.thread(id,true) and created_at=now()));
create policy option_create on poll_options for insert to weconnect_api with check(exists(select from posts where id=post_id and type='poll' and author_id=auth.uid() and wc.thread(id,true) and created_at=now()));
create policy attach on post_images for insert to weconnect_api with check(wc.owns_file(path,'image') and exists(select from posts where id=post_id and author_id=auth.uid() and wc.thread(id,true) and created_at=now()));
grant insert(hub_id,title,description,starts_at,ends_at,timezone,location_type,location_text,capacity,registration_deadline,thread_id) on events to weconnect_api;
create policy host on events for insert to weconnect_api with check(wc.contribute(hub_id) and (thread_id is null or exists(select from posts p where p.id=thread_id and p.hub_id=events.hub_id and p.author_id=auth.uid())));
grant insert on event_access to weconnect_api;
create policy host on event_access for insert to weconnect_api with check(exists(select from events where id=event_id and host_id=auth.uid() and wc.contribute(hub_id)));
grant insert(hub_id,title,company_name,description,requirements,job_type,location,remote_policy,pay_min,pay_max,currency,application_method,external_url,expires_at,status) on jobs to weconnect_api;
create policy hire on jobs for insert to weconnect_api with check(wc.employer() and wc.contribute(hub_id) and status in ('draft','active','flagged'));
grant insert(job_id,resume_path,cover_note),update(stage) on job_applications to weconnect_api;
create policy apply on job_applications for insert to weconnect_api with check(wc.owns_file(resume_path,'resume') and exists(select from jobs where id=job_id and status='active' and application_method='internal' and expires_at>now() and posted_by<>auth.uid() and wc.contribute(hub_id)));
create policy pipeline on job_applications for update to weconnect_api using(wc.hiring(job_id));
grant insert(hub_id,title,url,file_path,description) on resources to weconnect_api;
create policy submit on resources for insert to weconnect_api with check(wc.contribute(hub_id) and (file_path is null or wc.owns_file(file_path,'resource')));
grant update(read_at) on notifications to weconnect_api;
create policy mark on notifications for update to weconnect_api using(user_id=auth.uid() and wc.active());
grant update(last_read_at) on conversation_participants to weconnect_api;
create policy seen on conversation_participants for update to weconnect_api using(user_id=auth.uid() and wc.chat(conversation_id));
grant insert(reason,target_type,target_id,details) on reports to weconnect_api;
create policy flag on reports for insert to weconnect_api with check(wc.active() and reporter_id=auth.uid());
commit;
