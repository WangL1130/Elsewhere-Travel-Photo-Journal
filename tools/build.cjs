"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),assert=require("node:assert/strict");
const sharp=require("sharp"),exifr=require("./exifr.cjs"),model=require("./model.cjs");
const repoRoot=path.resolve(__dirname,"..");

const escHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const pad2=n=>String(n).padStart(2,"0");
const pad3=n=>String(n).padStart(3,"0");
const sha8=buf=>crypto.createHash("sha256").update(buf).digest("hex").slice(0,8);

function safeInside(baseDir,relPath,label="file"){
  assert(typeof relPath==="string"&&relPath.trim()&&!relPath.includes("\\")&&!relPath.includes("\0")&&!path.isAbsolute(relPath),`Invalid ${label} path: ${relPath}`);
  const realBase=fs.realpathSync(baseDir);
  const candidate=path.resolve(realBase,relPath);
  assert(candidate.startsWith(realBase+path.sep)&&fs.existsSync(candidate),`Missing ${label}: ${relPath}`);
  const realFile=fs.realpathSync(candidate);
  assert(realFile.startsWith(realBase+path.sep)&&fs.statSync(realFile).isFile(),`Unsafe ${label}: ${relPath}`);
  return realFile;
}

function findOptionalMedia(dir,stems){
  if(!fs.existsSync(dir))return null;
  const realBase=fs.realpathSync(dir);
  for(const stem of stems){
    for(const ext of ["jpg","jpeg","png","webp","avif","tif","tiff"]){
      const full=path.join(realBase,`${stem}.${ext}`);
      if(fs.existsSync(full)){
        const real=fs.realpathSync(full);
        if(real.startsWith(realBase+path.sep)&&fs.statSync(real).isFile())return real;
      }
    }
  }
  return null;
}

function truncateText(str,maxChars){
  const s=String(str||"").trim();
  return s.length<=maxChars?s:s.slice(0,maxChars-1).trimEnd()+"…";
}

async function composeAutoPlate(photoBuf,title,city){
  const W=1400,H=1980;
  const resized=await sharp(photoBuf)
    .resize({width:900,height:820,fit:"inside",withoutEnlargement:true})
    .toBuffer({resolveWithObject:true});
  const iw=resized.info.width,ih=resized.info.height;
  const left=Math.round((W-iw)/2),top=Math.round(990-ih/2);
  const captionY=top+ih+52,cityY=captionY+34;
  const safeTitle=escHtml(truncateText(title,54));
  const safeCity=escHtml(truncateText(city,36).toUpperCase());
  const dots=[430,456,482,top+ih+18,top+ih+112,top+ih+138]
    .filter(y=>y<top-20||y>cityY+16)
    .map(y=>`<circle cx="${left+16}" cy="${y}" r="1.7" fill="#6b5e4c" opacity="0.55"/>`).join("");
  const bgSvg=`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="warm" cx="38%" cy="24%" r="78%">
        <stop offset="0%" stop-color="#f8ecd6"/>
        <stop offset="68%" stop-color="#f3e3c6"/>
        <stop offset="100%" stop-color="#ead7b7"/>
      </radialGradient>
      <filter id="drop" x="-8%" y="-8%" width="116%" height="116%">
        <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#2c2113" flood-opacity="0.14"/>
      </filter>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#warm)"/>
    ${dots}
    <rect x="${left-14}" y="${top-14}" width="${iw+28}" height="${ih+28}" rx="2" fill="#fbf5e9" stroke="#dccbb0" stroke-width="1" filter="url(#drop)"/>
    <text x="${left+iw}" y="${captionY}" text-anchor="end" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="25" fill="#2f281e">${safeTitle}</text>
    <text x="${left+iw}" y="${cityY}" text-anchor="end" font-family="'Courier New', Georgia, monospace" font-size="17" letter-spacing="3" fill="#6d6558">${safeCity}</text>
  </svg>`;
  return sharp(Buffer.from(bgSvg))
    .composite([{input:resized.data,left,top}])
    .jpeg({quality:88,mozjpeg:true})
    .toBuffer();
}

