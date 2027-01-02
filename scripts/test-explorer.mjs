import fs from 'node:fs';
import {strict as assert} from 'node:assert';
import {model,readPlan,storePlan,exportPath,step,credit,facets,domainOptions,guides,withLibrary} from '../client/model.mjs';
import {lineName} from '../client/ui.mjs';
import {layout,curve,globalData} from '../client/graph.mjs';
import {domains} from '../client/network.mjs';
import {graphChoices} from '../client/library.mjs';
import {about,row,notice,hero,edgeInfo,focusView,planView,globalView} from '../client/views.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const exists=p=>fs.existsSync(new URL('../'+p,import.meta.url));
const raw=read('client/catalogue.json');
const baseline=JSON.parse(raw),graph=JSON.parse(read('client/graph.json'));

assert.equal(graph.step,baseline.version);
assert.equal(graph.checkpoint,baseline.version);
assert.equal(graph.commit,baseline.commit);
const data={...baseline,...graph};
assert.deepEqual(baseline.dependencies,graph.dependencies);
assert(data.dependencies.length>0);

assert(Number.isSafeInteger(data.version)&&data.version>=1);
const m=model(data);
assert([756,1693].every(id=>m.direct(1105).some(e=>e.prerequisite_id===id)));
assert([1096,1105,3007].every(id=>m.direct(2993).some(e=>e.prerequisite_id===id)));
assert(m.closure(2993).has(756)&&!m.closure(2993,'essential').has(756));
assert(m.closure(526).has(1693));
assert(Number.isInteger(Math.max(...m.levels(526).values())));
const plan={read:[],targets:[3007,1629],scope:'all'};
const ids=books=>books.map(b=>b.book_id);
assert(m.subjects.size>0);
const unclassified=ids(m.sorted.filter(b=>!b.subject));
assert.deepEqual(m.domains.get('none'),new Set(unclassified));
assert.deepEqual(ids(m.search('','',false,'all','title',{facet:'none'})),unclassified);
const generalists=ids(m.sorted.filter(b=>['Mathématiques générales','General mathematics','General mathematics; Agrégation preparation'].includes(b.subject)));
assert.deepEqual(m.domains.get('generalistes'),new Set(generalists));
assert.deepEqual(ids(m.search('','',false,'all','title',{facet:'generalistes'})),generalists);
assert(!generalists.some(id=>m.domains.get('none').has(id)));
assert.deepEqual(domainOptions(m.subjects,'ouvrages généralistes').broad.map(([key])=>key),['generalistes']);
assert(m.domains.get('numerique').has(2993));
assert.deepEqual(ids(m.search('allaire','',true,'author','featured',{facet:'numerique'})),[2993]);
assert(ids(m.search('haim brezis','','','author')).includes(3007));
assert(!m.search('haim brezis','','','title').some(b=>b.book_id===3007));
assert.deepEqual(ids(m.search('978-2-10-049336-4','','','isbn')),[3007]);
assert.deepEqual(ids(m.search('#2512')),[2512]);
assert.deepEqual(ids(m.search('zz-nothing')) ,[]);
assert(m.links.size>0);
assert(!m.closure(2512).has(2512));
assert(!m.closure(3007).has(3007));
assert(m.ambiguous.has(2512)&&m.ambiguous.has(3007));
assert(m.search('','Analyse').length>0);
assert(m.search('','',false,'subject','title',{facet:'analyse'}).length>0);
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
// Totals describe specific snapshots. Edition and source checks survive later releases.
if([326,327,328].includes(data.version)){
  assert.equal(m.books.size,2316);
  assert.equal(data.sources.length,3217);
  assert.equal(m.edges.length,data.version===326?24:32);
}
if(data.version===329){
  assert.equal(m.books.size,2320);
  assert.equal(data.sources.length,3221);
  assert.equal(m.edges.length,32);
  assert.equal(unclassified.length,1642);
}
if(data.version>=326){
  for(const [offset,isbn] of ['9780980232776','9780321982384','9780470458310','9780321977069','9780486676203','9780470054567'].entries()){
    const id=3205+offset;
    assert.deepEqual(ids(m.search(isbn,'',false,'isbn')),[id]);
    assert(notice(m,m.books.get(id)).includes('/blob/'+data.commit+'/data/review/ouvrages-candidats-325.csv'));
  }
  console.log('PASS: six additions searchable by ISBN with pinned CSV sources');
}
if(data.version>=327){
  const paths=m.edges.filter(e=>step(e)===327);
  assert.equal(paths.length,8);
  for(const edge of paths)assert(edgeInfo(m,edge).includes('docs/327_study_paths.md'));
}
if(data.version===328 || data.version===329){
  assert.equal(m.books.get(3007).subject,'Analyse fonctionnelle');
  assert(ids(m.search('','Analyse fonctionnelle')).includes(3007));
  assert(m.domains.get('analyse').has(3007));
  assert(!m.domains.get('none').has(3007));
}
if(data.version>=329){
  for(const [offset,isbn] of ['9781118434413','9781111827069','9780817643935','9780821868898'].entries()){
    const id=3211+offset;
    assert.deepEqual(ids(m.search(isbn,'',false,'isbn')),[id]);
    assert(notice(m,m.books.get(id)).includes('/blob/'+data.commit+'/data/review/editions-329.csv'));
  }
  console.log('PASS: checkpoint 329 editions, pinned citations and eight study paths from 327');
}
if(data.version===329){
  // Independently reviewed subject labels. Generic differential equations remain unclassified.
  const edo=[1105,3207,3208,3212],edp=[1199,1209,1248,1303,2038,2039,3209,3210,3213,3214];
  for(const [facet,expected,queries] of [
    ['edo',edo,['EDO','ode','ODEs','équation différentielle ordinaire','equations differentielles ordinaires','Ordinary differential equations']],
    ['edp',edp,['EDP','PDE','PDEs','équation aux dérivées partielles','Équations aux dérivées partielles','partial differential equations']]
  ]){
    const matches=m.search('','',false,'all','title',{facet});
    assert.deepEqual(ids(matches).sort((a,b)=>a-b),expected);
    for(const q of queries){
      assert.deepEqual(m.search(q,'',false,'subject'),matches,q);
      assert.deepEqual(domainOptions(m.subjects,q).broad.map(([key])=>key),[facet]);
    }
  }
  const covered=new Set(facets.filter(([key])=>key!=='generalistes').flatMap(([key])=>[...m.domains.get(key)]));
  assert.equal(covered.size,539);
  assert.deepEqual([...m.links].filter(id=>!covered.has(id)),[3097]);
  assert(m.domains.get('algebre').has(3211));
  assert.deepEqual(ids(m.search('ODE')).sort((a,b)=>a-b),edo);
  assert.deepEqual(ids(m.search('EDO')).sort((a,b)=>a-b),edo);
  assert.deepEqual(ids(m.search('PDE')).sort((a,b)=>a-b),edp);
  assert.deepEqual(ids(m.search('EDP')).sort((a,b)=>a-b),[60,...edp]);
  assert.deepEqual(ids(m.search('ODE Zill')),[3212]);
  assert.deepEqual(ids(m.search('PDE','',true)).sort(),[3209,3210]);
  assert.deepEqual(ids(m.search('PDE','Équations aux dérivées partielles')).sort(),[3209,3210,3213,3214]);
  assert.deepEqual(ids(m.search('EDP','',false,'title')).sort((a,b)=>a-b),[60,1199]);
  assert.deepEqual(ids(m.search('EDP','__none__')),[60]);
  assert.deepEqual(data.books,JSON.parse(raw).books);
  console.log('PASS: 329 bilingual filters, acronyms, exact labels, linked and title-only matches');
}
{
  const subjects=['Ordinary differential equation','EDO ; PDEs','ÉQUATION AUX DÉRIVÉES PARTIELLES',
    'odeS','edp','Partial differential equation','Differential equations','Équations différentielles',
    'Géométrie différentielle','Méthodes et codes','modelling','pseudoEDP','PDEtools',null];
  const sample=model({books:subjects.map((subject,i)=>({book_id:i+1,title:'ODE',subject})),sources:[],dependencies:[]});
  assert.deepEqual([...sample.domains.get('edo')],[1,2,4]);
  assert.deepEqual([...sample.domains.get('edp')],[2,3,5,6]);
  assert.deepEqual(domainOptions(sample.subjects,'ODE').exact,[['odeS',1]]);
  assert.deepEqual(ids(sample.search('ODE','',false,'subject')),[1,2,4]);
  assert.deepEqual(ids(sample.search('PDEs','',false,'subject')),[2,3,5,6]);
}
if(exists('inputs/source-files.json')){
  const filenames=new Set(JSON.parse(read('inputs/source-files.json')));
  for(const source of data.sources)assert(filenames.has('data/csv/'+source.source_filename)||filenames.has('data/review/'+source.source_filename));
  for(const b of m.books.values())for(const match of notice(m,b).matchAll(/\/(data\/(?:csv(?:_repaired)?|review)\/[^"]+)"/g))
    assert(filenames.has(decodeURIComponent(match[1])),match[1]);
  console.log('PASS: '+data.sources.length+' citations and linked CSV paths in pinned work tree');
}
const pairs=[];
let depth=0;
for(const id of m.books.keys()){
  for(const pre of m.closure(id))pairs.push([id,pre]);
  for(const scope of ['all','essential']){
    const visited=new Set([id]),forward=new Set([id]);
    // Close both sets independently of edge order and the reported graph depth.
    let size;
    do{
      size=visited.size+forward.size;
      for(const e of m.edges){
        if(scope==='essential'&&e.kind!=='ESSENTIAL')continue;
        if(visited.has(e.book_id))visited.add(e.prerequisite_id);
        if(forward.has(e.prerequisite_id))forward.add(e.book_id);
      }
    }while(visited.size+forward.size>size);
    visited.delete(id);forward.delete(id);
    const pre=m.traverse(id,scope),post=m.traverse(id,scope,true);
    if(scope==='all')depth=Math.max(depth,...pre.levels.values());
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
assert.equal(pairs.length,graph.pairs);
assert.equal(depth,graph.depth);
if(exists('inputs/sql-closure.json')){
  pairs.sort(([a,b],[c,d])=>a-c||b-d);
  assert.deepEqual(pairs,JSON.parse(read('inputs/sql-closure.json')));
  console.log('PASS: all '+pairs.length+' reachability pairs identical to the PostgreSQL book_closure view');
}
// Every public edge needs a guide, including those overridden in a private library.
if(data.version>=330){
  assert.equal(m.edges.filter(e=>step(e)===330).length,6);
  assert.equal(guides[330]?.[1],'330_study_paths.md');
}
// A future staged projection must expose the exact guide for its new step.
assert.equal(guides[332]?.[1],'332_study_paths.md');
if(data.version>=332)assert(m.edges.some(e=>step(e)===332));
assert.equal(guides[333]?.[1],'333_study_paths.md');
if(data.version>=333)assert(m.edges.some(e=>step(e)===333));
assert.equal(guides[334]?.[1],'334_study_paths.md');
if(data.version>=334)assert.equal(m.edges.filter(e=>step(e)===334).length,9);
assert.equal(guides[335]?.[1],'335_study_paths.md');
if(data.version>=335)assert.equal(m.edges.filter(e=>step(e)===335).length,10);
assert.equal(guides[336]?.[1],'336_study_paths.md');
if(data.version>=336)assert.equal(m.edges.filter(e=>step(e)===336).length,11);
assert.equal(guides[337]?.[1],'337_study_paths.md');
if(data.version>=337)assert.equal(m.edges.filter(e=>step(e)===337).length,12);
assert.equal(guides[338]?.[1],'338_study_paths.md');
if(data.version>=338){
  const expected338 = [[1104,557,'RECOMMENDED'],[557,2350,'RECOMMENDED'],[1349,670,'ESSENTIAL'],[1064,670,'ESSENTIAL'],[557,670,'RECOMMENDED'],[1481,895,'ESSENTIAL'],[453,895,'ESSENTIAL'],[670,895,'RECOMMENDED']];
  const actual338 = m.edges.filter(e=>step(e)===338).map(e=>[e.prerequisite_id,e.book_id,e.kind]);
  assert.deepEqual(actual338.sort(),expected338.sort());
  for(const [id,isbn] of [[20,'9782759806164'],[408,'9782340082700'],[443,'9782493230218']]){
    assert.equal(m.books.get(id)?.isbn,isbn);
    assert.deepEqual(ids(m.search(isbn,'',false,'isbn')),[id]);
  }
}
const edits=m.edges.map(e=>({...e,note:'[325] Note privée <b>'}));
const editedEdges=withLibrary(data,{books:[],edges:edits}).dependencies;
const guideLinks=html=>[...html.matchAll(/href="([^"]*\/docs\/[^"]*)"/g)].map(match=>match[1]);
for(const edge of editedEdges){
  const original=edge.original,n=step(original);
  assert(guides[n],`Missing guide for ${original.note}`);
  const [label,file]=guides[n];
  assert(label.trim() && file.startsWith(n+'_') && file.endsWith('.md'));
  const url=`https://github.com/arm-x64/agregation-bibliography/blob/${data.commit}/docs/${file}`;
  assert.deepEqual(guideLinks(edgeInfo(m,original)),[url]);
  const html=edgeInfo(m,edge);
  assert(html.includes('Note privée &lt;b&gt;') && html.includes('Justification du catalogue'));
  assert.deepEqual(guideLinks(html),[url]);
}
// A new snapshot must move the guides and general documentation together.
const commit='a'.repeat(40);
const [firstEdge]=m.edges;
assert(edgeInfo({...m,commit},firstEdge).includes('/blob/'+commit+'/docs/'));
assert(about({...data,commit}).includes('/blob/'+commit+'/docs/database_design.md'));
// An undocumented original still has a readable justification, never a guessed URL.
for(const [note,expected] of [['[999] Inconnu <b>','Inconnu &lt;b&gt;'],['Sans étape','Sans étape'],[null,'']]){
  const edge=editedEdges[0],original={...edge.original,note};
  for(const item of [original,{...edge,original}]){
    const html=edgeInfo(m,item);
    assert.deepEqual(guideLinks(html),[]);
    assert.doesNotMatch(html,/undefined|Justification du catalogue|Inconnu <b>/);
    if(expected)assert(html.includes(expected));
  }
}
console.log(`PASS: pinned guides for ${m.edges.length} public edges and their overrides, undocumented originals`);
assert.equal(credit(m.books.get(3007)),'Haïm Brézis');
assert.deepEqual(new Set(m.order(plan.targets)),new Set([...plan.targets,...plan.targets.flatMap(id=>[...m.closure(id)])]));
assert.deepEqual(new Set(m.order(plan.targets,'essential')),new Set([...plan.targets,...plan.targets.flatMap(id=>[...m.closure(id,'essential')])]));
for(const first of m.links)for(const second of m.links)for(const scope of ['all','essential']){
  const order=m.order([first,second],scope);
  const union=new Set([first,second,...m.closure(first,scope),...m.closure(second,scope)]);
  assert.deepEqual(new Set(order),union);assert.equal(order.length,union.size);
  for(const id of order)for(const e of m.direct(id,scope))assert(order.indexOf(e.prerequisite_id)<order.indexOf(id));
}
const saved=new Map(),storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
const progress={...plan,read:[1693]};
assert.equal(storePlan(storage,progress),true);assert.deepEqual(readPlan(storage,m),progress);
assert(planView(m,progress,3007).includes('1 sur '+m.order(plan.targets).length));
const txt=exportPath(progress,m,'https://example.test/');
const entries=txt.split(/\n\n(?=\d+\. \[)/).slice(1);
const order=m.order(plan.targets);
assert(order.includes(1693));
assert.equal(entries.length,order.length);
assert.equal(txt.match(/#livre\//g).length,order.length);
for(const [i,id] of order.entries()){
  assert(entries[i].startsWith(`${i+1}. [${progress.read.includes(id)?'x':' '}] `));
  assert(entries[i].split('\n').includes('    https://example.test/#livre/'+id));
}
saved.set('agreg324-targets','[526,526,-1]');assert.deepEqual(readPlan(storage,m).targets,[526]);
saved.set('agreg324-targets','broken');assert.deepEqual(readPlan(storage,m).targets,[]);
console.log('PASS: both directions and scopes, multi-goal ordering, local progress and export');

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
// Exercise the same private edit before and after an upstream subject enrichment.
for(const subject of [null,'Analyse fonctionnelle']){
  const book={book_id:3007,title:'Analyse fonctionnelle',subject};
  const source={books:[book],dependencies:[],sources:[]};
  const edit={books:[{...book,subject:'Sujet individuel'}],edges:[]};
  const edited=model(withLibrary(source,edit));
  assert.equal(book.subject,subject);
  assert.equal(edited.books.get(3007).original.subject,subject);
  assert.deepEqual(ids(edited.search('','Sujet individuel')),[3007]);
  assert(!edited.domains.get('none').has(3007));
  assert(!edited.domains.get('analyse').has(3007));
  const restored=model(withLibrary(source,{books:[],edges:[]}));
  assert.deepEqual(ids(restored.search('',subject??'__none__')),[3007]);
  assert(restored.domains.get(subject?'analyse':'none').has(3007));
}
const graphs=[];
const officialSubject=m.books.get(3007).subject;
assert.notEqual(officialSubject,'Sujet individuel');
const privateBook={...m.books.get(3),book_id:1000001,title:'Cours privé <b>',subject:'Sujet individuel'};
const privateLink={book_id:1000001,prerequisite_id:1105,kind:'RECOMMENDED',note:'[325] Note privée <b>'};
const overlay={books:[privateBook,{...m.books.get(3007),subject:'Sujet individuel'}],
  edges:[privateLink,{book_id:1105,prerequisite_id:756,kind:'ESSENTIAL',note:'[325] Essai'}]};
const personal=model(withLibrary(data,overlay));
assert.equal(m.books.get(3007).subject,officialSubject);
assert(!m.books.has(1000001));
assert.equal(personal.books.get(3007).subject,'Sujet individuel');
assert.equal(personal.books.get(3007).original.subject,officialSubject);
assert(!personal.domains.get('none').has(3007));
assert(!personal.domains.get('analyse').has(3007));
assert.equal(personal.search('Sujet individuel','','','subject').length,2);
assert.equal(personal.search('','','','all','title',{saved:new Set([1000001])}).length,1);
assert.equal(personal.search('','','','all','title',{personal:true}).length,2);
assert.deepEqual(personal.order([1000001]),[...m.order([privateLink.prerequisite_id]),1000001]);
assert.deepEqual(personal.order([1000001],'essential'),[1000001]);
assert(!m.closure(1105,'essential').has(756));
assert(personal.closure(1105,'essential').has(756));
assert.equal(step(personal.direct(1000001)[0]),0);
assert.deepEqual(guideLinks(edgeInfo(personal,personal.direct(1000001)[0])),[]);
assert(gestureSafe(personal));
function gestureSafe(index){
  const b=index.books.get(1000001);
  return hero(b,false,'').includes('&lt;b&gt;')&&edgeInfo(index,index.direct(1000001)[0]).includes('&lt;b&gt;');
}
for(const g of [globalData(personal),globalData(personal,'0'),personal.traverse(1000001)]) graphs.push(g);
assert.match(graphChoices(personal,'#1000001',personal.links),/Cours privé &lt;b&gt;/);
assert.match(graphChoices(m,'brezis',m.links),/data-focus-book="3007"/);
assert.doesNotMatch(graphChoices(m,'#3007',new Set([1105])),/data-focus-book/);
const ungrouped={...privateLink,note:'Sans domaine'};
assert.deepEqual(globalData({edges:[ungrouped]},'other').edges,[ungrouped]);
assert.equal(domains(personal.edges).filter(d=>d.key==='0').length,1);
console.log('PASS: personal books, changes, save filters, escaped notes, official and private provenance');
for(const scope of ['all','essential']){
  for(const catalog of [m,personal]){
    const all=globalData(catalog,'all',scope);
    const groups=domains(all.edges);
    const grouped=groups.flatMap(d=>d.edges);
    assert.equal(grouped.length,all.edges.length);
    assert.deepEqual(new Set(grouped),new Set(all.edges));
    for(const {key,label,edges} of groups){
      assert(label);
      assert.deepEqual(globalData(catalog,key,scope).edges,edges);
    }
    const list=globalView(catalog,all,'all',scope,'list',false);
    assert.equal(list.match(/data-edge=/g)?.length,all.edges.length);
    for(const id of all.nodes){
      const focused=globalData(catalog,'all',scope,id);
      assert.deepEqual(focused.edges,all.edges.filter(e=>e.prerequisite_id===id||e.book_id===id));
      if(catalog===m)graphs.push(focused);
    }
  }
  for(const id of m.links)for(const reverse of [true,false]){
    const g=m.traverse(id,scope,reverse);
    if(g.edges.length)graphs.push(g);
  }
  for(const group of ['all',...new Set(m.edges.map(step).filter(Number.isInteger).map(String))]){
    const g=globalData(m,group,scope);
    const count=group==='all'?m.edges.filter(e=>scope==='all'||e.kind==='ESSENTIAL').length:m.edges.filter(e=>step(e)===Number(group)&&(scope==='all'||e.kind==='ESSENTIAL')).length;
    assert.equal(g.edges.length,count);
    for(const mode of ['list','graph','domains']){
      const html=globalView(m,g,group,scope,mode,false);
      assert.equal(html.includes('by-domain'),group==='all'&&mode==='domains');
      assert.equal(html.includes('data-mode="domains"'),group==='all');
      const active=group!=='all'&&mode==='domains'?'graph':mode;
      assert(html.includes('data-mode="'+active+'" aria-pressed="true"'));
    }
    graphs.push(g);
  }
}
console.log('PASS: domain and book filters preserve all matching links and respect essential-only mode');
let views=0;
for(const g of graphs)for(const [w,h] of [[292,341],[356,374],[520,390],[739,280],[870,275],[1120,455],[1380,750]]){
  const diagram=layout(g,w,h),pos=diagram.positions;
  assert.equal(pos.size,g.levels.size);
  if(g.global&&g.nodes.size<=24)assert(diagram.width<=w+.01,`unexpected horizontal scrolling at ${w}px`);
  for(const [id,rect] of pos){
    assert(rect.x>=0&&rect.y>=0&&rect.x+rect.w<=diagram.width+.01&&rect.y+rect.h<=diagram.height+.01);
    for(const [oid,o] of pos)if(oid!==id)
      assert(rect.x+rect.w<=o.x||rect.x>=o.x+o.w||rect.y+rect.h<=o.y||rect.y>=o.y+o.h);
  }
  const starts=new Set(),ends=new Set();
  for(const e of g.edges){
    const a=pos.get(e.prerequisite_id),b=pos.get(e.book_id);
    assert(diagram.vertical?a.y+a.h<b.y:a.x+a.w<b.x);
    const path=curve(a,b,diagram.vertical,e);
    if(g.global){
      const start=path.split(' C')[0],end=path.split(' ').slice(-2).join(' ');
      assert(!starts.has(start)&&!ends.has(end),'each arrow has its own attachment points');
      starts.add(start);ends.add(end);
    }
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
