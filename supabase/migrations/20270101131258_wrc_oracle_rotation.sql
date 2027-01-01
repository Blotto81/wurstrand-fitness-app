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
