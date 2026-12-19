import {createServer} from 'node:http';
import {createHash, randomBytes, timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import pg from 'pg';

const hash = value=>createHash('sha256').update(value).digest('hex');
const random = ()=>randomBytes(32).toString('hex');
const equal=(a,b)=>timingSafeEqual(Buffer.from(hash(a),'hex'),Buffer.from(hash(b),'hex'));

export async function makeServer({db, ownerSecret}) {
 if(!/^[a-f0-9]{64}$/.test(ownerSecret||''))throw Error('OWNER_SECRET must be a private 64-character hex secret. Run node admin.mjs /create-owner-secret.');
 await db.query(await readFile(new URL('./schema.sql',import.meta.url),'utf8'));
 const page=await readFile(new URL('./public/index.html',import.meta.url));
 return createServer(async (req,res)=>{
  const reply=(data,status=200)=>{
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
   res.end(JSON.stringify(data));
  };
  const path=req.url.split('?')[0], method=req.method;
  const auth=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{1,256})$/)?.[1]||'';
  try{
   if(path==='/'&&method==='GET'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"});res.end(page);return;
   }
   if(path==='/health'&&method==='GET'){
    await db.query('SELECT 1');return reply({ok:true});
   }
   if(path==='/admin/issue'&&method==='POST'){
    if(!auth||!equal(auth,ownerSecret))return reply({error:'Unauthorized'},401);
    const key='MUNCH-'+random();
    await db.query('INSERT INTO invites (key_hash) VALUES ($1)',[hash(key)]);
    return reply({key},201);
   }
   if(path==='/redeem'&&method==='POST'){
    if(!req.headers['content-type']?.toLowerCase().startsWith('application/json'))return reply({error:'Invalid request'},400);
    let size=0, chunks=[];
    if(Number(req.headers['content-length']||0)>2048){req.resume();return reply({error:'Request too large'},413)}
    for await(const chunk of req){
     size+=chunk.length;
     if(size<=2048)chunks.push(chunk);
     if(size>2048){res.setHeader('Connection','close');reply({error:'Request too large'},413);return}
    }
    let key;
    try{key=JSON.parse(Buffer.concat(chunks).toString('utf8')).key}catch{return reply({error:'Invalid request'},400)}
    if(typeof key!=='string'||!/^MUNCH-[a-f0-9]{64}$/.test(key))return reply({error:'Invalid membership key'},400);
    const session=random();
    const {rows}=await db.query('UPDATE invites SET redeemed_at=NOW(), member_hash=$1 WHERE key_hash=$2 AND redeemed_at IS NULL RETURNING redeemed_at',[hash(session),hash(key)]);
    if(!rows.length)return reply({error:'Invalid or already redeemed key'},409);
    return reply({plan:'pro',session});
   }
   if(path==='/status'&&method==='GET'){
    if(!/^[a-f0-9]{64}$/.test(auth))return reply({plan:'free'});
    const {rows}=await db.query('SELECT redeemed_at FROM invites WHERE member_hash=$1',[hash(auth)]);
    return reply({plan:rows.length?'pro':'free'});
   }
   return reply({error:'Not found'},404);
  }catch{return reply({error:'Service unavailable. Try later.'},503)}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required. Configure a persistent PostgreSQL database.');
 const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const server=await makeServer({db,ownerSecret:process.env.OWNER_SECRET});
  const port=Number(process.env.PORT||3000);
  server.listen(port,'0.0.0.0',()=>console.log('Membership service listening on port '+port));
  const shutdown=()=>server.close(async()=>{await db.end();process.exit(0)});
  process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
 }catch(e){await db.end();console.error('Startup failed:',e.message);process.exitCode=1}
}
