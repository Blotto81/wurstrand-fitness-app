-- Emergency rollback: disable only Arena RPC access; retain all Arena and WRC data.
revoke all on function public.wrc_arena_snapshot() from public,anon,authenticated;
revoke all on function public.wrc_arena_command(text,text,uuid,jsonb) from public,anon,authenticated;
