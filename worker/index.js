// Sites handles /signin-with-chatgpt, /callback and /signout-with-chatgpt.
// Never request GitHub on behalf of a reader. Only public, fixed repository paths.
const graphInfo=JSON.parse(files['/graph.json'][1]);
let checked;
async function publication(){
  if(checked && checked.until>Date.now())return json(checked.result);
  const github=async path=>{
    const res=await fetch('https://api.github.com/repos/arm-x64/agregation-bibliography/'+path,{
      headers:{Accept:'application/vnd.github+json','User-Agent':'Bibliotheque-Agregation-verification'},
      signal:AbortSignal.timeout(6000)
    });
    if(!res.ok)throw new ReaderError('Vérification GitHub indisponible. Le catalogue vérifié reste accessible.',503);
    return res.json();
  };
  const branch=await github('branches/work');
  const head=branch.commit.sha;
  insist(/^[0-9a-f]{40}$/.test(head),'Révision introuvable.',502);
  const tree=await github('git/trees/'+head+'?recursive=1');
  insist(!tree.truncated && Array.isArray(tree.tree),'Inventaire GitHub incomplet.',502);
  const paths=new Set(tree.tree.map(i=>i.path));
  const exports=[...paths].flatMap(p=>{
    const match=p.match(/^dump\/agregation-enriched-\d+-(\d+)\.dump$/);
    return match&&paths.has(p+'.sha256')&&paths.has(p.replace(/\.dump$/,'.fingerprints.txt'))?[Number(match[1])]:[];
  });
  const result={head,checkpoint:Math.max(0,...exports),step:graphInfo.step,revision:graphInfo.commit};
  checked={result,until:Date.now()+300000};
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
