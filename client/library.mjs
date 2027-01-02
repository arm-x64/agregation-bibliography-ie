import {credit,edition,title,pair} from './model.mjs';
import {esc,icon,jacket,plural} from './ui.mjs';

export const exitAccount='<a href="/signout-with-chatgpt?return_to=%2F" target="_top" class="link sign-out">Se déconnecter</a>';
const errorBox='<p class="form-error" role="alert" hidden></p>';
const submit=(label,extra='')=>`${errorBox}<div class="form-actions">${extra}<button type="button" data-action="close" class="outline">Annuler</button><button type="submit" class="primary">${label}</button></div>`;
const lock=label=>`<p class="privacy">${icon('lock',16)}${label}</p>`;
export function accessForm(returnPath,canImport=false,signup=false){
  const returnTo='/'+(returnPath.startsWith('#')?returnPath:'#bibliotheque');
  const label=signup?'Créer mon compte':'Se connecter';
  const passwordMode=signup?'new-password':'current-password';
  return `<div class="login-panel">
    <div class="auth-tabs" role="group" aria-label="Accès à ma bibliothèque">
      <button type="button" data-auth="login" aria-pressed="${!signup}">Connexion</button>
      <button type="button" data-auth="signup" aria-pressed="${signup}">Créer un compte</button>
    </div>
    <form class="editor auth-form" method="post" action="/api/auth" data-access="${signup?'signup':'login'}">
      <label>Identifiant<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="32" minlength="3" required placeholder="Votre identifiant"></label>
      ${signup?'<small>3 à 32 caractères. Utilisez des lettres sans accent, des chiffres, des points ou des tirets.</small>':''}
      <label>Mot de passe<input type="password" name="password" autocomplete="${passwordMode}" minlength="15" maxlength="256" placeholder="${signup?'15 à 128 caractères':'Votre mot de passe'}" required></label>
      ${signup?`<label>Confirmer le mot de passe<input type="password" name="confirm" autocomplete="new-password" required maxlength="256"></label>
        <small>Conservez votre mot de passe. Sans adresse e-mail, il ne pourra pas être réinitialisé.</small>
        ${canImport?'<label class="check-line"><input name="importPlan" type="checkbox">Importer mon parcours de ce navigateur</label>':''}`:''}
      ${errorBox}<button type="submit" class="primary">${label}</button>
    </form>
    <div class="auth-or">ou</div>
    <a class="outline" href="/signin-with-chatgpt?return_to=${encodeURIComponent(returnTo)}" target="_top">Continuer avec ChatGPT</a>
    <small>Chaque mode de connexion ouvre une bibliothèque privée distincte.</small>
  </div>`;
}
export function accountPanel(session,returnPath,canImport=false){
  if(session.offline)return `<p>Impossible de joindre le service de comptes. Le catalogue reste accessible.</p><button class="outline" data-intent="reload">Réessayer</button>`;
  if(!session.signed)return accessForm(returnPath,canImport);
  const local=session.provider==='password';
  const signOut=local?'<button class="link sign-out" type="button" data-intent="logout">Se déconnecter</button>':exitAccount;
  const lib=session.library;
  return `<form id="reader-form" class="editor" data-operation="${lib?'profile':'register'}">
    <p class="account-note">${local?'Identifiant · '+esc(session.username):'Connexion avec ChatGPT'}</p>
    ${lib?'':'<p>Choisissez un nom pour votre bibliothèque. Vous pourrez le modifier à tout moment.</p>'}
    <label>Nom du profil<input name="name" autocomplete="nickname" value="${esc(lib?.name||'')}" placeholder="Votre prénom ou pseudonyme" maxlength="60" required autofocus></label>
    ${!lib&&canImport?'<label class="check-line"><input name="importPlan" type="checkbox">Importer mon parcours de ce navigateur</label>':''}
    ${lock('Votre compte et vos lectures sont privés.')}
    ${submit(lib?'Enregistrer':'Créer mon compte',signOut)}
  </form>`;
}
const fields=[['title','Titre',600],['authors','Auteur(s)',900],['publisher','Éditeur',300],
  ['publication_year','Année',4],['edition_label','Édition',300],['volume','Volume',180],['subject','Domaine',500],
  ['isbn','ISBN',120],['subtitle','Sous-titre',600],['language','Langue',80],['reference','Référence personnelle',900]];
