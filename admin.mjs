import {randomBytes} from 'node:crypto';
const command=process.argv[2];
if(command==='/create-owner-secret'){
 console.log(randomBytes(32).toString('hex'));
}else if(command==='/generate-key'){
 try {
  const endpoint=new URL(process.env.MUNCH_API_URL);
  if(endpoint.protocol!=='https:')throw new Error('Use the HTTPS backend URL.');
  const owner=process.env.MUNCH_OWNER_SECRET;
  if(!owner||owner.length<64)throw new Error('Set your private MUNCH_OWNER_SECRET first.');
  const response=await fetch(new URL('/admin/issue',endpoint),{method:'POST',headers:{Authorization:'Bearer '+owner}});
  const data=await response.json();
  if(!response.ok||!/^MUNCH-[a-f0-9]{64}$/.test(data.key||''))throw new Error(data.error||'Could not issue key.');
  process.stdout.write(data.key+'\n');
 }catch(e){console.error(e.message);process.exitCode=1}
}else{
 console.error('Commands: /create-owner-secret or /generate-key');process.exitCode=1;
}
