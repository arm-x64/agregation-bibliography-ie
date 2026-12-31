import fs from 'node:fs';
import assert from 'node:assert/strict';
import {model,norm} from '../client/model.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../client/catalogue.json',import.meta.url)));
const m=model(data);
assert(data.books.length>0);assert.equal(m.books.size,data.books.length);
assert(data.sources.length>0);assert.equal(data.dependencies.length,m.edges.length);
assert.equal(m.edges.filter(e=>e.kind==='ESSENTIAL').length+m.edges.filter(e=>e.kind==='RECOMMENDED').length,m.edges.length);
assert.equal(new Set(m.edges.map(e=>e.book_id+':'+e.prerequisite_id)).size,m.edges.length);
let pairs=0,depth=0,linked=0;
for(const b of m.books.values()){
 const id=b.book_id,all=m.closure(id);assert(!all.has(id));pairs+=all.size;
 depth=Math.max(depth,...m.levels(id).values());
 if(m.out.has(id)||m.incoming.has(id))linked++;
 assert(m.search(b.title).some(x=>x.book_id===id),'Title: '+id);
 for(const scope of ['all','essential']){
   const ordered=m.order([id],scope);assert.equal(ordered.at(-1),id);assert.equal(ordered.length,m.closure(id,scope).size+1);
   const p=new Map(ordered.map((id,i)=>[id,i]));
   for(const i of ordered)for(const e of m.direct(i,scope))assert(p.get(e.prerequisite_id)<p.get(i));
 }
}
assert(pairs>=0);assert(depth>=0);assert.equal(m.search('','',true).length,linked);
assert(m.search('Brezis').some(b=>b.book_id===3007));
assert(m.search('optimisation numerique').some(b=>b.book_id===526));
assert(m.search('9782100493364').some(b=>b.book_id===3007));
assert.deepEqual(m.search('','__none__'),m.sorted.filter(b=>!b.subject));
for(const subject of new Set(data.books.map(b=>b.subject).filter(Boolean)))assert.deepEqual(m.search('',subject).map(b=>b.book_id).sort(),data.books.filter(b=>b.subject===subject).map(b=>b.book_id).sort());
assert.equal(m.search('zzzznotabook').length,0);
for(const e of m.edges){assert(m.books.has(e.book_id));assert(m.books.has(e.prerequisite_id));}
for(const s of data.sources)assert(m.books.has(s.book_id));
assert(m.direct(526).some(e=>e.prerequisite_id===2037&&e.kind==='ESSENTIAL'));
assert(m.closure(526).has(1693));assert(!m.closure(526,'essential').has(1693));
const merged=m.order([526,3097]);assert.equal(new Set(merged).size,merged.length);const ix=new Map(merged.map((id,i)=>[id,i]));for(const id of merged)for(const e of m.direct(id))assert(ix.get(e.prerequisite_id)<ix.get(id));
console.log(JSON.stringify({books:m.books.size,citations:data.sources.length,links:m.edges.length,essential:m.edges.filter(e=>e.kind==='ESSENTIAL').length,recommended:m.edges.filter(e=>e.kind==='RECOMMENDED').length,reachablePairs:pairs,depth,linkedBooks:linked,missingSubject:m.search('','__none__').length,tests:'PASS'}));
