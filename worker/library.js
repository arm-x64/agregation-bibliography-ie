// Scope all operations to the authenticated reader, for either sign-in method.
// Never trust an account ID, generated book ID, or ownership claim in a request.
class ReaderError extends Error {
  constructor(message,status=422){super(message);this.status=status}
}
function insist(ok,message='Données incorrectes.',status=422){if(!ok)throw new ReaderError(message,status)}
function stringValue(value,max,required=false){
  if(value==null&&!required)return null;
  insist(typeof value==='string');
  const str=value.trim();
  insist(!required||str.length,'Veuillez remplir les champs obligatoires.');
  insist(str.length<=max,'Texte trop long (maximum '+max+' caractères).');
  insist(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(str));
  return str||null;
}
const limits={title:600,subtitle:600,authors:900,volume:180,publisher:300,edition_label:300,
  language:80,isbn:120,subject:500,notes:4000,reference:900};
function checkBook(fields){
  insist(fields && typeof fields==='object');
  const book={};
  for(const [key,n] of Object.entries(limits))book[key]=stringValue(fields[key],n,key==='title');
  const year=fields.publication_year;
  book.publication_year=year===''||year==null?null:Number(year);
  insist(book.publication_year===null||(/^\d{1,4}$/.test(String(year))&&book.publication_year>=1),'Année incorrecte.');
  return book;
}
function fresh(name){
  return {name:stringValue(name,60,true),counter:1000000,books:[],edges:[],saved:[],plan:{targets:[],read:[],scope:'all'}};
}
let references;
function readReferences(){
  if(!references)references={ids:new Set(JSON.parse(files['/catalogue.json'][1]).books.map(b=>b.book_id)),
    edges:JSON.parse(files['/graph.json'][1]).dependencies};
  return references;
}
const keyOf=e=>e.prerequisite_id+'-'+e.book_id;
function assertGraph(lib,base){
  const graph=new Map();
  for(const e of [...base.edges,...lib.edges])graph.set(keyOf(e),e);
  const follows=new Map();
  for(const e of graph.values()){
    const out=follows.get(e.prerequisite_id)||[];
    out.push(e.book_id);follows.set(e.prerequisite_id,out);
  }
  const done=new Set(),pending=new Set();
  function visit(id){
    if(done.has(id))return;
    insist(!pending.has(id),'Ce lien créerait un cycle dans les prérequis. Choisissez un autre ouvrage.');
    pending.add(id);
    for(const next of follows.get(id)||[])visit(next);
    pending.delete(id);done.add(id);
  }
  for(const id of follows.keys())visit(id);
}
function change(lib,req){
  const base=readReferences();
  const exists=id=>Number.isSafeInteger(id)&&(base.ids.has(id)||lib.books.some(b=>b.book_id===id));
  const requireId=id=>insist(exists(id),'Cette notice est introuvable dans votre bibliothèque.');
  const id=req.id;
  const keep=id=>{if(!lib.saved.includes(id))lib.saved.unshift(id)};
  switch(req.action){
    case 'profile':lib.name=stringValue(req.name,60,true);break;
    case 'save':{
      requireId(id);insist(typeof req.saved==='boolean');
      if(req.saved)keep(id);else lib.saved=lib.saved.filter(i=>i!==id);
      break;
    }
    case 'book':{
      const data=checkBook(req.fields);
      if(id!=null)requireId(id);
      const book_id=id??++lib.counter;
      lib.books=lib.books.filter(b=>b.book_id!==book_id);
      lib.books.unshift({...data,book_id});keep(book_id);
      return book_id;
    }
    case 'resetBook':{
      requireId(id);
      insist(lib.books.some(b=>b.book_id===id));
      lib.books=lib.books.filter(b=>b.book_id!==id);
      if(!base.ids.has(id)){
        lib.edges=lib.edges.filter(e=>e.book_id!==id&&e.prerequisite_id!==id);
        lib.saved=lib.saved.filter(i=>i!==id);
        for(const k of ['targets','read'])lib.plan[k]=lib.plan[k].filter(i=>i!==id);
      }
      break;
    }
    case 'edge':{
      const {book_id,prerequisite_id,kind}=req;
      requireId(book_id);requireId(prerequisite_id);
      insist(book_id!==prerequisite_id,'Un ouvrage ne peut pas être son propre prérequis.');
      insist(['ESSENTIAL','RECOMMENDED'].includes(kind),'Choisissez le type de lien.');
      const edge={book_id,prerequisite_id,kind,note:stringValue(req.note,2500),reference:stringValue(req.reference,900)};
      const key=keyOf(edge);
      if(req.previous){
        insist([...base.edges,...lib.edges].some(e=>keyOf(e)===req.previous),'Ce lien est introuvable.');
        if(base.edges.some(e=>keyOf(e)===req.previous))insist(req.previous===key,'Les éditions d’un lien du catalogue sont fixes.');
        lib.edges=lib.edges.filter(e=>keyOf(e)!==req.previous);
      }
      insist(req.previous===key||![...base.edges,...lib.edges].some(e=>keyOf(e)===key),'Ce lien existe déjà. Ouvrez-le pour le modifier.');
      lib.edges.unshift(edge);
      assertGraph(lib,base);
      break;
    }
    case 'resetEdge':{
      insist(lib.edges.some(e=>keyOf(e)===req.key),'Cette relation personnelle est introuvable.');
      lib.edges=lib.edges.filter(e=>keyOf(e)!==req.key);break;
    }
    case 'plan':{
      const {read,targets,scope}=req.plan||{};
      insist(scope==='essential'||scope==='all');
      for(const list of [read,targets]){
        insist(Array.isArray(list)&&new Set(list).size===list.length);
        for(const book of list)requireId(book);
      }
      lib.plan={read,targets,scope};break;
    }
    default:throw new ReaderError('Opération inconnue.',400);
  }
}
function json(result,status=200){
  return Response.json(result,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'}});
}
const conflict='Votre bibliothèque a changé dans un autre onglet. Actualisez la page avant de réessayer.';
async function account(request,env){
  const db=env.DB;
  const identity=await reader(request,db);
  const get=request.method==='GET';
  if(!identity)return get?json({signed:false}):json({error:'Session expirée. Actualisez la page pour vous reconnecter.'},401);
  const {id,provider,username}=identity;
  const req=get?null:await readPost(request);
  const row=await db.prepare('SELECT library_id, revision, data FROM reader_libraries WHERE owner = ?').bind(id).first();
  const view=(library,revision,key,bookId)=>json({signed:true,provider,username,library,revision,key,bookId});
  if(get)return row?view(JSON.parse(row.data),row.revision,row.library_id):view(null);
  if(req.action==='register'){
    insist(provider==='chatgpt','Inscription invalide.',403);
    insist(!row,conflict,409);
    const library=fresh(req.name),key=crypto.randomUUID();
    if(req.plan)change(library,{action:'plan',plan:req.plan});
    const res=await db.prepare('INSERT INTO reader_libraries (owner, library_id, data) VALUES (?,?,?) ON CONFLICT(owner) DO NOTHING')
      .bind(id,key,JSON.stringify(library)).run();
    insist(res.meta.changes===1,conflict,409);
    return view(library,1,key);
  }
  insist(row,'Créez votre compte avant d’enregistrer.',403);
  insist(req.keyId===row.library_id && req.revision===row.revision,conflict,409);
  const library=JSON.parse(row.data),bookId=change(library,req);
  const data=JSON.stringify(library);
  insist(new TextEncoder().encode(data).length<=950000,'Votre bibliothèque a atteint sa capacité de stockage.',413);
  const res=await db.prepare('UPDATE reader_libraries SET data=?, revision=revision+1, updated_at=CURRENT_TIMESTAMP WHERE owner=? AND revision=? AND library_id=?')
      .bind(data,id,row.revision,row.library_id).run();
  insist(res.meta.changes===1,conflict,409);
  return view(library,row.revision+1,row.library_id,bookId);
}
