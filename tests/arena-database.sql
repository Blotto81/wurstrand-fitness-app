begin;
do $$
declare cid uuid; p jsonb; a jsonb; b jsonb; rid uuid; n integer; req uuid:=gen_random_uuid(); d date:=(now() at time zone 'Europe/Berlin')::date;
begin
 p:=jsonb_build_object('request_id',req,'title','Arena transaction test','kind','join','metric','manual','unit','Wiederholungen','mechanic','total','target',10,'starts_on',d,'invitees',jsonb_build_array('Basti'));
 a:=public.wrc_arena_command('Thorsten','create',null,p);cid:=(a->>'id')::uuid;
 b:=public.wrc_arena_command('Thorsten','create',null,p);assert a=b,'Create retry must be idempotent';
 perform public.wrc_arena_command('Basti','join',cid,jsonb_build_object('request_id',gen_random_uuid()));
 begin perform public.wrc_arena_command('Thorsten','edit',cid,jsonb_build_object('request_id',gen_random_uuid(),'revision',1,'target',20));raise exception 'Expected edit lock';exception when raise_exception then if sqlerrm='Expected edit lock' then raise;end if;end;
 p:=jsonb_build_object('request_id',gen_random_uuid(),'day',d,'value',4);
 a:=public.wrc_arena_command('Basti','record',cid,p);rid:=(a->>'result_id')::uuid;
 b:=public.wrc_arena_command('Basti','record',cid,p);assert a=b,'Result retry';
 select count(*) into n from public.wrc_arena_results where challenge_id=cid;assert n=1,'Duplicate result';
 perform public.wrc_arena_command('Basti','record',cid,jsonb_build_object('request_id',gen_random_uuid(),'id',rid,'revision',1,'day',d,'value',6));
 begin perform public.wrc_arena_command('Basti','record',cid,jsonb_build_object('request_id',gen_random_uuid(),'id',rid,'revision',1,'day',d,'value',8));raise exception 'Expected revision lock';exception when raise_exception then if sqlerrm='Expected revision lock' then raise;end if;end;
 perform public.wrc_arena_command('Thorsten','react',cid,jsonb_build_object('request_id',gen_random_uuid(),'recipient','Basti','event_key','progress','reaction','fire'));
 perform public.wrc_arena_command('Thorsten','react',cid,jsonb_build_object('request_id',gen_random_uuid(),'recipient','Basti','event_key','progress','reaction','clap'));
 select count(*) into n from public.wrc_arena_reactions where challenge_id=cid;assert n=1,'Duplicate reaction';
 perform public.wrc_arena_command('Basti','withdraw',cid,jsonb_build_object('request_id',gen_random_uuid()));
 begin perform public.wrc_arena_command('Basti','join',cid,jsonb_build_object('request_id',gen_random_uuid()));raise exception 'Expected rejoin rejection';exception when raise_exception then if sqlerrm='Expected rejoin rejection' then raise;end if;end;
 perform public.wrc_arena_command('Basti','record',cid,jsonb_build_object('request_id',gen_random_uuid(),'id',rid,'revision',2,'day',d,'value',5));
 assert (public.wrc_arena_snapshot()->'challenges') @> jsonb_build_array(jsonb_build_object('id',cid));
 a:=public.wrc_arena_command('Fabi','remember',null,jsonb_build_object('request_id',gen_random_uuid(),'event_key','test:1','category','success','event_date',d));
 b:=public.wrc_arena_command('Fabi','remember',null,jsonb_build_object('request_id',gen_random_uuid(),'event_key','test:2','category','invitation','event_date',d));assert b->>'claimed'='false','Message cooldown';
 assert not has_function_privilege('anon','public.wrc_arena_command(text,text,uuid,jsonb)','execute'),'Still locked';
end $$;
rollback;
