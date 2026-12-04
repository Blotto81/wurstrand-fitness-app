alter table public.wrc_arena_challenges add column if not exists chase_attempts integer not null default 0, add column if not exists chase_goal numeric;
alter table public.wrc_arena_results add column if not exists chase_seq integer;
alter table public.wrc_arena_challenges add constraint wrc_arena_chase_rules check (chase_attempts between 0 and 5 and (chase_attempts=0 or (kind='duel' and mechanic='best' and metric='manual' and invitation_only and not auto_score and (chase_goal is null or (chase_goal>target and chase_goal<=1000000000000)))));
create unique index if not exists wrc_arena_chase_seq_idx on public.wrc_arena_results(challenge_id,chase_seq) where chase_seq is not null;
CREATE OR REPLACE FUNCTION public.wrc_arena_command(actor text, action text, cid uuid, payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c public.wrc_arena_challenges%rowtype; m public.wrc_arena_members%rowtype; old public.wrc_arena_requests%rowtype;
 d date:=(now() at time zone 'Europe/Berlin')::date; rd date; v numeric; rid uuid; other text; req uuid; response jsonb; stopdate date; merged jsonb; chase_limit integer; chase_goal_value numeric; leader text; high_value numeric; high_seq integer; last_seq integer; used integer;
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
  if (payload->>'event_date') is null or (payload->>'event_date')::date not between d-2 and d then response:=jsonb_build_object('claimed',false);
  elsif exists(select 1 from public.wrc_arena_wursti_history where person=actor and (event_key=payload->>'event_key' or shown_at>now()-interval '7 days' or category=payload->>'category' and shown_at>now()-interval '21 days')) then response:=jsonb_build_object('claimed',false);
  else insert into public.wrc_arena_wursti_history(person,event_key,category)values(actor,payload->>'event_key',payload->>'category');response:=jsonb_build_object('claimed',true);end if;
 elsif action='create' then
  if (payload->>'starts_on')::date<d then raise exception 'Neue Challenges beginnen frühestens heute';end if;
  chase_limit:=coalesce((payload->>'chase_attempts')::integer,0);
  chase_goal_value:=(payload->>'chase_goal')::numeric;
  if chase_limit<>0 and (chase_limit not between 1 and 5 or payload->>'kind' is distinct from 'duel' or payload->>'metric' is distinct from 'manual' or payload->>'mechanic' is distinct from 'best' or not coalesce((payload->>'invitation_only')::boolean,false) or coalesce((payload->>'auto_score')::boolean,false) or (payload->>'starts_on')::date is distinct from d or jsonb_array_length(coalesce(payload->'invitees','[]'))<>1 or chase_goal_value is not null and (chase_goal_value::text in ('NaN','Infinity','-Infinity') or chase_goal_value<=(payload->>'target')::numeric or chase_goal_value>1000000000000)) then raise exception 'Rekordjagd: ein Gegner, gültige Startmarke und Enddatum erforderlich';end if;
  insert into public.wrc_arena_challenges(creator,title,description,kind,mechanic,metric,unit,target,increment,starts_on,ends_on,auto_score,invitation_only,strict_streak,habit,previous_id,monthly_stages,chase_attempts,chase_goal)
  values(actor,trim(payload->>'title'),coalesce(payload->>'description',''),payload->>'kind',payload->>'mechanic',payload->>'metric',payload->>'unit',(payload->>'target')::numeric,coalesce((payload->>'increment')::numeric,0),(payload->>'starts_on')::date,(payload->>'ends_on')::date,coalesce((payload->>'auto_score')::boolean,false),coalesce((payload->>'invitation_only')::boolean,false),coalesce((payload->>'strict_streak')::boolean,false),coalesce((payload->>'habit')::boolean,false),(payload->>'previous_id')::uuid,coalesce((payload->>'monthly_stages')::boolean,false),chase_limit,chase_goal_value) returning * into c;
  insert into public.wrc_arena_members(challenge_id,person,status,joined_on,continue_through)values(c.id,actor,'active',c.starts_on,case when c.monthly_stages then (date_trunc('month',c.starts_on)+interval '1 month - 1 day')::date end);
  for other in select jsonb_array_elements_text(coalesce(payload->'invitees','[]')) loop
   if other=actor or c.kind='personal' then raise exception 'Ungültige Einladung';end if;
   insert into public.wrc_arena_members(challenge_id,person,status,invite_expires_at)values(c.id,other,'invited',((coalesce(c.ends_on,c.starts_on+14)+1)::timestamp at time zone 'Europe/Berlin'));
  end loop;
  if c.chase_attempts>0 then insert into public.wrc_arena_results(challenge_id,person,day,value,chase_seq) values(c.id,actor,d,c.target,1);end if;
  if c.monthly_stages then insert into public.wrc_arena_stages values(c.id,c.starts_on,(date_trunc('month',c.starts_on)+interval '1 month - 1 day')::date);end if;
  response:=jsonb_build_object('id',c.id);
 else
  select * into c from public.wrc_arena_challenges where id=cid for update;if not found then raise exception 'Challenge nicht gefunden';end if;
  select * into m from public.wrc_arena_members where challenge_id=cid and person=actor;
  stopdate:=public.wrc_arena_amount_end(cid,case when c.kind='team' then null else actor end);
  if action in ('join','invite','withdraw','edit','delete','continue') and (c.ended_on is not null or c.ends_on<d or stopdate is not null and action<>'withdraw') then raise exception 'Challenge bereits abgeschlossen';end if;
  case action
  when 'join' then
   if c.kind='personal' or coalesce(m.status,'') in ('active','withdrawn','declined') or c.invitation_only and m.status is distinct from 'invited' or m.invite_expires_at<=now() or c.kind='duel' and c.metric='manual' and c.chase_attempts=0 and d>c.starts_on then raise exception 'Teilnahme nicht möglich';end if;
   insert into public.wrc_arena_members(challenge_id,person,status,joined_on,start_mode,continue_through)values(cid,actor,'active',greatest(d,c.starts_on),case when c.kind='join' and c.mechanic='progressive' and payload->>'start_mode'='individual' then 'individual' else 'calendar' end,case when c.monthly_stages then (date_trunc('month',greatest(d,c.starts_on))+interval '1 month - 1 day')::date end)
   on conflict(challenge_id,person)do update set status='active',joined_on=excluded.joined_on,start_mode=excluded.start_mode,continue_through=excluded.continue_through,updated_at=now();
  when 'invite' then
   if c.creator<>actor or c.kind='personal' or c.chase_attempts>0 or payload->>'person'=actor then raise exception 'Einladung nicht möglich';end if;
   insert into public.wrc_arena_members(challenge_id,person,status,invite_expires_at)values(cid,payload->>'person','invited',((coalesce(c.ends_on,d+14)+1)::timestamp at time zone 'Europe/Berlin'));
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
  when 'chase-attempt' then
   if c.chase_attempts=0 or c.ended_on is not null or d<c.starts_on or d>c.ends_on or m.status is distinct from 'active' or (select count(*) from public.wrc_arena_members where challenge_id=cid and status='active')<>2 then raise exception 'Duell ist nicht aktiv';end if;
   select person,value,chase_seq into leader,high_value,high_seq from public.wrc_arena_results where challenge_id=cid and chase_seq is not null order by value desc,chase_seq asc limit 1;
   select max(chase_seq) into last_seq from public.wrc_arena_results where challenge_id=cid;
   if leader=actor then raise exception 'Dein Gegenüber ist am Zug';end if;
   if (payload->>'seq')::integer is distinct from last_seq then raise exception 'Spielstand geändert. Bitte erneut versuchen';end if;
   select count(*) into used from public.wrc_arena_results where challenge_id=cid and person=actor and chase_seq>high_seq and day=d;
   if used>=c.chase_attempts then raise exception 'Heute sind deine Versuche ausgeschöpft';end if;
   v:=(payload->>'value')::numeric;
   if v is null or v<0 or v>1000000000000 or v::text in ('NaN','Infinity','-Infinity') then raise exception 'Ungültige Leistung';end if;
   insert into public.wrc_arena_results(challenge_id,person,day,value,chase_seq) values(cid,actor,d,v,last_seq+1) returning id into rid;
   if c.chase_goal is not null and v>=c.chase_goal then update public.wrc_arena_challenges set ended_on=d where id=cid;end if;
  when 'record' then
   if c.chase_attempts>0 then raise exception 'Bitte Rekordjagd-Versuch nutzen';end if;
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
   if c.creator<>actor or (c.chase_attempts>0 and action='edit') or c.revision is distinct from (payload->>'revision')::integer or c.auto_score and c.starts_on<=d or exists(select 1 from public.wrc_arena_members where challenge_id=cid and person<>actor and joined_on is not null) then raise exception 'Regeln gesperrt oder Stand veraltet';end if;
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
end $function$
;