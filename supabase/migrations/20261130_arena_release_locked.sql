-- Release preparation only. All RPC grants remain locked until the separate activation migration.
alter table public.wrc_arena_challenges add column revision integer not null default 1,
 add column monthly_stages boolean not null default false;
alter table public.wrc_arena_members add column continue_through date;
alter table public.wrc_arena_results add column revision integer not null default 1;
create index wrc_arena_previous on public.wrc_arena_challenges(previous_id);
create table public.wrc_arena_requests(request_id uuid primary key, actor text not null, action text not null, cid uuid, payload jsonb not null, response jsonb not null, created_at timestamptz not null default now());
alter table public.wrc_arena_requests enable row level security;
revoke all on public.wrc_arena_requests from public,anon,authenticated;
alter table public.wrc_arena_challenges add constraint arena_finite_target check(target::text not in ('NaN','Infinity','-Infinity') and target<=1000000000000),
 add constraint arena_finite_increment check(increment::text not in ('NaN','Infinity','-Infinity') and increment<=1000000000),
 add constraint arena_unit check(length(trim(unit)) between 1 and 40),
 add constraint arena_description check(length(description)<=1500),
 add constraint arena_best_end check(mechanic<>'best' or ends_on is not null),
 add constraint arena_streak_kind check(not strict_streak or mechanic in ('daily','progressive')),
 add constraint arena_team_kind check(kind<>'team' or mechanic in ('total','monthly','once')),
 add constraint arena_month_end check(mechanic<>'monthly' or ends_on is not null and ends_on=(date_trunc('month',ends_on)+interval '1 month - 1 day')::date),
 add constraint arena_stages_kind check(not monthly_stages or kind in ('join','personal') and mechanic in ('daily','progressive','weekly','monthly'));
