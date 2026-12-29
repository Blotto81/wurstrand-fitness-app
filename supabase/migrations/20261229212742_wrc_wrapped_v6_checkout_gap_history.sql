CREATE OR REPLACE FUNCTION public.get_wrc_wrapped(p_year integer, p_player text, p_mode text DEFAULT 'personal'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  today date := (current_timestamp at time zone 'Europe/Berlin')::date;
  names text[] := array['Thorsten','Basti','Marian','Fabi'];
  r public.wrc_wrapped_years%rowtype;
  days jsonb := '{}'::jsonb;
  first_release_day integer := case when p_year>=2027 then 27 else 25 end;
  name text;
  available boolean;
  personal_available boolean;
  team_available boolean;
  payload jsonb;
begin
  if p_year is null or p_year<2026 or p_year>extract(year from today)::integer then raise exception 'Jahr nicht verfügbar'; end if;
  if p_player is null or not p_player=any(names) then raise exception 'Unbekannter Spieler'; end if;
  if p_mode is null or p_mode not in ('personal','team') then raise exception 'Unbekannte Show'; end if;
  perform pg_advisory_xact_lock(8262026,p_year);
  select * into r from public.wrc_wrapped_years where year=p_year;
  if not found then
    foreach name in array names loop days:=days||jsonb_build_object(name,first_release_day+floor(random()*(32-first_release_day))::integer);end loop;
    days:=days||jsonb_build_object('team',first_release_day+floor(random()*(32-first_release_day))::integer);
    insert into public.wrc_wrapped_years(year,release_days,cutoff) values(p_year,days,make_date(p_year,12,23)) returning * into r;
  end if;
  personal_available:=today between make_date(p_year,12,greatest(first_release_day,(r.release_days->>p_player)::integer)) and make_date(p_year,12,31);
  team_available:=today between make_date(p_year,12,greatest(first_release_day,(r.release_days->>'team')::integer)) and make_date(p_year,12,31);
  available:=case when p_mode='team' then team_available else personal_available end;
  if available and r.snapshot is null then
    -- One MVCC statement captures all inputs together; the year lock prevents device races.
    select jsonb_build_object(
      'version',case when p_year>=2027 then 6 else 5 end,'year',p_year,'through',r.cutoff,'players',to_jsonb(names),
      'entries',coalesce((select jsonb_agg(jsonb_build_object('date',e.date,'person',e.person,'steps',e.steps,'bike',e.bike,'squats',e.squats,'pushups',e.pushups,'exercise',e.exercise) order by e.date,e.person,e.id) from public.entries e where e.date>='2026-05-01' and e.date<=r.cutoff::text and e.person=any(names)),'[]'::jsonb),
      'dailys',coalesce((select jsonb_agg(jsonb_build_object('player',d.player,'daily_id',d.daily_id,'completed_date',d.completed_date) order by d.completed_date,d.id) from public.daily_history d where d.completed_date<=r.cutoff and d.player=any(names)),'[]'::jsonb),
      'bonuses',coalesce((select jsonb_agg(b) from (select recipient,gift_date,points from public.wrc_birthday_gifts where gift_date<=r.cutoff union all select player,event_date,points from public.wrc_holiday_events where event_date<=r.cutoff union all select player,found_date,points from public.wrc_easter_finds where found_date<=r.cutoff) b),'[]'::jsonb),
      'games',coalesce((select jsonb_agg(g) from (select 'dart' as kind,g.id::text as id,g.game_date::date as date,x.player,x.place from public.dart_games g join public.dart_results x on x.game_id=g.id where g.game_date::date<=r.cutoff and x.player=any(names) union all select 'uno',g.id::text,g.game_date::date,x.player,x.place from public.uno_games g join public.uno_results x on x.game_id=g.id where g.game_date::date<=r.cutoff and x.player=any(names)) g),'[]'::jsonb),
      'dart_games',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'game_date',g.game_date,'created_at',g.created_at,'mode',g.mode) order by g.game_date,g.id) from public.dart_games g where g.game_date between make_date(p_year,1,1) and r.cutoff and g.mode in ('WRC Caller 301','WRC Caller 501') and exists (select 1 from public.dart_results x where x.game_id=g.id and x.player=any(names) and x.place between 1 and 6)),'[]'::jsonb),
      'dart_throws',coalesce((select jsonb_agg(jsonb_build_object('game_id',t.game_id,'player',t.player,'turn_number',t.turn_number,'dart_position',t.dart_position,'scored_value',t.scored_value,'is_bust',t.is_bust) order by t.game_id,t.player,t.turn_number,t.dart_position,t.id) from public.dart_throws t join public.dart_games g on g.id=t.game_id where g.game_date between make_date(p_year,1,1) and r.cutoff and g.mode in ('WRC Caller 301','WRC Caller 501') and t.player=any(names) and exists (select 1 from public.dart_results x where x.game_id=g.id and x.player=t.player and x.place between 1 and 6)),'[]'::jsonb),
      'dart_gap_history',case when p_year>=2027 then coalesce((
        select jsonb_agg(jsonb_build_object(
          'id',g.id,'mode',g.mode,'game_date',g.game_date,
          'dart_results',coalesce((select jsonb_agg(jsonb_build_object('player',dr.player,'place',dr.place) order by dr.place,dr.player) from public.dart_results dr where dr.game_id=g.id),'[]'::jsonb),
          'throws',coalesce((select jsonb_agg(jsonb_build_array(t.player,t.turn_number,t.dart_position,t.scored_value,t.is_bust) order by t.turn_number,t.dart_position,t.id) from public.dart_throws t where t.game_id=g.id),'[]'::jsonb)
        ) order by g.game_date,g.id)
        from public.dart_games g where g.game_date<=r.cutoff and g.mode in ('WRC Caller 301','WRC Caller 501')
          and exists(select 1 from public.dart_throws t where t.game_id=g.id)
      ),'[]'::jsonb) else '[]'::jsonb end,
      'easter',coalesce((select jsonb_agg(jsonb_build_object('event_year',f.event_year,'player',f.player,'found_date',f.found_date,'points',f.points,'egg_id',f.egg_id) order by f.event_year,f.egg_id) from public.wrc_easter_finds f where f.found_date<=r.cutoff),'[]'::jsonb),
      'halloween',coalesce((select jsonb_agg(h order by h.event_year,h.player) from public.wrc_halloween_runs h where h.status='complete' and h.completed_date<=r.cutoff),'[]'::jsonb),
      'arena_sources',public.wrc_arena_snapshot(),
      'history',public.wrc_historical_totals()
    ) into payload;
    update public.wrc_wrapped_years set snapshot=payload,frozen_at=current_timestamp where year=p_year returning * into r;
  end if;
  return jsonb_build_object('year',p_year,'player',p_player,'mode',p_mode,'available',available,'personal_available',personal_available,'team_available',team_available,'server_date',today,'cutoff',r.cutoff,'frozen_at',case when available then r.frozen_at else null end,'snapshot',case when available then r.snapshot else null end);
end $function$;
