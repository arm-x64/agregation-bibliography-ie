import {model,title,mainTitle,domainOptions,facets,readPlan,storePlan,exportPath,withLibrary,pair} from './model.mjs';
import {accountPanel,accessForm,bookForm,edgeForm,confirmPanel,shelfView,picker,suggestions,graphChoices} from './library.mjs';
import {esc,fmt,plural,icon,iconBtn,paint,drawWave} from './ui.mjs';
import {imtPanel,bindIMT} from './imt.mjs';
import {mountGraph,globalData} from './graph.mjs';
import {hero,row,notice,tabs,focusView,globalView,edgeInfo,planView,about,help} from './views.mjs';

const $=id=>document.getElementById(id);
const small=()=>matchMedia('(max-width: 800px)').matches;
const modal=$('modal'),perPage=30;
let snapshot,m,plan,storage,chart,filtered=[],page=0,toastTimer,focusRestore;
let session={signed:false},shelfFilter='saved',requests=Promise.resolve(),pending=0;
let signing=false,planChange=0;
let screen='catalogue',selected=3007,tab='pre',mode='graph',globalMode='domains';
let scope='all',globalScope='all',group='all',expanded=false;
let domainPosition,graphBook=null;
const defaults={field:'all',domain:'',facet:'',linked:false,needs:false,essential:false,year:false,saved:false,personal:false};
const filters={...defaults};
const fields={all:'Tous les champs',title:'Titre',author:'Auteur',subject:'Domaine',isbn:'ISBN'};
const filterLabels={linked:'Ouvrages liés au graphe',needs:'Avec prérequis',essential:'Avec prérequis essentiels',year:'Année renseignée'};
const sym=(test)=>test?icon('check',16):'';
const href=id=>'#livre/'+id;
const path=()=>location.origin+location.pathname;
function notify(msg,link=''){
  clearTimeout(toastTimer);
  $('toast').innerHTML=esc(msg)+link;$('toast').hidden=false;
  toastTimer=setTimeout(()=>{$('toast').hidden=true},3500);
}
function showModal(label,html,className=''){
  modal.className=className;
  modal.innerHTML=`<div class="modal-title"><h2 id="modal-heading">${esc(label)}</h2>${iconBtn('close','close','Fermer', '',21)}</div>
    <div class="modal-body">${html}</div>`;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
modal.addEventListener('click',e=>{
  if(e.target!==modal)return;
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
});
function showLibrary(){
  if(!small())return $('query').focus();
  focusRestore=document.activeElement;
  $('catalogue').classList.add('show-library');$('shade').hidden=false;
  $('article').inert=true;$('open-results').inert=true;
  $('bar').inert=true;$('query').focus();
}
function hideLibrary(){
  const open=$('catalogue').classList.contains('show-library');
  $('catalogue').classList.remove('show-library');$('shade').hidden=true;
  $('article').inert=false;$('open-results').inert=false;$('bar').inert=false;
  if(open&&focusRestore?.isConnected)focusRestore.focus();
}
matchMedia('(max-width: 800px)').addEventListener('change',hideLibrary);
function nav(){
  $('navigation').innerHTML=[['catalogue','book','Catalogue'],['graphe','network','Graphe global'],['parcours','path','Mon parcours'],['bibliotheque','library','Mes livres']].map(([key,symbol,label])=>
    `<a href="#${key}" ${screen===key?'aria-current="page"':''}>${icon(symbol,19)}${label}${key==='parcours'&&plan.targets.length?`<span class="badge">${plan.targets.length}</span>`:''}</a>`).join('');
  const lib=session.library;
  $('utilities').innerHTML=`<button data-action="version" class="version" title="Catalogue ${snapshot?.version ?? '…'} · Graphe ${snapshot?.step ?? '…'}" aria-label="Catalogue ${snapshot?.version ?? '…'} et graphe ${snapshot?.step ?? '…'}">${icon('database',16)}<span>${snapshot?.version ?? '…'} · </span>${icon('network',15)}${snapshot?.step ?? '…'}</button>
    ${iconBtn('help','help','Aide', '',20)}
    <button class="user-cta ${lib?'active-user':''}" data-intent="account" title="${lib?'Mon compte':'Connexion ou création de compte'}" aria-label="${lib?'Mon compte':'Se connecter ou créer un compte'}">${lib?`<b>${esc(lib.name[0].toLocaleUpperCase('fr'))}</b>`:icon('user',17)}
    <span>${esc(lib?.name||(session.signed?'Créer mon compte':'Connexion'))}</span></button>`;
}
function updateButtons(){
  const label=filters.domain||facets.find(f=>f[0]===filters.facet)?.[1]||(filters.facet==='none'?'Non renseigné':'Tous les domaines');
  $('domain').innerHTML=`<span>${esc(label)}</span>${icon('down',16)}`;
  $('domain').title=label;
  $('domain').classList.toggle('on',!!(filters.domain||filters.facet));
  const n=Object.keys(filterLabels).filter(k=>filters[k]).length+Number(filters.field!=='all');
  $('filters').innerHTML=icon('filter',17)+'Filtres'+(n?`<span class="badge">${n}</span>`:'');
  $('filters').classList.toggle('on',n>0);
  $('active-filters').innerHTML=n||filters.domain||filters.facet?`<button class="link" data-action="reset">${icon('close',15)}Réinitialiser les filtres</button>`:'';
  $('sort-text').textContent=$('sort').selectedOptions[0].textContent;
  const val=$('query').value;
  document.querySelector('.key').hidden=!val;
  document.querySelector('kbd').hidden=!!val;
  $('query').placeholder=filters.field==='all'?'Titre, auteur, domaine, ISBN…':'Rechercher par '+fields[filters.field].toLowerCase()+'…';
  $('open-results').innerHTML=icon('search')+`<span>${esc(val||'Rechercher un ouvrage')}</span> <small>${fmt(filtered.length)}</small>`;
}
function updateResults(keep=false){
  filtered=m.search($('query').value,filters.domain,filters.linked,filters.field,$('sort').value,
    {...filters,saved:filters.saved?new Set(session.library?.saved):null});
  if(!keep)page=0;
  updateButtons();showPage();
}
function showPage(){
  const count=filtered.length,pages=Math.ceil(count/perPage);
  page=Math.max(0,Math.min(pages-1,page));
  $('count').textContent=plural(count,'ouvrage');
  const results=$('results');
  results.innerHTML=count?filtered.slice(page*perPage,(page+1)*perPage).map(b=>row(b,selected,plan,m.ambiguous.has(b.book_id))).join(''):
    `<div class="no-results">${icon('search',25)}<strong>Aucun ouvrage trouvé</strong><p>Modifiez la recherche ou les filtres.</p><button class="link" data-action="reset-all">Voir tout le catalogue</button></div>`;
  paint(results);results.scrollTop=0;
  $('pages').hidden=pages<2;
  $('pages').innerHTML=iconBtn('prev','left','Page précédente',page?'':'disabled')+
    `<span>Page <input type="number" aria-label="Numéro de page" id="page" min="1" max="${pages||1}" value="${page+1}"> sur ${pages}</span>`+
    iconBtn('next','right','Page suivante',page+1>=pages?'disabled':'');
}
function highlightSelection(){
  let idx=filtered.findIndex(b=>b.book_id===selected);
  if(idx>=0 && page!==Math.floor(idx/perPage)){page=Math.floor(idx/perPage);showPage()}
  for(const el of $('results').querySelectorAll('[data-row]')){
    const active=+el.dataset.row===selected;
    el.classList.toggle('chosen',active);
    const button=el.querySelector('.open-row');
    if(active) {
      button.setAttribute('aria-current','true');
      if(!small())el.scrollIntoView({block:'nearest'});
    }else button.removeAttribute('aria-current');
  }
}
function domainModal(){
  showModal('Choisir un domaine',`<div class="search-wrap">${icon('search')}<input type="search" id="domain-query" placeholder="Rechercher un domaine…" aria-label="Chercher un domaine" autofocus></div>
    <div id="domains-list"></div>`,'domain-modal');
  $('domain-query').addEventListener('input',domainChoices);
  domainChoices();$('domain-query').focus();
}
function domainChoices(){
  const {broad,exact:subjects}=domainOptions(m.subjects,$('domain-query').value);
  const choice=(value,label,n,raw=false)=>{
    const on=raw?filters.domain===value:!filters.domain&&filters.facet===value;
    return `<button class="choice" data-${raw?'exact':'facet'}="${esc(value)}" aria-pressed="${on}"><span>${esc(label)}</span><small>${fmt(n)}</small>${sym(on)}</button>`;
  };
  $('domains-list').innerHTML=(broad.length?'<h3>Domaines regroupés</h3>'+broad.map(([key,label])=>choice(key,label,key?m.domains.get(key).size:m.books.size)).join(''):'')+
    (subjects.length?'<h3>Libellés du catalogue</h3>'+subjects.map(([name,total])=>choice(name,name,total,true)).join(''):'')+
    (!subjects.length&&!broad.length?'<p class="muted">Aucun domaine trouvé.</p>':'');
}
function filterModal(){
  showModal('Filtres du catalogue',`<form id="filter-form">
    <label class="form-field">Rechercher dans <span class="plain-select">
      <select name="field">${Object.entries(fields).map(([v,t])=>`<option value="${v}" ${v===filters.field?'selected':''}>${t}</option>`).join('')}</select>${icon('down')}</span></label>
    ${Object.entries(filterLabels).map(([k,label])=>`<label class="check-line"><input type="checkbox" name="${k}" ${filters[k]?'checked':''}>${label}</label>`).join('')}
    <div class="button-row"><button type="button" class="link" data-action="reset">Réinitialiser</button>
    <button type="submit" class="primary">Appliquer les filtres</button></div></form>`);
  $('filter-form').onsubmit=e=>{
    e.preventDefault();
    const f=new FormData(e.target);filters.field=f.get('field');
    for(const k in filterLabels)filters[k]=f.has(k);
    modal.close();updateResults();
  };
}
function disconnect(){
  if(chart&&$('all-map')?.classList.contains('by-domain')&&screen==='graphe')domainPosition=chart.position();
  chart?.disconnect();chart=null;
}
function showDetail(){
  disconnect();
  const b=m.books.get(selected);
  $('tabs').innerHTML=tabs(m,selected,tab,scope);
  if(tab==='notice')$('detail').innerHTML=notice(m,b);
  else{
    const rel=m.traverse(selected,scope,tab==='post');
    if(!rel.nodes.size)expanded=false;
    $('detail').innerHTML=focusView(m,rel,mode,scope,expanded);
    if($('local-map'))chart=mountGraph($('local-map'),rel,m);
  }
  paint($('detail'));setExpanded();
}
function showHero(){
  const from=history.state?.from||'';
  $('record').innerHTML=hero(m.books.get(selected),plan.targets.includes(selected),from,session.library?.saved.includes(selected));
  paint($('record'));drawWave($('record').querySelector('canvas.wave'));
}
function showGlobal(){
  disconnect();
  const g=globalData(m,group,globalScope,graphBook);
  $('global').innerHTML=globalView(m,g,group,globalScope,globalMode,expanded);
  paint($('global'));
  const map=$('all-map');
  if(map)chart=mountGraph(map,g,m,map.classList.contains('by-domain')?domainPosition:null);
  setExpanded();
}
function chooseGroup(value){
  group=value;graphBook=null;showGlobal();$('group').focus({preventScroll:true});
}
function focusBook(id){
  if(modal.open)modal.close();
  graphBook=id;showGlobal();
  $('global').querySelector('.graph-filters button').focus({preventScroll:true});
}
function graphSearch(){
  const {nodes}=globalData(m,group,globalScope);
  showModal('Chercher dans le graphe',`
    <p>Choisissez un ouvrage pour afficher uniquement ses liens directs.</p>
    <div class="search-wrap">${icon('search')}<input id="graph-search" type="search" aria-label="Titre, auteur, ISBN ou numéro de notice" placeholder="Titre, auteur, ISBN ou nº de notice" autocomplete="off"></div>
    <div class="pick-results" id="graph-choices"></div>`,'domain-modal');
  const input=$('graph-search'),choices=$('graph-choices');
  function update(){
    choices.innerHTML=graphChoices(m,input.value,nodes);
    choices.scrollTop=0;paint(choices);
  }
  input.addEventListener('input',update);
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing){
      e.preventDefault();
      choices.querySelector('button')?.click();
    }
  });
  update();input.focus();
}
function showPlan(){
  $('plan').innerHTML=planView(m,plan,selected,!!session.library,pending>0);
  paint($('plan'));
}
function showShelf(){
  $('shelf').innerHTML=shelfView(m,session,shelfFilter,plan.targets.length||plan.read.length);
  paint($('shelf'));
}
function setExpanded(){
  document.body.classList.toggle('is-expanded',expanded);
  $('bar').inert=expanded;
  for(const el of document.querySelectorAll('#library,#record,#tabs,#open-results,.screen-head,.map-tip'))el.inert=expanded;
  if(expanded)activeMapHost().querySelector('.expanded [data-action="close-expanded"]')?.focus({preventScroll:true});
}
function activeMapHost(){return $(screen==='graphe'?'global':'detail')}
function mapUpdate(){if(screen==='graphe')showGlobal();else showDetail()}
function route(){
  if(!m)return;
  hideLibrary();disconnect();expanded=false;setExpanded();
  if(modal.open)modal.close();
  const hash=location.hash.slice(1);
  screen=['graphe','parcours','bibliotheque'].includes(hash)?hash:'catalogue';
  const id=Number(hash.match(/^livre\/(\d+)$/)?.[1]??history.state?.selected);
  if(id && m.books.has(id))selected=id;
  else if(hash.startsWith('livre/'))notify('Notice introuvable. La sélection précédente a été conservée.');
  for(const [key,section] of [['catalogue','catalogue'],['graphe','global'],['parcours','plan'],['bibliotheque','shelf']]){
    $(section).hidden=screen!==key;
  }
  nav();
  if(screen==='catalogue'){
    tab=history.state?.tab||'pre';scope=history.state?.scope||'all';showHero();showDetail();highlightSelection();
    $('article').scrollTop=0;
  }else if(screen==='parcours'){showPlan();$('plan').scrollTop=0}
  else if(screen==='bibliotheque'){showShelf();$('shelf').scrollTop=0}
  else {showGlobal();$('global').scrollTop=0}
  document.title=(screen==='catalogue'?mainTitle(m.books.get(selected)):screen==='graphe'?'Graphe global':screen==='parcours'?'Mon parcours':'Mes livres')+' · Bibliothèque d’agrégation';
}
function selectBook(id,from=''){
  if(!m.books.has(id))return;
  if(location.hash!==href(id)){
    const follow=screen==='catalogue' && from!=='';
    const current=screen==='catalogue'?{selected,tab,scope}:{};
    history.replaceState({...history.state,...current},'',location.href);
    history.pushState({from,scope:follow?scope:'all'},'',href(id));
  }
  route();
}
function save(onSaved){
  if(session.library){
    const change=structuredClone(plan),sequence=++planChange;
    writeRequest({action:'plan',plan:change}).then(()=>{
      if(sequence===planChange)onSaved?.();
    }).catch(error=>{
      if(sequence!==planChange)return;
      plan=structuredClone(session.library.plan);
      nav();if(screen==='parcours')showPlan();
      if(screen==='catalogue'){showHero();showPage()}
      notify(error.message);
    });
  }else if(storePlan(storage,plan))onSaved?.();
  else notify('Stockage local indisponible. Le parcours reste accessible sur cette page.');
  nav();
  for(const el of document.querySelectorAll('.save-book')){
    const saved=plan.targets.includes(+el.dataset.save);
    el.setAttribute('aria-pressed',String(saved));
    el.title=saved?'Retirer des objectifs':'Ajouter au parcours';
    el.setAttribute('aria-label',el.title+' · '+title(m.books.get(+el.dataset.save)));
  }
  if(screen==='catalogue')showHero();else if(screen==='parcours')showPlan();
}
function toggleTarget(id){
  const wasAdded=plan.targets.includes(id);
  if(wasAdded)plan.targets=plan.targets.filter(x=>x!==id);else plan.targets.push(id);
  save(()=>notify(wasAdded?'Objectif retiré':'Objectif ajouté au parcours',screen!=='parcours'?'<a href="#parcours">Voir le parcours</a>':''));
}
function download(){
  const blob=new Blob([exportPath(plan,m,path())],{type:'text/plain;charset=utf-8'});
  const el=document.createElement('a');
  el.href=URL.createObjectURL(blob);el.download='parcours-agregation-'+snapshot.version+'.txt';el.click();
  setTimeout(()=>URL.revokeObjectURL(el.href),5000);
}
async function share(){
  const url=path()+href(selected);
  try{await navigator.clipboard.writeText(url);notify('Lien de la notice copié')}
  catch{
    showModal('Lien de la notice',`<input id="url" readonly aria-label="Lien de la notice" value="${esc(url)}">`);
    $('url').select();
  }
}
function reset(all=false){
  if(modal.open)modal.close();
  Object.assign(filters,defaults);
  if(all){$('query').value='';$('sort').value='featured'}
  updateResults();
}
function closeExpanded(){
  expanded=false;mapUpdate();activeMapHost().querySelector('[data-action="expand"]')?.focus({preventScroll:true});
}
const actions={
  'show-library':showLibrary,'hide-library':hideLibrary,
  'clear-query':()=>{$('query').value='';updateResults();$('query').focus()},
  'reset':()=>reset(),'reset-all':()=>reset(true),
  'domains':domainModal,'filters':filterModal,
  'graph-search':graphSearch,'clear-focus':()=>focusBook(null),
  'prev':()=>{page--;showPage()},'next':()=>{page++;showPage()},
  'version':()=>showModal('Catalogue '+snapshot.version+' · Graphe '+snapshot.step,about(snapshot)),
  'help':()=>showModal('Guide de la bibliothèque',help),
  'close':()=>{if(modal.open)modal.close();else location.hash='catalogue'},'back':()=>history.back(),
  'share':share,
  'imt':()=>{
    const book=m.books.get(selected);
    showModal('Disponibilité IMT',imtPanel(book),'imt-modal');
    bindIMT(book,post);
  },
  'show-all':()=>{scope='all';showDetail()},
  'linked':()=>{reset(true);filters.linked=true;updateResults();showLibrary()},
  'expand':()=>{expanded=true;mapUpdate()},'close-expanded':closeExpanded,
  'plus':()=>chart?.zoom('plus'),'minus':()=>chart?.zoom('minus'),'fit':()=>chart?.zoom('fit'),
  'download':download,
  'clear-plan':()=>showModal('Vider le parcours ?',`<p>Les objectifs seront retirés. Les ouvrages déjà lus resteront marqués comme tels.</p><div class="button-row">
    <button class="outline" data-action="close">Annuler</button><button class="primary" data-action="confirm-clear">Vider le parcours</button></div>`),
  'confirm-clear':()=>{plan.targets=[];modal.close();save()},
  'remove':id=>toggleTarget(id),
  'earlier':id=>move(id,-1),'later':id=>move(id,1)
};
function move(id,delta){
  const index=plan.targets.indexOf(id);
  if(index<0||index+delta<0||index+delta>=plan.targets.length)return;
  plan.targets.splice(index,1);plan.targets.splice(index+delta,0,id);save();
}
function clicked(e){
  const el=e.target.closest('button,a,[data-edge],[data-action]');
  if(!el||!m)return;
  const d=el.dataset;
  if(el.classList.contains('sign-out')&&pending){
    e.preventDefault();report(el.closest('form'),'Enregistrement en cours. Attendez la confirmation avant de vous déconnecter.');return;
  }
  if(d.auth){
    if(signing)return;
    const panel=el.closest('.login-panel');
    const username=panel.querySelector('[name=username]').value;
    const parent=panel.parentElement;
    panel.outerHTML=accessForm(location.hash||href(selected),plan.targets.length||plan.read.length,d.auth==='signup');
    const input=parent.querySelector('[name=username]');input.value=username;input.focus();return;
  }
  if(d.intent){handleIntent(el);return}
  if(d.list){shelfFilter=d.list;showShelf();return}
  if(d.pick||d.replace){
    const parent=el.closest('.book-picker'),field=parent.dataset.field;
    parent.outerHTML=picker(m,field,+d.pick);
    modal.querySelector('[data-find="'+field+'"]')?.focus();paint(modal);return;
  }
  if(d.group)chooseGroup(d.group);
  else if(d.focusBook)focusBook(+d.focusBook);
  else if(d.action)actions[d.action]?.(+d.id);
  else if(d.book){
    const from=screen==='bibliotheque'?'Retour à mes livres':screen==='parcours'?'Retour au parcours':screen==='graphe'?'Retour au graphe global':
      el.closest('#results')?'':'Retour à « '+mainTitle(m.books.get(selected))+' »';
    selectBook(+d.book,from);
  }else if(d.author){
    reset(true);filters.field='author';$('query').value=d.author;updateResults();showLibrary();
  }else if(d.save)toggleTarget(+d.save);
  else if(d.read){
    const id=+d.read;
    if(plan.read.includes(id))plan.read=plan.read.filter(k=>k!==id);else plan.read.push(id);
    save();document.querySelector('[data-read="'+id+'"]')?.focus({preventScroll:true});
  }else if(d.tab){
    tab=d.tab;expanded=false;showDetail();
    if($('tabs').getBoundingClientRect().top<0)$('tabs').scrollIntoView({block:'start'});
  }else if(d.facet!==undefined||d.exact!==undefined){
    filters.facet=d.facet||'';filters.domain=d.exact||'';modal.close();updateResults();
  }else if(d.mode){
    if(screen==='graphe')globalMode=(group!=='all'||graphBook!=null)&&d.mode==='graph'?'domains':d.mode;
    else mode=d.mode;
    if(d.mode==='list')expanded=false;
    mapUpdate();
    activeMapHost().querySelector('[data-mode="'+d.mode+'"]')?.focus({preventScroll:true});
  }else if(d.edge){
    const [a,b]=d.edge.split('-').map(Number);
    const edge=m.edges.find(x=>x.book_id===b&&x.prerequisite_id===a);
    if(edge){showModal('Lien de lecture',edgeInfo(m,edge));paint(modal)}
  }else if(el.tagName==='A' && el.hash && el.origin===location.origin){
    $('toast').hidden=true;
    if(location.hash===el.hash){e.preventDefault();route()}
  }
}
function bind(){
  document.addEventListener('submit',e=>{
    if(e.target.dataset.access){e.preventDefault();authenticate(e.target,e.target.dataset.access)}
    if(e.target.id==='reader-form'){e.preventDefault();submitReader(e.target)}
  });
  modal.addEventListener('input',e=>{
    if(!e.target.dataset.find)return;
    const results=e.target.closest('.book-picker').querySelector('.pick-results');
    results.hidden=!e.target.value.trim();results.innerHTML=results.hidden?'':suggestions(m,e.target.value);paint(results);
  });
  modal.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.dataset.find){e.preventDefault();e.target.closest('.book-picker').querySelector('[data-pick]')?.click()}
  });
  window.addEventListener('beforeunload',event=>{if(pending)event.preventDefault()});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && !signing && !pending && session.signed)checkReader();
  });
  $('glass').innerHTML=icon('search',20);$('sort-icon').innerHTML=icon('sort',15);$('sort-down').innerHTML=icon('down',14);
  $('dismiss').innerHTML=iconBtn('hide-library','close','Fermer le catalogue');
  $('query').addEventListener('input',()=>updateResults());
  $('query').addEventListener('keydown',e=>{if(e.key==='Enter'&&filtered.length)selectBook(filtered[0].book_id)});
  $('sort').addEventListener('change',()=>updateResults());
  document.addEventListener('click',clicked);
  document.addEventListener('change',e=>{
    const el=e.target;
    if(el.id==='page'){
      page=Math.max(0,Math.floor(+el.value||1)-1);showPage();
    }
    if(el.id==='group')chooseGroup(el.value);
    if(el.dataset.scope){
      const value=el.checked?'essential':'all';
      if(el.dataset.scope==='plan'){plan.scope=value;save()}
      else if(el.dataset.scope==='global'){globalScope=value;showGlobal();$('global').querySelector('[data-scope]').focus({preventScroll:true})}
      else {scope=value;showDetail()}
    }
  });
  document.addEventListener('keydown',e=>{
    if(modal.open)return;
    if(e.key==='Escape'){
      if(expanded)closeExpanded();else hideLibrary();
    }
    if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.matches('input,textarea,select')){
      e.preventDefault();if(screen!=='catalogue'||expanded){history.pushState({},'','#catalogue');route()}
      showLibrary();$('query').select();
    }
  });
  window.addEventListener('hashchange',route);
  window.addEventListener('storage',e=>{
    if(e.key==='reader-session'&&!signing)checkReader();
    if(!session.library&&e.key?.startsWith('agreg324-')){
    plan=readPlan(storage,m);nav();if(screen==='parcours')showPlan();
    if(screen==='catalogue'){showHero();showPage()}
  }});
}
async function init(){
  // An old HTML document may still be cached when this domain starts serving the Worker.
  if(!$('shelf')){
    const shelf=document.createElement('section');
    shelf.id='shelf';shelf.className='screen';shelf.hidden=true;
    $('main').append(shelf);
    const stylesheet=document.createElement('link');
    stylesheet.rel='stylesheet';stylesheet.href='./library.css';
    document.head.append(stylesheet);
  }
  const [base,graph,account]=await Promise.all([getJson('./catalogue.json'),getJson('./graph.json'),getJson('/api/account').catch(()=>({signed:false,offline:true}))]);
  if(base.version!==graph.checkpoint||graph.step!==base.version||base.commit!==graph.commit||
     !base.books.length||JSON.stringify(base.dependencies)!==JSON.stringify(graph.dependencies))
    throw Error('Version de catalogue incompatible');
  snapshot={...base,...graph};session=account;
  if(session.library)Object.assign(filterLabels,{saved:'Mes favoris',personal:'Mes créations et modifications'});
  m=model(withLibrary(snapshot,session.library));
  try{storage=window.localStorage}catch{}
  plan=session.library?structuredClone(session.library.plan):readPlan(storage,m);
  bind();$('status').hidden=true;
  updateResults();route();
  if(session.signed&&!session.library&&screen!=='bibliotheque')openAccount();
}

