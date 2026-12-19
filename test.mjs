import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {makeServer} from './server.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const owner='a'.repeat(64);
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+server.address().port)));
const close=server=>new Promise(resolve=>server.close(resolve));
test('HTTP membership issuance, concurrent redemption and database persistence',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'munch-test-'));
 let db,server,base;
 try{
  db=new PGlite(directory);
  server=await makeServer({db,ownerSecret:owner});base=await listen(server);
  const request=(path,{method='GET',token,body}={})=>fetch(base+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  assert.equal((await request('/')).status,200);
  assert.equal((await request('/health')).status,200);
  assert.equal((await request('/admin/issue',{method:'POST'})).status,401);
  assert.equal((await request('/admin/issue',{method:'POST',token:'b'.repeat(64)})).status,401);
  const issue=await request('/admin/issue',{method:'POST',token:owner});assert.equal(issue.status,201);
  const {key}=await issue.json();assert.match(key,/^MUNCH-[a-f0-9]{64}$/);
  const attempts=await Promise.all([request('/redeem',{method:'POST',body:{key}}),request('/redeem',{method:'POST',body:{key}})]);
  assert.deepEqual(attempts.map(x=>x.status).sort(),[200,409]);
  const {session}=await attempts.find(x=>x.status===200).json();
  assert.equal((await (await request('/status',{token:session})).json()).plan,'pro');
  await close(server);server=null;await db.close();db=null;
  db=new PGlite(directory);server=await makeServer({db,ownerSecret:owner});base=await listen(server);
  assert.equal((await request('/redeem',{method:'POST',body:{key}})).status,409);
  assert.equal((await (await request('/status',{token:session})).json()).plan,'pro');
  const {rows}=await db.query('SELECT key_hash,member_hash FROM invites');
  assert.equal(rows.length,1);assert.notEqual(rows[0].key_hash,key);assert.notEqual(rows[0].member_hash,session);
 }finally{if(server)await close(server);if(db)await db.close();await rm(directory,{recursive:true,force:true})}
});
