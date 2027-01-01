// ChatGPT continues to use the hosting platform's identity. Local libraries are
// independent, keyed by an opaque server-assigned owner in a reserved namespace.
const sessionCookie='__Host-biblio';
const sessionTTL=7*24*60*60;
const nowSeconds=()=>Math.floor(Date.now()/1000);
const bytes=s=>new TextEncoder().encode(s);
const hex=data=>Array.from(new Uint8Array(data),x=>x.toString(16).padStart(2,'0')).join('');
const randomHex=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
async function digest(text){return hex(await crypto.subtle.digest('SHA-256',bytes(text)))}
const sessionValue=(token,age)=>sessionCookie+'='+token+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax';
function readToken(req){
  return (req.headers.get('cookie')||'').split(';').map(s=>s.trim())
    .find(s=>s.startsWith(sessionCookie+'='))?.slice(sessionCookie.length+1);
}
function platformReader(req){
  // The standalone Worker has no trusted Sites identity proxy.
  const host=new URL(req.url).hostname;
  if(host==='invariant.fun'||host.endsWith('.invariant.fun')||host.endsWith('.workers.dev'))return;
  const id=req.headers.get('oai-authenticated-user-id');
  if(id && !id.startsWith('pwd:') && req.headers.get('oai-authenticated-user-email'))return {id,provider:'chatgpt'};
}
async function reader(req,db){
  const token=readToken(req);
  if(token && /^[a-f0-9]{64}$/.test(token)){
    const row=await db.prepare('SELECT s.owner, l.username FROM reader_session s JOIN reader_login l ON l.owner=s.owner WHERE s.token_hash=? AND s.expires>?')
      .bind(await digest(token),nowSeconds()).first();
    if(row)return {provider:'password',id:row.owner,username:row.username};
  }
  return platformReader(req);
}
async function readPost(req,max=128000){
  insist(req.method==='POST','Méthode refusée.',405);
  const h=req.headers,origin=h.get('origin'),site=h.get('sec-fetch-site');
  insist(h.get('content-type')?.split(';')[0]==='application/json' && h.get('x-bibliotheque')==='1'
    && (site?site==='same-origin':origin===new URL(req.url).origin),'Origine de la requête refusée.',403);
  const tooLarge='Requête trop volumineuse.';
  insist(Number(h.get('content-length')||0)<=max,tooLarge,413);
  const stream=req.body?.getReader();
  insist(stream,'Requête vide.',400);
  const decoder=new TextDecoder();
  let total=0,body='';
  for(;;){
    const {value,done}=await stream.read();
    if(done)break;
    total+=value.byteLength;
    if(total>max){await stream.cancel();throw new ReaderError(tooLarge,413)}
    body+=decoder.decode(value,{stream:true});
  }
  let obj;
  try{obj=JSON.parse(body+decoder.decode())}catch{throw new ReaderError('Requête invalide.',400)}
  insist(obj && typeof obj==='object'&&!Array.isArray(obj));
  return obj;
}
// A counter increment and limit check are one SQL operation. No address or
// credential is stored in this short-lived throttle table.
async function throttle(db,purpose,key,limit,seconds){
  const now=nowSeconds(),expires=(Math.floor(now/seconds)+1)*seconds;
  const bucket=await digest([purpose,expires,key].join('|'));
  const count=await db.prepare('INSERT INTO request_budget(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits')
    .bind(bucket,expires).first();
  insist(count.hits<=limit,'Trop de tentatives. Réessayez dans quelques minutes.',429);
  if(count.hits===1)await db.prepare('DELETE FROM request_budget WHERE bucket IN (SELECT bucket FROM request_budget WHERE expires<=? LIMIT 100)').bind(now).run();
}
function clientNetwork(req){return req.headers.get('cf-connecting-ip')||'shared'}
// Version 1 uses Web Crypto PBKDF2-HMAC-SHA-256. Workers bound individual
// calls, so perform six sequential 100k stages with distinct public salts.
// The final derived key verifies a fixed context via native HMAC verification.
async function passwordKey(password,salt){
  let material=bytes(password.normalize('NFC'));
  for(let stage=0;stage<6;stage++){
    const key=await crypto.subtle.importKey('raw',material,'PBKDF2',false,['deriveBits']);
    material=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:100000,
      salt:bytes('bibliotheque/v1/'+stage+'/'+salt)},key,256);
  }
  return crypto.subtle.importKey('raw',material,{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
async function authentication(request,db){
  const data=await readPost(request,64000);
  const now=nowSeconds();
  if(data.action==='logout'){
    const token=readToken(request);
    if(token)await db.prepare('DELETE FROM reader_session WHERE token_hash=?').bind(await digest(token)).run();
    const response=json({signed:false});
    response.headers.set('Set-Cookie',sessionValue('',0));
    return response;
  }
  const register=data.action==='signup';
  insist(register||data.action==='login','Opération inconnue.',400);
  insist(!platformReader(request)&&!(await reader(request,db)),'Une session est déjà ouverte. Actualisez la page.',409);
  const {username,password}=data;
  insist(typeof username==='string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,31}$/.test(username),
    'Utilisez 3 à 32 lettres sans accent, chiffres, points, tirets ou tirets bas. Commencez par une lettre ou un chiffre.');
  const handle=username.toLowerCase();
  insist(typeof password==='string' && password.length<=256 && [...password.normalize('NFC')].length<=128
    && [...password.normalize('NFC')].length>=15 && password.trim().length>0,'Utilisez un mot de passe de 15 à 128 caractères.');
  await throttle(db,register?'signup':'login',clientNetwork(request),register?8:40,600);
  if(!register)await throttle(db,'account',handle,10,600);
  const row=await db.prepare('SELECT owner,salt,verifier,kdf_version FROM reader_login WHERE username=?').bind(handle).first();
  const taken='Cet identifiant est indisponible. Choisissez-en un autre.';
  insist(!register||!row,taken,409);
  const salt=row?.salt||randomHex(24);
  const key=await passwordKey(password,salt);
  const label=bytes('reader-login/v1/'+handle);
  const owner=row?.owner||'pwd:'+crypto.randomUUID();
  const statements=[];
  if(register){
    const library=fresh(username);
    if(data.plan)change(library,{action:'plan',plan:data.plan});
    const verifier=hex(await crypto.subtle.sign('HMAC',key,label));
    statements.push(db.prepare('INSERT INTO reader_login(username,owner,salt,verifier,created_at) VALUES(?,?,?,?,?)')
      .bind(handle,owner,salt,verifier,now));
    statements.push(db.prepare('INSERT INTO reader_libraries(owner,library_id,data) VALUES(?,?,?)')
      .bind(owner,crypto.randomUUID(),JSON.stringify(library)));
  }else{
    const signature=Uint8Array.from((row?.verifier||'00'.repeat(32)).match(/../g),v=>parseInt(v,16));
    const valid=await crypto.subtle.verify('HMAC',key,signature,label);
    insist(valid&&row?.kdf_version===1,'Identifiant ou mot de passe incorrect.',401);
  }
  const token=randomHex(32);
  statements.push(db.prepare('DELETE FROM reader_session WHERE token_hash IN (SELECT token_hash FROM reader_session WHERE expires<=? LIMIT 100)').bind(now));
  statements.push(db.prepare('INSERT INTO reader_session(token_hash,owner,expires) VALUES(?,?,?)')
    .bind(await digest(token),owner,now+sessionTTL));
  try{await db.batch(statements)}catch(err){
    if(register&&String(err).includes('UNIQUE constraint failed: reader_login.username'))throw new ReaderError(taken,409);
    throw err;
  }
  const response=json({signed:true,provider:'password',username:handle});
  response.headers.set('Set-Cookie',sessionValue(token,sessionTTL));
  return response;
}
