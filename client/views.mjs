import {credit,mainTitle,secondary,title,edition,step,guides,nameCase} from './model.mjs';
import {esc,fmt,plural,repo,blobRoot,icon,iconBtn,external,jacket,lineName} from './ui.mjs';
import {graphShell} from './graph.mjs';
import {domains} from './network.mjs';

export const bookLink=(m,id,full=false)=>`<button data-book="${id}" class="link">${esc(full?title(m.books.get(id)):mainTitle(m.books.get(id)))}</button>`;
const brief=(b)=>[b.authors?credit(b):'',b.publication_year].filter(Boolean).join(' · ');
const personal='<span class="mine-label">Personnel</span>';
const tag=e=>(e.kind==='ESSENTIAL'?'<span class="essential tag">Essentiel</span>':'<span class="recommended tag">Recommandé</span>')+(e.personal?personal:'');
const reasonText=e=>e.personal?e.note:e.note?.replace(/^\[[^\]]+\]\s*/,'');
const addLink=`<button class="link add-link" data-intent="link">${icon('plus',17)}Ajouter un lien</button>`;
const legend=scope=>`<div class="legend"><span class="essential"><i></i>Essentiel</span>${scope==='all'?'<span class="recommended"><i></i>Recommandé</span>':''}</div>`;
const actions=(mode,full,allDomains=false)=>`<div class="graph-actions">
  <div class="toggle" role="group" aria-label="Mode d’affichage">
    ${allDomains?`<button data-mode="domains" aria-pressed="${mode==='domains'}" title="Par domaine" aria-label="Par domaine">${icon('layers',17)}<span>Par domaine</span></button>`:''}
    <button data-mode="graph" aria-pressed="${mode==='graph'}" title="${allDomains?'Réseau complet':'Graphe'}" aria-label="${allDomains?'Réseau complet':'Graphe'}">${icon('network',17)}<span>${allDomains?'Réseau complet':'Graphe'}</span></button>
    <button data-mode="list" aria-pressed="${mode==='list'}" title="Liste" aria-label="Liste">${icon('list',17)}<span>Liste</span></button>
  </div>
  ${mode!=='list'?iconBtn(full?'close-expanded':'expand',full?'close':'expand',full?'Quitter le plein écran':'Agrandir la vue', '',18):''}
</div>`;
const scopeSwitch=(scope,type)=>`<label class="switch" title="Suivre uniquement les liens essentiels"><input type="checkbox" data-scope="${type}" ${scope==='essential'?'checked':''}><i></i>Essentiels uniquement</label>`;
export const row=(b,id,plan,ambiguous=false)=>`<div role="listitem" class="result ${id===b.book_id?'chosen':''}" data-row="${b.book_id}">
  <button class="open-row" data-book="${b.book_id}" ${id===b.book_id?'aria-current="true"':''} title="${esc(title(b))}">
    ${jacket(b)}
    <span class="row-text"><strong>${esc(mainTitle(b))}${b.volume?' · '+esc(b.volume):''}</strong>
      <span>${esc(credit(b))}</span><small>${b.personal?'<b>Perso · </b>':''}${esc([ambiguous?'nº '+b.book_id:null,b.publisher,b.publication_year].filter(Boolean).join(' · ')||b.edition_label||'Notice nº '+b.book_id)}</small>
    </span>
  </button>
  <button class="save-book" data-save="${b.book_id}" aria-pressed="${plan.targets.includes(b.book_id)}" title="${plan.targets.includes(b.book_id)?'Retirer des objectifs':'Ajouter au parcours'}" aria-label="${plan.targets.includes(b.book_id)?'Retirer des objectifs':'Ajouter au parcours'} · ${esc(title(b))}">${icon('bookmark',19)}</button>
</div>`;
export function hero(b,added,back,saved=false){
  const sub=secondary(b);
  return `<canvas class="wave" aria-hidden="true"></canvas>
    ${back?`<div class="back-line"><button class="link" data-action="back">${icon('left',16)}${esc(back)}</button></div>`:''}
    <div class="lead">
      ${jacket(b,'large')}
      <div class="lead-text">
        ${b.personal?`<div class="edited">${icon('lock',14)}${b.original?'Ma version':'Ouvrage personnel'}${b.original?' · <button class="link" data-intent="original">Voir l’original</button>':''}</div>`:''}
        <h1 class="${mainTitle(b).length>54?'long':''}">${esc(mainTitle(b))}</h1>
        ${sub?`<p class="subtitle">${esc(sub)}</p>`:''}
        <div class="byline">${b.authors?b.authors.split('; ').map(a=>`<button data-author="${esc(a)}" title="Chercher cet auteur">${esc(nameCase(a))}</button>`).join('<span>, </span>'):'Auteur non renseigné'}</div>
        <div class="edition-line"><span class="imprint">${esc(edition(b)||'Édition non renseignée')}</span>
          <button data-action="imt" class="link imt-trigger">${icon('building',17)}Disponibilité IMT</button></div>
      </div>
      <div class="cta">
        <button data-save="${b.book_id}" class="primary ${added?'added':''}" aria-pressed="${added}">${icon(added?'check':'plus',19)}${added?'Ajouté au parcours':'Ajouter au parcours'}</button>
        <button class="icon-button like" data-intent="favorite" aria-pressed="${saved}" title="${saved?'Retirer des favoris':'Enregistrer dans mes favoris'}" aria-label="${saved?'Retirer des favoris':'Enregistrer dans mes favoris'}">${icon('heart',20)}</button>
        <button class="icon-button" data-intent="edit" title="Modifier ma version de la notice" aria-label="Modifier ma version de la notice">${icon('pen',19)}</button>
        ${!b.personal?iconBtn('share','link','Copier le lien de la notice','',19):''}
      </div>
    </div>`;
}
export function tabs(m,id,tab,scope){
  const options=[['pre','Prérequis',m.closure(id,scope).size],['post','Ouvrages suivants',m.traverse(id,scope,true).nodes.size],['notice','Notice et sources',null]];
  return options.map(([key,label,n])=>`<button type="button" class="tab" data-tab="${key}" aria-pressed="${key===tab}"><b>${label}</b>${n!==null?`<span>${n}</span>`:''}</button>`).join('');
}
export function notice(m,b){
  const sources=m.sources.get(b.book_id)||[];
  const fields=[['Titre',b.title],['Sous-titre',b.subtitle],['Auteurs',b.authors],['Éditeur',b.publisher],['Édition',b.edition_label],['Volume',b.volume],['Année',b.publication_year],['ISBN',b.isbn],['Domaine',b.subject],['Langue',b.language],['Identifiant',b.book_id],['Notes',b.notes]];
  return `<div class="notice-layout"><section><h2>Notice bibliographique</h2>
    <dl>${fields.filter(([k,v])=>v||!['Sous-titre','Notes','Volume','Langue'].includes(k)).map(([k,v])=>`<div><dt>${k}</dt><dd>${v?esc(v):'<span class="muted">Non renseigné</span>'}</dd></div>`).join('')}</dl>
    ${b.personal?'':`<button data-action="version" class="link">${icon('database',16)}Catalogue ${m.version} · Graphe ${m.step}</button>`}
    <div class="record-tools"><button class="outline" data-intent="edit">${icon('pen')}Modifier ma version</button>${addLink}</div>
  </section>
  <section><h2>Sources <span class="badge">${sources.length+Number(!!b.reference)}</span></h2>
    ${b.reference?`<p class="reference">Référence personnelle · ${esc(b.reference)}</p>`:''}
    ${b.original?'<p class="muted">Les références du catalogue concernent la notice d’origine.</p>':''}
    ${sources.length?sources.map(s=>{
      const repaired=['animathor.fr__','megamathsblog.blogspot.com__','perso.ens-rennes.fr__','sites.google.com__site__','sites.google.com__view__','www.agregorio.net__'].some(prefix=>s.source_filename.startsWith(prefix));
      const key=encodeURIComponent(s.source_filename);
      const directory=['ouvrages-candidats-325.csv','editions-329.csv'].includes(s.source_filename)?'review':'csv';
      return `<div class="citation">${external(blobRoot(m)+'data/'+directory+'/'+key,s.source_filename.split('__')[0])}
        <p>${esc(s.source_filename)}</p><span>Ligne source ${esc(s.row??'inconnue')}</span>
        ${repaired?' · '+external(blobRoot(m)+'data/csv_repaired/'+key,'CSV réparé'):''}</div>`;
    }).join(''):b.reference?'':'<p class="muted">Aucune source associée à cette notice.</p>'}
  </section></div>`;
}
function guideLink(m,edge,label){
  const guide=guides[step(edge)];
  return guide?external(blobRoot(m)+'docs/'+guide[1],label??guide[0]):'';
}
export function edgeInfo(m,e){
  const first=m.books.get(e.prerequisite_id),second=m.books.get(e.book_id);
  const source=e.personal?esc(e.reference||'Lien enregistré dans votre bibliothèque privée.'):
    [esc(e.note?.match(/^\[([^\]]+)\]/)?.[1]),guideLink(m,e)].filter(Boolean).join(' · ');
  return `<div class="edge-detail">${tag(e)}<p>${esc(reasonText(e)||'Aucune justification renseignée.')}</p>
    ${[first,second].map((b,i)=>`<div class="mini-record">${jacket(b)}<div>
      <small>${i?'Ouvrage suivant':'À lire en premier'}</small>
      ${bookLink(m,b.book_id,true)}<p>${esc(credit(b))}</p><small>${esc(edition(b))}</small></div></div>`).join('')}
    ${source?`<p${e.personal?'':' class="muted"'}>${source}</p>`:''}
    ${e.original?`<details><summary>Lien d’origine</summary>${tag(e.original)}<p>${esc(e.original.note)}</p>${guideLink(m,e.original,'Justification du catalogue')}</details>`:''}
    <button data-intent="edge" data-key="${e.prerequisite_id}-${e.book_id}" class="outline">${icon('pen')}${e.personal?'Modifier ce lien':'Personnaliser ce lien'}</button>
    </div>`;
}
const relationRow=(m,e,reverse,includeBoth=false)=>{
  const far=reverse?e.book_id:e.prerequisite_id,near=reverse?e.prerequisite_id:e.book_id;
  const book=m.books.get(far),kind=e.kind==='ESSENTIAL'?'Essentiel':'Recommandé';
  return `<div class="relation"><button class="relation-cover" data-book="${far}" aria-label="Ouvrir ${esc(title(book))}">${jacket(book)}</button>
    <div class="relation-text"><div class="relation-title">${bookLink(m,far,true)}${tag(e)}</div>
      <small>${esc([credit(book),edition(book)].filter(Boolean).join(' · '))}</small>
      ${includeBoth?`<div class="via">${reverse?'Après':'Avant'} ${bookLink(m,near)}</div>`:''}
      <p>${esc(reasonText(e)||'')}</p>
      <button data-edge="${e.prerequisite_id}-${e.book_id}" class="link" aria-label="${kind} · Détails du lien vers ${esc(title(book))}">Justification et source ${icon('right',14)}</button>
    </div></div>`;
};
function localList(m,g){
  const d=g.adjacent, others=g.edges.filter(e=>!d.includes(e));
  return `<div class="relation-list">
    <h3>Liens directs (${d.length})</h3>${d.map(e=>relationRow(m,e,g.reverse)).join('')}
    ${others.length?`<h3>Liens intermédiaires (${others.length})</h3>${others.map(e=>relationRow(m,e,g.reverse,true)).join('')}`:''}
  </div>`;
}
export function focusView(m,g,mode,scope,expanded){
  const reverse=g.reverse,hasOthers=reverse?m.out.has(g.root):m.incoming.has(g.root);
  const original=reverse?m.incoming.has(g.root):m.out.has(g.root);
  const subject=reverse?'Ouvrages suivants':'Prérequis';
  if(!g.nodes.size){
    const text=original?'Ce filtre ne conserve aucun lien pour cette édition.':reverse?'Aucun ouvrage suivant documenté':'Aucun prérequis documenté';
    return `<div class="empty-block">${icon('network',30)}<h2>${text}</h2>
    <p>${original?'Les recommandations sont actuellement masquées.':`Le catalogue précise les liens de ${plural(m.links.size,'ouvrage')}. Une notice sans lien peut tout de même nécessiter des connaissances préalables.`}</p>
    <div class="button-row">${original?'<button data-action="show-all" class="outline">Inclure les recommandations</button>':hasOthers?`<button data-tab="${reverse?'pre':'post'}" class="outline">Voir les ${reverse?'prérequis':'ouvrages suivants'}</button>`:''}
    <button class="outline" data-action="linked">Voir les ouvrages liés</button>${addLink}</div></div>`;
  }
  return `<div class="graph-box ${expanded?'expanded':''} ${mode==='list'?'list-mode':''}">
    <div class="graph-tools">${mode==='graph'?legend(scope):`<div class="list-summary">${g.immediate.size} direct${g.immediate.size>1?'s':''} · ${g.indirect.length} indirect${g.indirect.length>1?'s':''}</div>`}
    ${actions(mode,expanded)}</div>
    ${mode==='graph'?`<div class="graph-area" id="local-map">${graphShell(subject+' · '+title(m.books.get(g.root)))}</div>`:localList(m,g)}
    <div class="graph-bottom">${addLink}${scopeSwitch(scope,'detail')}</div>
  </div>${mode==='graph'&&!expanded?`<section class="below"><h2>Liens de lecture</h2>${localList(m,g)}</section>`:''}`;
}
export function globalView(m,g,group,scope,mode,expanded){
  const overview=group==='all'&&g.focus==null;
  const grouped=mode==='domains'&&overview;
  const display=mode==='domains'&&!grouped?'graph':mode;
  const groups=domains(m.edges);
  const book=m.books.get(g.focus);
  const selector=`<div class="graph-filters">
    ${book?`<button class="outline clear-focus" data-action="clear-focus" aria-label="Retirer le filtre sur ${esc(title(book))}" title="Retirer le filtre sur ${esc(title(book))}"><span>${esc(mainTitle(book))}</span>${icon('close',17)}</button>`:
      `<button class="outline find-book" data-action="graph-search" title="Isoler un ouvrage et ses liens directs" aria-label="Chercher un ouvrage dans le graphe" ${g.nodes.size?'':'disabled'}>${icon('search',17)}<span>Chercher un ouvrage</span></button>`}
    <div class="plain-select">${icon('layers',17)}<select id="group" aria-label="Groupe de dépendances">
      <option value="all">Tous les domaines</option>${groups.map(({key,label})=>`<option value="${key}" ${String(group)===key?'selected':''}>${esc(label)}</option>`).join('')}</select>${icon('down',16)}</div>
  </div>`;
  return `<div class="screen-head"><div><h1>Graphe global</h1>
    <p>${plural(g.nodes.size,'ouvrage')} · ${plural(g.edges.length,'lien')} · ${plural(g.edges.filter(e=>e.kind==='ESSENTIAL').length,'lien essentiel','liens essentiels')}</p></div>
    ${expanded?'':selector}</div>
    <div class="graph-box ${expanded?'expanded':''} ${mode==='list'?'list-mode':''}">
      <div class="graph-tools">${legend(scope)}${expanded?selector:''}${actions(display,expanded,overview)}</div>
      ${!g.edges.length?'<div class="no-edges"><h2>Aucun lien pour ces filtres</h2><p>Changez de groupe ou affichez également les recommandations.</p></div>':mode!=='list'?`<div class="graph-area ${grouped?'by-domain':''}" id="all-map">${graphShell(grouped?'Graphes par domaine':'Graphe global du catalogue')}</div>`:
        `<div class="relation-list">${domains(g.edges).map(({label,edges})=>
          `<h3>${esc(label)}</h3>${edges.map(e=>relationRow(m,e,false,true)).join('')}`).join('')}</div>`}
      <div class="graph-bottom">${addLink}${scopeSwitch(scope,'global')}</div>
    </div>
    <p class="map-tip">${icon('info',16)}${book?'Liens directs de l’ouvrage sélectionné. ':''}Les flèches vont du prérequis à l’ouvrage suivant. Sélectionnez une flèche pour lire sa justification.${grouped?' Un ouvrage peut figurer dans plusieurs domaines.':''}</p>`;
}
export function planView(m,plan,selected,online=false,pending=false){
  const targets=plan.targets,sorted=m.order(targets,plan.scope),n=sorted.length;
  const checked=sorted.filter(id=>plan.read.includes(id)).length;
  const required=new Set(m.order(targets,'essential'));
  const ready=id=>m.direct(id,plan.scope).every(e=>plan.read.includes(e.prerequisite_id));
  const next=sorted.find(id=>ready(id)&&!plan.read.includes(id));
  if(!n)return `<div class="screen-head"><h1>Mon parcours</h1></div>
    <section class="empty-block path-empty">${jacket(m.books.get(selected),'mini')}
    <h2>Quel ouvrage souhaitez-vous lire ?</h2>
    <p>Ajoutez un objectif pour obtenir ses prérequis dans l’ordre de lecture. Les ouvrages communs ne figurent qu’une fois.</p>
    <div class="button-row"><button data-save="${selected}" class="primary">${icon('plus')}Ajouter « ${esc(mainTitle(m.books.get(selected)))} »</button>
    <a class="outline" href="#catalogue">Parcourir le catalogue</a></div></section>`;
  return `<div class="screen-head"><div><h1>Mon parcours</h1><p>${plural(targets.length,'objectif')} · ${plural(n,'ouvrage')} dans l’ordre de lecture</p></div>
    <div class="button-row"><button class="outline" data-action="download">${icon('download')}Exporter en texte</button>
    <a class="primary" href="#catalogue">${icon('plus')}Ajouter un objectif</a></div></div>
    <div class="plan-grid">
      <aside class="plan-settings"><h2>Mes objectifs</h2>
        ${targets.map((id,i)=>`<div class="objective"><div>${bookLink(m,id)} <small>${esc(lineName(m.books.get(id)))} · nº ${id}</small></div>
        <div class="goal-controls">${targets.length>1?iconBtn('earlier','up','Objectif précédent','data-id="'+id+'" '+(i===0?'disabled':''),16)+iconBtn('later','down','Objectif suivant','data-id="'+id+'" '+(i===targets.length-1?'disabled':''),16):''}
        ${iconBtn('remove','close','Retirer cet objectif','data-id="'+id+'"',17)}</div></div>`).join('')}
        ${scopeSwitch(plan.scope,'plan')}
        <p class="muted">Le parcours place chaque prérequis retenu avant les ouvrages qui en dépendent. L’ordre de vos objectifs départage les parcours indépendants.</p>
        <p class="muted" id="plan-status" role="status">${online?(pending?'Enregistrement en cours…':'Votre parcours est synchronisé avec votre compte.'):'Vos objectifs et votre progression sont enregistrés dans ce navigateur.'}</p>
        <button data-action="clear-plan" class="link danger">${icon('trash',15)}Vider le parcours</button>
      </aside>
      <section class="steps"><div class="progress-label"><h2>Ordre de lecture</h2><span>${checked} sur ${n} lus</span></div>
      <progress value="${checked}" max="${n}"></progress>
      <ol>${sorted.map((id,i)=>{
        const b=m.books.get(id),read=plan.read.includes(id);
        const reason=targets.includes(id)?'Objectif':required.has(id)?'Prérequis essentiel':'Parcours recommandé';
        return `<li class="reading-step ${read?'done':''}"><span class="position">${i+1}</span>
          <button data-book="${id}" class="relation-cover" aria-label="Ouvrir ${esc(title(b))}">${jacket(b)}</button>
          <div class="step-copy"><div>${bookLink(m,id,true)}</div><p>${esc(brief(b))} · nº ${id}</p>
          <small>${reason}${b.personal?' · Notice personnelle':''}${next===id?' · À lire ensuite':''}</small></div>
          <button class="mark-read" data-read="${id}" aria-pressed="${read}" aria-label="${read?'Marquer comme non lu':'Marquer comme lu'} · ${esc(title(b))}">${icon(read?'done':'circle',21)}<span>${read?'Lu':'Marquer lu'}</span></button></li>`;
      }).join('')}</ol></section>
    </div>`;
}
export const about=data=>`<p>Le manifeste de <code>main</code> indique la révision source de l’archive PostgreSQL ${data.version} et de son graphe. Les chiffres ci-dessous excluent vos modifications personnelles.</p>
  <dl><div><dt>Ouvrages</dt><dd>${fmt(data.books.length)} notices distinctes</dd></div>
  <div><dt>Sources</dt><dd>${fmt(data.sources.length)} citations</dd></div>
  <div><dt>Graphe ${data.step}</dt><dd>${data.dependencies.length} liens directs, dont ${data.dependencies.filter(e=>e.kind==='ESSENTIAL').length} essentiels et ${data.dependencies.filter(e=>e.kind==='RECOMMENDED').length} recommandés. ${data.pairs} couples accessibles, profondeur maximale de ${data.depth}.</dd></div>
  <div><dt>Révision</dt><dd>${external(repo+'/commit/'+data.commit,data.commit.slice(0,12))}</dd></div>
  <div><dt>SHA-256</dt><dd><code>${esc(data.sha256)}</code></dd></div></dl>
  <div class="about-links">
  ${external(blobRoot(data)+'logs/metadata/'+data.version+'_execution.md','Journal de vérification')}
  ${external(blobRoot(data)+'logs/metadata/327_execution.md','Validation du graphe 327')}
  ${external(blobRoot(data)+'docs/database_design.md','Schéma de la base')}
  ${external(blobRoot(data)+'data/drawio/mathematics-roadmap.drawio','Carte des mathématiques')}
  ${external(repo+'/tree/'+data.commit,'Dépôt du catalogue')}
  </div><p class="muted">Le catalogue public reste en lecture seule. Les flèches entre domaines de la carte ne créent aucun lien entre éditions.</p>
  <button class="outline" data-intent="verify">${icon('refresh')}Vérifier sur GitHub</button><p id="release-check" aria-live="polite"></p>`;
