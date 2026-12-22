begin;
set local role weconnect_api;
do $$
declare k text:=repeat('b',64);
begin
 if not wc.auth_attempt(k,1) then raise exception 'First request refused'; end if;
 if wc.auth_attempt(k,1) then raise exception 'Limit missed'; end if;
end $$;
set local role authenticated;
do $$
begin
 perform wc.auth_attempt(repeat('b',64),1);
 raise exception 'Browser role reached limiter';
exception when insufficient_privilege then null; end $$;
rollback;
