"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {createServer}=require("./serve.cjs");
(async()=>{
  const root=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"elsewhere-notes-"));
  let server,url,cookie="";
  const open=async()=>{
    server=await createServer(root);
    await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
    url="http://127.0.0.1:"+server.address().port;
  };
  const close=async()=>new Promise(resolve=>server.close(resolve));
  async function call(route,body,asOwner=false,status=200,origin=url){
    const headers={Origin:origin,"Content-Type":"application/json"};
    if(asOwner)headers.Cookie=cookie;
    const res=await fetch(url+"/api/"+route,{headers,method:body?"POST":"GET",body:JSON.stringify(body)});
    assert.equal(res.status,status,route+" status");
    assert.match(res.headers.get("cache-control"),/no-store/);
    if(route==="login"&&status===200){
      const header=res.headers.get("set-cookie");
      assert.match(header,/HttpOnly/);assert.match(header,/SameSite=Strict/);
      cookie=header.split(";")[0];
    }
    return res.json();
  }
  try{
    const worker=(await import("./worker.mjs")).default;
    const site="https://example.invalid",session=new Request(site+"/api/session");
    // Direct calls to the Worker, no external network, no production bindings.
    const unavailable=await worker.fetch(session,{});
    assert.equal(unavailable.status,503);
    assert.match(unavailable.headers.get("Cache-Control"),/no-store/);
    const assets={fetch:r=>new Response(new URL(r.url).pathname)};
    assert.equal(await (await worker.fetch(new Request(site+"/journal.js"),{ASSETS:assets})).text(),"/journal.js");
    await open();
    const key=fs.readFileSync(path.join(root,"Author.key"),"utf8");
    const env={AUTHOR_KEY:key,JOURNAL:{prepare:()=>({bind:()=>({run:()=>({meta:{changes:1}})})})}};
    const secureLogin=await worker.fetch(new Request(site+"/api/login",{
      method:"POST",headers:{"Content-Type":"application/json",Origin:site},body:JSON.stringify({key})
    }),env);
    assert.equal(secureLogin.status,200);
    const secureCookie=secureLogin.headers.get("set-cookie");
    assert.match(secureCookie,/^__Host-elsewhere_author=/);
    assert.match(secureCookie,/; Secure/);
    assert.equal((await worker.fetch(new Request("http://example.invalid/api/session"),env)).status,403);
    const sample={body:"水边\nA quiet evening. <script>alert(1)</script>",visibility:"private",revision:null};
    const target="notes/209";
    for(const file of ["Author.key","journal.sqlite","_worker.js","studio.js","archive.js"]){
      const r=await fetch(url+"/"+file);assert.equal(r.status,404);
    }
    const none=await call(target);
    assert.deepEqual(none,{author:false,note:null});
    await call("login",{key:"b".repeat(64)},false,401);
    await call("login",{key},false,403,"https://other.invalid");
    await call(target,sample,false,401);
    await call("login",{key});
    await call(target,sample,true,403,"https://other.invalid");
    await call(target,{...sample,body:"  "},true,400);
    await call(target,{...sample,body:"x".repeat(4001)},true,400);
    await call(target,{...sample,visibility:"unknown"},true,400);
    const first=(await call(target,sample,true)).note;
    assert.equal(first.visibility,"private");
    assert.deepEqual(await call(target),none);
    assert.deepEqual(await call(target+"?preview=1"),none);
    assert.deepEqual((await call(target+"?preview=1",undefined,true)).note,{available:1});
    assert.equal((await call("notes/210",undefined,true)).note,null);
    await close();await open();
    assert.deepEqual((await call(target,undefined,true)).note,first);
    await call(target,sample,true,409);
    const published=(await call(target,{...first,visibility:"public"},true)).note;
    assert.deepEqual(await call(target+"?preview=1"),{author:false,note:{available:1}});
    assert.deepEqual(await call(target),{author:false,note:{body:sample.body}});
    await call(target,{...first,remove:true},true,409);
    await call(target,{...published,remove:true},false,401);
    const again=(await call(target,{...published,visibility:"private"},true)).note;
    assert.deepEqual(await call(target),none);
    await call("logout",{},true);
    assert.deepEqual(await call(target,undefined,true),none);
    await call(target,again,true,401);
    await call("login",{key});
    await call(target,{revision:again.revision,remove:true},true);
    assert.equal((await call(target,undefined,true)).note,null);
    console.log("OK | Worker fallback, HTTPS cookies, sign-in, origin check, SQLite restart, privacy, edit conflicts, publish, revoke, logout and delete.");
  }finally{
    if(server?.listening)await close();
    for(const name of ["Author.key","journal.sqlite","journal.sqlite-journal","journal.sqlite-wal","journal.sqlite-shm"]){
      const file=path.join(root,name);if(fs.existsSync(file))fs.unlinkSync(file);
    }
    fs.rmdirSync(root);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
