begin;
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
set local search_path = public, extensions;
create schema wc;
revoke all on schema wc from public;
create role weconnect_api nologin noinherit nobypassrls;
grant weconnect_api to postgres;
grant usage on schema public, auth, wc to weconnect_api;
grant usage on schema wc to anon, authenticated;
grant execute on function auth.uid() to weconnect_api;

create table users (
 id uuid primary key references auth.users on delete cascade,
 username text unique not null check(username ~ '^[a-z0-9_]{3,30}$'),
 display_name varchar(80) not null check(length(trim(display_name))>0),
 headline varchar(120), bio varchar(800), avatar_url text, banner_url text,
 role_title text, industry text, company text, years_experience smallint check(years_experience between 0 and 100),
 portfolio_links text[] not null default '{}', open_to_work boolean not null default false,
 discoverable boolean not null default false,
 search_vector tsvector generated always as (to_tsvector('english',username||' '||display_name||' '||coalesce(headline,''))) stored,
 created_at timestamptz default now() not null, updated_at timestamptz default now() not null
);
create table user_settings (
 user_id uuid primary key references users on delete cascade, location text,
 visibility_settings jsonb not null default '{"location":false,"email":false,"receipts":false}',
 digest text default 'weekly' check(digest in ('daily','weekly','off')),
 onboarded_at timestamptz, updated_at timestamptz default now() not null
);
create table accounts (
 user_id uuid primary key references users on delete cascade,
 is_admin boolean not null default false, banned_at timestamptz,
 verified_domain text, verified_company text, verified_at timestamptz,
 check(verified_at is null or (verified_company is not null and verified_domain is not null))
);
create table skills(id uuid primary key default gen_random_uuid(), name varchar(60) unique not null);
create table user_skills(
 user_id uuid references users on delete cascade, skill_id uuid references skills,
 slot smallint not null check(slot between 1 and 15), unique(user_id,slot), primary key(user_id,skill_id)
);
create table hubs(
 id uuid primary key default gen_random_uuid(), slug varchar(80) not null unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 name varchar(100) not null, description varchar(2000) not null, rules text not null default '',
 type text not null check(type in ('public','request','invite')), parent_hub_id uuid references hubs,
 owner_id uuid not null references users, cover_url text, tags text[] not null default '{}',
 industry text, location text, member_count int not null default 0 check(member_count>=0),
 search_vector tsvector generated always as (to_tsvector('english',name||' '||description)) stored,
 created_at timestamptz not null default now()
);
create table hub_members(
 hub_id uuid references hubs on delete cascade, user_id uuid references users on delete cascade,
 role text not null default 'member' check(role in ('member','moderator','owner')),
 status text not null default 'active' check(status in ('active','pending','muted','banned')),
 muted_until timestamptz, joined_at timestamptz not null default now(), primary key(hub_id,user_id)
);
create unique index single_owner on hub_members(hub_id) where role='owner';
create table hub_invites(
 hub_id uuid references hubs on delete cascade, user_id uuid references users on delete cascade,
 expires_at timestamptz not null, primary key(hub_id,user_id)
);
create table hub_preferences(
 hub_id uuid, user_id uuid, frequency text not null check(frequency in ('all','mentions','muted')),
 primary key(hub_id,user_id),foreign key(hub_id,user_id) references hub_members on delete cascade
);
create table posts(
 id uuid primary key default gen_random_uuid(), hub_id uuid not null references hubs on delete cascade,
 author_id uuid not null default auth.uid() references users on delete cascade,
 type text not null check(type in ('question','discussion','share','poll','achievement')),
 title varchar(220) not null check(trim(title)<>''), body varchar(30000) not null,
 link_url text check(link_url ~ '^https?://'), link_preview jsonb, tags text[] not null default '{}' check(cardinality(tags)<=5),
 is_pinned boolean not null default false, is_locked boolean not null default false,
 score int not null default 0, comment_count int not null default 0,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), edited_at timestamptz,
 removed_at timestamptz, accepted_answer_id uuid,
 search_vector tsvector generated always as (to_tsvector('english',title||' '||body)) stored
);
create table post_versions(
 id bigint generated always as identity primary key, post_id uuid not null references posts on delete cascade,
 snapshot jsonb not null, created_at timestamptz not null default now()
);
create table comments(
 id uuid primary key default gen_random_uuid(), post_id uuid not null references posts on delete cascade,
 parent_id uuid, author_id uuid not null default auth.uid() references users on delete cascade,
 body varchar(8000) not null check(trim(body)<>''), depth smallint not null default 1 check(depth between 1 and 3),
 score int not null default 0,created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 removed_at timestamptz, unique(post_id,id), foreign key(post_id,parent_id) references comments(post_id,id) on delete cascade
);
alter table posts add foreign key(id,accepted_answer_id) references comments(post_id,id) on delete set null (accepted_answer_id);
-- Generated references enforce real FKs for polymorphic targets.
create table votes(
 user_id uuid default auth.uid() references users on delete cascade, target_type text check(target_type in ('post','comment','resource')),
 target_id uuid, value smallint not null check(value in (-1,1)),
 post_id uuid generated always as (case when target_type='post' then target_id end) stored references posts on delete cascade,
 comment_id uuid generated always as (case when target_type='comment' then target_id end) stored references comments on delete cascade,
 primary key(user_id,target_type,target_id)
);
create table reactions(
 user_id uuid default auth.uid() references users on delete cascade,target_type text check(target_type in ('post','comment')),target_id uuid,
 reaction_type text check(reaction_type in ('helpful','insightful','congrats')),
 post_id uuid generated always as (case when target_type='post' then target_id end) stored references posts on delete cascade,
 comment_id uuid generated always as (case when target_type='comment' then target_id end) stored references comments on delete cascade,
 primary key(user_id,target_type,target_id,reaction_type)
);
create table polls(post_id uuid primary key references posts on delete cascade,deadline timestamptz);
create table poll_options(
 id uuid primary key default gen_random_uuid(),post_id uuid not null references polls on delete cascade,
 position smallint not null check(position between 1 and 6), label varchar(160) not null,
 unique(post_id,position),unique(post_id,id)
);
create table poll_votes(
 post_id uuid, user_id uuid default auth.uid() references users on delete cascade, option_id uuid not null,
 primary key(post_id,user_id),foreign key(post_id,option_id) references poll_options(post_id,id) on delete cascade
);
create table events(
 id uuid primary key default gen_random_uuid(), hub_id uuid not null references hubs on delete cascade,
 host_id uuid not null default auth.uid() references users on delete cascade,
 title varchar(200) not null, description text not null, starts_at timestamptz not null, ends_at timestamptz not null,
 timezone text not null, location_type text not null check(location_type in ('online','physical','hybrid')),
 location_text text, capacity int check(capacity>0), registration_deadline timestamptz,
 thread_id uuid unique references posts on delete set null, created_at timestamptz not null default now(),
 check(ends_at>starts_at and registration_deadline<=starts_at)
);
create table event_access(event_id uuid primary key references events on delete cascade, online_url text check(online_url ~ '^https://'),address text);
create table event_rsvps(
 event_id uuid references events on delete cascade,user_id uuid default auth.uid() references users on delete cascade,
 status text not null check(status in ('going','interested','not_going','waitlisted')),
 created_at timestamptz not null default now(),primary key(event_id,user_id)
);
create table jobs(
 id uuid primary key default gen_random_uuid(),hub_id uuid not null references hubs on delete cascade,
 posted_by uuid not null default auth.uid() references users on delete cascade,
 title varchar(180) not null,company_name text not null default 'Confidential',company_verified boolean not null default false,
 description text not null, requirements text not null,job_type text not null check(job_type in ('full-time','part-time','contract','freelance','mentorship','collaboration')),
 location text, remote_policy text check(remote_policy in ('remote','hybrid','onsite')),
 pay_min numeric(14,2) check(pay_min>=0),pay_max numeric(14,2) check(pay_max>=0 and pay_max>=pay_min),
 currency text not null default 'USD' check(currency ~ '^[A-Z]{3}$'),
 application_method text not null check(application_method in ('internal','external')), external_url text,
 expires_at timestamptz not null,status text not null default 'draft' check(status in ('draft','active','closed','flagged')),
 created_at timestamptz not null default now(),check(application_method='internal' or (external_url is not null and external_url ~ '^https://'))
);
create table files(
 path text primary key,owner_id uuid not null default auth.uid() references users on delete cascade,
 purpose text not null check(purpose in ('resume','attachment','image','resource')),
 mime text not null, bytes int not null check(bytes between 1 and 10485760),alt text,
 check(purpose<>'resume' or (mime='application/pdf' and bytes<=5242880)),
 check(mime not like 'image/%' or coalesce(trim(alt),'')<>'')
);
create table post_images(
 post_id uuid references posts on delete cascade,position smallint check(position between 1 and 5),
 path text not null references files on delete cascade, primary key(post_id,position)
);
create table job_applications(
 id uuid primary key default gen_random_uuid(),job_id uuid not null references jobs on delete cascade,
 applicant_id uuid not null default auth.uid() references users on delete cascade,resume_path text not null references files on delete cascade,
 cover_note varchar(2000),stage text not null default 'applied' check(stage in ('applied','shortlisted','rejected','hired')),
 created_at timestamptz not null default now(),unique(job_id,applicant_id)
);
create table resources(
 id uuid primary key default gen_random_uuid(),hub_id uuid not null references hubs on delete cascade,
 submitted_by uuid not null default auth.uid() references users on delete cascade,title text not null,
 url text check(url ~ '^https?://'), file_path text references files on delete cascade,description text,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 vote_score int not null default 0,check(num_nonnulls(url,file_path)=1)
);
alter table votes add resource_id uuid generated always as (case when target_type='resource' then target_id end) stored references resources on delete cascade;
create table connections(
 requester_id uuid references users on delete cascade,addressee_id uuid references users on delete cascade,
 status text not null check(status in ('pending','accepted','blocked')),primary key(requester_id,addressee_id),check(requester_id<>addressee_id)
);
create table conversations(
 id uuid primary key default gen_random_uuid(), initiator uuid not null references users on delete cascade,
 recipient uuid not null references users on delete cascade,accepted_at timestamptz,check(initiator<>recipient)
);
create unique index one_thread on conversations(least(initiator,recipient),greatest(initiator,recipient));
create table conversation_participants(
 conversation_id uuid references conversations on delete cascade,user_id uuid references users on delete cascade,
 last_read_at timestamptz,primary key(conversation_id,user_id)
);
create table messages(
 id uuid primary key default gen_random_uuid(), conversation_id uuid not null references conversations on delete cascade,
 sender_id uuid not null default auth.uid() references users on delete cascade,body varchar(8000),attachment_path text references files on delete cascade,
 created_at timestamptz not null default now(),check(coalesce(trim(body),'')<>'' or attachment_path is not null)
);
create table notifications(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references users on delete cascade,
 type text not null check(type in ('mentions','replies','events','jobs','moderation','system')),
 payload jsonb not null,read_at timestamptz,created_at timestamptz not null default now()
);
create table reports(
 id uuid primary key default gen_random_uuid(), reporter_id uuid default auth.uid() references users on delete set null,
 target_type text not null check(target_type in ('post','comment','profile','job','message')),target_id uuid not null,
 hub_id uuid references hubs on delete cascade,reason text not null check(reason in ('spam','harassment','misinformation','scam','off-topic','other')),
 severity smallint not null default 1,details varchar(2000),status text not null default 'open' check(status in ('open','actioned','dismissed')),
 handled_by uuid references users on delete set null,created_at timestamptz not null default now()
);
create unique index single_open_report on reports(reporter_id,target_type,target_id) where status='open';
create table moderation_actions(
 id bigint generated always as identity primary key,actor_id uuid references users on delete set null,
 report_id uuid references reports on delete set null,hub_id uuid references hubs on delete set null,
 action text not null,target_id uuid not null,details jsonb default '{}',created_at timestamptz not null default now()
);
create table endorsements(
 endorser_id uuid default auth.uid() references users on delete cascade,endorsee_id uuid,skill_id uuid,
 primary key(endorser_id,endorsee_id,skill_id),foreign key(endorsee_id,skill_id) references user_skills on delete cascade,
 check(endorser_id<>endorsee_id)
);
create table saved_items(
 user_id uuid default auth.uid() references users on delete cascade,target_type text default 'post' check(target_type='post'),
 target_id uuid references posts on delete cascade,primary key(user_id,target_type,target_id)
);
create table activity(
 id bigint generated always as identity primary key,user_id uuid references users on delete cascade,
 hub_id uuid references hubs on delete cascade,profile_id uuid references users on delete cascade,kind text not null,
 created_at timestamptz not null default now()
);
create table plans(code text primary key,features jsonb not null);
insert into plans values ('free','{"joins":10,"owned":1,"posts":null}'),
 ('pro','{"joins":null,"analytics":true,"priority":true,"featured":true}'),
 ('hub_plus','{"branding":true,"ticketing":true,"moderators":null,"analytics":true}'),
 ('employer','{"credits":0,"featured_jobs":true,"ats":true}');
