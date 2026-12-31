import assert from 'node:assert/strict';
import site from '../dist/server/index.js';
import {database} from './local-store.mjs';
import {readFileSync} from 'node:fs';
import {normalizeISBN,opacURL} from '../client/opac.mjs';
import {imtPanel,renderHoldings} from '../client/imt.mjs';

const {version,books}=JSON.parse(readFileSync('client/catalogue.json'));
const valid=books.filter(b=>normalizeISBN(b.isbn)).length;
assert.equal(valid,books.filter(b=>b.isbn).length);
if(version===325)assert.equal(valid,556);
if([326,327,328].includes(version))assert.equal(valid,562);
if(version===329)assert.equal(valid,566);
for(const b of books){
  const html=imtPanel(b);
  assert(html.includes('data-index="'+(b.isbn?'isbn':'title')+'" aria-pressed="true"'));
}
assert.equal(normalizeISBN('ISBN-10: 0-8044-2957-X'),'080442957X');
assert.equal(normalizeISBN('978-2-10-049336-4'),'9782100493364');
assert(!normalizeISBN('9782100493365'));
assert.equal(new URL(opacURL('title','A & B #2')).searchParams.get('q'),'A & B #2');
console.log(`PASS: ${valid} checked ISBNs, ${books.length-valid} title defaults, ISBN-10 X, checksum and URL encoding`);

// Public API responses are synthetic. No external traffic or visitor accounts.
const origin='https://invariant.fun';
const DB=database();
const originalFetch=globalThis.fetch;
let seen=[],responses=[];
globalThis.fetch=async (url,options)=>{
  seen.push({url:new URL(url),opts:options});
  return responses.shift();
};
const xml=s=>new Response(s,{headers:{'Content-Type':'text/xml; charset=UTF-8'}});
const refused=()=>new Response('<html><title>Verification</title></html>',{headers:{'Content-Type':'text/html'}});
const search=async (query,status=200)=>{
  const post=typeof query!=='string';
  const req=new Request(origin+'/api/koha'+(post?'':'?'+query),{
    method:post?'POST':'GET',headers:{origin,'content-type':'application/json','x-bibliotheque':'1',cookie:'ignored=test','oai-authenticated-user-id':'private'},
    ...(post?{body:JSON.stringify(query)}:{})});
  const result=await site.fetch(req,{DB});
  assert.equal(result.status,status);
  assert.match(result.headers.get('cache-control'),/no-store/);
  const data=await result.json();
  if(status===200)assert(!renderHoldings(data,post?query.field:query.split('=')[0]).includes('<img'));
  return data;
};
const isbn='9782100493364';
const item={biblio_id:99,biblio:{biblio_id:99,title:'Analyse fonctionnelle',author:'A. Exemple',isbn:'978-2-10-049336-4'},
  _strings:{holding_library_id:{str:'Brest'}},callnumber:'A-1',item_id:12,internal_notes:'secret'};
const sru=(content,count=1)=>xml(`<?xml version="1.0"?><srw:searchRetrieveResponse xmlns:srw="http://www.loc.gov/zing/srw/">
  <srw:numberOfRecords>${count}</srw:numberOfRecords><srw:records>${content}</srw:records></srw:searchRetrieveResponse>`);
const bib=`<srw:record><srw:recordData><m:record xmlns:m="http://www.loc.gov/MARC21/slim">
  <m:controlfield tag="001">12345678X</m:controlfield>
  <m:datafield tag="010"><m:subfield code="a">2-10-049336-1</m:subfield></m:datafield>
  <m:datafield tag="200"><m:subfield code="a">Analyse &amp; calcul &lt;img onerror=alert(1)&gt;</m:subfield></m:datafield>
  <m:datafield tag="214"><m:subfield code="c">Une maison</m:subfield><m:subfield code="d">2026</m:subfield></m:datafield>
  <m:datafield tag="930"><m:subfield code="b">290192306</m:subfield><m:subfield code="a">MATH 203</m:subfield></m:datafield>
  <m:datafield tag="930"><m:subfield code="b">441092314</m:subfield></m:datafield>
  <m:datafield tag="930"><m:subfield code="b">350512301</m:subfield></m:datafield>
  <m:datafield tag="930"><m:subfield code="b">999999999</m:subfield><m:subfield code="a">AUTRE</m:subfield></m:datafield>
  </m:record></srw:recordData></srw:record>`;