async function fitCustomPlate(sourceBytes){
  const rotated=await sharp(sourceBytes,{limitInputPixels:160000000}).rotate().toBuffer({resolveWithObject:true});
  const {width,height}=rotated.info;
  const ratio=width/height;
  // Native 3:5 zine posters (e.g. gc-minimal-zine-poster) and standard portrait ratios [0.55..0.82]
  // center-crop seamlessly into full-bleed A4 (0.707) without flat side bars.
  if(ratio>=0.55&&ratio<=0.82){
    return sharp(rotated.data)
      .resize(1400,1980,{fit:"cover",position:"centre"})
      .jpeg({quality:88,mozjpeg:true})
      .toBuffer();
  }
  // For square, landscape, or extreme ratios, preserve full artwork on a paper tone sampled from the corner.
  let bg="#f5e6cc";
  try{
    const sample=await sharp(rotated.data)
      .extract({left:0,top:0,width:Math.min(16,width),height:Math.min(16,height)})
      .stats();
    const [r,g,b]=sample.channels.slice(0,3).map(c=>Math.round(c.mean));
    if(Number.isFinite(r)&&Number.isFinite(g)&&Number.isFinite(b))bg={r,g,b,alpha:1};
  }catch{}
  return sharp(rotated.data)
    .resize(1400,1980,{fit:"contain",background:bg})
    .jpeg({quality:88,mozjpeg:true})
    .toBuffer();
}

async function composeWatermarkedJpeg(webpBuf,width,height,copyrightText){
  const size=Math.max(16,Math.round(Math.min(width,height)*0.022));
  const y=height-Math.max(Math.round(height*0.036),Math.round(size*1.8));
  const label=escHtml(copyrightText);
  const svg=`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <text x="${Math.round(width/2)}" y="${y+1}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${size}" letter-spacing="1.2" fill="#16130f" fill-opacity="0.36">${label}</text>
    <text x="${Math.round(width/2)}" y="${y}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${size}" letter-spacing="1.2" fill="#fffdf6" fill-opacity="0.56">${label}</text>
  </svg>`;
  return sharp(webpBuf).composite([{input:Buffer.from(svg),left:0,top:0}]).jpeg({quality:92,mozjpeg:true}).toBuffer();
}