create table subscriptions(id uuid primary key default gen_random_uuid(),user_id uuid references users on delete cascade,
 hub_id uuid references hubs on delete cascade,plan text not null references plans,expires_at timestamptz,check(num_nonnulls(user_id,hub_id)=1));
create table feature_flags(name text primary key,enabled boolean not null default false);
insert into feature_flags(name) values ('billing'),('plan_limits'),('ticketing'),('job_credits');
create table delivery_queue(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references users on delete cascade,
 event_id uuid references events on delete cascade,dedupe_key text unique not null,due_at timestamptz not null,
 kind text not null, sent_at timestamptz,attempts int not null default 0
);
create table security_events(id bigint generated always as identity primary key,kind text not null,subject_hash text,
 created_at timestamptz not null default now());
create table rate_limits(bucket text primary key,hits int not null,expires_at timestamptz not null);
create index post_feed on posts(hub_id,created_at desc,id desc);
create index post_rank on posts(hub_id,score desc,id);
create index author_posts on posts(author_id,created_at desc);
create index thread on comments(post_id,parent_id,created_at,id);
create index inbox on notifications(user_id,read_at,created_at desc,id);
create index post_fts on posts using gin(search_vector);
create index hub_fts on hubs using gin(search_vector);
create index user_fts on users using gin(search_vector);
create index hub_fuzzy on hubs using gin(name gin_trgm_ops);
create index user_fuzzy on users using gin(display_name gin_trgm_ops);
create index job_fts on jobs using gin(to_tsvector('english',title||' '||description));
create index event_fts on events using gin(to_tsvector('english',title||' '||description));
create index membership on hub_members(user_id,status,hub_id);
create index upcoming on events(hub_id,starts_at,id);
create index openings on jobs(hub_id,status,expires_at,id);
create index ats on job_applications(job_id,stage,created_at,id);
create index chat on messages(conversation_id,created_at desc,id);
create index participation on conversation_participants(user_id,conversation_id);
create index report_queue on reports(status,hub_id,severity desc,target_id);
create index recent_activity on activity(hub_id,created_at,user_id);
create index reminders on delivery_queue(due_at) where sent_at is null;
create index waitlist on event_rsvps(event_id,status,created_at,user_id);
create index target_votes on votes(target_type,target_id);
create index library on resources(hub_id,status,vote_score desc,id);
create index edits on post_versions(post_id,created_at desc);
create index options_count on poll_votes(option_id);
-- Scope changes to this migration's tables, including on shared Supabase projects.
do $$
declare t text;
begin
 foreach t in array string_to_array('users user_settings accounts skills user_skills hubs hub_members hub_invites hub_preferences posts post_versions comments votes reactions polls poll_options poll_votes events event_access event_rsvps jobs files post_images job_applications resources connections conversations conversation_participants messages notifications reports moderation_actions endorsements saved_items activity plans subscriptions feature_flags delivery_queue security_events rate_limits',' ') loop
 execute format('alter table public.%I add column if not exists created_at timestamptz not null default now()',t);
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated,weconnect_api',t);
 execute format('grant select on public.%I to anon,authenticated,weconnect_api',t);
 execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;
commit;
