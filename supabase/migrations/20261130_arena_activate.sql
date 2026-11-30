-- Final release only, after all tests. Direct table writes remain prohibited.
grant execute on function public.wrc_arena_snapshot() to anon,authenticated;
grant execute on function public.wrc_arena_command(text,text,uuid,jsonb) to anon,authenticated;
