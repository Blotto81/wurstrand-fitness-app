create table if not exists public.wrc_oracle_draws (
  player text not null check(player in ('Thorsten','Basti','Fabi','Marian')),
  target_year integer not null check(target_year>=2027),
  figure integer not null check(figure between 0 and 23),
  created_at timestamptz not null default now(),
  primary key(player,target_year)
);
alter table public.wrc_oracle_draws enable row level security;
revoke all on public.wrc_oracle_draws from public,anon,authenticated;
create table if not exists public.wrc_future_letters (
  lookup_id text primary key check(lookup_id ~ '^[0-9a-f]{64}$'),
  target_year integer not null check(target_year>=2027),
  ciphertext text not null check(length(ciphertext) between 24 and 16000),
  iv text not null check(length(iv)=16),
  created_at timestamptz not null default now()
);
alter table public.wrc_future_letters enable row level security;
revoke all on public.wrc_future_letters from public,anon,authenticated;
create or replace function public.wrc_oracle(p_player text,p_year integer,p_draw boolean default false)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare d date := (current_timestamp at time zone 'Europe/Berlin')::date; f integer;
begin
 if p_player is null or p_player not in ('Thorsten','Basti','Fabi','Marian') or p_year is null or p_year<2027 or p_year>extract(year from d)::integer+1 then raise exception 'Ungültige Orakel-Anfrage';end if;
 if p_draw and (d=make_date(p_year-1,12,31) or d=make_date(p_year,1,1)) then
 insert into public.wrc_oracle_draws(player,target_year,figure) values(p_player,p_year,floor(random()*24)::integer) on conflict do nothing;
 elsif p_draw then raise exception 'Das Orakel öffnet zu Silvester'; end if;
 select figure into f from public.wrc_oracle_draws where player=p_player and target_year=p_year;
 return jsonb_build_object('figure',f);
end $$;
revoke all on function public.wrc_oracle(text,integer,boolean) from public;
grant execute on function public.wrc_oracle(text,integer,boolean) to anon,authenticated;
create or replace function public.wrc_future_letter(p_id text,p_year integer,p_ciphertext text default null,p_iv text default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare d date := (current_timestamp at time zone 'Europe/Berlin')::date; r public.wrc_future_letters%rowtype;
begin
 if p_id is null or p_id !~ '^[0-9a-f]{64}$' or p_year is null or p_year<2027 or p_year>extract(year from d)::integer+1 then raise exception 'Ungültiger Briefschlüssel';end if;
 if p_ciphertext is not null then
  if d not in (make_date(p_year-1,12,31),make_date(p_year,1,1)) then raise exception 'Briefe werden zum Jahreswechsel versiegelt';end if;
  if p_iv is null or p_iv !~ '^[A-Za-z0-9+/]{16}$' or length(p_ciphertext)>16000 or p_ciphertext !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'Ungültiger Umschlag';end if;
  insert into public.wrc_future_letters(lookup_id,target_year,ciphertext,iv) values(p_id,p_year,p_ciphertext,p_iv) on conflict do nothing;
 end if;
 select * into r from public.wrc_future_letters where lookup_id=p_id and target_year=p_year;
 return jsonb_build_object('exists',found,'ciphertext',case when d>=make_date(p_year,7,1) then r.ciphertext else null end,'iv',case when d>=make_date(p_year,7,1) then r.iv else null end);
end $$;
revoke all on function public.wrc_future_letter(text,integer,text,text) from public;
grant execute on function public.wrc_future_letter(text,integer,text,text) to anon,authenticated;