"use strict";
const assert=require("node:assert/strict");
function text(s,max=60,required=true){
  if(!required&&s==null)return "";
  assert(typeof s==="string"&&(!required||s.trim())&&s.length<=max&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(s),"Expected "+(required?"nonempty ":"")+"text of up to "+max+" characters");
  return s.trim();
}
function id(s){
  assert(typeof s==="string"&&/^[a-z][a-z0-9-]{0,39}$/.test(s)&&!["all","constructor","replay"].includes(s),"Use a unique lowercase slug");
  return s;
}
function coords(v){
  assert(Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&Math.abs(v[0])<=90&&Math.abs(v[1])<=180,"Expected [latitude, longitude]");
  return v.map(n=>+n.toFixed(4));
}
function date(s){
  if(!s)return "";
  assert(typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().startsWith(s),"Invalid date. Use YYYY-MM-DD or omit.");
  return s;
}
function model(m){
  const brand=text(m.brand||"Elsewhere",24),author=text(m.author,42);
  const email=text(m.email,100,false),url=text(m.url,200,false);
  assert(!email||/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(email),"Invalid contact email");
  assert(!url||/^https:\/\/[^\s"'<>]+$/.test(url),"Use an https:// URL for social previews");
  const places=m.places.map(p=>({id:id(p.id),name:text(p.name),country:text(p.country),
    coords:coords(p.coords),satellite:p.satellite===true,credit:p.satellite===true?text(p.credit,240):""}));
  const cities=new Map(places.map(p=>[p.id,p]));
  assert(places.length&&places.length===cities.size,"Check duplicate or missing cities");
  function place(s){assert(cities.has(s),"Unknown place "+s);return s}
  function stop(s){
    if(typeof s==="string")return {place:place(s)};
    const code=text(s.code,12,false);
    return {place:place(s.place),title:text(s.title,65,false),code,coords:s.coords?coords(s.coords):null};
  }
  const journeys=(m.journeys||[]).map(j=>{
    const legs=j.legs.map(l=>{
      assert(["flight","train","coach"].includes(l.kind),"Expected flight, train or coach");
      const stops=[l.from,...(l.via||[]),l.to].map(stop);
      const positions=stops.map(s=>String(s.coords||cities.get(s.place).coords));
      assert(positions.every((p,i)=>!i||p!==positions[i-1]),"Consecutive stops must be distinct");
      return {kind:l.kind,date:text(l.date,24,false),connection:l.connection===true,stops};
    });
    assert(legs.length,"Omit journeys with no confirmed legs");
    return {id:id(j.id),name:text(j.name),month:text(j.month,28,false),visits:(j.visits||[]).map(place),legs};
  });
  assert(new Set(journeys.map(j=>j.id)).size===journeys.length,"Duplicate trip IDs");
  const photos=m.photos;
  assert(photos?.length,"Select at least one photo");
  const ids=new Map(),featured=[],stamps={},notes={},labels={},neighbours={};
  for(const f of photos){
    assert(Number.isInteger(f.id)&&f.id>0&&f.id<=999999&&!ids.has(f.id),"Use stable, unique photo IDs from 1 to 999999");
    ids.set(f.id,f);place(f.place);date(f.date);
    assert(["A","L","D"].includes(f.tag),"Choose A (architecture), L (landscape) or D (documentary)");
    text(f.label,100,false);text(f.city,60,false);if(f.pin)coords(f.pin);
    if(f.featured===true)featured.push(f.id);
    if(f.stamp===true)stamps[f.place]=f.id;
    if(f.publicNote)notes[f.id]=text(f.publicNote,4000);
    labels[f.id]=text(f.title||f.label||cities.get(f.place).name,100);
  }
  for(const f of photos)if(f.near!=null){
    assert(ids.has(f.near)&&f.near!==f.id,"Unknown neighbour photo "+f.near);
    neighbours[f.id]=f.near;
  }
  const seen=new Set(photos.map(f=>f.place));
  for(const j of journeys)for(const l of j.legs)for(const s of l.stops)seen.add(s.place);
  for(const p of places)assert(seen.has(p.id),"Remove unused place "+p.id);
  if(!featured.length)featured.push(...photos.slice(0,6).map(f=>f.id));
  const z=m.issue||{};
  const selection=photos.slice(0,30).map(f=>f.id);
  const chapters=(z.chapters||Array.from({length:Math.ceil(selection.length/10)},(_,i)=>({
    name:"Part "+(i+1),ids:selection.slice(i*10,i*10+10)
  }))).map(c=>{
    assert(Array.isArray(c.ids)&&c.ids.length>0&&c.ids.length<=10&&c.ids.every(n=>ids.has(n)),"Each chapter needs 1–10 known photos");
    return {name:text(c.name,36),ids:c.ids};
  });
  const pages=chapters.flatMap(c=>c.ids);
  assert(chapters.length&&chapters.length<=3&&new Set(pages).size===pages.length,"Use 1–3 chapters without repeated plates");
  const cover=z.cover??pages[0],back=z.back??pages.at(-1);
  assert(ids.has(cover)&&ids.has(back),"Unknown cover");
  const route=[...new Set([pages[0],pages.at(-1)].map(n=>cities.get(ids.get(n).place).name))].join(" — ");
  const issue={title:text(z.title||brand,36),period:text(z.period,32,false),volume:text(z.volume||"Vol. 01",20),
    deck:text(z.deck||pages.length+(pages.length===1?" photograph":" photographs"),68),
    preface:text(z.preface,150,false),route,chapters,labels,cover,back};
  return {brand,author,email,url,tagline:text(m.tagline||"A travel photo journal",55),downloads:m.downloads===true,
    places,journeys,featured,stamps,notes,neighbours,issue,rows:[],revisions:{}};
}
module.exports=model;
