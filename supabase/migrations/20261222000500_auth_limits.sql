begin;
create function wc.auth_attempt(key_hash text, ceiling int) returns boolean
language plpgsql security definer set search_path='' as $$
declare total int;
begin
 if key_hash !~ '^[a-f0-9]{64}$' or ceiling not between 1 and 60 then raise invalid_parameter_value; end if;
 insert into public.rate_limits as r(bucket,hits,expires_at)
 values(key_hash,1,now()+interval '15 minutes')
 on conflict(bucket) do update set
 hits=case when r.expires_at<=now() then 1 else least(1000,r.hits+1) end,
 expires_at=case when r.expires_at<=now() then now()+interval '15 minutes' else r.expires_at end
 returning hits into total;
 if total=ceiling+1 then
 insert into public.security_events(kind,subject_hash) values('auth_limit',key_hash);
 end if;
 return total<=ceiling;
end $$;
revoke all on function wc.auth_attempt(text,int) from public,anon,authenticated;
grant execute on function wc.auth_attempt(text,int) to weconnect_api;
commit;