export function bookForm(m,b){
  const original=!!b&&(!b.personal||!!b.original);
  return `<form id="reader-form" data-operation="book" data-id="${b?.book_id||''}" class="editor">
    ${lock(original?'Cette version privée conserve l’accès à la notice d’origine.':'Ce livre sera enregistré dans votre bibliothèque privée.')}
    <div class="form-grid">
    ${fields.map(([name,label,n])=>`<label class="${['title','authors','reference'].includes(name)?'wide':''}">${label}
      <input name="${name}" maxlength="${n}" value="${esc(b?.[name]??'')}" ${name==='title'?'autofocus required placeholder="Titre de l’ouvrage"':''} ${name==='authors'?'placeholder="Séparez les noms par un point-virgule"':''} ${name==='publication_year'?'inputmode="numeric" pattern="[0-9]{1,4}"':''} ${name==='subject'?'list="subjects"':''}></label>`).join('')}
    <datalist id="subjects">${[...m.subjects.keys()].sort().map(v=>`<option value="${esc(v)}"></option>`).join('')}</datalist>
    <label class="wide">Notes<textarea rows="2" name="notes" maxlength="4000">${esc(b?.notes)}</textarea></label>
    </div>
    ${submit('Enregistrer',b?.personal?`<button type="button" class="link danger" data-intent="resetBook" data-id="${b.book_id}">${original?'Rétablir l’original':'Supprimer'}</button>`:'')}
    </form>`;
}
const sub=b=>[credit(b),edition(b),'nº '+b.book_id].filter(Boolean).join(' · ');
const copy=b=>`${jacket(b,'tiny')}<span class="pick-copy"><strong>${esc(title(b))}</strong><small>${esc(sub(b))}</small></span>`;
export function picker(m,field,id,fixed=false){
  const b=m.books.get(id);
  const label=field==='prerequisite_id'?'À lire en premier':'Ouvrage suivant';
  return `<div class="book-picker" data-field="${field}">
    <span>${label}</span>
    ${b?`<div class="picked">${copy(b)}<input type="hidden" name="${field}" value="${id}">
    ${fixed?'':`<button type="button" class="link" data-replace="${field}">Changer</button>`}</div>`:
    `<div class="search-wrap">${icon('search')}<input type="search" aria-label="${label}" data-find="${field}" autocomplete="off" placeholder="Titre, auteur, ISBN ou nº de notice"></div>
      <div class="pick-results" hidden></div>`}
    </div>`;
}
export function suggestions(m,query){
  const results=m.search(query,'',false,'all','featured').slice(0,12);
  return results.map(b=>`<button type="button" data-pick="${b.book_id}">${copy(b)}</button>`).join('')||'<p class="muted">Aucune édition trouvée.</p>';
}
export function graphChoices(m,query,nodes){
  return m.search(query,'',true,'all','featured').filter(b=>nodes.has(b.book_id))
    .map(b=>`<button type="button" data-focus-book="${b.book_id}">${copy(b)}</button>`).join('')||
    '<p class="muted">Aucun ouvrage trouvé dans ce graphe.</p>';
}
export function edgeForm(m,edge,before,after){
  const original=!!edge&&(!edge.personal||!!edge.original);
  const note=edge?.personal?edge.note:edge?.note?.replace(/^\[[^\]]+\]\s*/,'');
  return `<form id="reader-form" data-operation="edge" data-key="${edge?pair(edge):''}" class="editor">
    ${lock(original?'Votre version complète le lien d’origine dans votre espace privé.':'Ce lien sera visible uniquement dans votre bibliothèque.')}
    ${picker(m,'prerequisite_id',edge?.prerequisite_id||before,original)}
    ${picker(m,'book_id',edge?.book_id||after,original)}
    <fieldset><legend>Type de lien</legend><div class="choices">
    ${[['ESSENTIAL','Essentiel','Connaissances nécessaires'],['RECOMMENDED','Recommandé','Révision facultative']].map(([value,label,tip])=>`<label><input type="radio" name="kind" required value="${value}" ${edge?.kind===value?'checked':''}><span>${label}<small>${tip}</small></span></label>`).join('')}</div></fieldset>
    <label>Justification<textarea name="note" rows="2" maxlength="2500" placeholder="Notions ou chapitres à revoir">${esc(note)}</textarea></label>
    <label>Référence personnelle<input name="reference" maxlength="900" value="${esc(edge?.reference)}" placeholder="Source, page ou URL"></label>
    ${submit('Enregistrer',edge?.personal?`<button type="button" class="link danger" data-intent="resetEdge" data-key="${pair(edge)}">${original?'Rétablir l’original':'Supprimer'}</button>`:'')}
  </form>`;
}
export function confirmPanel(action,item,original){
  const what=action==='resetBook'?'cet ouvrage':'ce lien';
  const warning=original?'Vous retrouverez la version du catalogue. Votre modification personnelle sera retirée.':
    action==='resetBook'?'Les liens personnels, favoris et objectifs associés à cet ouvrage seront également retirés.':'Votre parcours sera recalculé sans ce lien.';
  return `<form id="reader-form" class="editor" data-operation="${action}" data-key="${esc(item)}">
    <p>${original?'Rétablir la version d’origine pour':'Supprimer'} ${what} ? ${warning}</p>
    ${submit(original?'Rétablir':'Supprimer')}</form>`;
}
export function shelfView(m,session,filter,canImport){
  const lib=session.library;
  if(!lib)return `<section class="welcome"><div><div class="stacked-books">${[1487,3007,1629].map(id=>jacket(m.books.get(id),'large')).join('')}</div>
    <h1>Mes livres</h1>${accountPanel(session,'#bibliotheque',canImport)}</div></section>`;
  const edited=lib.books.map(b=>m.books.get(b.book_id)).filter(Boolean);
  const created=edited.filter(b=>!b.original),changed=edited.filter(b=>b.original);
  const liked=lib.saved.map(id=>m.books.get(id)).filter(Boolean);
  const types=[['saved','Favoris',liked],['new','Mes ouvrages',created],['edited','Notices modifiées',changed],['edges','Mes liens',lib.edges]];
  const visible=types.find(t=>t[0]===filter)[2];
  return `<div class="screen-head"><div><h1>Mes livres</h1><p class="account-note">${icon('lock',15)}Bibliothèque privée de ${esc(lib.name)}</p></div>
    <div class="button-row"><button data-intent="link" class="outline">${icon('network')}Créer un lien</button>
    <button data-intent="new" class="primary">${icon('plus')}Ajouter un ouvrage</button></div></div>
    <div class="shelf-tabs">${types.map(([key,label,rows])=>`<button class="tab" data-list="${key}" aria-pressed="${key===filter}"><b>${label}</b><span>${rows.length}</span></button>`).join('')}</div>
    ${visible.length?(filter==='edges'?`<div class="my-links">${visible.map(e=>{
      const a=m.books.get(e.prerequisite_id),b=m.books.get(e.book_id);
      return `<article><button data-edge="${pair(e)}">${copy(a)}<span class="relation-kind ${e.kind==='ESSENTIAL'?'essential':'recommended'}">${icon('network',18)}${e.kind==='ESSENTIAL'?'Essentiel':'Recommandé'}</span>${copy(b)}</button>
        <button data-intent="edge" data-key="${pair(e)}" class="icon-button" aria-label="Modifier le lien" title="Modifier le lien">${icon('pen')}</button></article>`;
    }).join('')}</div>`:`<div class="shelf-grid">${visible.map(b=>`<article class="shelf-book">
      <button data-book="${b.book_id}" class="show-book">${jacket(b,'large')}<span><strong>${esc(title(b))}</strong><small>${esc(credit(b))}</small>
      <small>${esc(edition(b))}</small>${b.personal?`<span class="mine-label">${b.original?'Ma version':'Personnel'}</span>`:''}</span></button>
      <div class="shelf-actions"><button class="link" data-intent="edit" data-id="${b.book_id}">${icon('pen',16)}Modifier</button>
        <button class="link" data-intent="link" data-id="${b.book_id}">${icon('network',16)}Ajouter un lien</button>
        <button class="like icon-button" data-intent="favorite" data-id="${b.book_id}" aria-pressed="${lib.saved.includes(b.book_id)}" aria-label="${lib.saved.includes(b.book_id)?'Retirer des favoris':'Ajouter aux favoris'}">${icon('heart')}</button></div>
      </article>`).join('')}</div>`):
      `<section class="empty-block path-empty">${icon(filter==='edges'?'network':filter==='saved'?'heart':'book',32)}<h2>${({saved:'Pas encore de favoris',new:'Ajoutez votre premier ouvrage',edited:'Aucune notice modifiée',edges:'Aucun lien personnel'})[filter]}</h2><p>${({saved:'Sélectionnez le cœur sur une fiche pour la retrouver ici.',new:'Complétez votre bibliothèque avec une édition qui vous appartient.',edited:'Le crayon sur une notice vous permet d’enregistrer votre propre version.',edges:'Reliez deux éditions pour personnaliser votre parcours de lecture.'})[filter]}</p>
      ${filter==='new'?'<button class="primary" data-intent="new">Ajouter un ouvrage</button>':filter==='edges'?'<button class="primary" data-intent="link">Créer un lien</button>':'<a class="outline" href="#catalogue">Parcourir le catalogue</a>'}</section>`}`;
}
