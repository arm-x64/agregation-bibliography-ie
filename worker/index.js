// Sites handles /signin-with-chatgpt, /callback and /signout-with-chatgpt.
// Never request GitHub on behalf of a reader. Only public, fixed repository paths.
const graphInfo=JSON.parse(files['/graph.json'][1]);
let checked;
async function publication(){
  if(checked && checked.until>Date.now())return json(checked.result);
  const res=await fetch('https://raw.githubusercontent.com/arm-x64/agregation-bibliography/work/catalogue-latest.json',{headers:{Accept:'application/json'},signal:AbortSignal.timeout(6000),cache:'no-store'});
  if(!res.ok)throw new ReaderError('Manifest GitHub indisponible. Le catalogue vérifié reste accessible.',503);
  const manifest=await res.json();
  insist(manifest.schema_version===1 && Number.isSafeInteger(manifest.checkpoint) && manifest.checkpoint>0,'Manifest invalide.',502);
  insist(typeof manifest.archive==='string' && /^dump\/agregation-enriched-\d+-\d+\.dump$/.test(manifest.archive),'Archive du manifest invalide.',502);
  insist(/^[a-f0-9]{64}$/.test(manifest.sha256||''),'Empreinte du manifest invalide.',502);
  const branch=await fetch('https://api.github.com/repos/arm-x64/agregation-bibliography/branches/work',{headers:{Accept:'application/vnd.github+json','User-Agent':'Bibliotheque-Agregation-verification'},signal:AbortSignal.timeout(6000)});
  if(!branch.ok)throw new ReaderError('Révision GitHub indisponible.',503);
  const head=(await branch.json()).commit?.sha;
  insist(/^[0-9a-f]{40}$/.test(head||''),'Révision introuvable.',502);
  const result={...manifest,head,deployedCheckpoint:graphInfo.checkpoint,deployedStep:graphInfo.step,updateAvailable:manifest.checkpoint>graphInfo.checkpoint};
  checked={result,until:Date.now()+60000};
  return json(result);
}
const common={'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'SAMEORIGIN',
  'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'"};
export default {
  async fetch(request,env){
    try{
      const path=new URL(request.url).pathname;
      if(path==='/api/auth')return await authentication(request,env.DB);
      if(path==='/api/koha')return await kohaSearch(request,env.DB);
      if(path==='/api/account')return await account(request,env);
      if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
      if(path==='/api/publication')return await publication();
      const f=files[path==='/'?'/index.html':path];
      if(!Array.isArray(f))return new Response('Introuvable',{status:404});
      const [mime,content,checksum]=f;
      const font=mime==='font/ttf';
      const headers={...common,'Content-Type':mime+(font?'':'; charset=utf-8'),
        'ETag':'"'+checksum+'"','Cache-Control':font?'public, max-age=86400':mime==='text/html'?'no-store':'no-cache, must-revalidate'};
      if(request.headers.get('if-none-match')===headers.ETag)return new Response(null,{status:304,headers});
      return new Response(request.method==='HEAD'?null:font?Uint8Array.from(atob(content),c=>c.charCodeAt(0)):content,{headers});
    }catch(error){
      if(error instanceof ReaderError)return json({error:error.message},error.status);
      console.error('Erreur interne',new URL(request.url).pathname==='/api/auth'?'authentification':'application',error?.name||'Erreur');
      return json({error:'Service temporairement indisponible. Veuillez réessayer.'},503);
    }
  }
};
