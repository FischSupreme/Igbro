import {createServer} from 'node:http';
import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import pg from 'pg';
import {answer} from './coach.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
const random=()=>randomBytes(32).toString('hex');
const equal=(a,b)=>timingSafeEqual(Buffer.from(hash(a),'hex'),Buffer.from(hash(b),'hex'));
const limits={free:{images:3,prompt:2000,minutes:120,advanced:false,longCode:false},pro:{images:5,prompt:12000,minutes:300,advanced:true,longCode:true}};
const pattern=/^[a-f0-9]{64}$/;
async function body(req,max=15*1024*1024){
 if(!req.headers['content-type']?.startsWith('application/json'))throw Object.assign(Error('JSON required'),{status:400});
 let n=0;const chunks=[];
 for await(const c of req){n+=c.length;if(n>max)throw Object.assign(Error('Request too large'),{status:413});chunks.push(c)}
 try{return JSON.parse(Buffer.concat(chunks).toString())}catch{throw Object.assign(Error('Invalid JSON'),{status:400})}
}
export async function makeServer({db,ownerSecret,secure=true,clock=()=>Date.now()}){
 if(!pattern.test(ownerSecret||''))throw Error('OWNER_SECRET must be 64 lowercase hex characters.');
 for(const statement of (await readFile(new URL('./schema.sql',import.meta.url),'utf8')).split(';'))if(statement.trim())await db.query(statement);
 const page=await readFile(new URL('./public/index.html',import.meta.url));
 return createServer(async(req,res)=>{
 const reply=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))};
 const path=req.url.split('?')[0],method=req.method;
 const setCookie=token=>res.setHeader('Set-Cookie','munch_browser='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000'+(secure?'; Secure':''));
 try{
 if(method==='POST'&&(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'&&req.headers['sec-fetch-site']!=='none'))return reply({error:'Cross-origin request denied'},403);
 if(path==='/'&&method==='GET'){
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"});return res.end(page)}
 if(path==='/health'&&method==='GET'){await db.query('SELECT 1');return reply({ok:true})}
 if(path==='/admin/issue'&&method==='POST'){
 const secret=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]||'';
 if(!secret||!equal(secret,ownerSecret))return reply({error:'Unauthorized'},401);
 const key='MUNCH-'+random();await db.query('INSERT INTO invites (key_hash) VALUES ($1)',[hash(key)]);return reply({key},201)}
 let token=req.headers.cookie?.match(/(?:^|;\s*)munch_browser=([a-f0-9]{64})(?:;|$)/)?.[1];
 if(!token){token=random();setCookie(token)}
 const browser=hash(token);
 const day=new Date(clock()).toISOString().slice(0,10), minute=Math.floor(clock()/60000);
 async function getPlan(){const {rows}=await db.query('SELECT 1 FROM invites WHERE member_hash=$1',[browser]);return rows.length?'pro':'free'}
 let plan=await getPlan();
 async function status(){const {rows}=await db.query('SELECT minutes FROM munch_usage WHERE browser_hash=$1 AND day=$2',[browser,day]);return {plan,limits:limits[plan],used:rows[0]?.minutes||0,reset:'00:00 UTC'}}
 async function charge(){const cap=limits[plan].minutes;
 const {rows}=await db.query(`INSERT INTO munch_usage(browser_hash,day,minutes,last_minute) VALUES($1,$2,1,$3)
 ON CONFLICT (browser_hash,day) DO UPDATE SET minutes=munch_usage.minutes+CASE WHEN munch_usage.last_minute<EXCLUDED.last_minute THEN 1 ELSE 0 END, last_minute=GREATEST(munch_usage.last_minute,EXCLUDED.last_minute)
 WHERE munch_usage.minutes<$4 OR munch_usage.last_minute>=EXCLUDED.last_minute RETURNING minutes`,[browser,day,minute,cap]);return rows.length>0}
 if(path==='/status'&&method==='GET'){setCookie(token);return reply(await status())}
 if(path==='/redeem'&&method==='POST'){
 const data=await body(req,2048);if(plan==='pro')return reply({error:'This browser already has Pro.'},409);
 if(!/^MUNCH-[a-f0-9]{64}$/.test(data?.key||''))return reply({error:'Invalid key'},400);
 let rows;try{({rows}=await db.query('UPDATE invites SET redeemed_at=NOW(), member_hash=$1 WHERE key_hash=$2 AND redeemed_at IS NULL RETURNING redeemed_at',[browser,hash(data.key)]))}catch(e){if(e.code==='23505')return reply({error:'This browser already has Pro.'},409);throw e}
 if(!rows.length)return reply({error:'Invalid or already redeemed key'},409);
 plan='pro';setCookie(token);return reply(await status())}
 if(path==='/activity'&&method==='POST'){
 if(!await charge())return reply({error:'Daily usage reached',...await status()},429);return reply(await status())}
 if(path==='/chat'&&method==='POST'){
 const data=await body(req);const l=limits[plan];
 if(typeof data?.prompt!=='string'||!data.prompt.trim()||data.prompt.length>l.prompt)return reply({error:'Prompt must contain 1–'+l.prompt+' characters.'},400);
 if(data.advanced===true&&!l.advanced||data.longCode===true&&!l.longCode)return reply({error:'This feature requires Pro.'},403);
 if(!Array.isArray(data.images)||data.images.length>l.images)return reply({error:'Your plan permits '+l.images+' images per request.'},400);
 for(const img of data.images){if(typeof img!=='string'||img.length>2800000||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(img))return reply({error:'Use PNG, JPEG or WebP, up to 2 MB per image.'},400)}
 if(!await charge())return reply({error:'Daily usage reached',...await status()},429);
 return reply({answer:answer({prompt:data.prompt,advanced:data.advanced===true,longCode:data.longCode===true,imageCount:data.images.length}),...await status()})}
 return reply({error:'Not found'},404)
 }catch(e){if(!res.headersSent)reply({error:e.status?e.message:'Service unavailable. Try again.'},e.status||503);else res.end()}
 })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
 if(!process.env.DATABASE_URL)throw Error('DATABASE_URL required.');
 const server=await makeServer({db,ownerSecret:process.env.OWNER_SECRET,secure:process.env.LOCAL_HTTP!=='1'});
 server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Munch listening'));
 process.on('SIGTERM',()=>server.close(async()=>{await db.end();process.exit(0)}));
}
