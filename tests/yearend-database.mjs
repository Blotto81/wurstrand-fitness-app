const {PGlite}=await import(process.env.PGLITE_PATH||'@electric-sql/pglite');
import fs from 'node:fs';import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url);
const db=new PGlite();await db.exec('create role anon;create role authenticated;');
await db.exec(fs.readFileSync(new URL('supabase/migrations/20261208_silvester_oracle_future_letters.sql',root),'utf8'));
const sql=fs.readFileSync(new URL('../supabase/newyear-cycle.sql',import.meta.url),'utf8');await db.exec(sql);
await db.exec("create table test_clock(d date);insert into test_clock values('2026-12-31');create function public.test_date() returns date language sql as $$select d from public.test_clock$$;");
// Test-only clock replacement in this disposable in-memory Postgres. Never deployed.
await db.exec(sql.replaceAll("(current_timestamp at time zone 'Europe/Berlin')::date",'public.test_date()'));
const id='a'.repeat(64),cipher=Buffer.from('test cipher only, not a real player letter').toString('base64'),iv='a'.repeat(16);
async function call(name,args){return (await db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') result',args)).rows[0].result;}
const dates=['2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03','2027-06-30','2027-07-01','2027-07-02','2027-07-03','2027-12-29','2027-12-30','2027-12-31','2028-01-01','2028-01-02','2028-07-01','2028-07-02'];
await call('wrc_future_letter',[id,2027,cipher,iv]);await call('wrc_future_letter',[id,2027,Buffer.from('another encrypted version').toString('base64'),iv]);
assert.equal((await db.query('select ciphertext from public.wrc_future_letters')).rows[0].ciphertext,cipher);
for(const date of dates){await db.query('update test_clock set d=$1',[date]);const r=await call('wrc_future_letter',[id,2027]);const readable=['2027-07-01','2027-12-30','2027-12-31'].includes(date);assert.equal(r.readable,readable,date);assert.equal(r.ciphertext,readable?cipher:null,date);}
await db.exec("update test_clock set d='2027-12-31'");await call('wrc_future_letter',['b'.repeat(64),2028,cipher,iv]);assert.equal((await call('wrc_future_letter',[id,2027])).readable,true);assert.equal((await call('wrc_future_letter',['b'.repeat(64),2028])).readable,false);
await db.exec("update test_clock set d='2026-12-31'");
const draw=await call('wrc_oracle',['Thorsten',2027,true]);assert.ok(draw.figure>=0&&draw.figure<24);
for(let i=0;i<8;i++)assert.equal((await call('wrc_oracle',['Thorsten',2027,true])).figure,draw.figure);
// Preserve the already stored first result and simulate future annual draws.
const players=['Thorsten','Basti','Fabi','Marian'];
const history=new Map(players.map(p=>[p,[]]));
for(let y=2027;y<=2056;y++){
 await db.query('update test_clock set d=$1',[(y-1)+'-12-31']);
 const group=[];
 for(const p of players){
  const previous=await call('wrc_oracle',[p,y,false]);
  assert.equal(previous.figure,p==='Thorsten'&&y===2027?draw.figure:null);
  const f=(await call('wrc_oracle',[p,y,true])).figure;
  assert.ok(Number.isInteger(f)&&f>=0&&f<24);
  const past=history.get(p);
  assert.ok(!past.slice(-23).includes(f),p+' '+y+' repeat');
  if(past.length>=24)assert.equal(f,past[past.length-24]);
  past.push(f);group.push(f);
 }
 if(y<=2047)assert.equal(new Set(group).size,4);
 await db.query('update test_clock set d=$1',[y+'-01-01']);
 for(const [i,p] of players.entries())assert.equal((await call('wrc_oracle',[p,y,true])).figure,group[i]);
}
for(const past of history.values())assert.equal(new Set(past.slice(0,24)).size,24);
await db.exec("update test_clock set d='2027-07-02'");await assert.rejects(call('wrc_oracle',['Thorsten',2027,false]));await assert.rejects(call('wrc_future_letter',['c'.repeat(64),2027,cipher,iv]));
await db.exec('set role anon');assert.equal((await call('wrc_future_letter',[id,2027])).ciphertext,null);await assert.rejects(db.query('select * from public.wrc_future_letters'));await assert.rejects(db.query("select public.wrc_letter_readable('2027-07-01',2027)"));
await call('wrc_future_letter_delete',[id,2027]);assert.equal((await call('wrc_future_letter',[id,2027])).exists,false);assert.equal((await call('wrc_future_letter',['b'.repeat(64),2028])).exists,true);
await db.close();console.log('PASS isolated PostgreSQL: 16 dates, server gates, same envelope, old/new years, stable oracle, permissions and scoped deletion');
