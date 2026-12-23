"use strict";
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),assert=require("node:assert/strict");
const sharp=require("sharp"),exifr=require("./exifr.cjs");
const model=require("./model.cjs");
const {scan,prepare}=require("./scan.cjs");
const {build}=require("./build.cjs");
const {verify}=require("./verify.cjs");
const {prepareStatic,publishBranch,parseGithubPagesUrl}=require("./pages.cjs");
const {execFileSync}=require("node:child_process");

async function sampleImage(width,height,color){
  return sharp({create:{width,height,channels:3,background:color}}).jpeg({quality:88}).toBuffer();
}

(async()=>{
  // 1. Unit tests for tools/model.cjs schema and invariants.
  const minimal=model({
    author:"Lin",
    places:[{id:"kyoto",name:"Kyoto",country:"Japan",coords:[35.0116,135.7681]}],
    photos:[
      {id:10,place:"kyoto",date:"2026-04-03",tag:"A",label:"Kiyomizu-dera"},
      {id:11,place:"kyoto",tag:"L",label:"Arashiyama",near:10}
    ]
  });
  assert.equal(minimal.brand,"Elsewhere");
  assert.deepEqual(minimal.featured,[10,11]);
  assert.deepEqual(minimal.neighbours,{11:10});
  assert.equal(minimal.issue.chapters.length,1);
  assert.deepEqual(minimal.issue.chapters[0].ids,[10,11]);

  assert.throws(()=>model({author:"Lin",places:[],photos:[]}),/cities/);
  assert.throws(()=>model({
    author:"Lin",
    places:[{id:"kyoto",name:"Kyoto",country:"Japan",coords:[35.0116,135.7681]},{id:"unused",name:"Unused",country:"Japan",coords:[34.69,135.5]}],
    photos:[{id:1,place:"kyoto",tag:"A"}]
  }),/unused place/);
  assert.throws(()=>model({
    author:"Lin",
    url:"http://insecure.example.com",
    places:[{id:"kyoto",name:"Kyoto",country:"Japan",coords:[35.0116,135.7681]}],
    photos:[{id:1,place:"kyoto",tag:"A"}]
  }),/https:\/\//);

  // 2. End-to-end test of scan -> build -> EXIF privacy stripping -> verify -> static pages export -> gh-pages branch commit.
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"elsewhere-e2e-"));
  try{
    const priv=path.join(tmp,"private");
    prepare(priv);
    for(const sub of ["photos","trips","plates","maps","review"]){
      assert(fs.statSync(path.join(priv,sub)).isDirectory(),"Missing private/"+sub);
    }

    // Create 3 images (one with EXIF metadata, one duplicate, one portrait) + a non-image note + an itinerary file.
    const imgWithExif=await sharp({create:{width:1600,height:1066,channels:3,background:"#5a82a6"}})
      .withExif({
        IFD0:{Make:"TestCam",Model:"X100VI"},
        IFD2:{DateTimeOriginal:"2026:05:12 08:30:00"},
        IFD3:{GPSLatitudeRef:"N",GPSLatitude:"35/1 0/1 0/1",GPSLongitudeRef:"E",GPSLongitude:"135/1 46/1 0/1"}
      })
      .jpeg({quality:90})
      .toBuffer();
    const imgPortrait=await sampleImage(1100,1500,"#b87b56");
    fs.mkdirSync(path.join(priv,"photos","japan"),{recursive:true});
    fs.writeFileSync(path.join(priv,"photos","japan","01-river.jpg"),imgWithExif);
    fs.writeFileSync(path.join(priv,"photos","japan","02-copy.jpg"),imgWithExif);
    fs.writeFileSync(path.join(priv,"photos","03-alley.jpg"),imgPortrait);
    fs.writeFileSync(path.join(priv,"photos","notes.txt"),"ignored non-image");
    fs.writeFileSync(path.join(priv,"trips","umetrip-flight.txt"),"PEK -> KIX 2026-05-11");

    // Custom 3:5 zine plate for photo 2 (like gc-minimal-zine-poster output) and custom satellite map for kyoto.
    fs.writeFileSync(path.join(priv,"plates","2.jpg"),await sampleImage(900,1500,"#efe0c9"));
    fs.writeFileSync(path.join(priv,"maps","kyoto.jpg"),await sampleImage(1200,1200,"#264038"));
    // Optional custom display font injection test.
    fs.copyFileSync(path.join(__dirname,"..","assets","bodoni-moda.ttf"),path.join(priv,"display.ttf"));

    const inv=await scan(priv);
    assert.equal(inv.photos.length,3);
    assert.equal(inv.photos.filter(p=>p.duplicateOf).length,1);
    const scannedWithExif=inv.photos.find(p=>p.file==="japan/01-river.jpg");
    assert.equal(scannedWithExif.date,"2026-05-12");
    assert.equal(scannedWithExif.gear[0],"X100VI");
    assert.deepEqual(inv.trips,["umetrip-flight.txt"]);
    assert.deepEqual(inv.skipped,["notes.txt"]);
    assert(fs.existsSync(path.join(priv,"review","1.webp")));

    const cfg={
      brand:"Wanderer",
      author:"Test Photographer",
      email:"hello@example.com",
      url:"https://arete30.github.io/elsewhere",
      tagline:"Field notes in light",
      downloads:true,
      places:[
        {id:"beijing",name:"Beijing",country:"China",coords:[39.9042,116.4074]},
        {id:"kyoto",name:"Kyoto",country:"Japan",coords:[35.0116,135.7681],satellite:true,credit:"Sentinel-2 cloudless · EOX · CC BY 4.0"}
      ],
      journeys:[
        {
          id:"spring-japan",
          name:"Spring in Kansai",
          month:"May 2026",
          visits:["kyoto"],
          legs:[
            {kind:"flight",date:"11 May",from:{place:"beijing",title:"Beijing Capital",code:"PEK"},to:{place:"kyoto",title:"Kansai International",code:"KIX"}}
          ]
        }
      ],
      photos:[
        {id:1,file:"japan/01-river.jpg",place:"kyoto",date:"2026-05-12",tag:"L",label:"Kamo Riverbank",title:"Morning water",featured:true,stamp:true,pin:[35.012,135.771],publicNote:"Clear morning after rain."},
        {id:2,file:"03-alley.jpg",place:"kyoto",tag:"A",label:"Gion Machiya",city:"Gion, Kyoto",near:1}
      ],
      issue:{
        title:"Kansai Sketchbook",
        period:"May 2026",
        volume:"Vol. 01",
        preface:"Two quiet mornings in Kyoto.",
        cover:1,
        back:2,
        chapters:[{name:"River & Lane",ids:[1,2]}]
      }
    };
    fs.writeFileSync(path.join(tmp,"journal.json"),JSON.stringify(cfg,null,2));

    const outPub=path.join(tmp,"public");
    await build({root:tmp,privateDir:priv,outDir:outPub});
    const stats=verify(outPub);
    assert.equal(stats.photos,2);
    assert.equal(stats.plates,2);

    // Ensure EXIF camera model was captured in journal-data.js while GPS metadata was stripped from the published WebP.
    const builtData=fs.readFileSync(path.join(outPub,"journal-data.js"),"utf8");
    assert(builtData.includes("X100VI"),"Camera model should be extracted from EXIF into journal-data.js");
    const publishedMeta=await exifr.parse(fs.readFileSync(path.join(outPub,"assets","work-01.webp"))).catch(()=>null);
    assert.equal(publishedMeta?.latitude,undefined,"GPS latitude must never appear in published assets");
    assert.equal(publishedMeta?.longitude,undefined,"GPS longitude must never appear in published assets");

    // Verify social meta injection, display font injection, 3:5 -> A4 seamless plate output, and clean static export for GitHub Pages.
    const builtHtml=fs.readFileSync(path.join(outPub,"index.html"),"utf8");
    assert(builtHtml.includes('property="og:image" content="https://arete30.github.io/elsewhere/assets/proofs/work-01-960.webp"'));
    assert(builtHtml.includes('font-family:"Against";src:url("assets/display.ttf")'));
    assert(fs.existsSync(path.join(outPub,"assets","display.ttf")));
    const plate2Meta=await sharp(path.join(outPub,"assets","veil","plate-2.jpg")).metadata();
    assert.equal(plate2Meta.width,1400);
    assert.equal(plate2Meta.height,1980);

    const exported=path.join(tmp,"gh-export");
    prepareStatic({publicDir:outPub,outDir:exported,cname:"photos.example.com"});
    assert(fs.existsSync(path.join(exported,".nojekyll")));
    assert.equal(fs.readFileSync(path.join(exported,"CNAME"),"utf8").trim(),"photos.example.com");
    assert(!fs.existsSync(path.join(exported,"_worker.js")));

    // Verify branch publishing keeps main untouched and excludes private/.
    execFileSync("git",["init","-b","main"],{cwd:tmp,stdio:"ignore"});
    execFileSync("git",["config","user.name","Test"],{cwd:tmp,stdio:"ignore"});
    execFileSync("git",["config","user.email","test@example.com"],{cwd:tmp,stdio:"ignore"});
    const pubRes=publishBranch({root:tmp,publicDir:outPub,branch:"gh-pages"});
    assert.equal(pubRes.branch,"gh-pages");
    const treeList=execFileSync("git",["ls-tree","-r","--name-only","gh-pages"],{cwd:tmp,encoding:"utf8"});
    assert(treeList.includes("index.html")&&treeList.includes(".nojekyll"));
    assert(!treeList.includes("private/")&&!treeList.includes("journal.json")&&!treeList.includes("_worker.js"));
    assert.equal(parseGithubPagesUrl("https://github.com/WangL1130/Elsewhere-Travel-Photo-Journal.git"),"https://WangL1130.github.io/Elsewhere-Travel-Photo-Journal/");

    // 3. Verify demo mode inside an isolated temp output so any user public/ build is untouched.
    const demoPub=path.join(tmp,"demo-public");
    await build({root:tmp,outDir:demoPub,demo:true});
    const demoStats=verify(demoPub);
    assert.equal(demoStats.photos,10);
    assert(fs.existsSync(path.join(demoPub,"DEMO.txt")));
    assert.throws(()=>prepareStatic({publicDir:demoPub,outDir:path.join(tmp,"blocked")}),/demo build/);
  }finally{
    fs.rmSync(tmp,{recursive:true,force:true});
  }

  console.log("OK | Schema validation, private album/itinerary scan, EXIF/GPS stripping, auto & custom plates, watermarked downloads, responsive verification, and GitHub Pages branch publishing.");
})().catch(err=>{
  console.error(err);
  process.exitCode=1;
});
