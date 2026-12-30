import fs from 'node:fs';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {model,readPlan,storePlan,exportPath,step,credit,facets,withLibrary} from '../client/model.mjs';
import {lineName} from '../client/ui.mjs';
import {layout,curve,globalData} from '../client/graph.mjs';
import {row,notice,hero,edgeInfo,focusView,planView,globalView} from '../client/views.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const exists=p=>fs.existsSync(new URL('../'+p,import.meta.url));
const raw=read('client/catalogue.json');
assert.equal(createHash('sha256').update(raw).digest('hex'),'b057e1d96c25c950f5db9b54a35a089ec1505fb26368301747eb31e9bc67e83b');
const baseline=JSON.parse(raw),graph=JSON.parse(read('client/graph.json'));
assert.equal(baseline.commit,'f935da85c2645e66705c8934b056aa18a6d90952');
assert.equal(graph.commit,'f56fb6fe8188a51cc9ff9bed09769e7503484c82');
assert.equal(graph.step,325);
assert.equal(graph.checkpoint,baseline.version);
const data={...baseline,...graph};
assert.deepEqual(data.dependencies.filter(e=>step(e)<=324),baseline.dependencies);
assert.equal(data.dependencies.length,24);
assert.equal(data.dependencies.filter(e=>e.kind==='RECOMMENDED').length,16);
assert.equal(data.dependencies.filter(e=>e.kind==='ESSENTIAL').length,8);
assert.equal(data.version,324);
const m=model(data),all=[...m.books.keys()];
assert.deepEqual(m.direct(1105).map(e=>e.prerequisite_id),[756,1693]);
assert.deepEqual(m.direct(2993).map(e=>e.prerequisite_id),[1096,1105,3007]);
assert(m.closure(2993).has(756)&&!m.closure(2993,'essential').has(756));
assert.equal(m.closure(526).size,11);
assert.equal(Math.max(...m.levels(526).values()),6);
const plan={read:[],targets:[3007,1629],scope:'all'};
const ids=books=>books.map(b=>b.book_id);
assert.equal(m.subjects.size,228);
assert.equal(m.domains.get('none').size,1655);
assert.equal(m.domains.get('numerique').size,21);
assert.deepEqual(ids(m.search('allaire','',true,'author','featured',{facet:'numerique'})),[2993]);
assert.equal(m.search('haim brezis','','','author').length,7);
assert.equal(m.search('haim brezis','','','title').length,0);
assert.deepEqual(ids(m.search('978-2-10-049336-4','','','isbn')),[3007]);
assert.deepEqual(ids(m.search('#2512')),[2512]);
assert.deepEqual(ids(m.search('zz-nothing')) ,[]);
assert.equal(m.links.size,22);
assert.equal(m.closure(2512).size,0);
assert.equal(m.closure(3007).size,3);
assert(m.ambiguous.has(2512)&&m.ambiguous.has(3007));
assert.equal(m.search('','Analyse').length,43);
assert.equal(m.search('','',false,'subject','title',{facet:'analyse'}).length,179);
assert.deepEqual(ids(m.search('','',false,'all','title',{needs:true})),ids(m.sorted.filter(b=>m.out.has(b.book_id))));
assert.deepEqual(ids(m.search('','',false,'all','title',{essential:true})),ids(m.sorted.filter(b=>m.out.get(b.book_id)?.some(e=>e.kind==='ESSENTIAL'))));
for(const [key] of facets) for(const id of m.domains.get(key))assert(m.books.get(id).subject);
for(const b of m.books.values()){
  const id=b.book_id;
  assert.equal(typeof lineName(b),'string');
  if(b.authors)assert(m.search(b.authors,'',false,'author').some(r=>r.book_id===id));
  if(b.subject)assert(m.search(b.subject,'',false,'subject').some(r=>r.book_id===id));
  assert(m.search(b.title,'',false,'title').some(r=>r.book_id===id));
  for(const html of [row(b,id,plan,m.ambiguous.has(id)),hero(b,false,''),notice(m,b)])
    assert(!html.includes('undefined'),`invalid record ${id}`);
}
console.log('PASS: complete catalogue, field search, groups, record rendering and edition isolation');
if(exists('inputs/source-files.json')){
  const filenames=new Set(JSON.parse(read('inputs/source-files.json')));
  for(const source of data.sources)assert(filenames.has('data/csv/'+source.source_filename));
  for(const b of m.books.values())for(const match of notice(m,b).matchAll(/\/(data\/csv(?:_repaired)?\/[^"]+)"/g))
    assert(filenames.has(decodeURIComponent(match[1])),match[1]);
  console.log('PASS: 3,211 citations and linked CSV paths in pinned work tree');
}
const pairs=[];
for(const [id,b] of m.books){
  for(const pre of m.closure(id))pairs.push([id,pre]);
  for(const scope of ['all','essential']){
    const visited=new Set([id]),forward=new Set([id]);
    for(let i=0;i<6;i++)for(const e of m.edges){
      if(scope==='essential'&&e.kind!=='ESSENTIAL')continue;
      if(visited.has(e.book_id))visited.add(e.prerequisite_id);
      if(forward.has(e.prerequisite_id))forward.add(e.book_id);
    }
    visited.delete(id);forward.delete(id);
    const pre=m.traverse(id,scope),post=m.traverse(id,scope,true);
    assert.deepEqual(pre.nodes,visited);assert.deepEqual(post.nodes,forward);
    for(const g of [pre,post]){
      assert.equal(g.indirect.length+g.immediate.size,g.nodes.size);
      for(const mode of ['list','graph'])assert(focusView(m,g,mode,scope,false).length>30);
      for(const edge of g.edges){
        assert(m.edges.includes(edge));
        if(scope==='essential')assert.equal(edge.kind,'ESSENTIAL');
      }
    }
  }
}
assert(!m.closure(2220).has(2231)&&!m.closure(2231).has(2220),'X102 must remain omitted');
assert.equal(pairs.length,68);
if(exists('inputs/sql-closure.json')){
  pairs.sort(([a,b],[c,d])=>a-c||b-d);
  assert.deepEqual(pairs,JSON.parse(read('inputs/sql-closure.json')));
  console.log('PASS: all 68 reachability pairs identical to the PostgreSQL book_closure view');
}
for(const edge of m.edges)assert(edgeInfo(m,edge).includes('docs/'+step(edge)));
assert.equal(credit(m.books.get(3007)),'Haïm Brézis');
assert.deepEqual(m.order(plan.targets),[1693,1349,1487,3007,1629]);
assert.deepEqual(m.order(plan.targets,'essential'),[1349,1487,3007,1629]);
for(const first of m.links)for(const second of m.links)for(const scope of ['all','essential']){
  const order=m.order([first,second],scope);
  const union=new Set([first,second,...m.closure(first,scope),...m.closure(second,scope)]);
  assert.deepEqual(new Set(order),union);assert.equal(order.length,union.size);
  for(const id of order)for(const e of m.direct(id,scope))assert(order.indexOf(e.prerequisite_id)<order.indexOf(id));
}
const saved=new Map(),storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
const progress={...plan,read:[1693]};
assert.equal(storePlan(storage,progress),true);assert.deepEqual(readPlan(storage,m),progress);
assert(planView(m,progress,3007).includes('1 sur 5'));
const txt=exportPath(progress,m,'https://example.test/');
assert(txt.includes('1. [x]'));assert.equal(txt.match(/#livre\//g).length,5);
saved.set('agreg324-targets','[526,526,-1]');assert.deepEqual(readPlan(storage,m).targets,[526]);
saved.set('agreg324-targets','broken');assert.deepEqual(readPlan(storage,m).targets,[]);
console.log('PASS: both directions and scopes, 968 pairs of goals, local progress and export');

// Sample SVG segments in the same coordinate system as the HTML book cards.
function points(path){
  const tokens=path.match(/[MLHC]|-?\d+(?:\.\d+)?/g);
  const result=[];
  let x=0,y=0;
  while(tokens.length){
    const type=tokens.shift(),num=()=>Number(tokens.shift());
    if(type==='M'){x=num();y=num();continue}
    const cubic=type==='C';
    const ax=cubic?num():x,ay=cubic?num():y,bx=cubic?num():x,by=cubic?num():y;
    const tx=num(),ty=type==='H'?y:num();
    for(let k=1;k<80;k++){
      const t=k/80, r=1-t;
      const at=(a,b,c,d)=>cubic?r*r*r*a+3*r*r*t*b+3*r*t*t*c+t*t*t*d:r*a+t*d;
      result.push([at(x,ax,bx,tx),at(y,ay,by,ty)]);
    }
    x=tx;y=ty;
  }
  return result;
}
const graphs=[];
const privateBook={...m.books.get(3),book_id:1000001,title:'Cours privé <b>',subject:'Sujet individuel'};
const privateLink={book_id:1000001,prerequisite_id:1105,kind:'RECOMMENDED',note:'[325] Note privée <b>'};
const overlay={books:[privateBook,{...m.books.get(3007),subject:'Sujet individuel'}],
  edges:[privateLink,{book_id:1105,prerequisite_id:756,kind:'ESSENTIAL',note:'[325] Essai'}]};
const personal=model(withLibrary(data,overlay));
assert.equal(m.books.get(3007).subject,null);
assert(!m.books.has(1000001));
assert.equal(personal.books.get(3007).original.subject,null);
assert.equal(personal.search('Sujet individuel','','','subject').length,2);
assert.equal(personal.search('','','','all','title',{saved:new Set([1000001])}).length,1);
assert.equal(personal.search('','','','all','title',{personal:true}).length,2);
assert.equal(personal.order([1000001]).length,6);
assert.equal(personal.order([1000001],'essential').length,1);
assert(!m.closure(1105,'essential').has(756));
assert(personal.closure(1105,'essential').has(756));
assert.equal(step(personal.direct(1000001)[0]),0);
assert(gestureSafe(personal));
function gestureSafe(index){
  const b=index.books.get(1000001);
  return hero(b,false,'').includes('&lt;b&gt;')&&edgeInfo(index,index.direct(1000001)[0]).includes('&lt;b&gt;');
}
for(const g of [globalData(personal),globalData(personal,'0'),personal.traverse(1000001)]) graphs.push(g);
console.log('PASS: personal books, changes, save filters, escaped notes, official and private provenance');
for(const scope of ['all','essential']){
  for(const id of m.links)for(const reverse of [true,false]){
    const g=m.traverse(id,scope,reverse);
    if(g.edges.length)graphs.push(g);
  }
  for(const group of ['all','321','322','323','324','325']){
    const g=globalData(m,group,scope);
    const count=group==='all'?(scope==='all'?24:8):(scope==='all'?[6,5,6,5,2]:[2,2,3,1,0])[Number(group)-321];
    assert.equal(g.edges.length,count);
    for(const mode of ['list','graph'])assert(globalView(m,g,group,scope,mode,false).includes('Graphe global'));
    graphs.push(g);
  }
}
let views=0;
for(const g of graphs)for(const [w,h] of [[292,341],[356,374],[520,390],[739,280],[870,275],[1120,455],[1380,750]]){
  const diagram=layout(g,w,h),pos=diagram.positions;
  assert.equal(pos.size,g.levels.size);
  for(const [id,rect] of pos){
    assert(rect.x>=0&&rect.y>=0&&rect.x+rect.w<=diagram.width+.01&&rect.y+rect.h<=diagram.height+.01);
    for(const [oid,o] of pos)if(oid!==id)
      assert(rect.x+rect.w<=o.x||rect.x>=o.x+o.w||rect.y+rect.h<=o.y||rect.y>=o.y+o.h);
  }
  for(const e of g.edges){
    const a=pos.get(e.prerequisite_id),b=pos.get(e.book_id);
    assert(diagram.vertical?a.y+a.h<b.y:a.x+a.w<b.x);
    const path=curve(a,b,diagram.vertical,e,g.all);
    for(const [x,y] of points(path)){
      assert(Number.isFinite(x)&&Number.isFinite(y));
      for(const [id,p] of pos){
        if(id===e.prerequisite_id||id===e.book_id)continue;
        if(x>p.x&&x<p.x+p.w&&y>p.y&&y<p.y+p.h)assert.fail(`${e.prerequisite_id} -> ${e.book_id} hits ${id} at ${w}x${h} (root ${g.root}, global ${g.global})`);
      }
    }
  }
  views++;
}
console.log('PASS: '+views+' directed layouts, no overlapping cards or links obscured by unrelated books');
