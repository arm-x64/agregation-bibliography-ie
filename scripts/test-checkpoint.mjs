import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../dist/server/index.js';
import {verifyStaging} from './verify-staging.mjs';

const read=path=>readFileSync(path,'utf8');
const release=JSON.parse(read('inputs/catalogue-latest.json'));
const sync=read('.github/workflows/sync-catalogue.yml');
const deploy=read('.github/workflows/deploy-cloudflare-staging.yml');
for(const workflow of [sync,deploy]){
  assert.match(workflow,/^concurrency:\n  group: invariant-staging-deploy\n  cancel-in-progress: false\n  queue: max$/m);
  assert.match(workflow,/if: github.ref == 'refs\/heads\/main'/);
  assert.match(workflow,/wrangler@4 deploy[\s\S]+node scripts\/verify-staging.mjs/);
}
for(const step of sync.split('      - name: ').filter(s=>s.includes('wrangler@4'))){
  assert.match(step,/if: steps.projections.outputs.changed == 'true'/);
}
assert.match(deploy,/git diff --exit-code[\s\S]+wrangler@4 d1 migrations/);

// Exercise the bundled Worker offline, including its distinction between upstream and deployed.
globalThis.fetch=async ()=>Response.json(release);
const local=url=>worker.fetch(new Request(url),{});
await verifyStaging(local);
const publication=await (await local('https://test.example/api/publication')).json();
for(const patch of [
  {deployedCheckpoint:release.checkpoint-1}, {deployedStep:release.checkpoint-1},
  {deployedCommit:'stale'}, {checkpoint:release.checkpoint+1}, {updateAvailable:true},
  {source_commit:'other'}, {sha256:'other'}
]){
  await assert.rejects(verifyStaging(url=>url.endsWith('/api/publication')
    ? Response.json({...publication,...patch}) : local(url)),assert.AssertionError);
}
for(const file of ['catalogue.json','graph.json']){
  const data=JSON.parse(read('client/'+file));
  data.dependencies[0].prerequisite_id=-1;
  await assert.rejects(verifyStaging(url=>url.endsWith(file)
    ? Response.json(data) : local(url)),/differs from the validated build/);
}
console.log('PASS: shared staging queue, bundled checkpoint, stale publication and divergent assets');