function demoConfig(){
  return {
    brand:"Elsewhere",
    author:"Sample Edition",
    tagline:"Your Life is Elsewhere",
    downloads:false,
    places:[
      {id:"lisbon",name:"Lisbon",country:"Portugal",coords:[38.7169,-9.1399]},
      {id:"seville",name:"Seville",country:"Spain",coords:[37.3891,-5.9845]},
      {id:"nice",name:"Nice",country:"France",coords:[43.6959,7.2714]},
      {id:"venice",name:"Venice",country:"Italy",coords:[45.4342,12.3388]},
      {id:"vienna",name:"Vienna",country:"Austria",coords:[48.2082,16.3738]},
      {id:"kyoto",name:"Kyoto",country:"Japan",coords:[35.0116,135.7681]}
    ],
    journeys:[
      {
        id:"mediterranean",
        name:"Atlantic to Lagoon",
        month:"Apr 2026",
        visits:["lisbon","seville","nice","venice"],
        legs:[
          {kind:"coach",date:"03 Apr",from:{place:"lisbon",title:"Lisbon Oriente",code:"LIS"},to:{place:"seville",title:"Seville Plaza de Armas",code:"SVQ"}},
          {kind:"flight",date:"06 Apr",from:{place:"seville",title:"Seville Airport",code:"SVQ"},to:{place:"nice",title:"Nice Côte d'Azur",code:"NCE"}},
          {kind:"train",date:"09 Apr",from:{place:"nice",title:"Nice-Ville",code:"Nice"},to:{place:"venice",title:"Venezia Santa Lucia",code:"Venezia"}}
        ]
      },
      {
        id:"eastward",
        name:"Danube & Kamo River",
        month:"Oct 2026",
        visits:["venice","vienna","kyoto"],
        legs:[
          {kind:"train",date:"14 Oct",from:{place:"venice",title:"Venezia Santa Lucia",code:"Venezia"},to:{place:"vienna",title:"Wien Hauptbahnhof",code:"Wien"}},
          {kind:"flight",date:"18 Oct",from:{place:"vienna",title:"Vienna International",code:"VIE"},to:{place:"kyoto",title:"Kansai International",code:"KIX"}}
        ]
      }
    ],
    photos:[
      {id:1,place:"lisbon",date:"2026-04-02",tag:"A",label:"Miradouro de Santa Luzia",title:"Tagus morning",featured:true,stamp:true,
        publicNote:"Morning light over Alfama before the first tram climbed the hill."},
      {id:2,place:"lisbon",date:"2026-04-02",tag:"D",label:"Alfama Tramline",title:"Yellow car at the bend"},
      {id:3,place:"seville",date:"2026-04-04",tag:"A",label:"Plaza de España",title:"Arcades in shade",featured:true,stamp:true},
      {id:4,place:"nice",date:"2026-04-07",tag:"L",label:"Promenade des Anglais",title:"A seat for the sea",featured:true,stamp:true},
      {id:5,place:"nice",date:"2026-04-08",tag:"L",label:"Baie des Anges",title:"Pebbles at noon"},
      {id:6,place:"venice",date:"2026-04-10",tag:"D",label:"Grand Canal",title:"One quiet stroke",featured:true,stamp:true},
      {id:7,place:"venice",date:"2026-04-11",tag:"A",label:"Doge's Palace",title:"Stone lace"},
      {id:8,place:"vienna",date:"2026-04-15",tag:"A",label:"Kunsthistorisches Museum",title:"Under the cupola",featured:true,stamp:true},
      {id:9,place:"kyoto",date:"2026-10-19",tag:"L",label:"Kamo River",title:"Stepping stones",featured:true,stamp:true},
      {id:10,place:"kyoto",date:"2026-10-20",tag:"D",label:"Higashiyama Lane",title:"Lanterns at dusk"}
    ],
    issue:{
      title:"Between Two Seas",
      period:"Apr — Oct 2026",
      volume:"Vol. 01",
      deck:"Ten photographs from Lisbon to Kyoto",
      preface:"In Lisbon, the first tram climbs through Alfama.\nIn Nice, a chair waits above the tide.\nIn Kyoto, lanterns gather along the Kamo.",
      cover:4,
      back:9,
      chapters:[
        {name:"Southern Light",ids:[1,2,3,4,5]},
        {name:"Lagoon to Kyoto",ids:[6,7,8,9,10]}
      ]
    }
  };
}

