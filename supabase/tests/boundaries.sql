begin;
set local search_path=public;
insert into auth.users(id,email,email_confirmed_at) select md5('boundary-'||n)::uuid,'test'||n||'@example.test',now() from generate_series(1,3)n;
update users set discoverable=true;
set local role weconnect_api;
do $$
declare h uuid; p uuid; q uuid; first_reply uuid; second_reply uuid; third_reply uuid;
 me uuid:=md5('boundary-1')::uuid; peer uuid:=md5('boundary-2')::uuid; stranger uuid:=md5('boundary-3')::uuid;
begin
 perform set_config('request.jwt.claim.sub',me::text,true);
 insert into hubs(name,description,type,slug,owner_id) values('Boundary','Cases','public','boundary',me) returning id into h;
 insert into posts(hub_id,title,type,body) values(h,'Poll','poll','Choose') returning id into p;
 insert into polls(post_id) values(p);
 insert into poll_options(post_id,position,label) values(p,1,'One'),(p,2,'Two');
 set constraints all immediate;
 begin
 insert into posts(hub_id,title,type,body) values(h,'Incomplete','poll','Choose');
 raise exception 'Incomplete poll allowed';
 exception when raise_exception then if sqlerrm<>'Poll requires 2–6 options' then raise; end if; end;
 insert into poll_votes(post_id,option_id) select p,id from poll_options where post_id=p and position=1;
 begin
 insert into poll_votes(post_id,option_id) select p,id from poll_options where post_id=p and position=2;
 raise exception 'Second ballot allowed'; exception when unique_violation then null; end;
 insert into comments(post_id,body) values(p,'One') returning id into first_reply;
 insert into comments(post_id,body,parent_id) values(p,'Two',first_reply) returning id into second_reply;
 insert into comments(post_id,body,parent_id) values(p,'Three',second_reply) returning id into third_reply;
 begin
 insert into comments(post_id,body,parent_id) values(p,'Four',third_reply);
 raise exception 'Fourth level allowed'; exception when check_violation then null; end;
 perform wc.moderate(h,'lock',p);
 begin
 insert into comments(post_id,body) values(p,'Locked');
 raise exception 'Locked reply allowed'; exception when insufficient_privilege then null; end;
 perform wc.send(peer,'Request');
 begin
 perform wc.send(peer,'Another');
 raise exception 'Request spam allowed'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',peer::text,true);
 perform wc.connect(me,'accept_chat');
 perform wc.send(me,'Reply');
 perform wc.connect(me,'block');
 perform set_config('request.jwt.claim.sub',me::text,true);
 begin
 perform wc.send(peer,'Blocked');
 raise exception 'Block bypassed'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',stranger::text,true);
 if exists(select from messages) then raise exception 'Private messages disclosed'; end if;
 perform wc.join_hub(h);
 perform set_config('request.jwt.claim.sub',me::text,true);
 perform wc.moderate(h,'mute7',stranger);
 perform set_config('request.jwt.claim.sub',stranger::text,true);
 begin
 insert into posts(hub_id,title,type,body) values(h,'Muted','discussion','test');
 raise exception 'Muted user posted'; exception when insufficient_privilege then null; end;
end $$;
rollback;