alter table public.wrc_arena_results add constraint arena_value_finite check(value::text not in ('NaN','Infinity','-Infinity') and value<=1000000000000);
-- Internal helper: only transaction validation uses this; presentation and statistics use the engine.
create function public.wrc_arena_amount_end(p_cid uuid,p_person text default null) returns date language sql stable security definer set search_path='' as $$
with c as (select * from public.wrc_arena_challenges where id=p_cid and mechanic in ('total','once') and kind<>'duel' and ends_on is null),
roster as (select p.person,m.joined_on,m.left_on,m.continue_through from c cross join (values('Thorsten'),('Basti'),('Fabi'),('Marian'))p(person) left join public.wrc_arena_members m on m.challenge_id=c.id and m.person=p.person where (p_person is null or p.person=p_person) and (m.status in ('active','withdrawn') or m.status is null and c.auto_score) and (c.kind<>'personal' or p.person=c.creator)),
v as (select a.person,a.day::date as day,(to_jsonb(a)->>c.metric)::numeric as value from c join public.wrc_arena_activity_days a on c.metric<>'manual' union all select r.person,r.day,r.value from c join public.wrc_arena_results r on r.challenge_id=c.id where c.metric='manual'),
daily as (select v.day,sum(v.value) as value from c join v on true join roster m on m.person=v.person where v.day>=greatest(c.starts_on,case when c.auto_score then c.starts_on else m.joined_on end) and v.day<=least(coalesce(m.left_on,'infinity'),coalesce(m.continue_through,'infinity'),(now() at time zone 'Europe/Berlin')::date) group by v.day),
running as(select day,sum(value)over(order by day) as value from daily)
select min(day) from running,c where value>=c.target
$$;
revoke all on function public.wrc_arena_amount_end(uuid,text) from public,anon,authenticated;
create or replace function public.wrc_arena_snapshot() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('today',(now() at time zone 'Europe/Berlin')::date,'server_time',now(),
'challenges',coalesce((select jsonb_agg(c order by c.created_at desc) from public.wrc_arena_challenges c),'[]'),
'members',coalesce((select jsonb_agg(m) from public.wrc_arena_members m),'[]'),
'results',coalesce((select jsonb_agg(r) from public.wrc_arena_results r),'[]'),
'reactions',coalesce((select jsonb_agg(r) from public.wrc_arena_reactions r),'[]'),
'stages',coalesce((select jsonb_agg(s) from public.wrc_arena_stages s),'[]'),
'history',coalesce((select jsonb_agg(h) from public.wrc_arena_wursti_history h),'[]'),
'activity',coalesce((select jsonb_agg(a) from public.wrc_arena_activity_days a where a.day >=(select min(starts_on)::text from public.wrc_arena_challenges)),'[]'))
$$;
revoke all on function public.wrc_arena_snapshot() from public,anon,authenticated;
-- Device selection is a claimed identity, not authentication. RPC validates invariants, not the human identity.
create or replace function public.wrc_arena_command(actor text, action text, cid uuid, payload jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.wrc_arena_challenges%rowtype; m public.wrc_arena_members%rowtype; old public.wrc_arena_requests%rowtype;
 d date:=(now() at time zone 'Europe/Berlin')::date; rd date; v numeric; rid uuid; other text; req uuid; response jsonb; stopdate date; merged jsonb;
begin
 if actor is null or actor not in ('Thorsten','Basti','Fabi','Marian') then raise exception 'Bitte Mein Gerät auswählen'; end if;
 if jsonb_typeof(payload)<>'object' or octet_length(payload::text)>20000 then raise exception 'Ungültige Eingabe'; end if;
 req:=(payload->>'request_id')::uuid;if req is null then raise exception 'Anfragekennung fehlt'; end if;
 perform pg_advisory_xact_lock(hashtextextended(req::text,0));
 select * into old from public.wrc_arena_requests where request_id=req;
 if found then if old.actor<>actor or old.action<>action or old.cid is distinct from cid or old.payload<>payload then raise exception 'Anfragekennung bereits verwendet';end if;return old.response;end if;
 if action='remember' then
  perform pg_advisory_xact_lock(hashtextextended('arena-message:'||actor,0));
  if length(coalesce(payload->>'event_key','')) not between 1 and 150 or payload->>'category' not in ('invitation','success','award','memory','letter') then raise exception 'Ungültige Nachricht';end if;
  -- All devices share both the event key and the seven-day spacing; old corrections never become fresh events.
  if (payload->>'event_date')::date not between d-2 and d then response:=jsonb_build_object('claimed',false);
  elsif exists(select 1 from public.wrc_arena_wursti_history where person=actor and (event_key=payload->>'event_key' or shown_at>now()-interval '7 days' or category=payload->>'category' and shown_at>now()-interval '21 days')) then response:=jsonb_build_object('claimed',false);
  else insert into public.wrc_arena_wursti_history(person,event_key,category)values(actor,payload->>'event_key',payload->>'category');response:=jsonb_build_object('claimed',true);end if;
 elsif action='create' then
  if (payload->>'starts_on')::date<d then raise exception 'Neue Challenges beginnen frühestens heute';end if;
  insert into public.wrc_arena_challenges(creator,title,description,kind,mechanic,metric,unit,target,increment,starts_on,ends_on,auto_score,invitation_only,strict_streak,habit,previous_id,monthly_stages)
  values(actor,trim(payload->>'title'),coalesce(payload->>'description',''),payload->>'kind',payload->>'mechanic',payload->>'metric',payload->>'unit',(payload->>'target')::numeric,coalesce((payload->>'increment')::numeric,0),(payload->>'starts_on')::date,(payload->>'ends_on')::date,coalesce((payload->>'auto_score')::boolean,false),coalesce((payload->>'invitation_only')::boolean,false),coalesce((payload->>'strict_streak')::boolean,false),coalesce((payload->>'habit')::boolean,false),(payload->>'previous_id')::uuid,coalesce((payload->>'monthly_stages')::boolean,false)) returning * into c;
  insert into public.wrc_arena_members(challenge_id,person,status,joined_on,continue_through)values(c.id,actor,'active',c.starts_on,case when c.monthly_stages then (date_trunc('month',c.starts_on)+interval '1 month - 1 day')::date end);
  for other in select jsonb_array_elements_text(coalesce(payload->'invitees','[]')) loop
   if other=actor or c.kind='personal' then raise exception 'Ungültige Einladung';end if;
   insert into public.wrc_arena_members(challenge_id,person,status,invite_expires_at)values(c.id,other,'invited',((coalesce(c.ends_on,c.starts_on+14)+1)::timestamp at time zone 'Europe/Berlin'));
  end loop;
  if c.monthly_stages then insert into public.wrc_arena_stages values(c.id,c.starts_on,(date_trunc('month',c.starts_on)+interval '1 month - 1 day')::date);end if;
  response:=jsonb_build_object('id',c.id);
 else
  select * into c from public.wrc_arena_challenges where id=cid for update;if not found then raise exception 'Challenge nicht gefunden';end if;
  select * into m from public.wrc_arena_members where challenge_id=cid and person=actor;
  stopdate:=public.wrc_arena_amount_end(cid,case when c.kind='team' then null else actor end);
  if action in ('join','invite','withdraw','edit','delete','continue') and (c.ended_on is not null or c.ends_on<d or stopdate is not null and action<>'withdraw') then raise exception 'Challenge bereits abgeschlossen';end if;
  case action
  when 'join' then
   if c.kind='personal' or coalesce(m.status,'') in ('active','withdrawn','declined') or c.invitation_only and m.status is distinct from 'invited' or m.invite_expires_at<=now() or c.kind='duel' and c.metric='manual' and d>c.starts_on then raise exception 'Teilnahme nicht möglich';end if;
   insert into public.wrc_arena_members(challenge_id,person,status,joined_on,start_mode,continue_through)values(cid,actor,'active',greatest(d,c.starts_on),case when c.kind='join' and c.mechanic='progressive' and payload->>'start_mode'='individual' then 'individual' else 'calendar' end,case when c.monthly_stages then (date_trunc('month',greatest(d,c.starts_on))+interval '1 month - 1 day')::date end)
   on conflict(challenge_id,person)do update set status='active',joined_on=excluded.joined_on,start_mode=excluded.start_mode,continue_through=excluded.continue_through,updated_at=now();
  when 'decline' then
   if m.status is distinct from 'invited' then raise exception 'Keine offene Einladung';end if;
   update public.wrc_arena_members set status='declined',updated_at=now() where challenge_id=cid and person=actor;
  when 'withdraw' then
   if m.status is distinct from 'active' then raise exception 'Keine aktive Teilnahme';end if;
   update public.wrc_arena_members set status='withdrawn',left_on=greatest(d,joined_on),updated_at=now() where challenge_id=cid and person=actor;
  when 'continue' then
   if not c.monthly_stages or m.status is distinct from 'active' or d>m.continue_through+1 or m.continue_through>d+7 then raise exception 'Nächste Etappe ist in der letzten Woche der laufenden Etappe wählbar';end if;
   rd:=(date_trunc('month',m.continue_through)+interval '2 months - 1 day')::date;
   insert into public.wrc_arena_stages values(cid,m.continue_through+1,rd) on conflict do nothing;
   update public.wrc_arena_members set continue_through=rd,updated_at=now() where challenge_id=cid and person=actor;
  when 'record' then
   rd:=(payload->>'day')::date;v:=(payload->>'value')::numeric;rid:=(payload->>'id')::uuid;
   if c.metric<>'manual' or m.status is null or m.status not in ('active','withdrawn') or rd is null or v is null or v<0 or v::text in ('NaN','Infinity','-Infinity') or rd>d or rd<c.starts_on or rd<m.joined_on or rd>c.ends_on or rd>c.ended_on or rd>m.left_on or rd>m.continue_through or rid is null and rd>stopdate then raise exception 'Datum oder Wert außerhalb der Teilnahme';end if;
   if c.habit then v:=case when v>0 then 1 else 0 end;end if;
   if rid is null and c.habit then select id into rid from public.wrc_arena_results where challenge_id=cid and person=actor and day=rd;end if;
   if rid is null then insert into public.wrc_arena_results(challenge_id,person,day,value)values(cid,actor,rd,v)returning id into rid;
   else update public.wrc_arena_results set day=rd,value=v,updated_at=now(),revision=revision+1 where id=rid and challenge_id=cid and person=actor and (c.habit and not payload?'id' or revision=(payload->>'revision')::integer);if not found then raise exception 'Eintrag geändert. Bitte neu laden';end if;end if;
  when 'react' then
   other:=payload->>'recipient';
   if other=actor or other not in ('Thorsten','Basti','Fabi','Marian') or length(coalesce(payload->>'event_key','')) not between 1 and 150 then raise exception 'Ungültige Reaktion';end if;
   if not exists(select 1 from public.wrc_arena_members where challenge_id=cid and person=other and status in ('active','withdrawn')) and (not c.auto_score or exists(select 1 from public.wrc_arena_members where challenge_id=cid and person=other)) then raise exception 'Keine gewertete Teilnahme';end if;
   insert into public.wrc_arena_reactions(challenge_id,sender,recipient,event_key,reaction)values(cid,actor,other,payload->>'event_key',payload->>'reaction')on conflict(challenge_id,sender,recipient,event_key)do nothing;
  when 'edit','delete' then
   if c.creator<>actor or c.revision is distinct from (payload->>'revision')::integer or c.auto_score and c.starts_on<=d or exists(select 1 from public.wrc_arena_members where challenge_id=cid and person<>actor and joined_on is not null) then raise exception 'Regeln gesperrt oder Stand veraltet';end if;
   if action='delete' then
    if exists(select 1 from public.wrc_arena_challenges where previous_id=cid)then raise exception 'Challenge besitzt eine Neuauflage';end if;
    delete from public.wrc_arena_reactions where challenge_id=cid;delete from public.wrc_arena_results where challenge_id=cid;delete from public.wrc_arena_members where challenge_id=cid;delete from public.wrc_arena_stages where challenge_id=cid;delete from public.wrc_arena_challenges where id=cid;
   else
    update public.wrc_arena_challenges set title=coalesce(payload->>'title',title),description=coalesce(payload->>'description',description),target=coalesce((payload->>'target')::numeric,target),increment=coalesce((payload->>'increment')::numeric,increment),ends_on=case when payload?'ends_on' then (payload->>'ends_on')::date else ends_on end,revision=revision+1 where id=cid;
   end if;
  else raise exception 'Unbekannte Aktion';end case;
  response:=jsonb_build_object('id',cid,'result_id',rid);
 end if;
 insert into public.wrc_arena_requests(request_id,actor,action,cid,payload,response)values(req,actor,action,cid,payload,response);
 return response;
end $$;
revoke all on function public.wrc_arena_command(text,text,uuid,jsonb) from public,anon,authenticated;