async function renderDemoPhoto(item,index){
  const portrait=[2,4,8,10].includes(item.id);
  const w=portrait?1280:1760,h=portrait?1760:1180;
  const palettes=[
    ["#d7e4ec","#8fb3c9","#c97d5d","#2f3e48"],
    ["#f2e2c6","#d9a45b","#8f4b36","#2b241e"],
    ["#ebd8c0","#c87d55","#6d3b2c","#291f1a"],
    ["#cfe2f2","#4d88c4","#143c94","#1f2e3d"],
    ["#d9edf2","#5ca4b8","#d8ccb8","#263840"],
    ["#dfd8c8","#7c989e","#364b52","#1f2628"],
    ["#eee4d3","#c4a78a","#7d5d47","#2f2620"],
    ["#e4dfd7","#8c7e6d","#4b4239","#211d18"],
    ["#dce5dc","#729383","#355246","#1d2923"],
    ["#d4cfda","#7a6b7d","#c98a5b","#201c24"]
  ];
  const [sky,mid,accent,deep]=palettes[index%palettes.length];
  const sunX=Math.round(w*(0.28+(index%4)*0.16)),sunY=Math.round(h*(0.28+(index%3)*0.08));
  const horizon=Math.round(h*0.62);
  const svg=`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${sky}"/>
        <stop offset="62%" stop-color="${mid}"/>
        <stop offset="100%" stop-color="${deep}"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#g)"/>
    <circle cx="${sunX}" cy="${sunY}" r="${Math.round(Math.min(w,h)*0.11)}" fill="#fffaf0" opacity="0.62"/>
    <path d="M0 ${horizon} Q ${Math.round(w*0.28)} ${horizon-90} ${Math.round(w*0.56)} ${horizon-20} T ${w} ${horizon-45} L ${w} ${h} L 0 ${h} Z" fill="${accent}" opacity="0.52"/>
    <path d="M0 ${horizon+75} Q ${Math.round(w*0.42)} ${horizon+15} ${w} ${horizon+65} L ${w} ${h} L 0 ${h} Z" fill="${deep}" opacity="0.82"/>
    <rect x="${Math.round(w*0.08)}" y="${Math.round(h*0.08)}" width="${Math.round(w*0.84)}" height="${Math.round(h*0.84)}" fill="none" stroke="#fffdf8" stroke-opacity="0.22" stroke-width="2"/>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({quality:86}).toBuffer();
}

function resolveConfigPath(root,privateDir,explicitPath){
  if(explicitPath)return path.resolve(root,explicitPath);
  const rootJson=path.join(root,"journal.json");
  const privJson=path.join(privateDir,"journal.json");
  const hasRoot=fs.existsSync(rootJson),hasPriv=fs.existsSync(privJson);
  if(hasRoot&&hasPriv)throw Error("Keep a single configuration file: either journal.json or private/journal.json.");
  if(hasRoot)return rootJson;
  if(hasPriv)return privJson;
  throw Error("Missing journal.json. Put photos in private/photos/ and itineraries in private/trips/, run npm run scan, or preview with npm run demo.");
}

function cleanStaleFiles(dir,keepSet){
  if(!fs.existsSync(dir))return;
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    if(entry.isFile()&&!keepSet.has(entry.name))fs.unlinkSync(path.join(dir,entry.name));
  }
}

function normalizeGear(rawGear,exif){
  if(Array.isArray(rawGear)){
    const [cam,shutter,aperture,iso]=rawGear;
    return [
      cam?String(cam).trim().slice(0,48):"",
      Number.isFinite(shutter)&&shutter>0?Number(shutter):null,
      Number.isFinite(aperture)&&aperture>0?Number(aperture):null,
      Number.isFinite(iso)&&iso>0?Math.round(iso):null
    ];
  }
  if(!exif)return [];
  const row=[
    exif.Model?String(exif.Model).trim().slice(0,48):"",
    Number.isFinite(exif.ExposureTime)&&exif.ExposureTime>0?Number(exif.ExposureTime):null,
    Number.isFinite(exif.FNumber)&&exif.FNumber>0?Number(exif.FNumber):null,
    Number.isFinite(exif.ISO)&&exif.ISO>0?Math.round(exif.ISO):null
  ];
  return row.some(Boolean)?row:[];
}

async function build(options={}){
  const root=options.root?path.resolve(options.root):repoRoot;
  const siteDir=options.siteDir||path.join(repoRoot,"site");
  const sharedAssetsDir=options.assetsDir||path.join(repoRoot,"assets");
  const privateDir=options.privateDir?path.resolve(options.privateDir):path.join(root,"private");
  const outDir=options.outDir?path.resolve(options.outDir):path.join(root,"public");
  const isDemo=options.demo===true;

  const raw=isDemo?demoConfig():(options.data||JSON.parse(fs.readFileSync(resolveConfigPath(root,privateDir,options.config),"utf8")));
  const edition=model(raw);
  const placeMap=new Map(edition.places.map(p=>[p.id,p]));

  const prevDemo=fs.existsSync(path.join(outDir,"DEMO.txt"));
  if(fs.existsSync(outDir)&&(prevDemo!==isDemo||options.clean===true)){
    fs.rmSync(outDir,{recursive:true,force:true});
  }

  const assetsOut=path.join(outDir,"assets");
  const proofsOut=path.join(assetsOut,"proofs");
  const previewsOut=path.join(assetsOut,"previews");
  const veilOut=path.join(assetsOut,"veil");
  const downloadsOut=path.join(assetsOut,"downloads");
  const satOut=path.join(assetsOut,"satellite");
  for(const d of [outDir,assetsOut,proofsOut,previewsOut,veilOut]){
    fs.mkdirSync(d,{recursive:true});
  }

  // Copy static runtime assets and template scripts/styles.
  for(const entry of fs.readdirSync(sharedAssetsDir,{withFileTypes:true})){
    if(entry.isFile())fs.copyFileSync(path.join(sharedAssetsDir,entry.name),path.join(assetsOut,entry.name));
  }
  for(const entry of fs.readdirSync(siteDir,{withFileTypes:true})){
    if(entry.isFile()&&entry.name!=="index.html"){
      fs.copyFileSync(path.join(siteDir,entry.name),path.join(outDir,entry.name));
    }
  }
  fs.copyFileSync(path.join(__dirname,"worker.mjs"),path.join(outDir,"_worker.js"));
  fs.writeFileSync(path.join(outDir,"_headers"),"/assets/*\n  Cache-Control: public, max-age=86400, stale-while-revalidate=604800\n");

  const photosBase=path.join(privateDir,"photos");
  const platesBase=path.join(privateDir,"plates");
  const mapsBase=path.join(privateDir,"maps");

  const keepAssets=new Set(fs.readdirSync(sharedAssetsDir));
  const keepProofs=new Set(),keepPreviews=new Set(),keepVeil=new Set(),keepDownloads=new Set(),keepSat=new Set();
  const photoBuffers=new Map();

  for(let idx=0;idx<raw.photos.length;idx++){
    const f=raw.photos[idx];
    const stem=`work-${pad2(f.id)}`;
    const fullName=`${stem}.webp`;
    const p480=`${stem}-480.webp`,p960=`${stem}-960.webp`,prevName=`${stem}.webp`;
    keepAssets.add(fullName);keepProofs.add(p480);keepProofs.add(p960);keepPreviews.add(prevName);

    let sourceBytes,sourceMtime=0;
    if(isDemo){
      sourceBytes=await renderDemoPhoto(f,idx);
    }else{
      const srcFile=safeInside(photosBase,f.file,"photo");
      sourceMtime=fs.statSync(srcFile).mtimeMs;
      sourceBytes=fs.readFileSync(srcFile);
    }

    const exif=isDemo?{Model:"Elsewhere Demo",ExposureTime:1/250,FNumber:5.6,ISO:100}:
      await exifr.parse(sourceBytes,{gps:false}).catch(()=>null);
    const gear=normalizeGear(f.gear,exif);

    const destFull=path.join(assetsOut,fullName);
    const dest480=path.join(proofsOut,p480);
    const dest960=path.join(proofsOut,p960);
    const destPrev=path.join(previewsOut,prevName);

    let webpBuf,width,height;
    const upToDate=!isDemo&&[destFull,dest480,dest960,destPrev].every(p=>fs.existsSync(p)&&fs.statSync(p).mtimeMs>=sourceMtime);
    if(upToDate){
      webpBuf=fs.readFileSync(destFull);
      const meta=await sharp(webpBuf).metadata();
      width=meta.width;height=meta.height;
    }else{
      // .rotate() applies EXIF orientation; omitting .withMetadata() strips GPS and private EXIF tags.
      const rotated=sharp(sourceBytes,{limitInputPixels:160000000}).rotate();
      const fullObj=await rotated.clone()
        .resize({width:2048,height:2048,fit:"inside",withoutEnlargement:true})
        .webp({quality:84})
        .toBuffer({resolveWithObject:true});
      webpBuf=fullObj.data;width=fullObj.info.width;height=fullObj.info.height;
      fs.writeFileSync(destFull,webpBuf);
      await sharp(webpBuf).resize({width:960,height:960,fit:"inside",withoutEnlargement:true}).webp({quality:80}).toFile(dest960);
      await sharp(webpBuf).resize({width:480,height:480,fit:"inside",withoutEnlargement:true}).webp({quality:78}).toFile(dest480);
      await sharp(webpBuf).resize(320,320,{fit:"cover"}).webp({quality:69}).toFile(destPrev);
    }

    photoBuffers.set(f.id,{webpBuf,width,height,city:(f.city&&f.city.trim())||placeMap.get(f.place).name});
    edition.revisions[f.id]=sha8(webpBuf);

    if(edition.downloads){
      fs.mkdirSync(downloadsOut,{recursive:true});
      const dlName=`Elsewhere-${pad3(f.id)}.jpg`;
      keepDownloads.add(dlName);
      const destDl=path.join(downloadsOut,dlName);
      if(isDemo||!fs.existsSync(destDl)||fs.statSync(destDl).mtimeMs<fs.statSync(destFull).mtimeMs){
        const dlBuf=await composeWatermarkedJpeg(webpBuf,width,height,`© ${edition.author} · ${edition.brand}`);
        fs.writeFileSync(destDl,dlBuf);
      }
    }

    const row=[f.id,f.place,f.tag,(f.label||"").trim(),width,height,f.date||"",gear];
    const cityOverride=(f.city||"").trim();
    const pin=f.pin?f.pin.map(n=>+Number(n).toFixed(4)):null;
    if(cityOverride||pin)row.push(cityOverride);
    if(pin)row.push(pin);
    edition.rows.push(row);
  }

  // Build magazine plates (front cover + every chapter plate).
  const plateIds=new Set([edition.issue.cover,...edition.issue.chapters.flatMap(c=>c.ids)]);
  for(const no of plateIds){
    const plateName=`plate-${no}.jpg`,platePrev=`plate-${no}.webp`;
    keepVeil.add(plateName);keepPreviews.add(platePrev);
    const destPlate=path.join(veilOut,plateName);
    const destPrev=path.join(previewsOut,platePrev);
    const customPlate=!isDemo?findOptionalMedia(platesBase,[`plate-${no}`,String(no)]):null;
    const info=photoBuffers.get(no);
    let plateBuf;
    if(customPlate){
      plateBuf=await fitCustomPlate(fs.readFileSync(customPlate));
    }else{
      plateBuf=await composeAutoPlate(info.webpBuf,edition.issue.labels[no],info.city);
    }
    fs.writeFileSync(destPlate,plateBuf);
    await sharp(plateBuf).resize(128).webp({quality:73}).toFile(destPrev);
  }

  // Optional local satellite maps.
  const satPlaces=edition.places.filter(p=>p.satellite);
  if(satPlaces.length){
    fs.mkdirSync(satOut,{recursive:true});
    for(const p of satPlaces){
      const srcMap=findOptionalMedia(mapsBase,[p.id]);
      assert(srcMap,`Missing satellite map image in private/maps/${p.id}.jpg for ${p.name}`);
      const satName=`${p.id}.jpg`;
      keepSat.add(satName);
      await sharp(fs.readFileSync(srcMap),{limitInputPixels:160000000})
        .rotate()
        .resize({width:2048,height:2048,fit:"inside",withoutEnlargement:true})
        .jpeg({quality:86,mozjpeg:true})
        .toFile(path.join(satOut,satName));
    }
  }else if(fs.existsSync(satOut)){
    fs.rmSync(satOut,{recursive:true,force:true});
  }

  if(!edition.downloads&&fs.existsSync(downloadsOut)){
    fs.rmSync(downloadsOut,{recursive:true,force:true});
  }

  // Optional custom display font in private/display.woff2 or private/display.ttf.
  let displayFaceHtml="";
  if(!isDemo&&fs.existsSync(privateDir)){
    for(const [fname,fmt] of [["display.woff2","woff2"],["display.ttf","truetype"]]){
      const candidate=path.join(privateDir,fname);
      if(fs.existsSync(candidate)){
        const realPriv=fs.realpathSync(privateDir),realFont=fs.realpathSync(candidate);
        if(realFont.startsWith(realPriv+path.sep)&&fs.statSync(realFont).isFile()){
          fs.copyFileSync(realFont,path.join(assetsOut,fname));
          keepAssets.add(fname);
          displayFaceHtml=`<style>@font-face{font-family:"Against";src:url("assets/${fname}") format("${fmt}");font-weight:400;font-style:normal;font-display:swap}</style>`;
          break;
        }
      }
    }
  }

  // Clean stale generated assets.
  cleanStaleFiles(assetsOut,keepAssets);
  cleanStaleFiles(proofsOut,keepProofs);
  cleanStaleFiles(previewsOut,keepPreviews);
  cleanStaleFiles(veilOut,keepVeil);
  if(edition.downloads)cleanStaleFiles(downloadsOut,keepDownloads);
  if(satPlaces.length)cleanStaleFiles(satOut,keepSat);

  // Social preview meta tags when an https:// public URL is provided.
  let socialHtml="";
  if(edition.url){
    const baseUrl=edition.url.endsWith("/")?edition.url:edition.url+"/";
    const heroId=edition.issue.cover||edition.featured[0]||edition.rows[0][0];
    const heroRow=edition.rows.find(r=>r[0]===heroId)||edition.rows[0];
    const heroCity=heroRow[8]||placeMap.get(heroRow[1]).name;
    const heroAlt=escHtml([heroRow[3],heroCity].filter(Boolean).join(", ")||edition.brand);
    socialHtml=[
      `<meta property="og:url" content="${escHtml(baseUrl)}">`,
      `<meta property="og:image" content="${escHtml(baseUrl+"assets/proofs/work-"+pad2(heroRow[0])+"-960.webp")}">`,
      `<meta property="og:image:alt" content="${heroAlt}">`,
      `<meta name="twitter:card" content="summary_large_image">`
    ].join("\n  ");
  }

  const templateHtml=fs.readFileSync(path.join(siteDir,"index.html"),"utf8");
  const renderedHtml=templateHtml
    .replaceAll("{{BRAND}}",escHtml(edition.brand))
    .replaceAll("{{AUTHOR}}",escHtml(edition.author))
    .replace("<!-- social-preview -->",socialHtml)
    .replace("<!-- display-face -->",displayFaceHtml);
  fs.writeFileSync(path.join(outDir,"index.html"),renderedHtml);

  const safeJson=JSON.stringify(edition).replace(/</g,"\\u003c");
  fs.writeFileSync(path.join(outDir,"journal-data.js"),`"use strict";\nwindow.ELSEWHERE=${safeJson};\n`);

  const demoMarker=path.join(outDir,"DEMO.txt");
  if(isDemo){
    fs.writeFileSync(demoMarker,"Sample demo edition built with `npm run demo`. Build your own journal with `npm run build`.\n");
  }else if(fs.existsSync(demoMarker)){
    fs.unlinkSync(demoMarker);
  }

  return {outDir,edition,demo:isDemo};
}

module.exports={build,demoConfig};

if(require.main===module){
  const args=process.argv.slice(2);
  const demo=args.includes("--demo");
  const clean=args.includes("--clean");
  const cfgIdx=args.indexOf("--config");
  const config=cfgIdx>=0?args[cfgIdx+1]:undefined;
  build({demo,clean,config}).then(({outDir,edition,demo:isDemo})=>{
    const plates=edition.issue.chapters.reduce((n,c)=>n+c.ids.length,0);
    console.log(`${isDemo?"Demo":"Built"} ${edition.brand} · ${edition.rows.length} photos · ${edition.places.length} places · ${edition.journeys.length} journeys · ${plates} magazine plates -> ${path.relative(repoRoot,outDir)||"public"}`);
  }).catch(err=>{
    console.error(err.message||err);
    process.exitCode=1;
  });
}
