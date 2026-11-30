begin;
do $$
declare cid uuid; rid uuid; d date:=(now() at time zone 'Europe/Berlin')::date; a jsonb; n integer;
begin
 for n in 1..7 loop assert public.wrc_arena_week_target(3,n)=greatest(1,round(3*n::numeric/7));end loop;
 a:=public.wrc_arena_command('Thorsten','create',null,jsonb_build_object('request_id',gen_random_uuid(),'title','Habit test','kind','personal','metric','manual','unit','Erledigt','mechanic','daily','target',1,'habit',true,'starts_on',d));cid:=(a->>'id')::uuid;
 perform public.wrc_arena_command('Thorsten','record',cid,jsonb_build_object('request_id',gen_random_uuid(),'day',d,'value',1));
 perform public.wrc_arena_command('Thorsten','record',cid,jsonb_build_object('request_id',gen_random_uuid(),'day',d,'value',1));
 select count(*)into n from public.wrc_arena_results where challenge_id=cid;assert n=1,'Habit one per day';
 a:=public.wrc_arena_command('Thorsten','create',null,jsonb_build_object('request_id',gen_random_uuid(),'title','Team test','kind','team','metric','manual','unit','Wiederholungen','mechanic','total','target',10,'starts_on',d));cid:=(a->>'id')::uuid;
 perform public.wrc_arena_command('Thorsten','invite',cid,jsonb_build_object('request_id',gen_random_uuid(),'person','Basti'));
 perform public.wrc_arena_command('Basti','decline',cid,jsonb_build_object('request_id',gen_random_uuid()));
 begin perform public.wrc_arena_command('Basti','join',cid,jsonb_build_object('request_id',gen_random_uuid()));raise exception 'Expected decline lock';exception when raise_exception then if sqlerrm='Expected decline lock' then raise;end if;end;
 perform public.wrc_arena_command('Fabi','join',cid,jsonb_build_object('request_id',gen_random_uuid()));
 perform public.wrc_arena_command('Thorsten','record',cid,jsonb_build_object('request_id',gen_random_uuid(),'day',d,'value',4));
 a:=public.wrc_arena_command('Fabi','record',cid,jsonb_build_object('request_id',gen_random_uuid(),'day',d,'value',6));rid:=(a->>'result_id')::uuid;
 assert public.wrc_arena_amount_end(cid,null)=d,'Team amount date';
 perform public.wrc_arena_command('Fabi','record',cid,jsonb_build_object('request_id',gen_random_uuid(),'id',rid,'revision',1,'day',d,'value',1));
 assert public.wrc_arena_amount_end(cid,null)is null,'Correction reopens goal';
 a:=public.wrc_arena_command('Marian','create',null,jsonb_build_object('request_id',gen_random_uuid(),'title','Stages test','kind','personal','metric','manual','unit','Wiederholungen','mechanic','progressive','target',1,'increment',1,'monthly_stages',true,'starts_on',d));cid:=(a->>'id')::uuid;
 if extract(day from d+7)<extract(day from d) then perform public.wrc_arena_command('Marian','continue',cid,jsonb_build_object('request_id',gen_random_uuid()));select count(*)into n from public.wrc_arena_stages where challenge_id=cid;assert n=2,'Stage continuation saved';end if;
 assert not has_table_privilege('anon','public.wrc_arena_challenges','INSERT');
 assert not has_table_privilege('anon','public.wrc_arena_results','UPDATE');
end $$;
rollback;
