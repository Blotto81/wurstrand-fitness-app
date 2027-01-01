-- Existing encrypted envelopes and oracle receipts are preserved.
create or replace function public.wrc_letter_readable(d date,y integer)
returns boolean language sql immutable set search_path='' as $$
 select y>=2027 and (d=make_date(y,7,1) or d between make_date(y,12,30) and make_date(y,12,31));
$$;
revoke all on function public.wrc_letter_readable(date,integer) from public,anon,authenticated;

create or replace function public.wrc_newyear_clock()
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('today',(current_timestamp at time zone 'Europe/Berlin')::date,
 'server_now',current_timestamp,'valid_until',(((current_timestamp at time zone 'Europe/Berlin')::date+1)::timestamp at time zone 'Europe/Berlin'));
$$;
revoke all on function public.wrc_newyear_clock() from public;
grant execute on function public.wrc_newyear_clock() to anon,authenticated;

create or replace function public.wrc_future_letter(p_id text,p_year integer,p_ciphertext text default null,p_iv text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d date := (current_timestamp at time zone 'Europe/Berlin')::date;
 r public.wrc_future_letters%rowtype; present boolean; readable boolean;
begin
 if p_id is null or p_id !~ '^[0-9a-f]{64}$' or p_year is null or p_year<2027 or p_year>extract(year from d)::integer+1 then raise exception 'Ungültiger Briefschlüssel';end if;
 if p_ciphertext is not null then
  if d not in (make_date(p_year-1,12,31),make_date(p_year,1,1)) then raise exception 'Briefe werden zum Jahreswechsel versiegelt';end if;
  if p_iv is null or p_iv !~ '^[A-Za-z0-9+/]{16}$' or length(p_ciphertext) not between 24 and 16000 or p_ciphertext !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'Ungültiger Umschlag';end if;
  insert into public.wrc_future_letters(lookup_id,target_year,ciphertext,iv) values(p_id,p_year,p_ciphertext,p_iv) on conflict do nothing;
 end if;
 select * into r from public.wrc_future_letters where lookup_id=p_id and target_year=p_year;
 present:=found; readable:=public.wrc_letter_readable(d,p_year);
 return public.wrc_newyear_clock() || jsonb_build_object('exists',present,'readable',readable,'matches',p_ciphertext is null or (r.ciphertext=p_ciphertext and r.iv=p_iv),
  'ciphertext',case when readable then r.ciphertext end,'iv',case when readable then r.iv end);
end $$;
revoke all on function public.wrc_future_letter(text,integer,text,text) from public;
grant execute on function public.wrc_future_letter(text,integer,text,text) to anon,authenticated;

-- Possession of the unguessable lookup capability authorizes deliberate deletion.
create or replace function public.wrc_future_letter_delete(p_id text,p_year integer)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_id is null or p_id !~ '^[0-9a-f]{64}$' or p_year is null or p_year<2027 then raise exception 'Ungültiger Briefschlüssel';end if;
 delete from public.wrc_future_letters where lookup_id=p_id and target_year=p_year;
 return jsonb_build_object('deleted',true);
end $$;
revoke all on function public.wrc_future_letter_delete(text,integer) from public;
grant execute on function public.wrc_future_letter_delete(text,integer) to anon,authenticated;

-- The stored result for a player/year stays immutable. No repeat until the personal pool is exhausted.
create or replace function public.wrc_oracle(p_player text,p_year integer,p_draw boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d date := (current_timestamp at time zone 'Europe/Berlin')::date; f integer;
begin
 if p_player is null or p_player not in ('Thorsten','Basti','Fabi','Marian') or p_year is null or p_year<2027 then raise exception 'Ungültige Orakel-Anfrage';end if;
 if d not in (make_date(p_year-1,12,31),make_date(p_year,1,1)) then raise exception 'Das Orakel öffnet zu Silvester';end if;
 if p_draw then
  -- One year lock also keeps same-year diversity reliable when several players draw concurrently.
  perform pg_advisory_xact_lock(hashtextextended('wrc-oracle:'||p_year::text,0));
  select figure into f from public.wrc_oracle_draws where player=p_player and target_year=p_year;
  if not found then
   -- Keep the original 24 stable indices. Personal freshness takes precedence over group diversity.
   with history as (
    select figure,max(target_year) as last_year from public.wrc_oracle_draws
    where player=p_player and target_year<p_year group by figure
   ), group_draws as (
    select figure from public.wrc_oracle_draws where target_year=p_year
   )
   select g.figure into f from generate_series(0,23) g(figure)
   left join history h on h.figure=g.figure
   order by h.last_year asc nulls first,
    exists(select 1 from group_draws d2 where d2.figure=g.figure),
    random() limit 1;
   insert into public.wrc_oracle_draws(player,target_year,figure) values(p_player,p_year,f) on conflict do nothing;
  end if;
 end if;
 select figure into f from public.wrc_oracle_draws where player=p_player and target_year=p_year;
 return public.wrc_newyear_clock() || jsonb_build_object('figure',f);
end $$;
revoke all on function public.wrc_oracle(text,integer,boolean) from public;
grant execute on function public.wrc_oracle(text,integer,boolean) to anon,authenticated;
