import {guides,step} from './model.mjs';

function domainKey(edge){
  const key=step(edge);
  return Number.isInteger(key)?String(key):'other';
}

// Each dependency belongs to one guide. Shared editions can appear in several.
export function domains(edges){
  const groups=new Map();
  for(const edge of edges){
    const key=domainKey(edge);
    if(!groups.has(key)){
      const label=key==='0'?'Mes liens personnels':key==='other'?'Autres liens':guides[key]?.[0]||'Étape '+key;
      groups.set(key,{key,label,edges:[]});
    }
    groups.get(key).edges.push(edge);
  }
  return [...groups.values()].sort((a,b)=>a.key.localeCompare(b.key,'fr',{numeric:true}));
}

export function globalData({edges:dependencies},group='all',scope='all',focus=null){
  const edges=dependencies.filter(e=>(scope==='all'||e.kind==='ESSENTIAL') &&
    (group==='all'||domainKey(e)===String(group)) &&
    (focus==null||e.prerequisite_id===focus||e.book_id===focus));
  const nodes=new Set(),before=new Map(),after=new Map();
  for(const {book_id:b,prerequisite_id:a} of edges){
    nodes.add(a);nodes.add(b);
    if(!before.has(b))before.set(b,[]);
    if(!after.has(a))after.set(a,[]);
    before.get(b).push(a);after.get(a).push(b);
  }
  const levels=new Map();
  function rank(id){
    if(!levels.has(id))levels.set(id,before.has(id)?1+Math.max(...before.get(id).map(rank)):0);
    return levels.get(id);
  }
  for(const id of nodes)rank(id);
  // Keep a starting book near its first successor.
  for(const [id,level] of levels){
    if(!level)levels.set(id,Math.min(...after.get(id).map(rank))-1);
  }
  return {edges,levels,nodes,reverse:true,global:true,focus};
}

const mean=values=>values.reduce((sum,n)=>sum+n,0)/values.length;

// Reserve a passage in every intermediate layer for a long edge. Include
// passages in the ordering so unrelated lines don't share the same detour.
function orderedLayers(graph,levels){
  const layers=Array.from({length:Math.max(0,...levels.values())+1},()=>[]);
  function insert(level,id){
    const node={id,prev:[],next:[]};
    layers[level].push(node);
    return node;
  }
  const nodes=new Map();
  for(const [id,level] of levels)nodes.set(id,insert(level,id));
  const paths=graph.edges.map(({prerequisite_id:a,book_id:b})=>{
    const path=[nodes.get(a)];
    for(let i=levels.get(a)+1;i<levels.get(b);i++)path.push(insert(i));
    path.push(nodes.get(b));
    for(let i=1;i<path.length;i++){
      path[i-1].next.push(path[i]);
      path[i].prev.push(path[i-1]);
    }
    return path;
  });
  const all=layers.flat();
  for(const [i,n] of all.entries()){
    n.order=i;
    n.neighbors=[...n.prev,...n.next];
  }
  if(graph.focus!=null){
    // Interleave long connections and books when a large fan wraps onto
    // multiple rows. Each line keeps the position of its endpoint.
    for(const layer of layers){
      const books=layer.filter(n=>n.id!=null);
      books.forEach((n,i)=>n.order=(i+.5)/books.length);
    }
    for(const path of paths){
      const leaf=path[0].id===graph.focus?path.at(-1):path[0];
      for(const n of path)if(n.id==null)n.order=leaf.order;
    }
  }else{
    // Smooth the initial order over the undirected neighbourhood. Branches
    // stay together even when the layers contain very different book counts.
    for(let pass=0;pass<Math.min(400,all.length*4);pass++){
      for(const n of all)n.average=mean(n.neighbors.map(v=>v.order));
      for(const n of all)n.order=(n.order+n.average)/2;
    }
  }
  for(const layer of layers){
    layer.sort((a,b)=>a.order-b.order);
    layer.forEach((node,i)=>node.index=i);
  }
  // Swap neighbours only if the total number of crossings decreases.
  for(let pass=0;pass<4;pass++)for(const layer of layers){
    for(let i=1;i<layer.length;i++){
      const a=layer[i-1],b=layer[i];
      let gain=0;
      for(const side of ['prev','next'])for(const x of a[side])for(const y of b[side])
        gain+=Math.sign(x.index-y.index);
      if(gain>0){
        layer[i-1]=b;layer[i]=a;b.index=i-1;a.index=i;
      }
    }
  }
  return {layers,paths};
}

