import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import worker from '../../dist/server/index.js';
import {legacy330, plan, staging} from './check.mjs';
import {promote} from './deploy.mjs';

const read = path => readFileSync(path, 'utf8');
const release = JSON.parse(read('inputs/catalogue-latest.json'));
const target = release.checkpoint, expected = String(target);
const old = target-1;
const home = await worker.fetch(new Request('https://localhost/'), {});
const html = await home.text();
const apex = 'invariant.fun', www = 'www.invariant.fun';
const stage = staging+'.cloudflare-broadside020.workers.dev';

function fixture(versions={}, override=()=>{}) {
  return async (url, opts) => {
    assert.equal(opts.redirect,'error');
    const {hostname,pathname} = new URL(url);
    const v = versions[hostname] ?? target;
    const commit = v === target ? release.source_commit : 'a'.repeat(40);
    const reply = override(hostname,pathname);
    if (reply) return reply;
    if (hostname==='raw.githubusercontent.com') {
      assert.equal(pathname,'/arm-x64/agregation-bibliography/main/catalogue-latest.json');
      return Response.json(release);
    }
    if (pathname === '/') return new Response(html);
    if (pathname === '/api/publication') return Response.json({
      ...release, publicationBranch:'main', deployedCheckpoint:v, deployedStep:v, deployedCommit:commit, updateAvailable:v<target
    });
    if (v === target) return new Response(read('client'+pathname));
    if (pathname === '/catalogue.json') return Response.json({
      version:v, commit, sha256:'b'.repeat(64), books:[{}], sources:[], dependencies:[]
    });
    return Response.json({checkpoint:v, step:v, commit, dependencies:[]});
  };
}

test('manual main-only promotion shares the validation action and queue, with scoped credentials', () => {
  const workflow = read('.github/workflows/promote-catalogue.yml');
  assert.match(workflow,/^on:\n  workflow_dispatch:/m);
  assert.doesNotMatch(workflow,/push:|schedule:|workflow_call:|contents: write|wrangler|migrations|git push/);
  assert.match(workflow,/if: github.ref == 'refs\/heads\/main'/);
  assert.match(workflow,/environment: cloudflare-production/);
  assert.match(workflow,/git diff --exit-code[\s\S]*--plan[\s\S]*if: steps.plan.outputs.deploy == 'true'[\s\S]*secrets.CLOUDFLARE_API_TOKEN[\s\S]*deploy.mjs[\s\S]*--verify/);
  for (const text of [workflow,read('.github/workflows/sync-catalogue.yml')]) {
    assert.match(text,/group: invariant-staging-deploy\n  cancel-in-progress: false\n  queue: max/);
    assert(text.includes('uses: ./.github/actions/validate-catalogue'));
  }
});

test('only the exact legacy snapshot can advance from the old publication branch', async () => {
  const baseline = {
    publication:'e4a6cb9995c19c35a3cb7638ecd8b41825332344da7d934f7939e4dcb808a173',
    catalogue:'b7cecb2f4f8b013544e95714b42582f242a60de01891793004d4a25943947d09',
    graph:'bfdcffe9b2d1319375d3d1aa08356de3e21beebd52e8c9495a245e6d1a27b3ec',
    home:'4d769b44a71337f895eb5afc151e326525587c2b3ae6bb1a60a6dfc885cd43b2'
  };
  assert.equal(legacy330(331,baseline),true);
  assert.equal(legacy330(330,baseline),false);
  for(const key of Object.keys(baseline))
    assert.equal(legacy330(331,{...baseline,[key]:'changed'}),false);
  for (const branch of [undefined,'work']) {
    const mismatch=fixture({}, (host,path)=>host===apex && path==='/api/publication' &&
      Response.json({...release,publicationBranch:branch,deployedCheckpoint:target,updateAvailable:false}));
    await assert.rejects(plan(expected,mismatch),/legacy deployment|main/);
  }
});