export const help=`<h3>Retrouver un ouvrage</h3>
  <p>Recherchez des mots du titre, un nom, un domaine, un ISBN ou un numéro de notice précédé de #. La touche / active la recherche. Les accents et la casse sont facultatifs.</p>
  <p>Les filtres regroupent les libellés de domaine en français et en anglais. Le filtre « Non renseigné » réunit les notices sans domaine. Les éditions liées apparaissent en tête par défaut.</p>
  <h3>Explorer les prérequis</h3>
  <p>Dans le graphe global, faites défiler les domaines ou choisissez « Réseau complet » pour les relier. La recherche isole un ouvrage et ses liens directs dans la sélection actuelle.</p>
  <p>Chaque flèche va du livre à étudier en premier vers le suivant. Sélectionnez une couverture pour ouvrir l’ouvrage ou un lien pour en lire la justification. La liste donne accès aux mêmes informations.</p>
  <p>Un lien essentiel porte sur les connaissances nécessaires aux chapitres indiqués. Des acquis équivalents conviennent. Un lien recommandé propose une révision facultative. Chaque lien indirect conserve le détail de ses étapes.</p>
  <h3>Construire un parcours</h3>
  <p>Ajoutez des objectifs avec le signet ou le bouton de la notice. Vous pouvez exclure les recommandations, cocher les ouvrages lus et exporter le parcours. Hors connexion, la progression est propre à ce navigateur.</p>
  <h3>Gérer mes livres</h3><p>Créez un compte avec un identifiant et un mot de passe ou utilisez ChatGPT. Reprenez le même mode de connexion pour retrouver vos livres, vos liens et votre parcours. Le cœur enregistre un favori. Le crayon ouvre une copie privée de la notice. Dans le graphe, un halo violet distingue vos liens personnels.</p>
  <h3>Consulter le catalogue de l’IMT</h3><p>Sur une fiche, choisissez « Disponibilité IMT ». L’ISBN cible une édition précise. Une recherche par titre peut renvoyer plusieurs éditions. L’API de Koha fournit les statuts de prêt disponibles. Si elle ne renvoie pas d’exemplaire, le site interroge le Sudoc pour Brest, Nantes et Rennes. Une cote au Sudoc ne garantit pas la disponibilité en rayon.</p>
  <p class="muted">Les couvertures sont des illustrations originales créées pour la navigation. La notice conserve les données bibliographiques d’origine.</p>`;