async function getJson(url,options={}){
  const res=await fetch(url,{cache:'no-store',...options});
  let data;
  try{data=await res.json()}catch{throw Error('Réponse indisponible. Actualisez la page.')}
  if(!res.ok)throw Object.assign(Error(data.error||'Erreur '+res.status),{status:res.status});
  return data;
}
function post(url,payload){
  return getJson(url,{method:'POST',headers:{'Content-Type':'application/json','X-Bibliotheque':'1'},body:JSON.stringify(payload)});
}
async function checkReader(){
  try{
    const before=session;
    const current=await getJson('/api/account');
    if(before===session&&!signing&&(current.signed!==session.signed||current.key!==session.key)){
      document.body.hidden=true;
      await requests;location.reload();
    }
  }catch{/* A network failure alone does not establish a change of identity. */}
}
async function authenticate(form,action){
  if(signing||pending)return;
  const submit=form.querySelector(action==='logout'?'.sign-out':'[type=submit]');
  const fields=new FormData(form),payload={action};
  if(action!=='logout'){
    payload.username=fields.get('username').trim();
    payload.password=fields.get('password');
    if(action==='signup'&&payload.password!==fields.get('confirm'))return report(form,'Les deux mots de passe ne correspondent pas.');
    if(action==='signup'&&fields.has('importPlan'))payload.plan=structuredClone(plan);
  }
  const label=submit.textContent;
  signing=true;submit.disabled=true;
  submit.textContent=action==='logout'?'Déconnexion…':action==='signup'?'Création…':'Connexion…';
  form.querySelector('.form-error').hidden=true;
  try{
    const result=await post('/api/auth',payload);
    if(action!=='logout'){
      const current=await getJson('/api/account');
      if(!current.library||current.username!==result.username||current.provider!=='password')
        throw Error((action==='signup'?'Compte créé. ':'')+'Session indisponible. Autorisez les cookies du site puis reconnectez-vous.');
    }
    form.reset();
    try{storage?.setItem('reader-session',String(Date.now()))}catch{}
    if(action==='logout'){
      history.replaceState({},'','#bibliotheque');
      document.body.hidden=true;
    }
    location.reload();
  }catch(err){
    signing=false;submit.disabled=false;submit.textContent=label;
    report(form,err.message||'Connexion impossible. Réessayez.');
  }
}
function writeRequest(payload){
  if(signing)return Promise.reject(Error('Changement de session en cours.'));
  pending++;
  const task=requests.then(async()=>{
    const result=await post('/api/account',{...payload,keyId:session.key,revision:session.revision});
    if(!result.library)throw Error('Enregistrement impossible. Reconnectez-vous.');
    session=result;
    const status=$('plan-status');
    if(status&&pending===1)status.textContent='Votre parcours est synchronisé avec votre compte.';
    return result;
  }).finally(()=>{pending--});
  requests=task.catch(()=>{});
  return task;
}
function openAccount(){
  const lib=session.library;
  showModal(lib?'Mon compte':session.signed?'Créer mon compte':'Connexion ou création de compte',
    accountPanel(session,location.hash||href(selected),plan.targets.length||plan.read.length));
}
function report(form,msg){
  const error=form.querySelector('.form-error');
  if(!error||!form.isConnected)return notify(msg);
  error.hidden=false;error.textContent=msg;
  if(msg.includes('Actualisez')){
    const button=document.createElement('button');button.type='button';button.className='link';
    button.dataset.intent='reload';button.textContent='Actualiser';error.append(' ',button);
  }
  error.scrollIntoView({block:'nearest'});
}
function applyLibrary(){
  Object.assign(filterLabels,{saved:'Mes favoris',personal:'Mes créations et modifications'});
  m=model(withLibrary(snapshot,session.library));
  plan=structuredClone(session.library.plan);
  if(!m.books.has(selected)){
    selected=3007;history.replaceState({},'', '#bibliotheque');
  }
  if(group==='0'&&!session.library.edges.length)group='all';
  if(!m.links.has(graphBook))graphBook=null;
  updateResults(true);
}
async function submitReader(form){
  if(form.dataset.busy)return;
  const {operation:action,key,id}=form.dataset;
  const fields=Object.fromEntries(new FormData(form));
  let payload={action};
  if(action==='book'){
    payload.id=+id||null;payload.fields=fields;
  }else if(action==='edge'){
    if(!fields.prerequisite_id||!fields.book_id)return report(form,'Sélectionnez les deux éditions dans les résultats de recherche.');
    payload={action,previous:key||null,book_id:+fields.book_id,prerequisite_id:+fields.prerequisite_id,
      kind:fields.kind,note:fields.note,reference:fields.reference};
  }else if(action==='register'||action==='profile'){
    payload.name=fields.name;
    if(action==='register'&&fields.importPlan)payload.plan=structuredClone(plan);
  }else if(action==='resetEdge')payload.key=key;
  else if(action==='resetBook')payload.id=+key;
  const submit=form.querySelector('[type=submit]');
  submit.disabled=true;form.dataset.busy='1';
  try{
    const result=await writeRequest(payload);
    if(modal.open)modal.close();
    applyLibrary();
    if(action==='book'){
      reset(true);
      selectBook(result.bookId);
      tab='notice';showDetail();
    }else if(action==='edge'){
      if(screen==='bibliotheque'){shelfFilter='edges';showShelf()}
      else if(screen==='graphe'){globalScope='all';chooseGroup('0')}
      else if(tab==='post'&&selected===payload.prerequisite_id){scope='all';showDetail()}
      else {selectBook(payload.book_id);scope='all';tab='pre';showDetail()}
    }else if(action==='resetEdge'||action==='resetBook'){
      if(screen==='catalogue'&&m.books.has(selected)&&location.hash!=='#bibliotheque'){showHero();showDetail()}
      else route();
    }else route();
    notify(({register:'Compte créé',profile:'Profil enregistré',book:'Ouvrage enregistré',edge:'Lien enregistré',resetEdge:'Lien personnel retiré',resetBook:'Version personnelle retirée'})[action]);
  }catch(err){report(form,err.message||'La modification n’a pas pu être enregistrée.')}
  finally{delete form.dataset.busy;submit.disabled=false}
}
async function handleIntent(button){
  const {intent,key,id}=button.dataset;
  const bookId=Number(id)||selected,b=m.books.get(bookId);
  if(intent==='reload'){location.reload();return}
  if(intent==='logout')return authenticate(button.closest('form'),'logout');
  if(intent==='verify'){
    const out=$('release-check');out.textContent='Vérification en cours…';button.disabled=true;
    try{
      const data=await getJson('/api/publication');
      out.textContent=data.head===snapshot.commit&&data.checkpoint===snapshot.checkpoint?
        'À jour sur main. Catalogue '+snapshot.version+', graphe '+snapshot.step+'.':
        'Révision GitHub '+data.head.slice(0,8)+' · Dernier checkpoint '+(data.checkpoint||'inconnu')+'. Version déployée '+snapshot.version+'. '+(data.updateAvailable?'Une mise à jour est disponible.':'Le site est à jour.');
    }catch{out.textContent='GitHub est indisponible. Vous pouvez consulter les liens de vérification ci-dessus.'}
    finally{button.disabled=false}
    return;
  }
  if(intent==='account'||!session.library){openAccount();return}
  const link=key?m.edges.find(e=>pair(e)===key):null;
  if(intent==='favorite'){
    const saved=!session.library.saved.includes(bookId);
    button.disabled=true;
    try{
      await writeRequest({action:'save',id:bookId,saved});
      if(filters.saved)updateResults(true);
      if(screen==='bibliotheque')showShelf();
      if(screen==='catalogue')showHero();
      notify(saved?'Ouvrage enregistré dans vos favoris':'Ouvrage retiré des favoris',saved?'<a href="#bibliotheque">Mes livres</a>':'');
    }catch(err){notify(err.message)}finally{button.disabled=false}
  }else if(intent==='original'&&b.original){
    showModal('Notice d’origine',notice(m,b.original),'reader-modal original');
  }else if(intent==='edit'||intent==='new'){
    showModal(intent==='new'?'Ajouter un ouvrage':'Modifier ma notice',bookForm(m,intent==='new'?null:b),'reader-modal');
  }else if(intent==='edge'||intent==='link'){
    const before=screen==='catalogue'&&tab==='post'?bookId:null;
    const after=!before&&(screen==='catalogue'||id)?bookId:null;
    showModal(link?'Modifier le lien':'Créer un lien de lecture',edgeForm(m,link,before,after),'reader-modal');
    paint(modal);
  }else if(intent==='resetEdge'||intent==='resetBook'){
    const edge=intent==='resetEdge';
    showModal('Confirmer la modification',confirmPanel(intent,edge?key:id,!!(edge?link:b)?.original));
  }
}
init().catch(err=>{
  $('status').hidden=false;$('status').textContent='Impossible de charger le catalogue. '+err.message;
  console.error(err);
});
