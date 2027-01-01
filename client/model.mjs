// An edition is always identified by book_id. Search indexes never change a record.
export const norm = s => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLocaleLowerCase('fr').replaceAll('œ','oe').replaceAll('æ','ae')
  .replace(/[’'“”",.:;()«»–—/\\\-]+/g,' ').replace(/\s+/g,' ').trim();
export const title = b => [b.title, b.volume].filter(Boolean).join(' — ');
export const mainTitle = b => b.title.split(/ : | — /)[0];
export const secondary = b => [b.title.slice(mainTitle(b).length).replace(/^ [:—] /,''), b.subtitle, b.volume].filter(Boolean).join(' · ');
export const edition = b => [b.publisher, b.publication_year, b.edition_label].filter(Boolean).join(' · ');
export const nameCase = s => (s || '').replace(/\p{Lu}[\p{Lu}\p{M}]{1,}/gu, w =>
  w.length === 2 && /^(CN|II|IV|VI|IX|XI|IR|EN|DE|ET|CP)$/.test(w) ? w : w[0] + w.slice(1).toLocaleLowerCase('fr'));
export const credit = b => b.authors ? nameCase(b.authors).split('; ').join(', ') : 'Auteur non renseigné';
export const step = e => e.personal?0:Number(e.note?.match(/^\[(\d{3,})\b/)?.[1]);
export const pair=e=>e.prerequisite_id+'-'+e.book_id;
export function withLibrary(data,library){
  if(!library)return data;
  const books=new Map(data.books.map(b=>[b.book_id,b]));
  const edges=new Map(data.dependencies.map(e=>[pair(e),e]));
  for(const book of library.books)books.set(book.book_id,{...book,personal:true,original:books.get(book.book_id)||null});
  for(const edge of library.edges)edges.set(pair(edge),{...edge,personal:true,original:edges.get(pair(edge))||null});
  return {...data,books:[...books.values()],dependencies:[...edges.values()]};
}
export const guides = {
  321: ['Analyse et topologie', '321_analysis_topology.md'],
  322: ['Algèbre et théorie des nombres', '322_algebra.md'],
  323: ['Combinatoire, probabilités et statistiques', '323_probability.md'],
  324: ['Analyse numérique et optimisation', '324_numerical_optimization.md'],
  325: ['Équations différentielles', '325_differential_equations.md'],
  327: ['Parcours en algèbre linéaire, EDO et EDP', '327_study_paths.md'],
  330: ['De Zill aux caractéristiques et à la corde vibrante', '330_study_paths.md'],
  332: ['De l’algèbre linéaire aux géométries affine, projective et différentielle', '332_study_paths.md'],
  333: ['Logique, combinatoire et algorithmique', '333_study_paths.md'],
  334: ['De l’arithmétique aux corps, à la théorie de Galois et à la cryptographie', '334_study_paths.md'],
  335: ['Des séries aux fonctions holomorphes, à Fourier et aux applications', '335_study_paths.md'],
  336: ['Des probabilités aux statistiques, aux chaînes de Markov et au calcul stochastique', '336_study_paths.md'],
  337: ['De la mesure aux espaces fonctionnels, aux opérateurs et aux distributions', '337_study_paths.md'],
  338: ['Des formes différentielles à la topologie algébrique et aux surfaces de Riemann', '338_study_paths.md']
};
// Broad filters match terms explicitly present in subject, in French or English.
export const facets = [
  ['generalistes','Mathématiques générales',/\b(mathematiques generales|general mathematics)\b/,'ouvrages généralistes'],
  ['analyse','Analyse',/\b(analyse|analysis)\b/],
  ['edo','Équations différentielles ordinaires (EDO)',
    /\b(edos?|odes?|equations? differentielles? ordinaires?|ordinary differential equations?)\b/,
    'ordinary differential equations ODE'],
  ['edp','Équations aux dérivées partielles (EDP)',
    /\b(edps?|pdes?|equations? aux derivees partielles|partial differential equations?)\b/,
    'partial differential equations PDE'],
  ['algebre','Algèbre',/\b(algebre|algebra|group theory|theorie des groupes|galois theory|lie groups)\b/],
  ['geometrie','Géométrie',/\b(geometrie|geometry)\b/],
  ['topologie','Topologie',/\b(topologie|topology)\b/],
  ['probabilites','Probabilités',/\b(probabilites?|probability)\b/],
  ['statistiques','Statistiques',/\b(statistiques?|statistics)\b/],
  ['nombres','Théorie des nombres',/\b(theorie (algorithmique )?des nombres|number theory)\b/],
  ['numerique','Analyse numérique',/\b(analyse numerique|numerical analysis)\b/],
  ['optimisation','Optimisation',/\b(optimi[sz]ation)\b/],
  ['info','Informatique',/\b(informatique|computer science)\b/],
  ['integration','Mesure et intégration',/\b(integration|measure theory|mesure|integral calculus)\b/],
  ['combinatoire','Combinatoire',/\b(combinatoire|combinatorics)\b/]
];
const facetTerms=([,label,,aliases=''])=>norm(label+' '+aliases);
// Only these short queries need word boundaries (codes, méthodes, modèles…).
function termMatcher(term){
  const acronym=term.match(/^(edo|edp|ode|pde)s?$/);
  if(!acronym)return value=>value.includes(term);
  const word=new RegExp('\\b'+acronym[1]+'s?\\b');
  return value=>word.test(value);
}
export function domainOptions(subjects,query){
  const q=norm(query),matches=termMatcher(q);
  const broad=[['','Tous les domaines'],...facets,['none','Non renseigné']]
    .filter(f=>matches(facetTerms(f)) || (f[3] && f[2].test(q)));
  const exact=[...subjects].filter(([name])=>matches(norm(name))).sort((a,b)=>a[0].localeCompare(b[0],'fr'));
  return {broad,exact};
}
const firstBooks = [3007,1629,1487,1349,1695,2993,453,756,526,1693,3097,2220,2231,1105,1030,1078,1096,529,2037,2412,1064,3089];
export function model(data) {
  const books=new Map(data.books.map(b=>[b.book_id,b]));
  const edges=data.dependencies, out=new Map(), incoming=new Map(), sources=new Map();
  function append(map,id,item) {
    if(!map.has(id))map.set(id,[]);
    map.get(id).push(item);
  }
  for(const e of edges) {
    if(!books.has(e.book_id)||!books.has(e.prerequisite_id))throw Error('Référence absente');
    append(out,e.book_id,e);
    append(incoming,e.prerequisite_id,e);
  }
  for(const s of data.sources)append(sources,s.book_id,s);
  const links=new Set([...out.keys(),...incoming.keys()]);
  const compare=new Intl.Collator('fr',{numeric:true,sensitivity:'base'}).compare;
  const byTitle=(a,b)=>compare(title(a),title(b))||a.book_id-b.book_id;
  const sorted=[...books.values()].sort(byTitle);
  const featured=firstBooks.filter(id=>links.has(id));
  const preferred=[...featured.map(id=>books.get(id)),...sorted.filter(b=>!featured.includes(b.book_id))];
  const index=new Map(),subjects=new Map(),domains=new Map(facets.map(([k])=>[k,new Set()]));
  domains.set('none', new Set());
  for(const b of sorted){
    const id=b.book_id, raw=norm(b.subject);
    if(!b.subject)domains.get('none').add(id);
    else subjects.set(b.subject,(subjects.get(b.subject)||0)+1);
    const matched=facets.filter(([, ,expr])=>expr.test(raw));
    for(const [key] of matched)domains.get(key).add(id);
    const entry={
      title:norm([b.title,b.volume,b.subtitle].filter(Boolean).join(' ')),
      author:norm(b.authors),subject:[raw,...matched.map(facetTerms)].join(' '),
      isbn:norm(b.isbn).replaceAll(' ','')
    };
    entry.all=[entry.title, entry.author,entry.subject,entry.isbn].join(' ');
    index.set(id,entry);
  }
  const graph=(id,reverse=false,scope='all')=>((reverse?incoming:out).get(id)||[])
    .filter(e=>scope==='all'||e.kind==='ESSENTIAL');
  const direct=(id,scope='all')=>graph(id,false,scope);
  function traverse(id,scope='all',reverse=false){
    const key=reverse?'book_id':'prerequisite_id';
    const levels=new Map([[id,0]]), nodes=new Set(), path=new Set(), used=new Set();
    function visit(i,depth) {
      if(path.has(i))throw Error('Cycle détecté');
      path.add(i);
      for(const edge of graph(i,reverse,scope)){
        const next=edge[key];used.add(edge);nodes.add(next);
        if((levels.get(next)??-1)<depth+1){
          levels.set(next,depth+1);
          visit(next,depth+1);
        }
      }
      path.delete(i);
    }
    visit(id,0);
    const adjacent=graph(id,reverse,scope), immediate=new Set(adjacent.map(e=>e[key]));
    return {nodes,edges:[...used],levels,immediate,adjacent,
      indirect:[...nodes].filter(k=>!immediate.has(k)),key,reverse,root:id};
  }
  const closure=(id,scope='all')=>traverse(id,scope).nodes;
  const levels=(id,scope='all')=>traverse(id,scope).levels;
  function order(targets,scope='all'){
    const seen=new Set(), active=new Set(), result=[];
    function visit(i){
      if(active.has(i))throw Error('Cycle détecté');
      if(seen.has(i))return;
      active.add(i);
      for(const edge of direct(i,scope))visit(edge.prerequisite_id);
      active.delete(i);seen.add(i);result.push(i);
    }
    for(const i of targets)if(books.has(i))visit(i);
    return result;
  }
  function search(q='',domain='',linked=false,field='all',sort='title',options={}){
    const text=norm(q),words=text.split(' ').filter(Boolean).map(termMatcher);
    const idOnly=q.trim().match(/^#(\d+)$/);
    const identifier=/^[\d Xx-]+$/.test(q.trim())?text.replaceAll(' ',''):'';
    const source=sort==='featured'?preferred:sorted;
    const matches=source.filter(b=>{
      const id=b.book_id,idx=index.get(id);
      if(options.saved&&!options.saved.has(id))return false;
      if(options.personal&&!b.personal)return false;
      if(domain==='__none__' ? b.subject : domain && b.subject!==domain)return false;
      if(options.facet && !domains.get(options.facet)?.has(id))return false;
      if(linked && !links.has(id))return false;
      if(options.needs && !out.has(id))return false;
      if(options.essential && !direct(id,'essential').length)return false;
      if(options.year && b.publication_year==null)return false;
      if(idOnly)return id===Number(idOnly[1]);
      if(identifier && (field==='all'||field==='isbn') && (idx.isbn===identifier||String(id)===identifier))return true;
      return words.every(matches=>matches(idx[field]));
    });
    if(sort==='recent')matches.sort((a,b)=>(b.publication_year||0)-(a.publication_year||0));
    if(sort==='author')matches.sort((a,b)=>compare(a.authors||'\uffff',b.authors||'\uffff'));
    if(sort==='prereqs')matches.sort((a,b)=>closure(b.book_id).size-closure(a.book_id).size);
    if(sort==='featured' && text) {
      function rank(b) {
        const idx=index.get(b.book_id);
        if(idx.title===text||idx.author===text||idx.isbn===identifier&&identifier)return 0;
        if(idx.title.startsWith(text)||idx.author.startsWith(text))return 1;
        return idx.title.includes(text)||idx.author.includes(text)?2:3;
      }
      matches.sort((a,b)=>rank(a)-rank(b));
    }
    return matches;
  }
  // Distinguish similar result rows without merging, reassigning or normalizing records.
  const rows=new Map();
  for(const b of sorted){
    const key=[mainTitle(b),b.volume,b.authors,b.publisher,b.publication_year].map(norm).join('|');
    append(rows,key,b.book_id);
  }
  const ambiguous=new Set([...rows.values()].filter(ids=>ids.length>1).flat());
  return {version:data.version,step:data.step,commit:data.commit,sha256:data.sha256,books,edges,out,incoming,sources,links,sorted,direct,closure,order,levels,search,traverse,subjects,domains,ambiguous};
}
export function readPlan(storage,m) {
  function read(k){try{return storage?.getItem('agreg324-'+k)}catch{return null}}
  function ids(k){
    try{
      const data=JSON.parse(read(k));
      return Array.isArray(data)?[...new Set(data.filter(id=>m.books.has(id)))]:[];
    }catch{return []}
  }
  return {targets:ids('targets'),read:ids('read'),scope:read('scope')==='essential'?'essential':'all'};
}
export function storePlan(storage,plan){
  try{
    storage.setItem('agreg324-targets',JSON.stringify(plan.targets));
    storage.setItem('agreg324-read',JSON.stringify(plan.read));
    storage.setItem('agreg324-scope',plan.scope);
    return true;
  }catch{return false}
}
export function exportPath(plan,m,url){
  const chain=m.order(plan.targets,plan.scope);
  const ids=new Set(chain);
  return ['Bibliothèque d’agrégation — Catalogue '+m.version+' · Graphe '+m.step,
    plan.scope==='all'?'Prérequis essentiels et recommandations':'Prérequis essentiels uniquement','',
    ...chain.map((id,i)=>{
      const b=m.books.get(id);
      const notes=m.direct(id,plan.scope).filter(e=>ids.has(e.prerequisite_id))
        .map(e=>'    '+(e.personal?'Lien personnel · ':'')+(e.kind==='ESSENTIAL'?'Essentiel':'Recommandé')+' · #'+e.prerequisite_id+' — '+(e.note||'')+(e.reference?' · '+e.reference:''));
      return [`${i+1}. [${plan.read.includes(id)?'x':' '}] ${title(b)}${plan.targets.includes(id)?' (objectif)':''}`,
        '    '+[b.subtitle,b.authors,edition(b),b.isbn&&'ISBN '+b.isbn].filter(Boolean).join(' · '),
        '    '+(b.personal?'Notice personnelle · ':'')+url+'#livre/'+id,...notes].join('\n');
    })].join('\n\n');
}
