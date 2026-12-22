begin;
insert into auth.users(id,email,email_confirmed_at) select md5('demo-test-'||n)::uuid,'case'||n||'@example.test',now() from generate_series(1,2)n;
update users set discoverable=true,username='peer' where id=md5('demo-test-2')::uuid;
set local role weconnect_api;
do $$
declare a uuid:=md5('demo-test-1')::uuid;b uuid:=md5('demo-test-2')::uuid;h uuid;p uuid;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform wc.set_skills(array['Design','React']);
 perform wc.set_skills(array['React','Writing']);
 if (select count(*) from user_skills where user_id=a)<>2 then raise exception 'Skill update failed';end if;
 insert into hubs(slug,name,owner_id,type,description) values('private-design','Design',a,'request','test') returning id into h;
 insert into posts(hub_id,type,title,body) values(h,'discussion','Image','Sample') returning id into p;
 perform wc.add_image('post',p,a::text||'/test.webp',100,'A sample');
 if not exists(select from community_images) then raise exception 'Author image missing';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform wc.join_hub(h);
 if exists(select from community_images) then raise exception 'Private media leaked';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform wc.moderate(h,'approve',b);
 insert into comments(post_id,body) values(p,'Welcome @peer');
 perform set_config('request.jwt.claim.sub',b::text,true);
 if not exists(select from community_images) or not exists(select from notifications where type='mentions') then raise exception 'Member media or notification missing';end if;
 begin
 perform wc.add_image('post',p,b::text||'/test.webp',100,'Intrusion');
 raise exception 'Member modified foreign post';exception when insufficient_privilege then null;end;
end $$;
rollback;
