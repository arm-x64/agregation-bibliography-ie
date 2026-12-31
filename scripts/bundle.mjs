// Standalone Worker bundle. The only public paths are the client resources below.
import {readFile, writeFile, mkdir, cp, readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const manifest=JSON.parse(await readFile('.openai/hosting.json'));
assert.equal(manifest.d1,'DB');
assert(!manifest.static);
const types={mjs:'text/javascript',js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',svg:'image/svg+xml',ttf:'font/ttf',txt:'text/plain'};
const assets={};
for(const name of (await readdir('client',{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).map(f=>f.parentPath.slice(6)+'/'+f.name).sort()){
  const ext=name.split('.').pop(),mime=types[ext];
  if(!mime||name.includes('/.')||name.includes('viewport-check'))throw Error('Asset not allowed '+name);
  const bytes=await readFile('client'+name),hash=createHash('sha256').update(bytes).digest('hex');
  assets[name]=[mime,bytes.toString(ext==='ttf'?'base64':'utf8'),hash];
}
// All modules must move to the same asset revision, including nested imports.
const revision=createHash('sha256').update(Object.values(assets).map(([, ,sha])=>sha).join('')).digest('hex').slice(0,16);
for(const [path,asset] of Object.entries(assets)){
  if(!/\.(?:m?js|html)$/.test(path))continue;
  asset[1]=asset[1].replace(/(['"])(\.\/[\w-]+\.(?:m?js|css|json))\1/g,(_,q,name)=>{
    assert(assets[name.slice(1)],'Missing resource '+name);
    return q+name+'?rev='+revision+q;
  });
  asset[2]=createHash('sha256').update(asset[1]).digest('hex');
}
const source=await readFile('worker/index.js','utf8');
const opac=(await readFile('client/opac.mjs','utf8')).replace(/^export /gm,'');
const lib=opac+(await Promise.all(['library','auth','koha'].map(name=>readFile('worker/'+name+'.js','utf8')))).join('\n');
for(const name of ['/index.html','/app.js','/catalogue.json','/graph.json'])assert(assets[name]);
const catalogue=JSON.parse(assets['/catalogue.json'][1]),graph=JSON.parse(assets['/graph.json'][1]);
const release=JSON.parse(await readFile('inputs/catalogue-latest.json'));
assert(Number.isSafeInteger(release.checkpoint) && release.checkpoint>0);
assert.match(release.source_commit,/^[0-9a-f]{40}$/);
assert.match(release.sha256,/^[0-9a-f]{64}$/);
assert.equal(catalogue.version,release.checkpoint);
assert.equal(catalogue.commit,release.source_commit);
assert.equal(graph.commit,release.source_commit);
assert.equal(catalogue.sha256,release.sha256);
assert.equal(catalogue.books.length,release.books);
assert.equal(catalogue.version,graph.checkpoint,'Catalogue and graph checkpoints differ');
assert.equal(graph.step,catalogue.version,'Graph step does not match the catalogue checkpoint');
assert(Number.isSafeInteger(release.books) && release.books>0);
const counts=new Map((await readFile('inputs/catalogue.fingerprints.txt','utf8')).trim().split('\n')
  .map(line=>line.split('|')).map(([name,n])=>[name,Number(n)]));
assert.equal(counts.get('book'),release.books);
assert.equal(counts.get('book_record'),release.books);
assert.equal(counts.get('book_source'),catalogue.sources.length);
assert.equal(counts.get('dependency'),catalogue.dependencies.length,'Dependency count differs from the restored catalogue');
assert.deepEqual(catalogue.dependencies,graph.dependencies,'Catalogue and graph dependency sets differ');
await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai',{recursive:true});
await cp('.openai/hosting.json','dist/.openai/hosting.json');
await cp('drizzle','dist/drizzle',{recursive:true});
await writeFile('dist/server/index.js','const files = '+JSON.stringify(assets)+';\n'+lib+'\n'+source);
console.log('Worker assembled with '+Object.keys(assets).length+' client assets and schema migrations.');
