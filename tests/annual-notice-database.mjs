/* Isolated PostgreSQL test. The actual catalog remains private. */
import fs from 'node:fs';import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.PGLITE_PATH||'@electric-sql/pglite');
const db=new PGlite();
await db.exec('create role anon;create role authenticated;');
const sql=fs.readFileSync(new URL('../supabase/migrations/20270101150853_wrc_annual_notice.sql',import.meta.url),'utf8');
await db.exec(sql);
await db.exec("create table test_clock(d date);insert into test_clock values('2027-03-31');create function public.test_date() returns date language sql as $$select d from public.test_clock$$;");
await db.exec(sql.slice(sql.indexOf('create function public.wrc_annual_notice')).replace('create function','create or replace function').replace("(current_timestamp at time zone 'Europe/Berlin')::date",'public.test_date()'));
await db.exec("insert into public.wrc_annual_notice_catalog select i,jsonb_build_object('test',i) from generate_series(1,16) i;");
const date=async d=>db.query('update test_clock set d=$1',[d]);
const claim=async(p,id)=>(await db.query('select public.wrc_annual_notice($1,$2) result',[p,id])).rows[0].result;
const id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
const players=['Thorsten','Basti','Fabi','Marian'];
assert.equal((await claim(players[0],id(1))).notice,null);
await date('2026-04-01');assert.equal((await claim(players[0],id(1))).notice,null);
assert.equal((await db.query('select count(*)::int as c from public.wrc_annual_notice_receipts')).rows[0].c,0);
const found=[];
for(let y=2027;y<=2074;y++){
 await date(y+'-04-01');
 const issued=await Promise.all(players.map((p,i)=>claim(p,id(i+1))));
 const edition=issued[0].notice?.test;assert.ok(edition>=1&&edition<=16);
 assert.ok(issued.every(r=>r.notice?.test===edition));
 assert.equal((await claim(players[0],id(1))).notice.test,edition);
 assert.equal((await claim(players[0],id(99))).notice,null);
 if(found.length>=16)assert.equal(edition,found[found.length-16]);
 else assert.ok(!found.includes(edition));
 found.push(edition);
 await date(y+'-04-02');assert.equal((await claim(players[1],id(2))).notice,null);
}
assert.equal(new Set(found.slice(0,16)).size,16);
assert.equal((await db.query('select count(*)::int c from public.wrc_annual_notice_receipts')).rows[0].c,48*4);
assert.equal((await db.query('select count(*)::int c from public.wrc_annual_notice_editions')).rows[0].c,48);
await db.exec('set role anon');
await assert.rejects(db.query('select * from public.wrc_annual_notice_catalog'));
await assert.rejects(db.query('select * from public.wrc_annual_notice_receipts'));
assert.equal((await claim(players[0],id(1))).notice,null);
await db.close();console.log('PASS 48 annual editions, 192 synthetic receipts, stable team assignment, repeat-delivery guard, private catalog and date gates.');
