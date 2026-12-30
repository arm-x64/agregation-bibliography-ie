// Read-only public APIs. No upstream HTML parsing or forwarding of visitor
// headers, cookies, tokens, private notes, library identifiers or credentials.
const itemEndpoint=imtOrigin+'/api/v1/public/items';
const sudocEndpoint='https://www.sudoc.abes.fr/cbs/sru/';
const campuses=new Map([['290192306','Brest'],['441092314','Nantes'],['350512301','Rennes']]);
const apiError='Impossible de consulter les catalogues pour le moment.';
class CatalogueError extends Error{
  constructor(code){super(code);this.code=code}
}
const need=(valid,code)=>{if(!valid)throw new CatalogueError(code)};
const shortText=(s,max=240)=>typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,max):'';
async function catalogueResponse(url,format){
  const koha=format==='json';
  const headers={'Accept':koha?'application/json':'application/xml, text/xml;q=0.9',
    'User-Agent':'Bibliotheque-Agregation/1.1 (+https://invariant.fun/)'};
  if(koha)headers['x-koha-embed']='biblio,+strings';
  const options={headers,redirect:'manual',signal:AbortSignal.timeout(8500)};
  let response=await fetch(url.href,options);
  if(!koha&&[301,302,307,308].includes(response.status)&&response.headers.has('location')){
    // The ABES manual lists the two canonical SRU hostnames.
    const dest=new URL(response.headers.get('location'),url);
    await response.body?.cancel();
    need(['https://sudoc.abes.fr','https://www.sudoc.abes.fr'].includes(dest.origin)&&
      !dest.username&&!dest.password&&dest.pathname==='/cbs/sru/'&&dest.search===url.search,'redirect');
    response=await fetch(dest.href,options);
  }
  need(response.ok,'http-'+response.status);
  const type=response.headers.get('content-type')||'';
  need(!/html/i.test(type),'non-api');
  need(koha?/json/i.test(type):/xml|text\/plain/i.test(type),'content-type');
  const stream=response.body?.getReader(),decoder=new TextDecoder();
  need(stream,'empty-response');
  let data='',size=0;
  for(;;){
    const chunk=await stream.read();
    if(chunk.done)break;
    size+=chunk.value.length;
    if(size>3500000){await stream.cancel();throw new CatalogueError('too-large')}
    data+=decoder.decode(chunk.value,{stream:true});
  }
  data+=decoder.decode();
  need(!/^\s*(?:<!doctype html|<html\b)/i.test(data),'non-api');
  return {data,total:Number(response.headers.get('x-total-count')||0)};
}
function isbnVersions(value){
  const n=normalizeISBN(value);
  if(!n)return [];
  if(n.startsWith('979')&&n.length===13)return [n];
  if(n.length===13){
    const stem=n.slice(3,12);
    const check=(11-[...stem].reduce((s,c,i)=>s+(10-i)*Number(c),0)%11)%11;
    return [n,stem+(check===10?'X':String(check))];
  }
  const stem='978'+n.slice(0,9);
  return [n,stem+((10-[...stem].reduce((s,c,i)=>s+Number(c)*(i%2?3:1),0)%10)%10)];
}
function titleTerms(value){
  return value.normalize('NFKC').match(/[\p{L}\p{N}\p{M}]+/gu)||[];
}
const searchWord=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function itemState(item){
  const flags=Array.isArray(item._status)?item._status:[];
  const states={lost:'Perdu',withdrawn:'Retiré',damaged:'Endommagé',in_transit:'En transfert',
    checked_out:'En prêt',on_hold:'Réservé',recalled:'Rappel en cours',restricted:'Accès restreint',
    not_for_loan:'Exclu du prêt',local_use:'Consultation sur place',in_bundle:'Dans un lot'};
  const values=flags.filter(f=>Object.hasOwn(states,f)).map(f=>states[f]);
  for(const [key,name] of [['lost_status','lost'],['withdrawn','withdrawn'],['damaged_status','damaged'],
    ['restricted_status','restricted'],['effective_not_for_loan_status','not_for_loan'],['not_for_loan_status','not_for_loan']]){
    if(Number(item[key]))values.push(shortText(item._strings?.[key]?.str,80)||states[name]);
  }
  if(item.checked_out_date)values.push(states.checked_out);
  if(values.length)return [...new Set(values)].join(' · ');
  if(flags.length===1&&flags[0]==='available')return 'Disponible';
  if(item.checked_out_date===null)return 'Aucun prêt en cours · disponibilité à confirmer';
  return 'Statut non communiqué';
}
async function kohaItems(field,value){
  const url=new URL(itemEndpoint);
  const isbns=field==='isbn'?isbnVersions(value):[];
  const words=titleTerms(value);
  const filter=isbns.length?{'biblio.isbn':{'-in':isbns}}:{'biblio.title':{'-like':'%'+words.join('%')+'%'}};
  url.searchParams.set('q',JSON.stringify(filter));
  url.searchParams.set('_per_page','40');
  const {data,total}=await catalogueResponse(url,'json');
  const items=JSON.parse(data);
  need(Array.isArray(items),'format');
  const records=new Map();
  for(const item of items.slice(0,40)){
    const book=item?.biblio,id=String(item?.biblio_id||'');
    if(!book||!/^\d+$/.test(id)||!shortText(book.title))continue;
    if(book.biblio_id!=null&&String(book.biblio_id)!==id)continue;
    // Confirm that the server actually applied the embedded filter. The
    // external_id of an item is a barcode and cannot identify an ISBN.
    const identifiers=shortText(book.isbn).split(/[;,|]/).map(s=>normalizeISBN(s.split('(')[0])).filter(Boolean);
    if(isbns.length?!isbns.some(n=>identifiers.includes(n)):
      !words.every(w=>searchWord(book.title).includes(searchWord(w))))continue;
    if(!records.has(id))records.set(id,{id,title:shortText(book.title),
      edition:[shortText(book.author),shortText(book.publisher),shortText(String(book.publication_year||book.copyright_date||''),20),
        identifiers.length?'ISBN '+identifiers.join(', '):''].filter(Boolean).join(' · '),copies:[]});
    const location=shortText(item._strings?.holding_library_id?.str)||shortText(item.holding_library_id)||
      shortText(item._strings?.home_library_id?.str)||shortText(item.home_library_id);
    records.get(id).copies.push({location,status:itemState(item),call:shortText(item.callnumber,120)});
  }
  need(!items.length||records.size,'unconfirmed-match');
  return {source:'koha',records:[...records.values()].slice(0,8),more:total>items.length||items.length>=40||records.size>8};
}

