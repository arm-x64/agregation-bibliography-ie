import {title,credit} from './model.mjs';
import {esc,iconBtn,shortTitle,jacket,lineName,paint,plural} from './ui.mjs';
import {domains,globalData,networkLayout} from './network.mjs';
export {globalData};

export function layout(graph,width,height){
  if(graph.global)return networkLayout(graph,width);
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
  const rows=Math.max(...groups.map(a=>a.length)),vertical=width<630 && rows<=2 &&
    graph.edges.every(e=>Math.abs(graph.levels.get(e.book_id)-graph.levels.get(e.prerequisite_id))===1);
  const positions=new Map(),labels=[],margin=22;
  const H=80;
  if(vertical){
    const W=Math.max(width,334),mh=76;
    for(const [i,ids] of groups.entries()){
      const span=ids.length===1?Math.min(230,W-28):(W-36)/2;
      const start=(W-span*ids.length-10*(ids.length-1))/2;
      ids.forEach((id,j)=>positions.set(id,{x:start+j*(span+10),y:14+i*126,w:span,h:mh}));
    }
    return {positions,width:W,height:(cols-1)*126+mh+28,vertical:true,labels};
  }
  const compact=width<820;
  const nodeW=Math.min(245,Math.max(compact?163:182,Math.floor((width-2*margin-(cols-1)*85)/cols)));
  const gap=Math.min(174,Math.max(compact?46:62,(width-2*margin-nodeW*cols)/Math.max(1,cols-1)));
  const W=2*margin+cols*nodeW+(cols-1)*gap;
  const labelH=30;
  const gapY=rows===2?Math.min(78,Math.max(36,height-2*H-labelH-64)):38;
  const innerH=Math.max(Math.min(330,height-2*margin-labelH),rows*H+(rows-1)*gapY,140);
  for(const [i,ids] of groups.entries()){
    const x=margin+i*(nodeW+gap);
    const depth=graph.reverse?i:max-i;
    let label=depth===0?'Sélection':depth===1?'Direct'+(ids.length>1?'s':''):ids.some(id=>graph.immediate?.has(id))?'Niveau':'Indirect'+(ids.length>1?'s':'');
    if(depth>1&&cols>3)label+=' · '+depth;
    labels.push({x,w:nodeW,label,root:!depth});
    const start=margin+labelH+(innerH-ids.length*H-(ids.length-1)*gapY)/2;
    ids.forEach((id,j)=>positions.set(id,{x,y:start+j*(H+gapY),w:nodeW,h:H}));
  }
  return {positions,labels,vertical:false,width:W,height:2*margin+labelH+innerH};
}

