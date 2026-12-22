begin;
create function wc.set_skills(names text[]) returns void language plpgsql security definer set search_path='' as $$
declare label text; pos int:=0; sid uuid;
begin
 if not wc.active() or cardinality(names)>15 then raise insufficient_privilege; end if;
 perform from public.users where id=auth.uid() for update;
 delete from public.user_skills where user_id=auth.uid() and skill_id not in (select id from public.skills where name=any(names));
 foreach label in array names loop
 if length(trim(label))=0 then raise invalid_parameter_value; end if;
 insert into public.skills(name) values(label) on conflict(name) do nothing;
 select id into strict sid from public.skills where name=label;
 if not exists(select from public.user_skills where user_id=auth.uid() and skill_id=sid) then
 select min(i) into pos from generate_series(1,15) i where not exists(select from public.user_skills where user_id=auth.uid() and slot=i);
 insert into public.user_skills(user_id,skill_id,slot) values(auth.uid(),sid,pos);
 end if;
 end loop;
end $$;
create function wc.counts(p uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select case when wc.thread(p) then jsonb_build_object(
 'votes',(select count(*) from public.votes where post_id=p),
 'poll',(select jsonb_object_agg(id,n) from (select o.id,count(v.user_id) n from public.poll_options o left join public.poll_votes v on v.option_id=o.id where o.post_id=p group by o.id) x),
 'reactions',(select jsonb_object_agg(reaction_type,n) from (select reaction_type,count(*) n from public.reactions where post_id=p group by reaction_type) x)) end
$$;
create function wc.notify_community() returns trigger language plpgsql security definer set search_path='' as $$
declare h uuid; p uuid; recipient uuid; content text;
begin
 if tg_table_name='posts' then
 h=new.hub_id;p=new.id;content=new.title||' '||new.body;
 else
 p=new.post_id;content=new.body;
 select hub_id,author_id into h,recipient from public.posts where id=p;
 if new.parent_id is not null then select author_id into recipient from public.comments where id=new.parent_id;end if;
 end if;
 insert into public.notifications(user_id,type,payload)
 select u.id,case when u.id=recipient then 'replies' else 'mentions' end,jsonb_build_object('post',p,'hub',h)
 from public.users u join public.hub_members m on m.user_id=u.id and m.hub_id=h
 left join public.hub_preferences pref on pref.hub_id=h and pref.user_id=u.id
 where u.id<>new.author_id and m.status in ('active','muted') and coalesce(pref.frequency,'all')<>'muted'
 and (u.id=recipient or (u.discoverable and u.username in (select x[1] from regexp_matches(lower(content),'@([a-z0-9_]{3,30})\M','g') x)));
 return null;
end $$;
create trigger notify_post after insert on public.posts for each row execute function wc.notify_community();
create trigger notify_comment after insert on public.comments for each row execute function wc.notify_community();
create function wc.post_limit() returns trigger language plpgsql security definer set search_path='' as $$
declare recent int; fresh boolean;
begin
 if auth.uid() is null then return new; end if;
 if new.author_id<>auth.uid() or not wc.verified() then raise insufficient_privilege; end if;
 select created_at>now()-interval '7 days' into fresh from public.users where id=auth.uid() for update;
 select count(*) into recent from public.activity where user_id=auth.uid() and created_at>now()-interval '10 minutes' and kind in ('posts','comments');
 if recent>=(case when fresh then 12 else 45 end) or exists(select from public.posts where author_id=auth.uid() and body=new.body and title=to_jsonb(new)->>'title' and body<>'' and created_at>now()-interval '5 minutes')
 or exists(select from public.comments where author_id=auth.uid() and body=new.body and created_at>now()-interval '5 minutes') then raise exception 'rate_limit';end if;
 return new;
end $$;
create trigger post_limit before insert on public.posts for each row execute function wc.post_limit();
create trigger comment_limit before insert on public.comments for each row execute function wc.post_limit();
revoke execute on function wc.set_skills(text[]),wc.counts(uuid),wc.notify_community(),wc.post_limit() from public,anon,authenticated;
grant execute on function wc.set_skills(text[]),wc.counts(uuid) to weconnect_api;
commit;
create function wc.active_count(h uuid) returns bigint language sql stable security definer set search_path='' as $$
 select count(distinct user_id) from public.activity where hub_id=h and wc.visible(h) and created_at>=now()-interval '7 days'
$$;
revoke all on function wc.active_count(uuid) from public;
grant execute on function wc.active_count(uuid) to weconnect_api;
