"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),crypto=require("node:crypto"),assert=require("node:assert/strict");

function walkFiles(dir,rel=""){
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    assert(!entry.isSymbolicLink(),"Refusing symbolic link in public output: "+entry.name);
    const next=rel?rel+"/"+entry.name:entry.name;
    if(entry.isDirectory())return walkFiles(path.join(dir,entry.name),next);
    return entry.isFile()?[next]:[];
  });
}

function verify(publicDir=path.resolve(__dirname,"../public")){
  const dir=path.resolve(publicDir);
  assert(fs.existsSync(path.join(dir,"index.html")),"Missing public/index.html. Run npm run build or npm run demo first.");
  assert(fs.existsSync(path.join(dir,"journal-data.js")),"Missing public/journal-data.js.");

  // Privacy & file hygiene audit across the entire public tree.
  const files=walkFiles(dir);
  const allowedExt=new Set([".html",".js",".css",".webp",".jpg",".svg",".ttf",".woff2",".txt",".json",""]);
  for(const rel of files){
    const base=path.basename(rel),ext=path.extname(base).toLowerCase();
    assert(!/\.(key|sqlite|sqlite3|pem|env|log)$/i.test(base)&&!/\.sqlite-/i.test(base),"Private secret or database leaked into public/: "+rel);
    assert(!/^(inventory|sources|journal)\.json$/i.test(base),"Private configuration leaked into public/: "+rel);
    assert(!base.startsWith(".")||base===".nojekyll","Unexpected dotfile in public/: "+rel);
    assert(allowedExt.has(ext)||base==="_headers"||base==="CNAME","Unexpected file type in public/: "+rel);
  }

  const html=fs.readFileSync(path.join(dir,"index.html"),"utf8");
  assert.doesNotMatch(html,/\{\{BRAND\}\}|\{\{AUTHOR\}\}|<!--\s*(?:social-preview|display-face)\s*-->/);
  assert.doesNotMatch(html,/studio\.js|archive\.js|exifr/i);
  for(const m of html.matchAll(/(?:src|href)="([a-zA-Z0-9._/-]+\.(?:css|js))"/g)){
    assert(fs.existsSync(path.join(dir,m[1])),"Missing referenced asset in index.html: "+m[1]);
  }

  // Execute the browser data + layout modules inside an isolated VM context.
  const sandbox={
    console,Math,Date,Intl,Set,Map,Array,Object,String,Number,Boolean,RegExp,Error,Promise,
    fetch:async p=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(dir,p),"utf8"))})
  };
  sandbox.window=sandbox;
  sandbox.globalThis=sandbox;
  const ctx=vm.createContext(sandbox);

  for(const scriptName of ["journal-data","content","catalog","gallery","reader","issue"]){
    const code=fs.readFileSync(path.join(dir,scriptName+".js"),"utf8");
    vm.runInContext(code,ctx,{filename:scriptName+".js"});
  }

  const api=vm.runInContext(`({
    ELSEWHERE: window.ELSEWHERE,
    journalContent: window.journalContent,
    photoEdition: window.photoEdition,
    routeIndex: window.routeIndex,
    photoCatalog: window.photoCatalog,
    matchesTheme,
    wallPlan,
    viewerCaption,
    printActions,
    book: {zineName,zineChapters,zineFrames,zinePlates,zineIds,zineCover,zineBackCover,zineMatch,zineArtPath,journalPage,contentsRow}
  })`,ctx);

  const {frames,places,spreads}=api.journalContent;
  ctx.works=frames;
  ctx.spreads=spreads;
  ctx.places=places;
  ctx.getPlace=id=>places.find(p=>p.id===id);
  ctx.numberLabel=i=>String(i).padStart(2,"0");
  ctx.photoCount=n=>n+(n===1?" photo":" photos");
  ctx.image=f=>'<img alt="print" src="'+f.src+'">';
  ctx.escapeText=s=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);

  const {published,sequence,categories}=api.photoCatalog;
  const order=spreads.slice(2).flat();
  assert.equal(published.length,api.ELSEWHERE.rows.length);
  assert.equal(order.length,published.length);
  assert.equal(new Set(order.map(f=>f.no)).size,order.length);
  assert.deepEqual([...categories],["Architecture","Landscapes","Documentary"]);

  // Dated photos without neighbour overrides remain chronological.
  const directTimed=sequence.filter(f=>f.shot&&!api.photoEdition.neighbours[f.no]).map(f=>f.shot);
  assert.deepEqual(directTimed,directTimed.slice().sort(),"Dated photographs must sort chronologically");

  // Verify every published photo's responsive WebPs, previews, revisions, and optional downloads.
  for(const f of order){
    assert(categories.includes(f.tags[0]),"Invalid category on photo "+f.no);
    const fullPath=path.join(dir,f.src);
    assert(fs.existsSync(fullPath)&&fs.statSync(fullPath).size>100,"Missing display WebP: "+f.src);
    const digest=crypto.createHash("sha256").update(fs.readFileSync(fullPath)).digest("hex").slice(0,8);
    assert.equal(f.assetQuery,"?v="+digest,"Revision hash mismatch on photo "+f.no);
    for(const w of [480,960]){
      const proofRel=f.src.replace("assets/","assets/proofs/").replace(".webp",`-${w}.webp`);
      assert(fs.existsSync(path.join(dir,proofRel))&&fs.statSync(path.join(dir,proofRel)).size>100,"Missing proof: "+proofRel);
    }
    const prevRel=f.src.replace(/^assets\/(work-\d+)\.webp$/,"assets/previews/$1.webp");
    assert(fs.existsSync(path.join(dir,prevRel))&&fs.statSync(path.join(dir,prevRel)).size>100,"Missing opening preview: "+prevRel);

    if(api.ELSEWHERE.downloads){
      const dlFile="Elsewhere-"+String(f.no).padStart(3,"0")+".jpg";
      const dlPath=path.join(dir,"assets/downloads",dlFile);
      assert(fs.existsSync(dlPath)&&fs.statSync(dlPath).size>500,"Missing watermarked download: "+dlFile);
      assert(api.viewerCaption(f,0,1).includes(`assets/downloads/${dlFile}${f.assetQuery}`));
    }else{
      assert(!api.viewerCaption(f,0,1).includes("download="));
    }
  }

  // Verify optional satellite maps.
  for(const p of api.ELSEWHERE.places.filter(pl=>pl.satellite)){
    const satPath=path.join(dir,"assets/satellite",p.id+".jpg");
    assert(fs.existsSync(satPath)&&fs.statSync(satPath).size>500,"Missing satellite image for "+p.id);
    assert(p.credit&&p.credit.trim(),"Missing satellite credit for "+p.id);
  }

  // Verify responsive wall masonry plan at all 6 viewport breakpoints.
  for(const [cols,width] of [[1,380],[2,520],[2,780],[3,840],[3,945],[3,1360]]){
    const gap=width*0.03,size=(width-(cols-1)*gap)/cols;
    for(const country of ["",...new Set(order.map(f=>f.country))]){
      for(const tag of ["","Featured",...categories]){
        const items=order.filter(f=>(!country||f.country===country)&&api.matchesTheme(f,tag));
        if(!items.length)continue;
        const ratios=items.map(f=>f.width/f.height),heights=ratios.map(r=>size/r+104);
        const {slots,top,rows}=api.wallPlan(heights,ratios,cols,width,gap);
        const ends=Array(cols).fill(0);
        slots.forEach(({x,y},i)=>{
          const col=Math.round(x/(size+gap));
          assert(y>=ends[col]-0.01&&y>=(slots[i-1]?.y||0)-0.01);
          ends[col]=y+heights[i];
        });
        assert(Math.max(...ends)<=top+0.01);
        let idx=slots.length;
        for(const row of rows){
          assert(row.reduce((s,w)=>s+w,0)+gap*(row.length-1)<=width+0.01);
          const h=row[0]/ratios[idx];
          for(const w of row)assert(Math.abs(w/ratios[idx++]-h)<0.01);
        }
        assert.equal(idx,items.length);
      }
    }
  }

  // Verify magazine chapters, plates, previews, and desktop/mobile spread rendering.
  const {book}=api;
  const selected=book.zineFrames();
  assert(book.zineChapters.length>=1&&book.zineChapters.length<=3);
  assert.equal(selected.length,book.zineIds.length);
  assert.equal(new Set(book.zineIds).size,book.zineIds.length);
  for(const no of new Set([book.zineCover,...book.zineIds])){
    const art=path.join(dir,book.zineArtPath(no));
    const thumb=path.join(dir,`assets/previews/plate-${no}.webp`);
    assert(fs.existsSync(art)&&fs.statSync(art).size>500,"Missing magazine plate: "+no);
    assert(fs.existsSync(thumb)&&fs.statSync(thumb).size>100,"Missing magazine preview: "+no);
  }
  assert(frames[book.zineBackCover],"Unknown back cover photo");

  for(const [i,f] of selected.entries()){
    const row=book.contentsRow(f,i);
    assert(row.includes(`assets/previews/plate-${f.no}.webp`));
    assert(row.includes(`data-jump="${f.no}"`));
  }

  const totalPages=selected.length+4;
  for(const single of [true,false]){
    let all="";
    for(let k=1;k<=selected.length+3;k++){
      const f=selected[k-4],side=single?1:k%2;
      const page=book.journalPage({f,side,folio:ctx.numberLabel(k),single,order:selected,spreadIndex:single?k-1:Math.floor(k/2)});
      assert(!/undefined|NaN|\bnull\b/.test(page),"Malformed magazine page HTML on page "+k);
      if(k===1)assert(page.includes("z-cover")&&page.includes(book.zineArtPath(book.zineCover)));
      if(k===2)assert(page.includes("z-titlepage"));
      if(k===3){
        assert.deepEqual([...page.matchAll(/data-plate="(\d+)"/g)].map(m=>+m[1]),[...book.zineIds]);
      }
      all+=page;
    }
    const closingSpread=single?totalPages-1:Math.ceil((selected.length+3)/2);
    const last=book.journalPage({folio:ctx.numberLabel(totalPages),single,order:selected,spreadIndex:closingSpread,backCover:true,side:single?1:0});
    assert.match(last,/z-back-cover/);
    assert(last.includes(frames[book.zineBackCover].src));
    if(!single)assert.match(book.journalPage({folio:ctx.numberLabel(totalPages),single,order:selected,spreadIndex:closingSpread,backCover:true,side:1}),/cover-void/);
    all+=last;
    assert.equal([...all.matchAll(/z-back-cover/g)].length,1);
  }

  return {
    photos:order.length,
    places:places.length,
    journeys:api.routeIndex.journeys.length,
    plates:selected.length,
    chapters:book.zineChapters.length,
    pages:totalPages
  };
}

module.exports={verify};

if(require.main===module){
  try{
    const target=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,"../public");
    const stats=verify(target);
    console.log(`OK | ${stats.photos} photos · ${stats.places} photo places · ${stats.journeys} journeys · ${stats.plates} plates in ${stats.chapters} chapters (${stats.pages} pages on desktop & mobile)`);
  }catch(err){
    console.error(err.message||err);
    process.exitCode=1;
  }
}
