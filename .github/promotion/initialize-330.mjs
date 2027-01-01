import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {plan,staging,domains} from './check.mjs';
import {checkProduction} from './deploy.mjs';

const {CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token,AUDITED_MAIN} = process.env;
assert(token && /^[a-f0-9]{32}$/.test(account));
const name='invariant-bibliography-production', service='agregation-bibliography-ie';
const baseline='1fb29879-7a97-40a5-a133-1ffb780bc94b';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const root='workers/scripts/'+service;
async function api(path,body) {
  const options={headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(45000)};
  if(body) {
    options.method='POST';
    if(body instanceof FormData) options.body=body;
    else {
      options.headers['Content-Type']='application/json';
      options.body=JSON.stringify(body);
    }
  }
  const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/'+path,options);
  const data=await response.json();
  if(!response.ok || !data.success) throw Error(path.split('/')[0]+' HTTP '+response.status+' API code '+data.errors?.[0]?.code);
  return data.result;
}
async function live(worker) {
  const versions=(await api('workers/scripts/'+worker+'/deployments')).deployments[0].versions;
  assert(versions.length===1 && versions[0].percentage===100);
  const id=versions[0].version_id;
  assert(uuid.test(id));
  const version=await api('workers/scripts/'+worker+'/versions/'+id);
  assert(version.id===id);
  return {id,bindings:version.resources.bindings};
}
function dbOf(bindings){
  assert(bindings.length===1 && bindings[0].type==='d1' && bindings[0].name==='DB');
  const id=bindings[0].database_id??bindings[0].id;
  assert(uuid.test(id));
  return id;
}
const staged=await live(staging);
const isolated=dbOf(staged.bindings);
async function guard(){
  assert(!await plan('330'));
  const sha=execFileSync('git',['ls-remote','--exit-code','origin','refs/heads/main'],{encoding:'utf8'}).split(/\s/)[0];
  assert(sha===AUDITED_MAIN,'main changed');
  for(const hostname of domains){
    const rows=await api('workers/domains?hostname='+hostname);
    assert(rows.length===1 && rows[0].enabled && rows[0].service===service && rows[0].environment==='production');
  }
  const tag=(await api('workers/scripts')).find(s=>s.id===service)?.tag;
  assert(/^[a-zA-Z0-9_-]+$/.test(tag??''));
  const config=await api('builds/workers/'+tag);
  assert(config.git_repository.branch==='main' && /^(npx )?wrangler deploy --dry-run$/.test(config.production_settings.deploy_command));
  const test=await live(staging);
  assert(test.id===staged.id && dbOf(test.bindings)===isolated);
  const current=await live(service);
  assert(current.id===baseline && current.bindings.length===0,'Refusing to override existing version or bindings');
}
await guard();
const inventory=await api('d1/database?per_page=100');
assert(inventory.length===1 && inventory[0].uuid===isolated,'Unexpected D1 inventory. No database modified.');
const db=await api('d1/database',{name,jurisdiction:'eu'});
assert(db.name===name && uuid.test(db.uuid) && db.uuid!==isolated);
console.log('Created dedicated production database, distinct from staging');
const dbPath='d1/database/'+db.uuid;
const info=await api(dbPath);
assert(info.name===name && info.uuid===db.uuid && info.jurisdiction==='eu');
async function query(sql){
  const out=await api(dbPath+'/query',{sql});
  assert(out.length && out.every(r=>r.success));
  return out.at(-1).results;
}
assert((await query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'")).length===0);
const migrations=['0000_libraries.sql','0001_password_readers.sql'];
const statements=['CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL);'];
for(const file of migrations) {
  statements.push(readFileSync('drizzle/'+file,'utf8').replaceAll('--> statement-breakpoint',''));
  statements.push("INSERT INTO d1_migrations(name) VALUES ('"+file+"');");
}
await query(statements.join('\n'));
assert.deepEqual((await query('SELECT name FROM d1_migrations ORDER BY id')).map(r=>r.name),migrations);
const empty=await query('SELECT (SELECT COUNT(*) FROM reader_libraries)+(SELECT COUNT(*) FROM reader_login)+(SELECT COUNT(*) FROM reader_session)+(SELECT COUNT(*) FROM request_budget) AS total');
assert(empty[0].total===0);
assert((await query('PRAGMA foreign_key_check')).length===0);
console.log('Verified EU jurisdiction, both migrations, four empty application tables and foreign keys');
await guard();
const form=new FormData();
form.set('metadata',JSON.stringify({main_module:'index.js',compatibility_date:'2026-12-30',
  bindings:[{type:'d1',name:'DB',database_id:db.uuid}]}));
form.set('index.js',new Blob([readFileSync('dist/server/index.js')],{type:'application/javascript+module'}),'index.js');
const candidate=await api(root+'/versions',form);
assert(uuid.test(candidate.id));
const uploaded=await api(root+'/versions/'+candidate.id);
assert(uploaded.id===candidate.id && dbOf(uploaded.resources.bindings)===db.uuid);
console.log('Verified candidate has only the dedicated DB binding');
await guard();
await api(root+'/deployments',{strategy:'percentage',versions:[{version_id:candidate.id,percentage:100}]});
console.log('Activated 330 on the existing production service');
const state=await checkProduction();
assert(state.service===service && state.before.id===candidate.id && state.before.db===db.uuid);
assert(state.test.db===isolated && state.test.id===staged.id);
console.log('Verified active production version, both custom domains, unchanged staging version and D1 binding');
