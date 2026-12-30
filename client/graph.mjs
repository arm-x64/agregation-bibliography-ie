import {title,step,credit} from './model.mjs';
import {esc,iconBtn,shortTitle,jacket,lineName,paint} from './ui.mjs';

// Grid coordinates control only the presentation of the complete, verified DAG.
// Every node and connector still comes directly from the catalogue.
const mapGrid=new Map([
  [2412,[0,0]],[1064,[1,0]],[756,[2,0]],[3089,[3,0]],[3097,[4,.34]],
  [453,[1,1.08]],[1105,[3,1.68]],[1078,[2,2.02]],[1629,[3,4.35]],
  [1693,[0,3.2]],[1349,[1,3.31]],[3007,[2,3.25]],[2993,[4,3.35]],[2037,[5,3.35]],[526,[6,3.35]],
  [1487,[1,4.4]],[1096,[2,4.4]],[529,[0,5.92]],[1695,[1,5.92]],
  [2220,[2,5.52]],[2231,[2,6.6]],[1030,[3,6.06]]
]);
export function globalData(m,group='all',scope='all'){
  const edges=m.edges.filter(e=>(scope==='all'||e.kind==='ESSENTIAL') && (group==='all'||step(e)===+group));
  const ids=new Set(edges.flatMap(e=>[e.book_id,e.prerequisite_id]));
  const levels=new Map();
  function rank(id) {
    if(levels.has(id))return levels.get(id);
    const before=edges.filter(e=>e.book_id===id);
    const depth=before.length?1+Math.max(...before.map(e=>rank(e.prerequisite_id))):0;
    levels.set(id,depth);
    return depth;
  }
  for(const id of ids)rank(id);
  // Place sources next to their earliest successor so a long line does not
  // disappear behind an unrelated node in a chapter-specific layout.
  for(const id of ids){
    if(levels.get(id)!==0)continue;
    const children=edges.filter(e=>e.prerequisite_id===id);
    if(children.length)levels.set(id,Math.min(...children.map(e=>levels.get(e.book_id)))-1);
  }
  return {edges,levels,nodes:ids,reverse:true,global:true,all:group==='all'&&scope==='all'&&
    edges.every(e=>!e.personal)&&[...ids].every(id=>mapGrid.has(id))};
}

export function layout(graph,width,height){
  const diagram=place(graph,width,height);
  if(!diagram.vertical)for(const e of graph.edges){
    const a=diagram.positions.get(e.prerequisite_id),b=diagram.positions.get(e.book_id);
    if(b.x-a.x-a.w<a.w)continue;
    const middle=[...diagram.positions.values()].filter(p=>p.x>a.x&&p.x<b.x);
    if(!middle.length)continue;
    const from=a.y+a.h/2,to=b.y+b.h/2,straight=(from+to)/2;
    const choices=[straight,from,to,...middle.flatMap(p=>[p.y-9,p.y+p.h+9]),10,diagram.height-10];
    const lane=choices.filter(t=>t>=5&&t<=diagram.height-5&&middle.every(p=>t<=p.y-7||t>=p.y+p.h+7))
      .sort((x,y)=>Math.abs(x-straight)-Math.abs(y-straight))[0];
    (a.lanes??=new Map()).set(e.book_id,lane);
  }
  return diagram;
}
function place(graph,width,height){
  const max=Math.max(0,...graph.levels.values()),cols=max+1;
  const groups=Array.from({length:cols},()=>[]);
  for(const [id,n] of graph.levels)groups[graph.reverse?n:max-n].push(id);
  const essentialOrder=[3089,453,1349,1487,2037,1693,1695,3097,3007,526,2220,2231];
  const onlyEssentials=graph.global && graph.edges.every(e=>e.kind==='ESSENTIAL');
  const position=id=>onlyEssentials?essentialOrder.indexOf(id):mapGrid.get(id)?.[1]??0;
  groups.forEach(ids=>ids.sort((a,b)=>position(a)-position(b)));
  const rows=Math.max(...groups.map(a=>a.length)),vertical=width<630 && !graph.global && rows<=2 &&
    graph.edges.every(e=>Math.abs(graph.levels.get(e.book_id)-graph.levels.get(e.prerequisite_id))===1);
  const positions=new Map(),labels=[],margin=22;
  const H=graph.global?72:80;
  if(graph.all){
    const W=221,dx=273,dy=91;
    for(const id of graph.levels.keys()){
      const [x,y]=mapGrid.get(id);
      positions.set(id,{x:margin+x*dx,y:margin+y*dy,w:W,h:H});
    }
    return {positions,width:2*margin+6*dx+W,height:2*margin+6.6*dy+H,labels,vertical:false};
  }
  if(vertical){
    const W=Math.max(width,334),mh=76;
    for(const [i,ids] of groups.entries()){
      const span=ids.length===1?Math.min(230,W-28):(W-36)/2;
      const start=(W-span*ids.length-10*(ids.length-1))/2;
      ids.forEach((id,j)=>positions.set(id,{x:start+j*(span+10),y:14+i*126,w:span,h:mh}));
    }
    return {positions,width:W,height:(cols-1)*126+mh+28,vertical:true,labels};
  }
  const compact=width<820&&!graph.global;
  const nodeW=Math.min(245,Math.max(compact?163:182,Math.floor((width-2*margin-(cols-1)*85)/cols)));
  const gap=Math.min(174,Math.max(compact?46:62,(width-2*margin-nodeW*cols)/Math.max(1,cols-1)));
  const W=2*margin+cols*nodeW+(cols-1)*gap;
  const labelH=graph.global?0:30;
  const gapY=rows===2?Math.min(78,Math.max(36,height-2*H-labelH-64)):38;
  const innerH=Math.max(Math.min(330,height-2*margin-labelH),rows*H+(rows-1)*gapY,140);
  for(const [i,ids] of groups.entries()){
    const x=margin+i*(nodeW+gap);
    const depth=graph.reverse?i:max-i;
    if(!graph.global) {
    let label=depth===0?'Sélection':depth===1?'Direct'+(ids.length>1?'s':''):ids.some(id=>graph.immediate?.has(id))?'Niveau':'Indirect'+(ids.length>1?'s':'');
      if(depth>1&&cols>3)label+=' · '+depth;
      labels.push({x,w:nodeW,label,root:!depth});
    }
    const start=margin+labelH+(innerH-ids.length*H-(ids.length-1)*gapY)/2;
    ids.forEach((id,j)=>positions.set(id,{x,y:start+j*(H+gapY),w:nodeW,h:H}));
  }
  return {positions,labels,vertical:false,width:W,height:2*margin+labelH+innerH};
}