// The public SRU service transmits UNIMARC XML. Extract only the fixed fields
// below. No DTD resolution, scripts, stylesheets, links or arbitrary entities.
function marcText(text){
  const basic={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
  return shortText(text.replace(/&(amp|lt|gt|quot|apos|#\d{1,7}|#x[\da-fA-F]{1,6});/g,(_,s)=>{
    if(s[0]!=='#')return basic[s];
    const n=s[1]==='x'?parseInt(s.slice(2),16):Number(s.slice(1));
    return n>0&&n<=0x10ffff?String.fromCodePoint(n):' ';
  }).replace(/[\u0088\u0089\u0098\u009c]/g,''),400);
}
function sudocRecord(raw,field,value){
  const ppn=raw.match(/<controlfield\b[^>]*\btag=["']001["'][^>]*>\s*(\d{8}[\dX])\s*<\/controlfield>/i)?.[1];
  const fields=new Map();
  for(const [,attrs,body] of raw.matchAll(/<datafield\b([^>]{0,256})>([\s\S]*?)<\/datafield>/gi)){
    const tag=attrs.match(/\btag=["'](\d{3})["']/i)?.[1];
    if(!['010','200','205','210','214','930'].includes(tag))continue;
    const values={};
    for(const [,key,text] of body.matchAll(/<subfield\b[^>]*\bcode=["'](\w)["'][^>]*>([^<]*)<\/subfield>/gi)){
      values[key]||=marcText(text);
    }
    if(!fields.has(tag))fields.set(tag,[]);
    fields.get(tag).push(values);
  }
  const main=fields.get('200')?.[0];
  need(ppn&&main?.a,'unimarc');
  const identifiers=(fields.get('010')||[]).map(x=>normalizeISBN(x.a)).filter(Boolean);
  if(field==='isbn'&&identifiers.length&&!isbnVersions(value).some(n=>identifiers.includes(n)))return null;
  const publication=fields.get('214')?.find(p=>p.c)||fields.get('210')?.[0]||fields.get('214')?.[0];
  const copies=[];
  for(const local of fields.get('930')||[]){
    if(!campuses.has(local.b))continue;
    if(copies.some(c=>c.rcr===local.b&&c.call===(local.a||'')))continue;
    copies.push({rcr:local.b,location:campuses.get(local.b),call:local.a||'',status:null});
  }
  copies.sort((a,b)=>a.location.localeCompare(b.location,'fr'));
  return {ppn,title:[main.a,main.e,main.h,main.i].filter(Boolean).join(' · '),
    edition:[main.f,publication?.c,publication?.d,fields.get('205')?.[0]?.a,
      identifiers.length?'ISBN '+[...new Set(identifiers)].join(', '):''].filter(Boolean).join(' · '),copies};
}
async function sudocHoldings(field,value){
  const url=new URL(sudocEndpoint);
  const scope='('+[...campuses.keys()].map(id=>'rbc='+id).join(' or ')+')';
  const q=field==='isbn'?'isb='+value:'mti="'+titleTerms(value).join(' ')+'"';
  url.search=new URLSearchParams({operation:'searchRetrieve',version:'1.1',recordSchema:'unimarc',
    maximumRecords:'8',query:scope+' and '+q}).toString();
  const {data}=await catalogueResponse(url,'xml');
  need(!/<!DOCTYPE|<!ENTITY/i.test(data),'doctype');
  const xml=data.replace(/(<\/?)[\w.-]+:/g,'$1');
  need(/<searchRetrieveResponse\b/i.test(xml)&&/<\/searchRetrieveResponse>/i.test(xml),'sru-envelope');
  need(!/<diagnostic\b/i.test(xml),'sru-diagnostic');
  const count=xml.match(/<numberOfRecords\b[^>]*>\s*(\d+)\s*<\/numberOfRecords>/i);
  need(count,'sru-count');
  const total=Number(count[1]);
  const records=[];
  for(const [,body] of xml.matchAll(/<recordData\b[^>]*>([\s\S]*?)<\/recordData>/gi)){
    const record=sudocRecord(body,field,value);
    if(record)records.push(record);
    if(records.length===8)break;
  }
  need(total===0?!records.length:records.length>0,'sru-records');
  return {source:'sudoc',records,more:total>records.length};
}
async function safeLookup(provider,handler,field,value){
  try{
    const result=await handler(field,value);
    console.log('IMT API '+provider+' ok records='+result.records.length+' locations='+result.records.reduce((n,r)=>n+r.copies.length,0));
    return result;
  }catch(error){
    const code=error instanceof CatalogueError?error.code:error.name==='TimeoutError'?'timeout':'request';
    console.warn('IMT API '+provider+' '+code);
    return null;
  }
}
async function kohaSearch(request,db){
  let field,value;
  if(request.method==='GET'){
    const params=new URL(request.url).searchParams;
    insist(params.size===1&&(params.has('isbn')||params.has('title')),'Indiquez un seul paramètre isbn ou title.',400);
    field=params.has('isbn')?'isbn':'title';value=params.get(field);
  }else ({field,value}=await readPost(request,2048));
  insist(['isbn','title'].includes(field)&&typeof value==='string','Choisissez un ISBN ou un titre.');
  const q=field==='isbn'?normalizeISBN(value):stringValue(value,240,true);
  insist(q&&!/[\r\n]/.test(q)&&titleTerms(q).length>0,'Vérifiez votre recherche.');
  await throttle(db,'imt',clientNetwork(request),25,60);
  const koha=await safeLookup('koha',kohaItems,field,q);
  let result=koha;
  if(!koha?.records.length)result=await safeLookup('sudoc',sudocHoldings,field,q);
  if(!result)throw new ReaderError(apiError,502);
  return json({...result,empty:!result.records.length,koha:koha?.records.length?'results':koha?'no-match':'unavailable',
    checkedAt:new Date().toISOString(),catalogueUrl:opacURL(field,q)});
}
