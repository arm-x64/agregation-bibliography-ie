export const imtOrigin='https://catalogue-bibliotheques.imt.fr';
export const resourcePage='https://www.imt-atlantique.fr/fr/campus/bibliotheques/ressources-documentaires';
export function opacURL(field,value){
  const u=new URL('/cgi-bin/koha/opac-search.pl',imtOrigin);
  u.searchParams.set('idx',field==='isbn'?'nb':'ti');
  u.searchParams.set('q',value);
  return u.href;
}
export function normalizeISBN(value){
  const digits=String(value||'').replace(/^ISBN(?:-1[03])?\s*:?\s*/i,'').replace(/[\s‐‑–-]/g,'').toUpperCase();
  if(/^\d{9}[\dX]$/.test(digits)){
    const sum=[...digits].reduce((n,c,i)=>n+(c==='X'?10:+c)*(10-i),0);
    return sum%11===0?digits:'';
  }
  if(/^97[89]\d{10}$/.test(digits)){
    const sum=[...digits].reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0);
    return sum%10===0?digits:'';
  }
  return '';
}