export function curve(a,b,vertical,edge,all){
  if(vertical){
    const x=a.x+a.w/2, y=a.y+a.h, tx=b.x+b.w/2, ty=b.y, h=(ty-y)/2;
    return `M${x} ${y} C${x} ${y+h} ${tx} ${ty-h} ${tx} ${ty}`;
  }
  const x=a.x+a.w,y=a.y+a.h/2,tx=b.x,ty=b.y+b.h/2;
  const span=tx-x;
  const lane=a.lanes?.get(edge.book_id);
  if(lane!==undefined){
    return `M${x} ${y} C${x+25} ${y} ${x+12} ${lane} ${x+40} ${lane} L${tx-40} ${lane} C${tx-12} ${lane} ${tx-25} ${ty} ${tx} ${ty}`;
  }
  const dx=span*.53;
  return `M${x} ${y} C${x+dx} ${y} ${tx-dx} ${ty} ${tx} ${ty}`;
}
export function graphShell(label){
  return `<div class="viewport" tabindex="0" role="group" aria-label="${esc(label)}">
    <div class="world"><div class="stage"></div></div></div>
    <div class="zoom" aria-label="Zoom">
      ${iconBtn('minus','minus','Réduire le graphe')}
      <button data-action="fit" class="scale" title="Ajuster à la fenêtre">100 %</button>
      ${iconBtn('plus','plus','Agrandir le graphe')}
      <span></span>${iconBtn('fit','fit','Ajuster le graphe', '',17)}
    </div>`;
}
export function mountGraph(container,data,m){
  const viewport=container.querySelector('.viewport'),world=viewport.querySelector('.world'),stage=viewport.querySelector('.stage');
  let diagram, scale=1, baseScale=1, pointer, justDragged=false;
  const ro=new ResizeObserver(()=>draw());
  let lastSize='';
  function draw(){
    const w=viewport.clientWidth, h=viewport.clientHeight;
    if(!w||!h||lastSize===w+'x'+h)return;
    lastSize=w+'x'+h;
    diagram=layout(data,w,h);
    const {positions,labels,vertical,width,height}=diagram;
    const uid=container.id||'focus';
    const edges=data.edges.map(e=>{
      const a=positions.get(e.prerequisite_id),b=positions.get(e.book_id);
      const path=curve(a,b,vertical,e,data.all);
      const kind=e.kind==='ESSENTIAL'?'essential':'recommended';
      const text=`${e.personal?'Lien personnel · ':''}${title(m.books.get(e.prerequisite_id))} → ${title(m.books.get(e.book_id))} · ${kind==='essential'?'Essentiel':'Recommandé'}`;
      return `<g class="edge ${kind} ${e.personal?'mine':''}" data-edge="${e.prerequisite_id}-${e.book_id}"><title>${esc(text)}</title>
        ${e.personal?`<path class="personal-stroke" d="${path}"/>`:''}
        <path class="target-line" d="${path}"/><path class="ink" d="${path}" marker-end="url(#${uid}-${kind})"/></g>`;
    }).join('');
    stage.style.width=width+'px';stage.style.height=height+'px';
    stage.innerHTML=`<svg class="connections" width="${width}" height="${height}" aria-hidden="true">
      <defs>${['essential','recommended'].map(kind=>`<marker id="${uid}-${kind}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L8 4 L0 8 Z" fill="var(--${kind})"/></marker>`).join('')}</defs>
      ${edges}</svg>
      ${labels.map(l=>`<div class="col-label ${l.root?'current':''}" style="left:${l.x}px;width:${l.w}px">${esc(l.label)}</div>`).join('')}
      ${[...positions].map(([id,p])=>{
        const b=m.books.get(id),current=id===data.root,desc=title(b)+' · '+credit(b)+' · '+(b.publication_year||'nº '+id);
        return `<button class="node ${current?'current':''} ${b.personal?'my-node':''} ${p.w<183?'small':''}" ${current?'data-tab="notice"':'data-book="'+id+'"'}
          data-node="${id}" aria-label="${esc((current?'Afficher la notice de ':'Ouvrir ')+desc)}" title="${esc(desc)}"
          style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px">
          ${jacket(b,'tiny')}<span><strong>${esc(shortTitle(b))}</strong><small>${b.personal?'Perso · ':''}${esc(lineName(b))}${b.publication_year?' · '+b.publication_year:''}</small></span></button>`;
      }).join('')}`;
    paint(stage);
    baseScale=Math.min(w/width, h/height, data.global?1.18:1);
    const minInitialScale = vertical ? 0.94 : data.global ? 0.75 : 0.82;
    setZoom(Math.max(minInitialScale,baseScale),true);
  }
  function setZoom(z,reset=false){
    if(!diagram)return;
    const {width,height,positions,vertical}=diagram;
    const w=viewport.clientWidth,h=viewport.clientHeight;
    const cx=(viewport.scrollLeft+w/2-stage.offsetLeft)/scale;
    const cy=(viewport.scrollTop+h/2-stage.offsetTop)/scale;
    scale=Math.max(.2,Math.min(2.4,z));
    const sw=scale*width,sh=scale*height;
    world.style.width=Math.max(w,Math.ceil(sw))+'px';world.style.height=Math.max(h,Math.ceil(sh))+'px';
    stage.style.transform=`scale(${scale})`;
    stage.style.left=Math.max(0,(w-sw)/2)+'px';stage.style.top=Math.max(0,(h-sh)/2)+'px';
    if(reset){
      const initial=positions.get(data.root);
      viewport.scrollLeft=initial&&!vertical?Math.max(0,(initial.x+initial.w/2)*scale-w/2):0;
      viewport.scrollTop=0;
    }else{
      viewport.scrollLeft=cx*scale+stage.offsetLeft-w/2;
      viewport.scrollTop=cy*scale+stage.offsetTop-h/2;
    }
    container.querySelector('.scale').textContent=Math.round(100*scale)+' %';
    container.querySelector('[data-action="minus"]').disabled=scale<=.2;
    container.querySelector('[data-action="plus"]').disabled=scale>=2.4;
    viewport.classList.toggle('draggable',sw>w+1||sh>h+1);
  }
  function zoom(action){
    if(action==='fit')setZoom(baseScale,true);
    if(action==='plus'||action==='minus')setZoom(scale*(action==='plus'?1.22:1/1.22));
  }
  viewport.addEventListener('keydown',e=>{
    if(['+','=','-','0'].includes(e.key)){e.preventDefault();zoom(e.key==='0'?'fit':e.key==='-'?'minus':'plus')}
  });
  viewport.addEventListener('pointerdown',e=>{
    justDragged=false;
    if(e.pointerType==='touch'||e.button!==0||!viewport.classList.contains('draggable'))return;
    pointer=[e.clientX,e.clientY,viewport.scrollLeft,viewport.scrollTop];
  });
  viewport.addEventListener('pointermove',e=>{
    if(!pointer||!e.buttons)return;
    const [x,y,left,top]=pointer;
    if(!justDragged && Math.abs(e.clientX-x)+Math.abs(e.clientY-y)<5)return;
    if(!justDragged)viewport.setPointerCapture(e.pointerId);
    justDragged=true;viewport.scrollLeft=left+x-e.clientX;viewport.scrollTop=top+y-e.clientY;
  });
  viewport.addEventListener('pointerup',()=>{pointer=null});
  viewport.addEventListener('pointercancel',()=>{pointer=null;justDragged=false});
  viewport.addEventListener('click',e=>{if(justDragged){e.stopPropagation();justDragged=false}},true);
  const highlight=id=>{
    const nodes=new Set([id]);
    for(const edge of stage.querySelectorAll('[data-edge]')){
      const pair=edge.dataset.edge.split('-');
      const active=pair.includes(id);
      if(active)pair.forEach(v=>nodes.add(v));
      edge.classList.toggle('highlight',!!id&&active);
      edge.classList.toggle('dim',!!id&&!active);
    }
    for(const node of stage.querySelectorAll('[data-node]'))
      node.classList.toggle('dim',!!id&&!nodes.has(node.dataset.node));
  };
  if(data.global) {
    for(const type of ['pointerover','focusin'])stage.addEventListener(type,e=>highlight(e.target.closest('[data-node]')?.dataset.node));
    for(const type of ['pointerleave','focusout'])stage.addEventListener(type,()=>highlight());
  }
  draw();ro.observe(viewport);
  return {zoom,disconnect:()=>ro.disconnect()};
}
