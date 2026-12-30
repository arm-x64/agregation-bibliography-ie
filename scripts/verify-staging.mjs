import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';

const origin='https://invariant-bibliography-staging.cloudflare-broadside020.workers.dev';
const release=JSON.parse(readFileSync('inputs/catalogue-latest.json'));

export async function verifyStaging(request=fetch){
  const get=async path=>{
    const res=await request(origin+path,{cache:'no-store',signal:AbortSignal.timeout(15000)});
    assert(res.ok,path+' returned '+res.status);
    return res.text();
  };
  for(const path of ['/catalogue.json','/graph.json']){
    const live=await get(path);
    assert(live===readFileSync('client'+path,'utf8'),path+' differs from the validated build');
  }
  const p=JSON.parse(await get('/api/publication'));
  assert.equal(p.deployedCheckpoint,release.checkpoint);
  assert.equal(p.deployedStep,release.checkpoint);
  assert.equal(p.deployedCommit,release.source_commit);
  assert.equal(p.checkpoint,release.checkpoint);
  assert.equal(p.source_commit,release.source_commit);
  assert.equal(p.sha256,release.sha256);
  assert.equal(p.updateAvailable,false);
}

if(import.meta.main){
  for(let attempt=1;;attempt++){
    try{
      await verifyStaging();
      console.log('Verified staging checkpoint',release.checkpoint,release.source_commit);
      break;
    }catch(error){
      if(attempt===5)throw error;
      console.warn(error.message);
      await delay(5000);
    }
  }
}
