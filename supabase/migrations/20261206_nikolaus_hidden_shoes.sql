CREATE OR REPLACE FUNCTION public.claim_wrc_holiday_pre_spring(p_event text,p_player text,p_choice integer DEFAULT NULL::integer,p_egg_slot integer DEFAULT NULL::integer)
RETURNS SETOF public.wrc_holiday_events
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
declare
 d date := (current_timestamp at time zone 'Europe/Berlin')::date;
 y integer := extract(year from d)::integer;
 outcome integer;
begin
 if p_event='halloween' then raise exception 'Bitte die WRC aktualisieren und das Labyrinth öffnen'; end if;
 if p_event='nikolaus' then
  if y<2026 or to_char(d,'MM-DD')<>'12-06' then raise exception 'Der Nikolausschuh öffnet am 6. Dezember'; end if;
  if p_player is null or p_player not in ('Thorsten','Fabi','Marian','Basti') then raise exception 'Unbekannter Spieler'; end if;
  if p_choice is null or p_choice not in (0,1) or p_egg_slot is not null then raise exception 'Bitte einen Nikolausschuh auswählen'; end if;
  -- Before 2027 the selected food is the outcome. Afterwards, assign the two
  -- hidden contents fairly at claim time; only the first receipt can persist.
  outcome := case when y<2027 then p_choice else (p_choice + floor(random()*2)::integer) % 2 end;
  insert into public.wrc_holiday_events(event_type,event_year,player,event_date,points,choice,result,nikolaus_version)
  values('nikolaus',y,p_player,d,case when outcome=0 then -1 else 1 end,outcome,null,2)
  on conflict(event_type,event_year,player) do nothing;
  return query select r.* from public.wrc_holiday_events r where r.event_type='nikolaus' and r.event_year=y and r.player=p_player;
  return;
 end if;
 return query select * from public.claim_wrc_holiday_legacy(p_event,p_player,p_choice,p_egg_slot);
end $function$;