export function curve(a,b,vertical,edge){
  if(a.routes)return a.routes.get(edge.book_id);
  if(vertical){
    const x=a.x+a.w/2, y=a.y+a.h, tx=b.x+b.w/2, ty=b.y, h=(ty-y)/2;
    return `M${x} ${y} C${x} ${y+h} ${tx} ${ty-h} ${tx} ${ty}`;
  }
  const x=a.x+a.w,y=a.y+a.h/2,tx=b.x,ty=b.y+b.h/2;
  const lane=a.lanes?.get(edge.book_id);
  if(lane!==undefined){
    return `M${x} ${y} C${x+25} ${y} ${x+12} ${lane} ${x+40} ${lane} L${tx-40} ${lane} C${tx-12} ${lane} ${tx-25} ${ty} ${tx} ${ty}`;
  }
  const dx=(tx-x)*.53;
  return `M${x} ${y} C${x+dx} ${y} ${tx-dx} ${ty} ${tx} ${ty}`;
}
export function graphShell(label){
  return `<div class="viewport" tabindex="0" role="group" aria-label="${esc(label)}"></div>
    <div class="zoom" aria-label="Zoom">
      ${iconBtn('minus','minus','Réduire le graphe')}
      <button data-action="fit" class="scale" title="Ajuster à la fenêtre">100 %</button>
      ${iconBtn('plus','plus','Agrandir le graphe')}
      <span></span>${iconBtn('fit','fit','Ajuster le graphe', '',17)}
    </div>`;
}
function renderDiagram(stage,diagram,data,m,uid){
  const {positions,labels,vertical,width,height}=diagram;
  const edges=data.edges.map(e=>{
    const a=positions.get(e.prerequisite_id),b=positions.get(e.book_id);
    const path=curve(a,b,vertical,e);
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
      return `<button class="node ${current||id===data.focus?'current':''} ${b.personal?'my-node':''} ${p.w<183?'small':''} ${p.w<150?'narrow':''}" ${current?'data-tab="notice"':'data-book="'+id+'"'}
        data-node="${id}" aria-label="${esc((current?'Afficher la notice de ':'Ouvrir ')+desc)}" title="${esc(desc)}"
        style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px">
        ${jacket(b,'tiny')}<span><strong>${esc(shortTitle(b))}</strong><small>${b.personal?'Perso · ':''}${esc(lineName(b))}${b.publication_year?' · '+b.publication_year:''}</small></span></button>`;
    }).join('')}`;
  paint(stage);
}

export function mountGraph(container,data,m,restore){
  const viewport=container.querySelector('.viewport'),grouped=container.classList.contains('by-domain');
  const panels=grouped?domains(data.edges).map(group=>({...group,data:globalData(group)})):[{data}];
  viewport.innerHTML=panels.map(({key,label,data:g})=>`
    ${grouped?`<div class="domain-head"><h2>${esc(label)}</h2>
      <span>${plural(g.nodes.size,'ouvrage')} · ${plural(g.edges.length,'lien')}</span>
      ${iconBtn('isolate','fit','Isoler le domaine « '+label+' »','data-group="'+key+'"',18)}</div>`:''}
    <div class="world"><div class="stage"></div></div>`).join('');
  viewport.querySelectorAll('.world').forEach((world,i)=>{
    panels[i].world=world;panels[i].stage=world.firstElementChild;
  });
  let scale=1,baseScale=1,pointer,justDragged=false,active,lastWidth=0,lastHeight=0;
  const ro=new ResizeObserver(()=>draw());
  // Keep the topic at the centre of the viewport when zooming or resizing.
  function position(zooming=false){
    if(!lastWidth||(!zooming&&!viewport.scrollTop&&!viewport.scrollLeft))return;
    const y=viewport.scrollTop+lastHeight/2;
    const panel=panels.findLast(p=>p.world.offsetTop<=y)||panels[0];
    return {key:panel.key,x:(viewport.scrollLeft+lastWidth/2-panel.stage.offsetLeft)/(scale*panel.diagram.width),
      y:(y-panel.world.offsetTop-panel.stage.offsetTop)/(scale*panel.diagram.height)};
  }
  function draw(){
    const w=viewport.clientWidth,h=viewport.clientHeight;
    if(!w||!h||(lastWidth===w&&lastHeight===h))return;
    const anchor=lastWidth?position():restore;
    lastWidth=w;lastHeight=h;active=null;
    for(const panel of panels){
      panel.diagram=layout(panel.data,w,h);
      renderDiagram(panel.stage,panel.diagram,panel.data,m,container.id+'-'+(panel.key||'map'));
    }
    const {width,height,vertical}=panels[0].diagram;
    baseScale=grouped?Math.min(1,w/Math.max(...panels.map(p=>p.diagram.width))):Math.min(w/width,h/height,data.global?1.12:1);
    const minInitialScale=vertical ? .94 : data.global ? .84 : .82;
    setZoom(Math.max(minInitialScale,baseScale),anchor);
  }
  function setZoom(z,anchor){
    if(!lastWidth)return;
    const w=viewport.clientWidth,h=viewport.clientHeight;
    const minScale=Math.min(.2,baseScale);
    scale=Math.max(minScale,Math.min(2.4,z));
    for(const {world,stage,diagram} of panels){
      const sw=scale*diagram.width,sh=scale*diagram.height;
      world.style.width=Math.max(w,Math.ceil(sw))+'px';
      world.style.height=Math.max(grouped?0:h,Math.ceil(sh))+'px';
      stage.style.transform=`scale(${scale})`;
      stage.style.left=Math.max(0,(w-sw)/2)+'px';
      stage.style.top=grouped?'0px':Math.max(0,(h-sh)/2)+'px';
    }
    const panel=anchor&&panels.find(p=>p.key===anchor.key);
    if(panel){
      viewport.scrollLeft=anchor.x*scale*panel.diagram.width+panel.stage.offsetLeft-w/2;
      viewport.scrollTop=anchor.y*scale*panel.diagram.height+panel.world.offsetTop+panel.stage.offsetTop-h/2;
    }else{
      const {positions,vertical}=panels[0].diagram,initial=positions.get(data.root??data.focus);
      viewport.scrollLeft=initial&&!vertical?(initial.x+initial.w/2)*scale-w/2:0;
      viewport.scrollTop=initial&&data.focus!=null?(initial.y+initial.h/2)*scale-h/2:0;
    }
    container.querySelector('.scale').textContent=Math.round(100*scale)+' %';
    container.querySelector('[data-action="minus"]').disabled=scale<=minScale;
    container.querySelector('[data-action="plus"]').disabled=scale>=2.4;
    viewport.classList.toggle('draggable',viewport.scrollWidth>w+1||viewport.scrollHeight>h+1);
  }
  function zoom(action){
    if(action==='fit')setZoom(baseScale,grouped?position():null);
    if(action==='plus'||action==='minus')setZoom(scale*(action==='plus'?1.22:1/1.22),position(true));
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
  function highlight(target){
    if(target===active)return;
    if(active)for(const el of active.closest('.stage').querySelectorAll('.highlight,.dim'))el.classList.remove('highlight','dim');
    active=target;
    if(!target)return;
    const stage=target.closest('.stage'),id=target.dataset.node,edgeId=target.dataset.edge;
    const nodes=new Set([id]);
    for(const edge of stage.querySelectorAll('[data-edge]')){
      const pair=edge.dataset.edge.split('-');
      const match=edgeId?edge.dataset.edge===edgeId:pair.includes(id);
      if(match)pair.forEach(v=>nodes.add(v));
      edge.classList.toggle('highlight',match);
      edge.classList.toggle('dim',!match);
    }
    for(const node of stage.querySelectorAll('[data-node]'))
      node.classList.toggle('dim',!nodes.has(node.dataset.node));
  }
  if(data.global) {
    for(const type of ['pointerover','focusin'])viewport.addEventListener(type,e=>highlight(e.target.closest('[data-node],[data-edge]')));
    for(const type of ['pointerleave','focusout'])viewport.addEventListener(type,()=>highlight());
  }
  draw();ro.observe(viewport);
  return {zoom,position,disconnect:()=>ro.disconnect()};
}
