import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../dist/server/index.js';
import {planStaging,verifyStaging} from './verify-staging.mjs';

const read=path=>readFileSync(path,'utf8');
const release=JSON.parse(read('inputs/catalogue-latest.json'));
const sync=read('.github/workflows/sync-catalogue.yml');
const deploy=read('.github/workflows/deploy-cloudflare-staging.yml');
for(const workflow of [sync,deploy]){
  assert.match(workflow,/^concurrency:\n  group: invariant-staging-deploy\n  cancel-in-progress: false\n  queue: max$/m);
  assert.match(workflow,/if: github.ref == 'refs\/heads\/main'/);
  assert.match(workflow,/git diff --exit-code[\s\S]+wrangler@4 d1 migrations[\s\S]+wrangler@4 deploy[\s\S]+node scripts\/verify-staging.mjs$/m);
}
const steps=sync.split('      - name: ');
const push=steps.findIndex(s=>s.includes('git push'));
assert(push>0);
assert.match(steps[push],/git diff --cached --quiet/);
assert.match(steps[push+1],/id: staging\n        run: node scripts\/verify-staging.mjs --plan$/m);
assert.doesNotMatch(steps[push+1],/\bif:/);
assert.doesNotMatch(sync,/steps\.projections\.outputs\.changed/);
const guarded=steps.slice(push+2);
assert.equal(guarded.length,5);
for(const step of guarded)assert.match(step,/^        if: steps\.staging\.outputs\.deploy == 'true'$/m);

// Exercise the bundled Worker offline, including its distinction between upstream and deployed.
const source='https://raw.githubusercontent.com/arm-x64/agregation-bibliography/main/catalogue-latest.json';
const action=read('.github/actions/validate-catalogue/action.yml');
assert(action.includes(source+'?run='));
assert(!action.includes('/work/catalogue-latest.json'));
for(const path of ['$ARCHIVE','$FINGERPRINTS','sql/diagnostics/reviewed_catalogue_fingerprints.sql'])
  assert(action.includes('agregation-bibliography/$HEAD/'+path));
globalThis.fetch=async url=>{
  assert.equal(url.split('?')[0],source);
  return Response.json(release);
};
const local=url=>worker.fetch(new Request(url),{});
await verifyStaging(local);
const publication=await (await local('https://test.example/api/publication')).json();
assert.equal(publication.publicationBranch,'main');
const override=(path,reply)=>url=>url.endsWith(path)?reply():local(url);
const published=patch=>override('/api/publication',()=>Response.json({...publication,...patch}));
const older=release.checkpoint-1;
const previousCommit='0'.repeat(40);
const stale=published({deployedCheckpoint:older,deployedStep:older,deployedCommit:previousCommit,updateAvailable:true});

// The validated files are already committed. A failed deploy leaves staging
// unchanged, so the very same plan must retry, then stop after convergence.
assert.equal(await planStaging(stale),true);
await assert.rejects(verifyStaging(stale),/differs from the validated build/);
assert.equal(await planStaging(stale),true);
assert.equal(await planStaging(local),false);
for(const patch of [
  {publicationBranch:undefined},
  {deployedCheckpoint:older,updateAvailable:true}, {deployedStep:older}, {deployedCommit:previousCommit}
]){
  assert.equal(await planStaging(published(patch)),true);
  await assert.rejects(verifyStaging(published(patch)),assert.AssertionError);
}
for(const file of ['catalogue.json','graph.json']){
  const data=JSON.parse(read('client/'+file));
  data.dependencies[0].prerequisite_id=-1;
  const divergent=override(file,()=>Response.json(data));
  assert.equal(await planStaging(divergent),true);
  await assert.rejects(verifyStaging(divergent),/differs from the validated build/);
}

// Unknown state, an upstream race or a newer deployment never authorizes writes.
for(const patch of [
  {deployedCheckpoint:older}, {deployedCommit:'stale'}, {checkpoint:release.checkpoint+1},
  {updateAvailable:true}, {source_commit:'other'}, {sha256:'other'},
  {deployedCheckpoint:release.checkpoint+1}, {deployedStep:release.checkpoint+1}
]){
  await assert.rejects(planStaging(published(patch)),assert.AssertionError);
  await assert.rejects(verifyStaging(published(patch)),assert.AssertionError);
}
for(const path of ['/api/publication','/catalogue.json','/graph.json']){
  await assert.rejects(planStaging(override(path,()=>new Response(null,{status:503}))),/returned 503/);
  await assert.rejects(planStaging(override(path,()=>new Response('<html>'))),SyntaxError);
  await assert.rejects(planStaging(override(path,()=>{throw new Error('timeout')})),/timeout/);
}
await assert.rejects(planStaging(override('/catalogue.json',()=>Response.json({version:release.checkpoint+1}))),/newer/);
await assert.rejects(planStaging(override('/graph.json',()=>Response.json({checkpoint:older,step:older}))),/lacks dependencies/);
console.log('PASS: shared staging queue, retry after push, no-op after recovery, divergent assets and failed probes');
