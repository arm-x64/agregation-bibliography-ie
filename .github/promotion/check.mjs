import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {appendFileSync, readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import worker from '../../dist/server/index.js';
import {verifyStaging} from '../../scripts/verify-staging.mjs';

export const domains = ['invariant.fun', 'www.invariant.fun'];
export const staging = 'invariant-bibliography-staging';
const release = JSON.parse(readFileSync('inputs/catalogue-latest.json'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const catalogue = digest(readFileSync('client/catalogue.json'));
const graph = digest(readFileSync('client/graph.json'));
const index = await (await worker.fetch(new Request('https://localhost/'), {})).text();

async function get(request, url) {
  const res = await request(url, {redirect:'error', cache:'no-store', signal:AbortSignal.timeout(15000)});
  assert.equal(res.status, 200, url+' returned '+res.status);
  return new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(await res.arrayBuffer());
}

// The original 330 Worker still reports the frozen work manifest. Permit only
// that exact production snapshot as a predecessor of a strictly newer release.
// Remove this path after the first promotion from main on both domains.
export function legacy330(target, hashes) {
  return target > 330 &&
    hashes.publication === 'e4a6cb9995c19c35a3cb7638ecd8b41825332344da7d934f7939e4dcb808a173' &&
    hashes.catalogue === 'b7cecb2f4f8b013544e95714b42582f242a60de01891793004d4a25943947d09' &&
    hashes.graph === 'bfdcffe9b2d1319375d3d1aa08356de3e21beebd52e8c9495a245e6d1a27b3ec' &&
    hashes.home === '4d769b44a71337f895eb5afc151e326525587c2b3ae6bb1a60a6dfc885cd43b2';
}

async function inspect(host, request) {
  const read = path => get(request, 'https://'+host+path);
  const [info, books, edges] = await Promise.all(
    ['/api/publication','/catalogue.json','/graph.json'].map(read));
  const p = JSON.parse(info), b = JSON.parse(books), g = JSON.parse(edges);
  const v = p.deployedCheckpoint;
  assert(Number.isSafeInteger(v) && v > 0 && v <= release.checkpoint, host+' invalid or newer deployment');
  const hashes = [digest(books), digest(edges)];
  if (p.publicationBranch === undefined) {
    assert(legacy330(release.checkpoint, {
      publication:digest(info), catalogue:hashes[0], graph:hashes[1], home:digest(await read('/'))
    }), host+' unrecognized legacy deployment');
    return {checkpoint:v, hashes, legacy:true};
  }
  assert.equal(p.publicationBranch, 'main');
  // publication.checkpoint describes upstream, even on an older Worker.
  for (const [key,value] of Object.entries(release)) assert.equal(p[key], value, host+' upstream '+key);
  assert.equal(p.updateAvailable, v < release.checkpoint);
  for (const actual of [p.deployedStep,b.version,g.checkpoint,g.step]) assert.equal(actual, v, host+' version skew');
  assert.match(p.deployedCommit, /^[a-f0-9]{40}$/);
  assert.equal(b.commit, p.deployedCommit);
  assert.equal(g.commit, p.deployedCommit);
  assert.match(b.sha256, /^[a-f0-9]{64}$/);
  assert(Array.isArray(b.books) && b.books.length && Array.isArray(b.sources) && Array.isArray(b.dependencies));
  assert.deepEqual(b.dependencies, g.dependencies);
  if (v === release.checkpoint) {
    assert.deepEqual(hashes, [catalogue, graph], host+' content changed at the same checkpoint');
    assert(await read('/') === index, host+' client revision mismatch');
  }
  if (request === fetch) console.log(host, v, ...hashes);
  return {checkpoint:v, hashes};
}

export async function plan(expected, request=fetch) {
  assert.equal(expected, String(release.checkpoint), 'Wrong checkpoint requested');
  // The Workers may cache the upstream response for a minute.
  const source = 'https://raw.githubusercontent.com/arm-x64/agregation-bibliography/main/catalogue-latest.json';
  assert.deepEqual(JSON.parse(await get(request, source+'?refresh='+Date.now())), release, 'Upstream changed');
  await verifyStaging(request);
  const homepage = await get(request, 'https://'+staging+'.cloudflare-broadside020.workers.dev/');
  assert(homepage === index, 'Staging client revision mismatch');
  const [apex, www] = await Promise.all(domains.map(host => inspect(host, request)));
  assert.deepEqual(apex, www, 'Production domains disagree');
  return apex.checkpoint < release.checkpoint;
}

export function requireMain() {
  const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
  assert.equal(process.env.GITHUB_REF, 'refs/heads/main');
  assert.equal(git('rev-parse','HEAD'), process.env.GITHUB_SHA);
  const remote = git('ls-remote','--exit-code','origin','refs/heads/main').split(/\s/)[0];
  assert.equal(remote, process.env.GITHUB_SHA, 'main advanced since dispatch');
}

if (import.meta.main) {
  const mode = process.argv[2];
  assert(['--plan','--verify'].includes(mode));
  for (let attempt=1;;attempt++) {
    try {
      const deploy = await plan(process.env.EXPECTED_CHECKPOINT);
      if (mode === '--plan') {
        requireMain();
        appendFileSync(process.env.GITHUB_OUTPUT, 'deploy='+deploy+'\n');
      } else assert(!deploy, 'Waiting for production');
      console.log(deploy ? 'Production behind staging' : 'Both domains already match staging');
      break;
    } catch (error) {
      if (mode !== '--verify' || attempt === 6) throw error;
      console.warn(error.message);
      await delay(5000);
    }
  }
}
