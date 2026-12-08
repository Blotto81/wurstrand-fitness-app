const {PGlite}=await import(process.env.PGLITE_PATH||'@electric-sql/pglite');import fs from 'node:fs';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
const root=new URL('../',import.meta.url),db=new PGlite();
await db.exec('create role anon;create role authenticated;create table public.entries(person text,date text,steps numeric,bike numeric,squats numeric,pushups numeric,exercise boolean);');
for(const file of ['20261130_arena_foundation.sql','20261130_arena_commands_locked.sql','20261130_arena_release_locked.sql','20261130_arena_validation_locked.sql','20261130_arena_cutoff_locked.sql','20261204_arena_record_chase.sql'])await db.exec(fs.readFileSync(new URL('supabase/migrations/'+file,root),'utf8'));
for(const file of ['arena-database.sql','arena-database-edge.sql'])await db.exec(fs.readFileSync(new URL('tests/'+file,root),'utf8'));
const day=(await db.query("select (now() at time zone 'Europe/Berlin')::date::text d")).rows[0].d;
const end=new Date(Date.parse(day)+7*864e5).toISOString().slice(0,10);
async function cmd(actor,action,id,payload={}){return(await db.query('select public.wrc_arena_command($1,$2,$3,$4) r',[actor,action,id,{request_id:randomUUID(),...payload}])).rows[0].r;}
const c=await cmd('Thorsten','create',null,{title:'Local record test',kind:'duel',metric:'manual',unit:'Sekunden',mechanic:'best',target:60,starts_on:day,ends_on:end,invitation_only:true,invitees:['Basti'],chase_attempts:2,chase_goal:100});
await assert.rejects(cmd('Basti','chase-attempt',c.id,{seq:1,value:65}));await cmd('Basti','join',c.id);
await assert.rejects(cmd('Thorsten','chase-attempt',c.id,{seq:1,value:70}));await cmd('Basti','chase-attempt',c.id,{seq:1,value:50});await cmd('Basti','chase-attempt',c.id,{seq:2,value:60});await assert.rejects(cmd('Basti','chase-attempt',c.id,{seq:3,value:80}));
// Next-day reset, without changing production or system time.
await db.query('update public.wrc_arena_results set day=day-1 where challenge_id=$1 and chase_seq>1',[c.id]);
await cmd('Basti','chase-attempt',c.id,{seq:3,value:80});await assert.rejects(cmd('Basti','chase-attempt',c.id,{seq:4,value:90}));await assert.rejects(cmd('Thorsten','chase-attempt',c.id,{seq:3,value:90}));
const req=randomUUID();await cmd('Thorsten','chase-attempt',c.id,{request_id:req,seq:4,value:100});await cmd('Thorsten','chase-attempt',c.id,{request_id:req,seq:4,value:100});assert.equal((await db.query('select count(*)::int n from wrc_arena_results where challenge_id=$1',[c.id])).rows[0].n,5);
await assert.rejects(cmd('Basti','chase-attempt',c.id,{seq:5,value:110}));
console.log('PASS isolated Arena SQL: existing database regressions, invitation, turn, failures/ties, daily cap/reset, stale sequence, winner, duplicate requests');await db.close();