test('only an agreed older production checkpoint needs deployment', async () => {
  assert.equal(await plan(expected, fixture({[apex]:old,[www]:old})), true);
  assert.equal(await plan(expected, fixture()), false);
  for (const value of [String(old),'','0'+target,expected+'; exit 0'])
    await assert.rejects(plan(value, fixture()), /Wrong checkpoint/);
});

test('fail closed on staging drift, split production, rollback and unknown state', async () => {
  await assert.rejects(plan(expected, fixture({}, ()=>Response.json({...release,sha256:'f'.repeat(64)}))), /Upstream changed/);
  await assert.rejects(plan(expected, fixture({[stage]:old})), /differs/);
  await assert.rejects(plan(expected, fixture({[www]:old})), /domains disagree/);
  for (const host of [apex,www,stage]) {
    await assert.rejects(plan(expected, fixture({[host]:target+1})), /newer|Expected/);
    for (const path of ['/api/publication','/catalogue.json','/graph.json','/']) {
      const bad = response => fixture({}, (h,p)=>h===host && p===path && response());
      await assert.rejects(plan(expected,bad(()=>new Response(null,{status:503}))),/503/);
      await assert.rejects(plan(expected,bad(()=>new Response('invalid'))));
      if (path.endsWith('.json'))
        await assert.rejects(plan(expected,bad(()=>new Response(read('client'+path)+' '))),/same checkpoint|differs/);
    }
  }
});

// Mock only the Workers API. Reject any unexpected write, including a D1 or DNS operation.
function account(fault) {
  const db = randomUUID(), stagingDb = randomUUID();
  const current = randomUUID(), draft = randomUUID(), staged = randomUUID();
  let active = current;
  const writes = [];
  async function api(path, body) {
    if (body) writes.push(path);
    if (path.startsWith('domains?') && !body) {
      const hostname = path.split('=')[1];
      const service = fault==='route' && hostname===www ? staging : 'production';
      return [{hostname,environment:'production',service,enabled:true}];
    }
    const [prefix,service,resource,id] = path.split('/');
    assert.equal(prefix,'scripts');
    assert([staging,'production'].includes(service));
    if (!body && resource==='deployments') {
      const version_id = service===staging ? staged : active;
      return {deployments:[{versions:[{version_id,percentage:fault==='split' ? 50 : 100}]}]};
    }
    if (!body) {
      assert.equal(resource,'versions');
      const wrong = fault==='draft' && id===draft;
      const database_id = (id===staged && fault!=='shared') || wrong ? stagingDb : db;
      const bindings = fault==='missing' ? [] : [{type:'d1',name:'DB',database_id}];
      return {id,resources:{bindings}};
    }
    assert.equal(service,'production');
    if (resource==='versions') {
      assert.deepEqual(JSON.parse(body.get('metadata')).bindings,[{type:'d1',name:'DB',database_id:db}]);
      assert(await body.get('index.js').text() === read('dist/server/index.js'));
      if (fault==='race') active=randomUUID();
      return {id:draft};
    }
    assert.equal(resource,'deployments');
    assert.deepEqual(JSON.parse(body),{strategy:'percentage',versions:[{version_id:draft,percentage:100}]});
    active=draft;
  }
  return {api,writes};
}

test('preserve the active production DB and deploy only the verified candidate', async () => {
  const {api,writes} = account();
  const probe = ()=>plan(expected,fixture({[apex]:old,[www]:old}));
  await promote(expected,api,probe,()=>{});
  await promote(expected,api,()=>plan(expected,fixture()),()=>{});
  assert.deepEqual(writes,['scripts/production/versions','scripts/production/deployments']);
});

test('reject unsafe routing or DB before upload, and races before switching traffic', async () => {
  for (const fault of ['route','split','shared','missing','draft','race','main']) {
    const {api,writes} = account(fault);
    let checks=0;
    const guard = ()=>{ if (fault==='main' && ++checks===2) throw Error('main changed'); };
    await assert.rejects(promote(expected,api,async()=>true,guard));
    assert.deepEqual(writes,['race','draft','main'].includes(fault) ? ['scripts/production/versions'] : []);
  }
});