try{
  await search('isbn=foo',422);await search('title=&isbn='+isbn,400);
  await search('title=a&title=b',400);await search('title=%25',422);
  await search({field:'branch',value:'anywhere'},422);
  assert.equal(seen.length,0);
  responses.push(Response.json([{...item,checked_out_date:'2026-01-02'}, {...item,item_id:13,_status:['available']},
    {...item,item_id:14,not_for_loan_status:1,_status:['available']},{...item,item_id:15,checked_out_date:null}]));
  const result=await search({field:'isbn',value:'978-2-10-049336-4'});
  assert.equal(result.source,'koha');
  assert.equal(result.records.length,1);
  assert.deepEqual(result.records[0].copies.map(c=>c.status),['En prêt','Disponible','Exclu du prêt','Aucun prêt en cours · disponibilité à confirmer']);
  assert(!JSON.stringify(result).includes('secret'));
  assert.equal(seen[0].url.pathname,'/api/v1/public/items');
  const ids=JSON.parse(seen[0].url.searchParams.get('q'))['biblio.isbn']['-in'];
  assert.equal(ids[0],isbn);assert.equal(ids[1].length,10);assert.equal(normalizeISBN(ids[1]),ids[1]);
  responses.push(Response.json([item]));
  assert.equal((await search('isbn='+ids[1])).source,'koha');
  responses.push(Response.json([item]));
  assert.equal((await search('title=Analyse+fonctionnelle')).source,'koha');
  assert.deepEqual(JSON.parse(seen.at(-1).url.searchParams.get('q')),{'biblio.title':{'-like':'%Analyse%fonctionnelle%'}});
  console.log('PASS: public Koha REST filters, ISBN-10/13, grouped editions, availability signals, no fabricated due date');
  responses.push(refused(),sru(bib.replace('2-10-049336-1',ids[1])));
  const held=await search('isbn='+isbn);
  assert.equal(held.source,'sudoc');
  assert.equal(held.koha,'unavailable');
  assert.equal(held.records[0].ppn,'12345678X');
  assert(held.records[0].title.startsWith('Analyse & calcul'));
  assert.deepEqual(held.records[0].copies.map(c=>c.location),['Brest','Nantes','Rennes']);
  assert(held.records[0].copies.every(c=>c.status===null));
  assert.equal(held.records[0].copies[0].call,'MATH 203');
  assert(!JSON.stringify(held).includes('AUTRE'));
  assert.match(seen.at(-1).url.searchParams.get('query'),/rbc=290192306.*rbc=441092314.*rbc=350512301.*isb=9782100493364/);
  assert.match(renderHoldings(held,'isbn'),/https:\/\/www.sudoc.fr\/12345678X/);
  responses.push(Response.json([]),sru('',0));
  const empty=await search({field:'title',value:'Calcul & géométrie'});
  assert(empty.empty);assert.equal(empty.koha,'no-match');
  assert(seen.at(-1).url.searchParams.get('query').endsWith('mti="Calcul géométrie"'));
  responses.push(Response.json([item]),sru('',0));
  assert((await search('isbn=9782759819263')).empty);
  for(const error of [xml('<broken/>'),sru('<diag:diagnostic/>',0),refused(),new Response(null,{status:302,headers:{location:'https://outside.example/test'}})]){
    responses.push(new Response(null,{status:403}),error);
    const unavailable=await search('isbn='+isbn,502);assert(unavailable.error);assert.equal(unavailable.empty,undefined);
  }
  for(const {url,opts} of seen){
    assert(['https://catalogue-bibliotheques.imt.fr/api/v1/public/items','https://www.sudoc.abes.fr/cbs/sru/'].includes(url.origin+url.pathname));
    assert.equal(opts.redirect,'manual');
    for(const k of Object.keys(opts.headers))assert(!/cookie|authorization|reader|oai-/i.test(k));
  }
  assert.equal(responses.length,0);
  console.log('PASS: SRU fallback, RCR, edition checks, escaped data, no loan status inferred, service failures distinct from empty results');
}finally{globalThis.fetch=originalFetch;DB.close()}
