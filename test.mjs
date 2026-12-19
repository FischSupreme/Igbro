import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {makeServer} from './server.mjs';
test('membership, plan enforcement, minute limits and reset',async()=>{
 const db=new PGlite();let now=Date.parse('2026-12-19T01:00:00Z');
 const server=await makeServer({db,ownerSecret:'a'.repeat(64),secure:false,clock:()=>now});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 async function req(path,data, cookie='',secret=''){const res=await fetch(base+path,{method:data===undefined?'GET':'POST',headers:{...(data===undefined?{}:{'Content-Type':'application/json'}),...(cookie?{Cookie:cookie}:{}),...(secret?{Authorization:'Bearer '+secret}:{})},...(data===undefined?{}:{body:JSON.stringify(data)})});return {status:res.status,json:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]}}
 try{
  const free=await req('/status');assert.equal(free.json.plan,'free');const a=free.cookie;
  const b=(await req('/status')).cookie;
  const ask={prompt:'HTML lesson',images:[],advanced:false,longCode:false};
  const basic=await req('/chat',ask,a);assert.equal(basic.status,200);assert.ok(basic.json.answer.code);
  assert.equal((await req('/chat',{...ask,advanced:true},a)).status,403);
  assert.equal((await req('/chat',{...ask,longCode:true},a)).status,403);
  assert.equal((await req('/chat',{...ask,prompt:'x'.repeat(2001)},a)).status,400);
  const image='data:image/png;base64,AAAA';
  assert.equal((await req('/chat',{...ask,images:Array(4).fill(image)},a)).status,400);
  assert.equal((await req('/admin/issue',{})).status,401);
  const {key}= (await req('/admin/issue',{},'', 'a'.repeat(64))).json;
  const results=await Promise.all([req('/redeem',{key},a),req('/redeem',{key},b)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const pro=results[0].status===200?a:b, other=pro===a?b:a;
  assert.equal((await req('/status',undefined,pro)).json.plan,'pro');
  assert.equal((await req('/status',undefined,other)).json.plan,'free');
  assert.equal((await req('/redeem',{key},other)).status,409);
  const extended=await req('/chat',{...ask,images:Array(5).fill(image),advanced:true,longCode:true},pro);
  assert.equal(extended.status,200);assert.ok(extended.json.answer.code.length>basic.json.answer.code.length);assert.match(extended.json.answer.text,/Reasoning checklist/);
  assert.equal((await req('/chat',{...ask,images:Array(6).fill(image)},pro)).status,400);
  // Set both usage rows near their respective caps to test server enforcement.
  await db.query('UPDATE munch_usage SET minutes=119 WHERE browser_hash NOT IN (SELECT member_hash FROM invites WHERE member_hash IS NOT NULL)');
  // create a usage row for whichever browser lost the redemption race
  await req('/activity',{},other);
  await db.query('UPDATE munch_usage SET minutes=119 WHERE browser_hash NOT IN (SELECT member_hash FROM invites WHERE member_hash IS NOT NULL)');
  await db.query('UPDATE munch_usage SET minutes=299 WHERE browser_hash IN (SELECT member_hash FROM invites WHERE member_hash IS NOT NULL)');
  now+=60000;
  assert.equal((await req('/activity',{},other)).json.used,120);
  assert.equal((await req('/activity',{},pro)).json.used,300);
  assert.equal((await req('/activity',{},pro)).json.used,300);
  now+=60000;
  assert.equal((await req('/chat',ask,other)).status,429);
  assert.equal((await req('/chat',ask,pro)).status,429);
  now+=86400000;
  assert.equal((await req('/chat',ask,pro)).json.used,1);
  assert.equal((await req('/status')).json.plan,'free');
 }finally{await new Promise(r=>server.close(r));await db.close()}
});
