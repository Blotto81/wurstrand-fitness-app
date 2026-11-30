-- Locked follow-up: align validation, monthly periods, invitations and message dates.
alter table public.wrc_arena_challenges add constraint arena_habit_daily check(not habit or metric='manual' and mechanic='daily' and target=1),
 add constraint arena_month_period check(mechanic<>'monthly' or date_trunc('month',starts_on)=date_trunc('month',ends_on));
-- Modify the reviewed definition without changing its release ACL.
do $patch$
declare source text;
begin
 source:=pg_get_functiondef('public.wrc_arena_command(text,text,uuid,jsonb)'::regprocedure);
 source:=replace(source, 'if (payload->>''event_date'')::date not between d-2 and d then', 'if (payload->>''event_date'') is null or (payload->>''event_date'')::date not between d-2 and d then');
 source:=replace(source, 'when ''decline'' then', $insert$when 'invite' then
   if c.creator<>actor or c.kind='personal' or payload->>'person'=actor then raise exception 'Einladung nicht möglich';end if;
   insert into public.wrc_arena_members(challenge_id,person,status,invite_expires_at)values(cid,payload->>'person','invited',((coalesce(c.ends_on,d+14)+1)::timestamp at time zone 'Europe/Berlin'));
  when 'decline' then$insert$);
 execute source;
end $patch$;
