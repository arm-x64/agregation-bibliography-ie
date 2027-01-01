import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {domains, plan, requireMain, staging} from './check.mjs';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

async function cloudflare(path, body) {
  const {CLOUDFLARE_API_TOKEN:token, CLOUDFLARE_ACCOUNT_ID:account} = process.env;
  assert.match(account, /^[a-f0-9]{32}$/);
  assert(token, 'Missing Cloudflare token');
  const headers = {Authorization:'Bearer '+token};
  if (typeof body === 'string') headers['Content-Type'] = 'application/json';
  const res = await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/'+path, {
    method:body ? 'POST' : 'GET', body, headers, redirect:'error', signal:AbortSignal.timeout(30000)
  });
  assert(res.ok, path+' returned '+res.status);
  const data = await res.json();
  assert(data.success && data.result, 'Cloudflare refused '+path);
  return data.result;
}

async function productionService(api) {
  const services = await Promise.all(domains.map(async hostname => {
    const rows = await api('domains?hostname='+hostname);
    assert.equal(rows.length, 1);
    const domain = rows[0];
    assert.equal(domain.hostname, hostname);
    assert.equal(domain.environment, 'production');
    assert.equal(domain.enabled, true);
    assert.match(domain.service, /^[a-z0-9-]+$/);
    return domain.service;
  }));
  assert.equal(services[0], services[1], 'Domains point at different Workers');
  assert.notEqual(services[0], staging, 'Both public domains route to the staging Worker. Refusing automatic writes.');
  return services[0];
}

async function database(api, service, id) {
  assert.match(id, uuid);
  const version = await api('scripts/'+service+'/versions/'+id);
  assert.equal(version.id, id);
  const bindings = version.resources.bindings;
  assert.equal(bindings.length, 1, 'Unexpected bindings, refusing to replace them');
  const [db] = bindings;
  assert.equal(db.type, 'd1');
  assert.equal(db.name, 'DB');
  const databaseId = db.database_id ?? db.id;
  assert.match(databaseId, uuid);
  return databaseId.toLowerCase();
}

async function active(api, service) {
  const {deployments} = await api('scripts/'+service+'/deployments');
  const {versions} = deployments[0];
  assert.equal(versions.length, 1, 'Split traffic');
  assert.equal(versions[0].percentage, 100);
  const id = versions[0].version_id;
  return {id, db:await database(api, service, id)};
}

// Read-only preflight for both automatic writers, before migrations and deployment.
export async function verifyIsolation(config, api=cloudflare) {
  assert.equal(config.name, staging);
  const [binding] = config.d1_databases;
  assert.equal(config.d1_databases.length, 1);
  assert.equal(binding.binding, 'DB');
  assert.equal(binding.database_name, staging);
  assert.match(binding.database_id, uuid);
  const production = await productionService(api);
  const [live, test] = await Promise.all([active(api, production), active(api, staging)]);
  assert(live.db !== test.db, 'Production and staging share D1');
  assert(test.db === binding.database_id.toLowerCase(), 'Configured D1 differs from active staging');
}

// Only the Worker version and its traffic allocation are writable. Never inherit
// from "latest", which may be an unserved draft with a different D1 binding.
export async function promote(checkpoint, api=cloudflare, probe=plan, guard=requireMain) {
  const service = await productionService(api);
  const base = 'scripts/'+service;
  const before = await active(api, service);
  const test = await active(api, staging);
  assert.notEqual(before.db, test.db, 'Production and staging share D1');
  const form = new FormData();
  form.set('metadata', JSON.stringify({
    main_module:'index.js', compatibility_date:'2026-12-30',
    bindings:[{type:'d1', name:'DB', database_id:before.db}]
  }));
  const bytes = readFileSync('dist/server/index.js');
  form.set('index.js', new Blob([bytes], {type:'application/javascript+module'}), 'index.js');
  if (!await probe(checkpoint)) return;
  guard();
  const candidate = await api(base+'/versions', form);
  assert.equal(await database(api, service, candidate.id), before.db, 'Candidate DB changed');
  assert.equal(await productionService(api), service);
  assert.deepEqual(await active(api, staging), test, 'Staging changed');
  if (!await probe(checkpoint)) return;
  assert.deepEqual(await active(api, service), before, 'Production changed');
  guard();
  await api(base+'/deployments', JSON.stringify({
    strategy:'percentage', versions:[{version_id:candidate.id, percentage:100}]
  }));
  assert.deepEqual(await active(api, service), {id:candidate.id, db:before.db});
  if (import.meta.main) console.log('Promoted checkpoint', checkpoint, 'Worker version', candidate.id, 'DB preserved');
}

if (import.meta.main) {
  if (process.argv[2] === '--check-staging') {
    await verifyIsolation(JSON.parse(readFileSync('wrangler.jsonc')));
    console.log('Verified distinct production and staging Workers and D1 bindings');
  } else {
    assert.equal(process.argv.length, 2);
    await promote(process.env.EXPECTED_CHECKPOINT);
  }
}
