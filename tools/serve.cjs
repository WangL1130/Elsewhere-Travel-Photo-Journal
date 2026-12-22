// Local mirror of the Pages app. Only public/ is served. Run with Node 24+.
const fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {DatabaseSync}=require("node:sqlite");
const {randomBytes}=require("node:crypto");
const {Readable}=require("node:stream");
const base=path.resolve(__dirname,"../public");
const home=path.resolve(__dirname,"../private/author");
const types={html:"text/html; charset=utf-8",js:"text/javascript; charset=utf-8",css:"text/css; charset=utf-8",
  webp:"image/webp",jpg:"image/jpeg",json:"application/json",svg:"image/svg+xml",woff2:"font/woff2",ttf:"font/ttf"};
function openJournal(dir){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const keyPath=path.join(dir,"Author.key");
  const file=path.join(dir,"journal.sqlite");
  if(!fs.existsSync(keyPath)){
    if(fs.existsSync(file))throw Error("Restore Author.key before opening this journal.");
    fs.writeFileSync(keyPath,randomBytes(32).toString("hex"),{flag:"wx",mode:0o600});
  }
  const key=fs.readFileSync(keyPath,"utf8").trim();
  if(!/^[0-9a-f]{64}$/.test(key))throw Error("Invalid author key file.");
  const db=new DatabaseSync(file);
  db.exec(fs.readFileSync(path.join(__dirname,"schema.sql"),"utf8"));
  const adapter={prepare(sql){
    const stmt=db.prepare(sql);
    return {bind(...args){return {first:()=>stmt.get(...args)??null,run:()=>({meta:stmt.run(...args)})}}};
  }};
  return {db,env:{JOURNAL:adapter,AUTHOR_KEY:key}};
}
async function createServer(dir=home){
  const worker=(await import("./worker.mjs")).default;
  const {db,env}=openJournal(dir);
  const srv=http.createServer(async(req,res)=>{
    const host="127.0.0.1:"+srv.address().port;
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Frame-Options","DENY");
    res.setHeader("X-Content-Type-Options","nosniff");
    if(req.headers.host!==host){res.writeHead(403).end();return}
    try{
      const url=new URL(req.url,"http://"+host);
      if(url.origin!=="http://"+host){res.writeHead(403).end();return}
      if(url.pathname.startsWith("/api/")){
        const reqInit={method:req.method,headers:req.headers};
        if(req.method==="POST")Object.assign(reqInit,{body:Readable.toWeb(req),duplex:"half"});
        const result=await worker.fetch(new Request(url,reqInit),env);
        res.writeHead(result.status,Object.fromEntries(result.headers));
        res.end(Buffer.from(await result.arrayBuffer()));
        return;
      }
      if(!["GET","HEAD"].includes(req.method)){res.writeHead(405).end();return}
      const name=decodeURIComponent(url.pathname);
      if(name.includes("\\")||name.includes(":")||name.includes("\0"))throw Error();
      const file=fs.realpathSync(path.resolve(base,"."+(name==="/" ? "/index.html":name)));
      if(!file.startsWith(base+path.sep)||path.basename(file)==="_worker.js"||!fs.statSync(file).isFile())throw Error();
      res.setHeader("Content-Type",types[path.extname(file).slice(1)]||"application/octet-stream");
      if(file===path.join(base,"index.html")&&!fs.existsSync(path.join(base,"DEMO.txt"))){
        const html=fs.readFileSync(file,"utf8").replace("</head>", "<script>window.JOURNAL_API=true</script></head>");
        res.end(req.method==="HEAD"?undefined:html);return;
      }
      const {size,mtimeMs}=fs.statSync(file);
      if(name.startsWith("/assets/")){
        const tag='"'+size+'-'+Math.floor(mtimeMs)+'"';
        res.setHeader("ETag",tag);
        res.setHeader("Cache-Control","public, max-age=600");
        if(req.headers["if-none-match"]===tag){res.writeHead(304).end();return}
      }
      res.setHeader("Content-Length",size);
      if(req.method==="HEAD"){res.end();return}
      fs.createReadStream(file).on("error",()=>res.destroy()).pipe(res);
    }catch{res.writeHead(404).end()}
  });
  srv.on("close",()=>db.close());
  return srv;
}
module.exports={createServer};
if(require.main===module&&!fs.existsSync(path.join(base,"index.html")))throw Error("Run npm run build or npm run demo first.");
if(require.main===module)createServer().then(srv=>{
  srv.listen(Number(process.argv[2]??6248),"127.0.0.1",()=>console.log("Local http://127.0.0.1:"+srv.address().port+"/"));
  process.on("SIGINT",()=>srv.close());
});
