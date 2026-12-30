import {mainTitle,edition} from './model.mjs';
import {esc,icon,external} from './ui.mjs';

import {imtOrigin,resourcePage,opacURL,normalizeISBN} from './opac.mjs';
export function imtPanel(book){
  const isbn=normalizeISBN(book.isbn),name=mainTitle(book).slice(0,240);
  return `<div class="imt-panel">
    <div class="imt-edition"><b>${esc(mainTitle(book))}</b><span>${esc([edition(book),isbn?'ISBN '+isbn:''].filter(Boolean).join(' · '))}</span></div>
    <form class="editor" id="imt-search">
      <fieldset><legend>Rechercher un ouvrage à l’IMT</legend>
        <div class="auth-tabs">${[['isbn','ISBN'],['title','Titre']].map(([value,label])=>
        `<button type="button" data-index="${value}" aria-pressed="${value===(isbn?'isbn':'title')}">${label}</button>`).join('')}</div>
      </fieldset>
      <div class="imt-ask"><label><span class="sr-only">ISBN ou titre à rechercher</span><input name="term" maxlength="240" required value="${esc(isbn||name)}" autocomplete="off"></label>
      <button type="submit" class="primary">${icon('search',17)}Vérifier</button></div>
      <small class="muted" id="imt-hint"></small>
    </form>
    <div id="imt-output" role="status" aria-live="polite"></div>
    <div class="imt-links"><span id="opac-link"></span>${external(resourcePage,'Ressources IMT Atlantique')}</div>
  </div>`;
}
export function renderHoldings(result,field){
  const sudoc=result.source==='sudoc';
  const heading=sudoc?'IMT Atlantique · Sudoc':'Réseau IMT · Koha';
  const source=sudoc?'<p class="imt-source">Le Sudoc indique les fonds de Brest, Nantes et Rennes. Vérifiez la disponibilité en temps réel dans Koha.</p>':'';
  const suggestion=field==='isbn'?'Essayez le titre pour inclure d’autres éditions.':'Essayez un titre plus court.';
  const head=`<div class="imt-head"><strong>${heading}</strong><small>${esc(new Date(result.checkedAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}))}</small></div>`;
  if(result.empty)return head+`<p class="imt-message">Aucune notice correspondante dans les fonds signalés au Sudoc pour Brest, Nantes et Rennes. ${suggestion}</p>`+source;
  return head+source+result.records.map(r=>{
    const url=sudoc&&/^\d{8}[\dX]$/.test(r.ppn)?'https://www.sudoc.fr/'+r.ppn:
      !sudoc&&/^\d+$/.test(r.id)?imtOrigin+'/cgi-bin/koha/opac-detail.pl?biblionumber='+r.id:null;
    return `<article class="imt-item">
      <h3>${url?external(url,r.title):esc(r.title)}</h3>
      ${r.edition?`<small>${esc(r.edition)}</small>`:''}
      ${r.copies.length?`<ul>${r.copies.map(c=>`<li><strong>${esc(c.location||'Exemplaire')}</strong>
        ${sudoc?'':`<span>${esc(c.status)}</span>`}
        ${c.call?`<small>Cote ${esc(c.call)}</small>`:''}</li>`).join('')}</ul>`:
        '<p>La notice ne précise pas le campus.</p>'}
    </article>`;
  }).join('')+(result.more?'<small class="muted">Premiers résultats uniquement. Précisez votre recherche pour affiner la liste.</small>':'');
}
export function bindIMT(book,post){
  const form=document.getElementById('imt-search'),term=form.elements.term;
  const output=document.getElementById('imt-output'),link=document.getElementById('opac-link'),hint=document.getElementById('imt-hint');
  const submit=form.querySelector('button[type=submit]'),fields=form.querySelectorAll('[data-index]');
  const choices={isbn:normalizeISBN(book.isbn),title:mainTitle(book).slice(0,240)};
  let field=choices.isbn?'isbn':'title',attempt=0;
  function refresh(){
    ++attempt;output.textContent='';submit.disabled=false;output.removeAttribute('aria-busy');link.classList.remove('imt-direct');
    term.placeholder=field==='isbn'?'ISBN à 10 ou 13 chiffres':'Titre de l’ouvrage';
    hint.textContent=(field==='title'?(choices.isbn?'Plusieurs éditions peuvent correspondre. ':'ISBN absent ou invalide sur cette fiche. '):'')+'Seul le titre ou l’ISBN est transmis à Koha et, si nécessaire, au Sudoc.';
    const value=field==='isbn'?normalizeISBN(term.value):term.value.trim();
    link.innerHTML=value?external(opacURL(field,value),'Ouvrir la recherche dans Koha'):'';
  }
  for(const button of fields)button.onclick=()=>{
    if(field===button.dataset.index)return;
    choices[field]=term.value;field=button.dataset.index;term.value=choices[field];
    for(const b of fields)b.setAttribute('aria-pressed',String(b===button));
    refresh();term.focus();
  };
  term.oninput=refresh;
  form.onsubmit=async e=>{
    e.preventDefault();
    const value=field==='isbn'?normalizeISBN(term.value):term.value.trim();
    if(!value){output.textContent=field==='isbn'?'Vérifiez les chiffres de l’ISBN ou recherchez le titre.':'Saisissez un titre.';term.focus();return}
    const run=++attempt;submit.disabled=true;
    output.setAttribute('aria-busy','true');output.textContent='Consultation des catalogues…';
    try{
      const data=await post('/api/koha',{field,value});
      if(run===attempt){
        output.innerHTML=renderHoldings(data,field);
        if(data.source==='sudoc')link.classList.add('imt-direct');
      }
    }catch(error){
      if(run===attempt)link.classList.add('imt-direct');
      if(run===attempt)output.innerHTML=`<p class="imt-message">${esc(error.status===429||error.status===422?error.message:'Les API n’ont pas permis de vérifier les exemplaires. Consultez le catalogue Koha.')}</p>`;
    }finally{
      if(run===attempt){submit.disabled=false;output.removeAttribute('aria-busy')}
    }
  };
  refresh();
}
