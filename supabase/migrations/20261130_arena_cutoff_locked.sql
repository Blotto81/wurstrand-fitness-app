-- Keep pre-start withdrawals out of amount-goal validation as well as the JS engine.
do $patch$
declare source text;
begin
 source:=pg_get_functiondef('public.wrc_arena_amount_end(uuid,text)'::regprocedure);
 source:=replace(source,'and (c.kind<>''personal'' or p.person=c.creator)', 'and (c.kind<>''personal'' or p.person=c.creator) and not coalesce(m.status=''withdrawn'' and (m.updated_at at time zone ''Europe/Berlin'')::date<m.joined_on,false)');
 execute source;
end $patch$;
