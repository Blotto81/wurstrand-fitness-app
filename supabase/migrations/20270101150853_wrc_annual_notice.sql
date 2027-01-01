-- Private annual notice catalog; actual editorial payloads are curated in the database
-- and are deliberately NOT committed to the public frontend repository.
create table public.wrc_annual_notice_catalog (
 id integer primary key check(id>0),
 payload jsonb not null check(jsonb_typeof(payload)='object')
);
create table public.wrc_annual_notice_editions (
 event_year integer primary key check(event_year>=2027),
 notice_id integer not null references public.wrc_annual_notice_catalog(id)
);
create table public.wrc_annual_notice_receipts (
 event_year integer not null references public.wrc_annual_notice_editions(event_year),
 player text not null check(player in ('Thorsten','Basti','Fabi','Marian')),
 request_id uuid not null,
 issued_at timestamptz not null default now(),
 primary key(event_year,player)
);
alter table public.wrc_annual_notice_catalog enable row level security;
alter table public.wrc_annual_notice_editions enable row level security;
alter table public.wrc_annual_notice_receipts enable row level security;
revoke all on public.wrc_annual_notice_catalog, public.wrc_annual_notice_editions, public.wrc_annual_notice_receipts from public, anon, authenticated;
create index wrc_annual_notice_editions_catalog_idx on public.wrc_annual_notice_editions(notice_id,event_year desc);

-- Protected by the existing WRC device-player trust model, not verified accounts.
-- No entry, bonus, challenge, post, achievement or other performance table is touched.
create function public.wrc_annual_notice(p_player text,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 d date := (current_timestamp at time zone 'Europe/Berlin')::date;
 y integer := extract(year from d)::integer;
 chosen integer;
 receipt uuid;
 response jsonb;
begin
 if p_player is null or p_player not in ('Thorsten','Basti','Fabi','Marian') or p_request is null then
   raise exception 'Ungültige Anfrage';
 end if;
 if y<2027 or d<>make_date(y,4,1) then return jsonb_build_object('day',d,'notice',null);end if;
 -- Serialize simultaneous first claims; every member sees the same edition.
 perform pg_advisory_xact_lock(hashtextextended('wrc-annual-notice:'||y::text,0));
 select request_id into receipt from public.wrc_annual_notice_receipts where event_year=y and player=p_player;
 if found and receipt<>p_request then return jsonb_build_object('day',d,'notice',null);end if;
 select notice_id into chosen from public.wrc_annual_notice_editions where event_year=y;
 if not found then
   select c.id into chosen from public.wrc_annual_notice_catalog c
   left join (select notice_id,max(event_year) as last_year from public.wrc_annual_notice_editions where event_year<y group by notice_id) h on h.notice_id=c.id
   order by h.last_year asc nulls first,random() limit 1;
   if chosen is null then return jsonb_build_object('day',d,'notice',null,'retry',true);end if;
   insert into public.wrc_annual_notice_editions(event_year,notice_id) values(y,chosen);
 end if;
 insert into public.wrc_annual_notice_receipts(event_year,player,request_id)
 values(y,p_player,p_request) on conflict do nothing;
 select payload into response from public.wrc_annual_notice_catalog where id=chosen;
 return jsonb_build_object('day',d,'server_now',clock_timestamp(),'expires_at',((d+1)::timestamp at time zone 'Europe/Berlin'),'notice',response);
end
$$;
revoke all on function public.wrc_annual_notice(text,uuid) from public;
grant execute on function public.wrc_annual_notice(text,uuid) to anon,authenticated;
