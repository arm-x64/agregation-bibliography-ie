import {mainTitle, credit, nameCase} from './model.mjs';
export const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt = n => n.toLocaleString('fr-FR');
export const plural = (n,word,multiple=word+'s')=>fmt(n)+' '+(n>1?multiple:word);
export const repo = 'https://github.com/arm-x64/agregation-bibliography';
export const root = repo + '/blob/f56fb6fe8188a51cc9ff9bed09769e7503484c82/';
const icons={
  building:'<path d="M2 9h20L12 3 2 9ZM5 12v6m4.7-6v6m4.6-6v6m4.7-6v6M3 21h18"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4.5 21v-2a6 6 0 0 1 6-5h3a6 6 0 0 1 6 5v2"/>',
  pen:'<path d="m15.5 5.5 3 3m-15 12 4.5-1 13-13a2.3 2.3 0 0 0-3.5-3l-13 13z"/>',
  heart:'<path d="M12 20.5 4 13C-2 6 6 0 12 6.5 18 0 26 6 20 13z"/>',
  more:'<g fill="currentColor"><circle cx="5" cy="12" r="1.1"/><circle cx="12" cy="12" r="1.1"/><circle cx="19" cy="12" r="1.1"/></g>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  refresh:'<path d="M3 9a9 9 0 0 1 15-4l3 4m0-6v6h-6m6 6a9 9 0 0 1-15 4l-3-4m0 6v-6h6"/>',
  library:'<path d="M4 4v16M8 4v16M12 5v15M16 4l4 15M4 7h4M4 17h4M16.8 7l3.7-1"/>',
  book:'<path d="M12 6C8.5 3.5 5 3.3 2 4.5v14c3-1.2 6.5-1 10 1.5 3.5-2.5 7-2.7 10-1.5v-14c-3-1.2-6.5-1-10 1.5Zm0 0v14"/>',
  network:'<circle cx="6" cy="6" r="3"/><circle cx="18" cy="10" r="3"/><circle cx="8" cy="19" r="3"/><path d="m8.8 7 6.4 2M6.4 9l1.2 7m2.8 1.1 5.3-5.2"/>',
  path:'<circle cx="5" cy="6" r="2.6"/><circle cx="19" cy="18" r="2.6"/><path d="M8 6h9a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h9"/>',
  database:'<ellipse cx="12" cy="5.5" rx="8" ry="3.5"/><path d="M4 5.5v13c0 1.9 3.6 3.5 8 3.5s8-1.6 8-3.5v-13M4 12c0 1.9 3.6 3.5 8 3.5s8-1.6 8-3.5"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9a2.8 2.8 0 1 1 4.7 2c-1 .9-2 1.3-2 2.5M12 17h.01"/>',
  search:'<circle cx="10.7" cy="10.7" r="7.5"/><path d="m16.1 16.1 5 5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',up:'<path d="m6 15 6-6 6 6"/>',
  right:'<path d="m9 6 6 6-6 6"/>',left:'<path d="m15 6-6 6 6 6"/>',
  filter:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/>',
  sort:'<path d="M7 3v18m-4-4 4 4 4-4m6 4V3m-4 4 4-4 4 4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
  link:'<path d="m10 13.9 4-4M7.5 10 5 12.5a4.6 4.6 0 0 0 6.5 6.5l2.6-2.6M16.5 14l2.5-2.5A4.6 4.6 0 0 0 12.5 5L10 7.5"/>',
  bookmark:'<path d="M5.5 20.7V5c0-1 .8-2 2-2h9c1.2 0 2 1 2 2v15.7L12 16l-6.5 4.7Z"/>',
  check:'<path d="m4.5 12.5 5 5 10-11"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  expand:'<path d="M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5"/>',
  fit:'<path d="M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
  list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.3M3 12h.3M3 19h.3"/>',
  external:'<path d="M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M14 3h7v7m0-7L10 14"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7"/>',
  file:'<path d="M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h6"/>',
  info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5m0-9h.01"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  undo:'<path d="M8 5 3 10l5 5M3 10h12a6 6 0 0 1 6 6v2"/>',
  clock:'<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
  layers:'<path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  box:'<rect x="4" y="4" width="16" height="16" rx="3"/>',
  circle:'<circle cx="12" cy="12" r="9"/>',
  done:'<circle cx="12" cy="12" r="10" fill="currentColor"/><path d="m7.5 12 3 3 6-6" stroke="white" />'
};
export const icon=(name,size=18)=>`<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||''}</svg>`;
export const iconBtn=(action,name,label,attrs='',size=18)=>`<button type="button" class="icon-button" data-action="${action}" title="${esc(label)}" aria-label="${esc(label)}" ${attrs}>${icon(name,size)}</button>`;
export const external=(url,label)=>`<a class="external" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon('external',14)}</a>`;
export const primaryName=b=>credit(b).split(', ')[0]+(b.authors?.includes(';')?' et al.':'');
export function shortTitle(b){
  let s=mainTitle(b);
  if(s.length>52)s=s.slice(0,49).replace(/\s+\S*$/,'')+'…';
  return s;
}
export function lineName(b) {
  if(!b.authors)return 'Auteur non renseigné';
  const names=b.authors.split('; ').map(n=>{
    const last=n.match(/(?:^|\s)([\p{Lu}][\p{Lu}\p{M}’'-]+(?: [\p{Lu}][\p{Lu}\p{M}’'-]+)*)$/u);
    return nameCase(last?.[1]||n);
  });
  return names.length>2 ? names[0]+' et al.' : names.join(' & ');
}
// Procedural jackets are illustrations. No cover data is attached to source records.
const hues=[
  ['#152e8a','#2456bc','#83d9ff'],['#9b3422','#cc5431','#ffcea1'],
  ['#134638','#227962','#9df6d9'],['#896227','#d59c3e','#ffe7a7'],
  ['#4e337d','#7a5aaf','#ccc1ff'],['#00546a','#11869d','#85f2ed'],
  ['#762640','#b64965','#f9b9ce'],['#25395c','#435e8f','#bad3ff'],
  ['#35442a','#617941','#dbefa0'],['#793e29','#b66a47','#ffcda5']
];
const curated={3007:0,1629:1,1487:2,1349:3,1695:4,2993:5,453:6,756:7,526:0,1693:4,1096:8,2037:9};
const scheme=id=>curated[id]??(id*7+1)%hues.length;
export function jacket(b,format='mini'){
  const id=b.book_id,colors=hues[scheme(id)],name=mainTitle(b), words=name.split(/\s+/);
  const max=Math.max(...words.map(w=>w.length)), length=name.length;
  const scale=Math.min(11.9,138/Math.max(1,max),length>60?6.6:length>37?8.3:length>25?9.7:12);
  return `<span class="jacket ${format}" style="--j1:${colors[0]};--j2:${colors[1]};--j3:${colors[2]};--js:${scale}cqw" aria-hidden="true" title="Couverture illustrative">
    <span class="jacket-front"><canvas data-art="${id}" aria-hidden="true"></canvas>
      <span class="jacket-author">${esc(primaryName(b))}</span>
      <span class="jacket-title">${esc(name)}</span>
      <span class="jacket-publisher">${esc(b.publisher||'')}</span>
    </span></span>`;
}
const artCache=new Map();
function makeArt(id){
  const c=document.createElement('canvas'),s=scheme(id),[dark,mid,light]=hues[s];
  c.width=420;c.height=600;
  const ctx=c.getContext('2d');
  const g=ctx.createLinearGradient(0,35,380,550);
  g.addColorStop(0,dark);g.addColorStop(.58,mid);g.addColorStop(1,dark);
  ctx.fillStyle=g;ctx.fillRect(0,0,420,600);
  ctx.lineWidth=1.35;
  const {sin,cos,PI}=Math;
  function line(n,fn){
    ctx.beginPath();
    for(let i=0;i<=n;i++){const [x,y]=fn(i/n);if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)}
    ctx.stroke();
  }
  ctx.strokeStyle=light;
  const x0=228,y0=400;
  if(s===0||s===5||s===7){
    // Parametric ruled saddle, cropped at the edges of the paper.
    function surface(p,q){
      const x=235+194*p-109*q, y=396-65*p+42*q+(s===0?122*p*q:75*sin(3*p+q)*cos(q*1.6));
      return [x,y];
    }
    for(let i=0;i<=36;i++){
      const v=i/18-1;
      ctx.globalAlpha=.42+.36*i/36;
      line(60,t=>surface(t*2-1,v));
      ctx.globalAlpha=.62;
      line(60,t=>surface(v,t*2-1));
    }
    ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.globalAlpha=.64;
    line(60,t=>surface(t*2-1,1));line(60,t=>surface(1,t*2-1));
  }else if(s===1||s===6){
    for(let i=0;i<42;i++){
      const a=i/42*2*PI;
      ctx.globalAlpha=.58+.25*cos(a);
      line(100,t=>{const b=t*2*PI,r=126+63*cos(b);
        return [x0+r*cos(a)-22*sin(b),y0+r*(.55*sin(a)+.21*cos(a))+57*sin(b)]});
    }
  }else if(s===2||s===9){
    for(let i=0;i<=42;i++){
      ctx.globalAlpha=.72;
      line(120,t=>[t*480-30,493-i*2.7-143*Math.exp(-((t-.36-i*.007)**2)*40)+21*sin(t*9+i/13)]);
    }
  }else if(s===3||s===8){
    ctx.globalAlpha=.74;
    for(let i=0;i<35;i++){
      const a=i*.049;
      line(4,t=>[x0+(154-i*2)*cos(t*2*PI+a),y0+(147-i*2)*sin(t*2*PI+a)]);
    }
  }else{
    for(let i=0;i<38;i++){
      ctx.globalAlpha=.62;
      line(150,t=>[x0+(175-2*i)*sin(2*PI*t),y0+110*cos(4*PI*t+i*.102)]);
    }
  }
  // Subtle paper grain.
  ctx.globalAlpha=1;
  const data=ctx.getImageData(0,0,c.width,c.height);
  let seed=127;
  for(let i=0;i<data.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const d=(seed/4294967296-.5)*12;
    for(let j=0;j<3;j++)data.data[i+j]+=d;
  }
  ctx.putImageData(data,0,0);
  return c;
}
export function paint(container=document){
  for(const canvas of container.querySelectorAll('canvas[data-art]')){
    const id=+canvas.dataset.art,schemeId=scheme(id);
    if(!artCache.has(schemeId))artCache.set(schemeId,makeArt(id));
    const big=canvas.closest('.large'), node=canvas.closest('.tiny');
    canvas.width=big?420:node?75:120;canvas.height=big?600:node?107:171;
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(artCache.get(schemeId),0,0,canvas.width,canvas.height);
    canvas.removeAttribute('data-art');
  }
}
export function drawWave(canvas){
  const ctx=canvas.getContext('2d');
  canvas.width=1080;canvas.height=610;ctx.lineWidth=1.45;
  for(let j=0;j<44;j++){
    const t=j/43;ctx.beginPath();
    for(let x=0;x<=1080;x+=3){
      const u=x/1080, a=2.1*Math.PI*u+t*2.25;
      const y=320+120*Math.sin(a)-50*u+170*t-85*Math.cos((u-.35)*4+2*t);
      if(!x)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.strokeStyle='rgba(68,107,213,'+(.35-.15*t)+')';ctx.stroke();
  }
}
