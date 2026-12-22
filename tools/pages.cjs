"use strict";
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const {verify}=require("./verify.cjs");
const repoRoot=path.resolve(__dirname,"..");

function walkRel(dir,prefix=""){
  return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,"en")).flatMap(e=>{
    const rel=prefix?prefix+"/"+e.name:e.name;
    if(e.isDirectory())return walkRel(path.join(dir,e.name),rel);
    return e.isFile()?[rel]:[];
  });
}

function prepareStatic(options={}){
  const publicDir=path.resolve(options.publicDir||path.join(repoRoot,"public"));
  const allowDemo=options.allowDemo===true;
  if(!allowDemo&&fs.existsSync(path.join(publicDir,"DEMO.txt"))){
    throw Error("public/ currently holds the sample demo build. Run `npm run build` with your own journal.json before publishing (or pass --demo to publish the demo).");
  }
  const stats=verify(publicDir);
  const outDir=path.resolve(options.outDir);
  assert(outDir!==publicDir&&!outDir.startsWith(publicDir+path.sep),"Choose an export directory outside public/.");
  fs.rmSync(outDir,{recursive:true,force:true});
  fs.mkdirSync(outDir,{recursive:true});

  const includeWorker=options.includeWorker===true;
  for(const rel of walkRel(publicDir)){
    if(rel==="DEMO.txt")continue;
    if(!includeWorker&&(rel==="_worker.js"||rel==="_headers"))continue;
    const dest=path.join(outDir,rel);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.copyFileSync(path.join(publicDir,rel),dest);
  }
  if(!includeWorker){
    fs.writeFileSync(path.join(outDir,".nojekyll"),"");
  }
  if(options.cname){
    const domain=String(options.cname).trim().toLowerCase();
    assert(/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain),"Invalid custom domain for CNAME: "+domain);
    fs.writeFileSync(path.join(outDir,"CNAME"),domain+"\n");
  }
  return {outDir,stats};
}

function git(args,cwd=repoRoot,extraEnv={},input=undefined,quiet=false){
  return execFileSync("git",["-c","core.autocrlf=false",...args],{
    cwd,
    input,
    stdio:quiet?["pipe","pipe","ignore"]:["pipe","pipe","pipe"],
    env:{...process.env,...extraEnv},
    encoding:"utf8"
  }).trim();
}

function parseGithubPagesUrl(remoteUrl){
  const m=/github\.com[:/]([^/]+)\/([^/.]+)(?:\.git)?$/i.exec(remoteUrl||"");
  if(!m)return "";
  const owner=m[1],repo=m[2];
  if(repo.toLowerCase()===`${owner.toLowerCase()}.github.io`)return `https://${owner}.github.io/`;
  return `https://${owner}.github.io/${repo}/`;
}

function publishBranch(options={}){
  const cwd=path.resolve(options.root||repoRoot);
  const branch=options.branch||"gh-pages";
  assert(/^[A-Za-z0-9._/-]+$/.test(branch)&&!branch.includes(".."),"Invalid branch name: "+branch);

  const stageBase=fs.mkdtempSync(path.join(os.tmpdir(),"elsewhere-pages-"));
  const stageDir=path.join(stageBase,"site");
  const indexFile=path.join(stageBase,"git-index");
  try{
    const {stats}=prepareStatic({
      publicDir:options.publicDir||path.join(cwd,"public"),
      outDir:stageDir,
      allowDemo:options.allowDemo,
      cname:options.cname,
      includeWorker:false
    });

    const env={GIT_INDEX_FILE:indexFile};
    const relFiles=walkRel(stageDir);
    if(relFiles.length){
      const absPaths=relFiles.map(r=>path.join(stageDir,r)).join("\n")+"\n";
      const hashes=git(["hash-object","-w","--stdin-paths"],cwd,env,absPaths).split(/\r?\n/);
      assert.equal(hashes.length,relFiles.length,"Failed to hash staged files");
      const indexInfo=relFiles.map((r,i)=>`100644 ${hashes[i]}\t${r}`).join("\n")+"\n";
      git(["update-index","--index-info"],cwd,env,indexInfo);
    }
    const tree=git(["write-tree"],cwd,env);
    let parentArgs=[];
    try{
      const prev=git(["rev-parse","--verify",`refs/heads/${branch}`],cwd,{},undefined,true);
      if(prev)parentArgs=["-p",prev];
    }catch{}
    const commit=git(["commit-tree",tree,...parentArgs,"-m",options.message||"Publish Elsewhere static journal"],cwd,env);
    git(["update-ref",`refs/heads/${branch}`,commit],cwd);

    let remoteUrl="";
    try{remoteUrl=git(["remote","get-url","origin"],cwd,{},undefined,true)}catch{}
    if(options.push){
      assert(remoteUrl,"Configure a GitHub remote first: git remote add origin https://github.com/<you>/<repo>.git");
      execFileSync("git",["push","origin",`${branch}:${branch}`,"--force"],{cwd,stdio:"inherit"});
    }
    return {branch,commit:commit.slice(0,7),pushed:!!options.push,pagesUrl:parseGithubPagesUrl(remoteUrl),stats};
  }finally{
    fs.rmSync(stageBase,{recursive:true,force:true});
  }
}

module.exports={prepareStatic,publishBranch,parseGithubPagesUrl};

if(require.main===module){
  try{
    const args=process.argv.slice(2);
    const allowDemo=args.includes("--demo");
    const push=args.includes("--push");
    const includeWorker=args.includes("--cloudflare");
    const val=flag=>{const i=args.indexOf(flag);return i>=0?args[i+1]:undefined};
    const out=val("--out"),branch=val("--branch")||"gh-pages",cname=val("--cname");

    if(out){
      const {outDir,stats}=prepareStatic({outDir:out,allowDemo,cname,includeWorker});
      console.log(`Exported ${stats.photos} photos & ${stats.plates} plates to ${outDir} (private/ excluded).`);
    }else{
      const res=publishBranch({branch,push,allowDemo,cname});
      console.log(`Prepared clean static snapshot (${res.stats.photos} photos, ${res.stats.plates} magazine plates) on branch '${res.branch}' (${res.commit}).`);
      if(res.pushed){
        console.log(`Pushed '${res.branch}' to origin.${res.pagesUrl?" Enable GitHub Pages (Deploy from branch: "+res.branch+" / root) -> "+res.pagesUrl:""}`);
      }else{
        console.log(`To publish on GitHub Pages, run: npm run pages -- --push`);
        if(res.pagesUrl)console.log(`Expected GitHub Pages URL: ${res.pagesUrl}`);
      }
    }
  }catch(err){
    console.error(err.message||err);
    process.exitCode=1;
  }
}