// Give priority to nearby branches and wrap only books
// whose prerequisites have already appeared in an earlier row.
function wrappedLevels(layers,columns){
  const levels=new Map();
  const books=layers.flat().filter(n=>n.id!=null).sort((a,b)=>a.order-b.order);
  function placed(n){
    return n.id==null?placed(n.prev[0]):levels.has(n.id);
  }
  for(let row=0;levels.size<books.length;row++){
    const ready=books.filter(n=>!levels.has(n.id)&&n.prev.every(placed));
    for(const n of ready.slice(0,columns))levels.set(n.id,row);
  }
  return levels;
}

export function networkLayout(graph,width){
  let {layers,paths}=orderedLayers(graph,graph.levels);
  const widest=Math.max(...layers.map(layer=>layer.filter(n=>n.id!=null).length));
  const fan=graph.focus!=null&&widest>=5;
  const vertical=(fan||width<Math.max(620,184*layers.length))&&graph.nodes.size<=24;
  const columns=Math.max(2,fan?Math.min(5,Math.floor(width/135)):Math.floor(width/110));
  if(vertical&&widest>columns){
    ({layers,paths}=orderedLayers(graph,wrappedLevels(layers,columns)));
  }
  const count=layers.length,margin=vertical?9:20;
  const available=width-2*margin;
  const cardWidth=Math.min(245,Math.max(graph.nodes.size>24?174:140,(available-(count-1)*68)/count));
  const cardHeight=vertical?70:78;
  const gap=vertical?(fan?Math.min(85,width*.1):32):Math.max(44,Math.min(160,(available-count*cardWidth)/Math.max(1,count-1)));
  const crossGap=vertical?(width<286?6:8):28;
  const span=vertical?cardHeight:cardWidth;
  const length=2*margin+count*span+(count-1)*gap;
  const sizes=layers.map(layer=>{
    const books=layer.filter(n=>n.id!=null).length;
    const passage=vertical?4:8;
    const free=available-(layer.length-1)*crossGap-(layer.length-books)*passage;
    const size=vertical&&books?Math.min(230,Math.max(82,free/books)):cardHeight;
    for(const node of layer)node.size=node.id==null?passage:size;
    return layer.reduce((sum,n)=>sum+n.size+crossGap,-crossGap);
  });
  const breadth=Math.max(vertical?width:0,2*margin+Math.max(...sizes));
  // Pull the shorter columns towards connected books, retaining room for
  // every card and passage on either side.
  for(const [i,layer] of layers.entries()){
    let start=(breadth-sizes[i])/2;
    for(const n of layer){
      n.center=start+n.size/2;
      start+=n.size+crossGap;
    }
  }
  for(let pass=0;pass<6;pass++){
    for(const layer of layers){
      let end=breadth-margin;
      for(const n of [...layer].reverse()){
        n.center=Math.min(end-n.size/2,mean(n.neighbors.map(v=>v.center)));
        end=n.center-n.size/2-crossGap;
      }
      let start=margin;
      for(const n of layer){
        n.center=Math.max(start+n.size/2,n.center);
        start=n.center+n.size/2+crossGap;
      }
    }
  }
  const positions=new Map();
  for(const [i,layer] of layers.entries())for(const n of layer){
    n.start=margin+i*(span+gap);
    const side=n.center-n.size/2;
    if(n.id!=null)positions.set(n.id,vertical?
      {x:side,y:n.start,w:n.size,h:span,routes:new Map()}:
      {x:n.start,y:side,w:span,h:n.size,routes:new Map()});
  }
  const point=(along,across)=>vertical?`${across} ${along}`:`${along} ${across}`;
  // Space the arrowheads along the card in the same order as their sources.
  function port(node,links,neighbor){
    if(links.length===1)return node.center;
    const order=links.filter(n=>n.index<neighbor.index).length;
    return node.center+(order/(links.length-1)-.5)*Math.min(node.size*.58,(links.length-1)*19);
  }
  for(const path of paths){
    let d='';
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],mid=b.start-gap/2;
      const from=port(a,a.next,b),to=port(b,b.prev,a);
      d+=(i===1?'M':' L')+point(a.start+span,from);
      d+=` C${point(mid,from)} ${point(mid,to)} ${point(b.start,to)}`;
    }
    positions.get(path[0].id).routes.set(path.at(-1).id,d);
  }
  return {positions,labels:[],width:vertical?breadth:length,height:vertical?length:breadth,vertical};
}
