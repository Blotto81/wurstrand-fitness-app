create table public.wrc_arena_challenges (
 id uuid primary key default gen_random_uuid(), creator text not null check(creator in ('Thorsten','Basti','Fabi','Marian')), title text not null check(length(trim(title)) between 1 and 100), description text not null default '',
 kind text not null check(kind in ('duel','join','personal','team')), mechanic text not null check(mechanic in ('daily','weekly','monthly','progressive','total','best','once')),
 metric text not null check(metric in ('steps','bike','squats','pushups','exercise','manual')), unit text not null, target numeric not null check(target>0), increment numeric not null default 0 check(increment>=0),
 starts_on date not null, ends_on date, ended_on date, auto_score boolean not null default false, invitation_only boolean not null default false, previous_id uuid references public.wrc_arena_challenges(id), created_at timestamptz not null default now(),
 check(ends_on is null or ends_on>=starts_on), check(ended_on is null or ended_on>=starts_on), check(kind<>'duel' or ends_on is not null), check(not auto_score or (metric<>'manual' and not invitation_only and kind<>'personal')), check(mechanic<>'progressive' or increment>0)
);
create table public.wrc_arena_members (
 challenge_id uuid not null references public.wrc_arena_challenges(id), person text not null check(person in ('Thorsten','Basti','Fabi','Marian')), status text not null check(status in ('invited','active','declined','withdrawn')), joined_on date, left_on date, start_mode text not null default 'calendar' check(start_mode in ('calendar','individual')), invite_expires_at timestamptz, updated_at timestamptz not null default now(), primary key(challenge_id,person), check(left_on is null or (joined_on is not null and left_on>=joined_on))
);
create table public.wrc_arena_results (
 id uuid primary key default gen_random_uuid(), challenge_id uuid not null, person text not null, day date not null, value numeric not null check(value>=0), updated_at timestamptz not null default now(), foreign key(challenge_id,person) references public.wrc_arena_members(challenge_id,person)
);
create index wrc_arena_results_lookup on public.wrc_arena_results(challenge_id,person,day);
create table public.wrc_arena_reactions (
 challenge_id uuid not null references public.wrc_arena_challenges(id), sender text not null check(sender in ('Thorsten','Basti','Fabi','Marian')), recipient text not null check(recipient in ('Thorsten','Basti','Fabi','Marian')), event_key text not null default 'challenge', reaction text not null check(reaction in ('cheer','clap','fire')), created_at timestamptz not null default now(), primary key(challenge_id,sender,recipient,event_key,reaction), check(sender<>recipient)
);
create table public.wrc_arena_stages (
 challenge_id uuid not null references public.wrc_arena_challenges(id), starts_on date not null, ends_on date not null, primary key(challenge_id,starts_on), check(ends_on>=starts_on)
);
create table public.wrc_arena_award_rules (
 code text primary key, title text not null, description text not null default ''
);
create table public.wrc_arena_wursti_history (
 person text not null check(person in ('Thorsten','Basti','Fabi','Marian')), event_key text not null, category text not null, shown_at timestamptz not null default now(), primary key(person,event_key)
);
do $$ declare t text; begin foreach t in array array['challenges','members','results','reactions','stages','award_rules','wursti_history'] loop execute format('alter table public.%I enable row level security','wrc_arena_'||t); execute format('revoke all on public.%I from public, anon, authenticated','wrc_arena_'||t); end loop; end $$;
create view public.wrc_arena_activity_days with (security_invoker=true) as
select person, date as day, greatest(coalesce(max(steps),0),0) as steps, greatest(coalesce(max(bike),0),0) as bike, greatest(coalesce(max(squats),0),0) as squats, greatest(coalesce(max(pushups),0),0) as pushups, case when bool_or(coalesce(exercise,false)) then 1 else 0 end as exercise from public.entries where person in ('Thorsten','Basti','Fabi','Marian') group by person,date;
revoke all on public.wrc_arena_activity_days from public,anon,authenticated;
create function public.wrc_arena_week_target(target numeric, days integer) returns numeric language sql immutable strict set search_path='' as $$ select greatest(1,round(target*least(7,greatest(1,days))/7)) $$;
revoke all on function public.wrc_arena_week_target(numeric,integer) from public,anon,authenticated;
