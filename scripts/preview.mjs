// Only sites-preview runs this script. No fixture, test route, cookie, or SQLite adapter is bundled.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {database} from './local-store.mjs';
import site from '../dist/server/index.js';
const DB=database();
const args=process.argv.slice(2);
const port=Number(args.includes('--port')?args[args.indexOf('--port')+1]:process.env.PORT||5173);
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://'+req.headers.host);
    if(url.pathname==='/previous-page'){
      const old=(await readFile('client/index.html','utf8')).split('\n').filter(line=>
        !line.includes('id="shelf"')&&!line.includes('library.css')).join('\n');
      res.writeHead(200,{'content-type':'text/html;charset=utf-8','Cache-Control':'no-store'});
      res.end(old);return;
    }
    if(url.pathname==='/viewport-check.html'){
      res.writeHead(200,{'content-type':'text/html;charset=utf-8'});
      res.end(await readFile('scripts/viewport-check.html'));return;
    }
    if(url.pathname==='/test-reader'||url.pathname==='/test-guest'){
      res.writeHead(302,{Location:'/','Set-Cookie':'qa_view='+(url.pathname==='/test-reader'?'test':'guest')+'; Path=/; HttpOnly; SameSite=Strict'});
      res.end();return;
    }
    const headers=new Headers(req.headers);
    for(const k of [...headers.keys()])if(k.startsWith('oai-'))headers.delete(k);
    if(/(^|; )qa_view=test(;|$)/.test(req.headers.cookie||'')){
      headers.set('oai-authenticated-user-id','local-fixture');
      headers.set('oai-authenticated-user-email','seedy@sites.test');
    }
    let body;
    if(req.method==='POST'){
      const parts=[];for await(const chunk of req)parts.push(chunk);
      body=Buffer.concat(parts);
    }
    const result=await site.fetch(new Request(url,{method:req.method,headers,body}),{DB});
    res.writeHead(result.status,Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  }catch{res.writeHead(500);res.end('Preview error')}
}).listen(port,process.env.SITES_MANAGED_LINUX_CONTAINER==='1'?'0.0.0.0':'127.0.0.1',()=>console.log('Preview ready at port '+port));
