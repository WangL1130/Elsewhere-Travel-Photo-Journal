"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const sharp=require("sharp"),exifr=require("./exifr.cjs");
const root=path.resolve(__dirname,"..");
const folder=path.join(root,"private");
function prepare(dir=folder){
  for(const d of ["photos","trips","plates","maps","review"])
    fs.mkdirSync(path.join(dir,d),{recursive:true,mode:0o700});
}
function list(dir,prefix=""){
  return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,"en",{numeric:true})).flatMap(e=>{
    if(e.name.startsWith(".")||e.isSymbolicLink())return [];
    const key=prefix+e.name;
    return e.isDirectory()?list(path.join(dir,e.name),key+"/"):e.isFile()?[key]:[];
  });
}
function day(date){
  if(!(date instanceof Date)||!Number.isFinite(date.getTime()))return "";
  const y=date.getFullYear();
  if(y<1990||y>new Date().getFullYear()+1)return "";
  return [y,date.getMonth()+1,date.getDate()].map(x=>String(x).padStart(2,"0")).join("-");
}
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
async function scan(dir=folder){
  prepare(dir);
  const base=path.join(dir,"photos"),names=list(base),files=[],skipped=[],seen=new Map();
  for(const file of names){
    if(!/\.(jpe?g|png|webp|avif|tiff?|heic|heif)$/i.test(file)){skipped.push(file);continue}
    try{
      const bytes=fs.readFileSync(path.join(base,file)),key=hash(bytes);
      const im=sharp(bytes,{limitInputPixels:160000000});
      const m=await im.metadata();
      const x=await exifr.parse(bytes,{gps:false}).catch(()=>null);
      const id=files.length+1;
      await im.rotate().resize({width:480,height:480,fit:"inside",withoutEnlargement:true})
        .webp({quality:79}).toFile(path.join(dir,"review",id+".webp"));
      const swapped=m.orientation>=5&&m.orientation<=8;
      files.push({id,file,hash:key,date:day(x?.DateTimeOriginal),size:swapped?[m.height,m.width]:[m.width,m.height],
        gear:[x?.Model||"",x?.ExposureTime??null,x?.FNumber??null,x?.ISO??null],duplicateOf:seen.get(key)});
      if(!seen.has(key))seen.set(key,id);
    }catch{skipped.push(file)}
  }
  const result={photos:files,trips:list(path.join(dir,"trips")),skipped};
  fs.writeFileSync(path.join(dir,"inventory.json"),JSON.stringify(result,null,2));
  console.log(files.length+" images · "+seen.size+" unique · "+result.trips.length+" itinerary files · "+skipped.length+" skipped");
  console.log("Private inventory and thumbnails are in private/. Review skipped files and use the file field, not the scan number, in journal.json.");
  return result;
}
module.exports={scan,prepare,hash};
if(require.main===module){
  if(process.argv.includes("--init")){
    prepare();console.log("Put photos in private/photos/ and redacted itinerary screenshots or documents in private/trips/.");
  }else scan().catch(e=>{console.error(e.message);process.exitCode=1});
}
