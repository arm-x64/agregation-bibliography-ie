import {randomBytes,createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync, unlinkSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';
import {join} from 'node:path';
const file=join(process.env.RUNNER_TEMP,'invariant-library-'+process.env.GITHUB_RUN_ID+'.json');
const write=state=>writeFileSync(file,JSON.stringify(state),{mode:0o600});
const read=()=>JSON.parse(readFileSync(file,'utf8'));
const origin='https://invariant.fun';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
function check(ok,label){if(!ok) throw Error(label)}

async function database(){
  const {checkProduction}=await import('../promotion/deploy.mjs');
  const {before,service,test}=await checkProduction();
  check(service==='agregation-bibliography-ie' && before.db!==test.db,'Unexpected service or shared DB');
  const {CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token}=process.env;
  const url='https://api.cloudflare.com/client/v4/accounts/'+account+'/d1/database/'+before.db;
  async function request(body){
    const res=await fetch(url+(body?'/query':''),{redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
    check(res.ok,'D1 request HTTP '+res.status);
    const data=await res.json();
    check(data.success,'D1 query refused');
    return data.result;
  }
  const db=await request();
  check(db.name==='invariant-bibliography-production' && db.uuid===before.db && db.jurisdiction==='eu','Unexpected database');
  const query=async(sql,...params)=>{
    const rows=await request({sql,params});
    check(rows.length===1 && rows[0].success,'D1 statement failed');
    return rows[0].results;
  };
  return {query,db:db.uuid};
}

async function prepare(){
  const {query,db}=await database();
  const username='t330_'+process.env.GITHUB_RUN_ID+'_'+randomBytes(7).toString('hex');
  const [row]=await query('SELECT COUNT(*) AS n FROM reader_login WHERE username=?',username);
  check(row.n===0 && !existsSync(file),'Test handle already used');
  write({username,db,started:Math.floor(Date.now()/1000)});
  console.log('PASS production Worker and EU D1 isolated, unique temporary account reserved locally');
}

async function exercise(){
  const state=read(), {username}=state;
  const password=randomBytes(32).toString('base64url');
  async function call(path,body,cookie='',expected=200){
    const label=body?.action??'read';
    const headers={Accept:'application/json'};
    if(body)Object.assign(headers,{'Content-Type':'application/json',Origin:origin,'X-Bibliotheque':'1'});
    if(cookie)headers.Cookie=cookie;
    const res=await fetch(origin+'/api/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,
      redirect:'error',cache:'no-store',signal:AbortSignal.timeout(25000)});
    check(res.status===expected,label+' HTTP '+res.status+' expected '+expected);
    check(res.headers.get('cache-control')?.includes('no-store'),label+' missing no-store');
    return {data:await res.json(),set:res.headers.get('set-cookie')??''};
  }
  const get=async cookie=>(await call('account',null,cookie)).data;
  async function sign(action){
    const {data,set}=await call('auth',{action,username,password});
    check(data.signed && data.username===username && data.provider==='password',action+' identity');
    const cookie=set.split(';')[0];
    check(/^__Host-biblio=[a-f0-9]{64}$/.test(cookie) && ['HttpOnly','Secure','SameSite=Lax','Path=/'].every(f=>set.includes(f)),action+' cookie');
    return cookie;
  }
  async function logout(cookie){
    const {data,set}=await call('auth',{action:'logout'},cookie);
    check(!data.signed && set.includes('Max-Age=0') && (await get(cookie)).signed===false,'Session not revoked');
  }
  check((await get()).signed===false,'Expected guest');
  const first=await sign('signup');
  let session=await get(first);
  check(session.username===username && session.revision===1 && uuid.test(session.key),'Initial library');
  state.key=session.key;
  write(state);
  console.log('PASS signup HTTP 200, new library revision 1 and protected cookie');
  async function save(change){
    const {data}=await call('account',{...change,keyId:session.key,revision:session.revision},first);
    check(data.signed && data.key===session.key && data.revision===session.revision+1,'Unexpected revision');
    session=data;
  }
  await save({action:'save',id:3007,saved:true});
  await save({action:'book',fields:{title:'Carnet temporaire de révision',subject:'Analyse'}});
  const id=session.bookId;
  check(Number.isSafeInteger(id) && id>1000000,'Expected personal book');
  await save({action:'edge',book_id:id,prerequisite_id:3007,kind:'ESSENTIAL',note:'Lecture préalable'});
  const plan={targets:[id,2512],read:[3007],scope:'essential'};
  await save({action:'plan',plan});
  const snapshot=await get(first);
  const lib=snapshot.library;
  check(same(lib,session.library) && snapshot.revision===5 && same(lib.saved,[id,3007]) &&
    lib.books[0].title==='Carnet temporaire de révision' && lib.edges[0].prerequisite_id===3007 &&
    lib.edges[0].book_id===id && lib.edges[0].kind==='ESSENTIAL' && same(lib.plan,plan),'Incomplete save');
  console.log('PASS revision 5, saved #3007, private book, prerequisite, ordered goals and reading progress');
  await logout(first);
  await call('account',{action:'save',keyId:snapshot.key,revision:5,id:3007,saved:false},first,401);
  console.log('PASS logout, revoked cookie gives guest state and write HTTP 401');
  const second=await sign('login');
  check(second!==first,'Cookie reused');
  const restored=await get(second);
  check(same(restored,snapshot),'Reloaded account differs');
  console.log('PASS new login HTTP 200, new cookie, identical account, library key, revision 5 and complete library');
  await logout(second);
  console.log('PASS final logout and session revocation');
}

async function cleanup(){
  if(!existsSync(file)){console.log('No temporary account prepared');return}
  const state=read(), {username,started}=state;
  check(/^t330_[0-9]{1,12}_[a-f0-9]{14}$/.test(username) && username.startsWith('t330_'+process.env.GITHUB_RUN_ID+'_') && Number.isSafeInteger(started),'Invalid cleanup marker');
  const {db,query}=await database();
  check(state.db===db,'Database changed');
  if(!state.owner){
    const rows=await query('SELECT l.owner,l.created_at,b.library_id FROM reader_login l JOIN reader_libraries b ON b.owner=l.owner WHERE l.username=? AND json_extract(b.data,\'$.name\')=?',username,username);
    check(rows.length<=1,'Unexpected matches');
    if(rows.length){
      const row=rows[0];
      check(row.owner.startsWith('pwd:') && uuid.test(row.owner.slice(4)) && uuid.test(row.library_id) &&
        row.created_at>=started-60 && row.created_at<=started+600 &&
        (!state.key || state.key===row.library_id),'Refusing to delete an unrelated account');
      state.owner=row.owner;state.key=row.library_id;write(state);
    }
  }
  const {owner,key}=state;
  if(owner){
    await query('DELETE FROM reader_session WHERE owner=?',owner);
    await query('DELETE FROM reader_libraries WHERE owner=? AND library_id=?',owner,key);
    await query('DELETE FROM reader_login WHERE username=? AND owner=?',username,owner);
  }
  // Only the account-specific throttle key. Shared network counters expire normally.
  const expiry=(Math.floor(started/600)+1)*600;
  const buckets=[expiry-600,expiry,expiry+600].map(t=>createHash('sha256').update('account|'+t+'|'+username).digest('hex'));
  await query('DELETE FROM request_budget WHERE bucket IN (?,?,?)',...buckets);
  const [remaining]=await query('SELECT (SELECT COUNT(*) FROM reader_login WHERE username=? OR owner=?) AS logins, (SELECT COUNT(*) FROM reader_libraries WHERE owner=? OR library_id=?) AS libraries, (SELECT COUNT(*) FROM reader_session WHERE owner=?) AS sessions, (SELECT COUNT(*) FROM request_budget WHERE bucket IN (?,?,?)) AS accountCounters',username,owner??'',owner??'',key??'',owner??'',...buckets);
  check(Object.values(remaining).length===4 && Object.values(remaining).every(n=>n===0),'Test rows still present');
  console.log('PASS targeted cleanup confirmed in production D1',JSON.stringify(remaining));
  unlinkSync(file);
}

const mode=process.argv[2];
if(mode==='prepare')await prepare();
else if(mode==='exercise')await exercise();
else if(mode==='cleanup'){
  for(let n=1;;n++){
    try {await cleanup();break}
    catch(error){if(n===3)throw error;await delay(2000)}
  }
}else throw Error('Unsupported step');
