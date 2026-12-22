// Cloudflare Pages advanced mode. No account creation or keys in public assets.
const json=(result,status=200,extra={})=>Response.json(result,{status,headers:{
  "Cache-Control":"private, no-store", "Vary":"Cookie", "X-Content-Type-Options":"nosniff", ...extra
}});
const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
async function digest(value){
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))));
}
const valid=value=>typeof value==="string"&&/^[0-9a-f]{64}$/.test(value);
const lifetime=7*24*3600;
async function payload(req){
  if(!req.body||Number(req.headers.get("Content-Length"))>24000)return null;
  const reader=req.body.getReader();
  let len=0,body="";
  const decoder=new TextDecoder();
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    if((len+=value.byteLength)>24000){await reader.cancel();return null}
    body+=decoder.decode(value,{stream:true});
  }
  try{return JSON.parse(body+decoder.decode())}catch{return null}
}
async function journal(req,env,url){
  const db=env.JOURNAL,key=env.AUTHOR_KEY;
  if(!db||!valid(key))return json({error:"Journal unavailable"},503);
  const local=url.hostname==="127.0.0.1"&&url.protocol==="http:";
  if(!local&&url.protocol!=="https:")return json({},403);
  const cookieName=local?"elsewhere_author":"__Host-elsewhere_author";
  const cookie=(value,age)=>({"Set-Cookie":cookieName+"="+value+"; Max-Age="+age+
    "; Path=/; HttpOnly; SameSite=Strict"+(local?"":"; Secure")});
  const path=url.pathname;
  if(req.method!=="GET"){
    if(req.method!=="POST")return json({},405);
    if(req.headers.get("Origin")!==url.origin||req.headers.get("Content-Type")?.split(";")[0]!=="application/json")
      return json({},403);
  }
  const now=Date.now();
  const hashSession=token=>digest(key+"."+token);
  if(path==="/api/login"&&req.method==="POST"){
    const supplied=(await payload(req))?.key;
    if(!valid(supplied)||await digest(supplied)!==await digest(key))return json({error:"Invalid key"},401);
    const token=random();
    await db.prepare("DELETE FROM author_sessions WHERE expires_at <= ?").bind(now).run();
    await db.prepare("INSERT INTO author_sessions(token_hash,expires_at) VALUES (?,?)")
      .bind(await hashSession(token),now+lifetime*1000).run();
    return json({author:true},200,cookie(token,lifetime));
  }
  const token=(req.headers.get("Cookie")||"").split(/;\s*/).find(t=>t.startsWith(cookieName+"="))?.slice(cookieName.length+1);
  const hash=valid(token)?await hashSession(token):null;
  if(path==="/api/logout"&&req.method==="POST"){
    if(hash)await db.prepare("DELETE FROM author_sessions WHERE token_hash=?").bind(hash).run();
    return json({author:false},200,cookie("",0));
  }
  const author=!!(hash&&await db.prepare("SELECT 1 FROM author_sessions WHERE token_hash=? AND expires_at>?").bind(hash,now).first());
  if(path==="/api/session"&&req.method==="GET")return json({author});
  const id=Number(/^\/api\/notes\/([1-9]\d{0,5})$/.exec(path)?.[1]);
  if(!id)return json({},404);
  if(req.method==="GET"){
    // An unpublished photo and a private entry have identical guest responses.
    // Only fetch the text when the reader actually turns the photo over.
    const fields=url.searchParams.get("preview")==="1"?"1 AS available":author?"body,visibility,revision":"body";
    const sql="SELECT "+fields+" FROM photo_notes WHERE photo_id=?"+(author?"":" AND visibility='public'");
    const note=await db.prepare(sql).bind(id).first();
    return json({author,note:note||null});
  }
  if(!author)return json({error:"Sign in required"},401);
  const data=await payload(req);
  if(!data||!(data.revision===null||valid(data.revision)))return json({},400);
  const revision=random();
  let query,note=null;
  if(data.remove===true&&data.revision){
    query=db.prepare("DELETE FROM photo_notes WHERE photo_id=? AND revision=?").bind(id,data.revision);
  }else{
    const body=typeof data.body==="string"?data.body.trim():"",visibility=data.visibility;
    if(!body||body.length>4000||body.includes("\0")||!["private","public"].includes(visibility))return json({},400);
    note={body,visibility,revision};
    query=data.revision?
      db.prepare("UPDATE photo_notes SET body=?,visibility=?,revision=? WHERE photo_id=? AND revision=?")
        .bind(body,visibility,revision,id,data.revision):
      db.prepare("INSERT OR IGNORE INTO photo_notes(photo_id,body,visibility,revision) VALUES (?,?,?,?)")
        .bind(id,body,visibility,revision);
  }
  if((await query.run()).meta.changes!==1)return json({error:"Note changed"},409);
  return json({author:true,note});
}
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(!url.pathname.startsWith("/api/")){
      const res=await env.ASSETS.fetch(request);
      if(env.JOURNAL&&valid(env.AUTHOR_KEY)&&(url.pathname==="/"||url.pathname==="/index.html")&&res.headers.get("Content-Type")?.includes("text/html")){
        const html=(await res.text()).replace("</head>","<script>window.JOURNAL_API=true</script></head>");
        return new Response(html,{status:res.status,headers:res.headers});
      }
      return res;
    }
    try{return await journal(request,env,url)}catch{return json({error:"Journal unavailable"},503)}
  }
};
