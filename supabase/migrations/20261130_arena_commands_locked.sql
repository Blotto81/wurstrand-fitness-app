alter table public.wrc_arena_challenges add column strict_streak boolean not null default false, add column habit boolean not null default false;
alter table public.wrc_arena_reactions drop constraint wrc_arena_reactions_reaction_check, add constraint wrc_arena_reactions_reaction_check check(reaction in ('cheer','clap','fire','devil')), add constraint wrc_arena_reaction_once unique(challenge_id,sender,recipient,event_key);
create function public.wrc_arena_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object('challenges',coalesce((select jsonb_agg(c) from public.wrc_arena_challenges c),'[]'::jsonb),'members',coalesce((select jsonb_agg(m) from public.wrc_arena_members m),'[]'::jsonb),'results',coalesce((select jsonb_agg(r) from public.wrc_arena_results r),'[]'::jsonb),'reactions',coalesce((select jsonb_agg(r) from public.wrc_arena_reactions r),'[]'::jsonb),'activity',coalesce((select jsonb_agg(a) from public.wrc_arena_activity_days a where a.day >= (select min(starts_on)::text from public.wrc_arena_challenges)),'[]'::jsonb))
$$;
revoke all on function public.wrc_arena_snapshot() from public,anon,authenticated;
create function public.wrc_arena_command(actor text, action text, cid uuid, payload jsonb default '{}'::jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.wrc_arena_challenges%rowtype; m public.wrc_arena_members%rowtype; d date := (now() at time zone 'Europe/Berlin')::date; rd date; v numeric; other text; rid uuid;
begin
if actor not in ('Thorsten','Basti','Fabi','Marian') or actor is null then raise exception 'Invalid player'; end if;
if action='create' then
insert into public.wrc_arena_challenges(creator,title,description,kind,mechanic,metric,unit,target,increment,starts_on,ends_on,auto_score,invitation_only,strict_streak,habit,previous_id)
values(actor,payload->>'title',coalesce(payload->>'description',''),payload->>'kind',payload->>'mechanic',payload->>'metric',payload->>'unit',(payload->>'target')::numeric,coalesce((payload->>'increment')::numeric,0),(payload->>'starts_on')::date,(payload->>'ends_on')::date,coalesce((payload->>'auto_score')::boolean,false),coalesce((payload->>'invitation_only')::boolean,false),coalesce((payload->>'strict_streak')::boolean,false),coalesce((payload->>'habit')::boolean,false),(payload->>'previous_id')::uuid) returning * into c;
if c.mechanic='best' and c.ends_on is null then raise exception 'End date required'; end if;
insert into public.wrc_arena_members(challenge_id,person,status,joined_on) values(c.id,actor,'active',greatest(d,c.starts_on));
return jsonb_build_object('id',c.id);
end if;
select * into c from public.wrc_arena_challenges where id=cid for update;
if not found then raise exception 'Challenge not found'; end if;
select * into m from public.wrc_arena_members where challenge_id=cid and person=actor;
if action in ('join','invite','withdraw','edit','delete') and (c.ended_on is not null or c.ends_on<d) then raise exception 'Challenge closed'; end if;
case action
when 'join' then
if c.kind='personal' or coalesce(m.status,'') in ('active','withdrawn','declined') or (c.invitation_only and m.status is distinct from 'invited') or m.invite_expires_at<now() then raise exception 'Cannot join'; end if;
insert into public.wrc_arena_members(challenge_id,person,status,joined_on,start_mode) values(cid,actor,'active',greatest(d,c.starts_on),case when c.kind<>'duel' and payload->>'start_mode'='individual' then 'individual' else 'calendar' end) on conflict(challenge_id,person) do update set status='active',joined_on=excluded.joined_on,start_mode=excluded.start_mode,updated_at=now();
when 'invite' then
if c.creator<>actor or c.kind='personal' then raise exception 'Cannot invite'; end if;
insert into public.wrc_arena_members(challenge_id,person,status,invite_expires_at) values(cid,payload->>'person','invited',(payload->>'expires_at')::timestamptz);
when 'decline' then
if m.status is distinct from 'invited' then raise exception 'No invitation'; end if;
update public.wrc_arena_members set status='declined',updated_at=now() where challenge_id=cid and person=actor;
when 'withdraw' then
if m.status is distinct from 'active' then raise exception 'Not active'; end if;
update public.wrc_arena_members set status='withdrawn',left_on=greatest(d,joined_on),updated_at=now() where challenge_id=cid and person=actor;
when 'record' then
rd:=(payload->>'day')::date; v:=(payload->>'value')::numeric; rid:=(payload->>'id')::uuid;
if c.metric<>'manual' or m.status is null or m.status not in ('active','withdrawn') or rd is null or v is null or v<0 or v::text in ('NaN','Infinity','-Infinity') or rd>d or rd<c.starts_on or rd<m.joined_on or rd>c.ends_on or rd>c.ended_on or rd>m.left_on then raise exception 'Invalid result'; end if;
if c.habit then v:=case when v>0 then 1 else 0 end; end if;
if rid is null then insert into public.wrc_arena_results(challenge_id,person,day,value) values(cid,actor,rd,v) returning id into rid;
else update public.wrc_arena_results set day=rd,value=v,updated_at=now() where id=rid and challenge_id=cid and person=actor; if not found then raise exception 'Result not found'; end if; end if;
when 'react' then
other:=payload->>'recipient';
if not exists(select 1 from public.wrc_arena_members where challenge_id=cid and person=other and status in ('active','withdrawn')) and not c.auto_score then raise exception 'No recipient'; end if;
if length(coalesce(payload->>'event_key','')) not between 1 and 150 then raise exception 'Invalid event'; end if;
insert into public.wrc_arena_reactions(challenge_id,sender,recipient,event_key,reaction) values(cid,actor,other,payload->>'event_key',payload->>'reaction') on conflict(challenge_id,sender,recipient,event_key) do nothing;
when 'edit' then
if c.creator<>actor or exists(select 1 from public.wrc_arena_members where challenge_id=cid and person<>actor and joined_on is not null) then raise exception 'Rules locked'; end if;
update public.wrc_arena_challenges set title=coalesce(payload->>'title',title),description=coalesce(payload->>'description',description),target=coalesce((payload->>'target')::numeric,target),increment=coalesce((payload->>'increment')::numeric,increment),ends_on=case when payload?'ends_on' then (payload->>'ends_on')::date else ends_on end where id=cid;
when 'delete' then
if c.creator<>actor or exists(select 1 from public.wrc_arena_members where challenge_id=cid and person<>actor and joined_on is not null) then raise exception 'Rules locked'; end if;
delete from public.wrc_arena_reactions where challenge_id=cid;
delete from public.wrc_arena_results where challenge_id=cid;
delete from public.wrc_arena_members where challenge_id=cid;
delete from public.wrc_arena_stages where challenge_id=cid;
delete from public.wrc_arena_challenges where id=cid;
else raise exception 'Unknown command';
end case;
return jsonb_build_object('id',cid,'result_id',rid);
end $$;
revoke all on function public.wrc_arena_command(text,text,uuid,jsonb) from public,anon,authenticated;