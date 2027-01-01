import assert from 'node:assert/strict';
import {appendFileSync,readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';

const origin='https://invariant-bibliography-staging.cloudflare-broadside020.workers.dev';
const release=JSON.parse(readFileSync('inputs/catalogue-latest.json'));

// Only confirmed drift is actionable. An unavailable probe or a different upstream
// release must fail the run without authorizing a deployment.
async function stagingDifferences(request=fetch){
  const get=async path=>{
    const res=await request(origin+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
    assert(res.ok,path+' returned '+res.status);
    return res.text();
  };
  const p=JSON.parse(await get('/api/publication'));
  assert.equal(p.checkpoint,release.checkpoint);
  assert.equal(p.source_commit,release.source_commit);
  assert.equal(p.sha256,release.sha256);
  const differences=[];
  if(p.publicationBranch!=='main')differences.push('publicationBranch');
  const checkVersion=(value,label)=>{
    assert(Number.isSafeInteger(value) && value>0 && value<=release.checkpoint,
      label+' has an invalid or newer checkpoint');
    return value!==release.checkpoint;
  };
  for(const key of ['deployedCheckpoint','deployedStep']){
    if(checkVersion(p[key],key))differences.push(key);
  }
  assert.match(p.deployedCommit,/^[a-f0-9]{40}$/);
  if(p.deployedCommit!==release.source_commit)differences.push('deployedCommit');
  assert.equal(p.updateAvailable,p.deployedCheckpoint<release.checkpoint);
  for(const path of ['/catalogue.json','/graph.json']){
    const live=await get(path);
    if(live===readFileSync('client'+path,'utf8'))continue;
    const data=JSON.parse(live);
    checkVersion(path==='/catalogue.json'?data.version:data.checkpoint,path);
    if(path==='/graph.json')checkVersion(data.step,'graph.step');
    else assert(Array.isArray(data.books) && Array.isArray(data.sources),'Invalid catalogue');
    assert(Array.isArray(data.dependencies),path+' lacks dependencies');
    assert.match(data.commit,/^[a-f0-9]{40}$/);
    differences.push(path);
  }
  return differences;
}

export async function verifyStaging(request=fetch){
  const differences=await stagingDifferences(request);
  assert(!differences.length,differences.join(', ')+' differs from the validated build');
}

export async function planStaging(request=fetch){
  const differences=await stagingDifferences(request);
  console.log(differences.length?'Staging differs: '+differences.join(', '):'Staging already current');
  return differences.length>0;
}

if(import.meta.main && process.argv[2]==='--plan'){
  const deploy=await planStaging();
  appendFileSync(process.env.GITHUB_OUTPUT,'deploy='+deploy+'\n');
}else if(import.meta.main){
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
