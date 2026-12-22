"use strict";

// Share a single set of frame objects between the wall, globe and book.
window.photoCatalog=(()=>{
  const {frames,places,spreads}=window.journalContent, globe=window.routeIndex.places;
  const satelliteIds=new Set(editionData.places.filter(p=>p.satellite).map(p=>p.id));
  const subjects={A:"Architecture",L:"Landscapes",D:"Documentary"};
  const categories=Object.values(subjects);
  const edition=window.photoEdition;
  const published=edition.rows.map(([no,pid,tag,label,width,height,shot,gear,city,pin])=>{
    const p=globe.find(c=>c.id===pid);
    if(!p)throw Error("Unknown photo location "+pid);
    const f=frames[no]||{no,src:"assets/work-"+String(no).padStart(2,"0")+".webp"};
    const country=p.country;
    const [camera,shutter,aperture,iso]=gear||[];
    const assetQuery=edition.revisions?.[no] ? "?v="+edition.revisions[no] : "";
    Object.assign(f,{label,placeId:pid,city:city||p.name,country,shot,pin,width,height,portrait:height>width,assetQuery,
      tags:[subjects[tag]],gear:{camera,shutter,aperture,iso}});
    f.alt=[label,f.city].filter(Boolean).join(", ");
    if(!frames[no]){
      if(!places.includes(p))places.push(p);
      f.index=p.photos.length;p.photos.push(f);frames[no]=f;
    }
    return f;
  });
  const visits=[],sequence=[];
  // Keep a stable, private within-day ordering. Never put a guessed date on a print.
  const position=new Map(edition.order.map((n,i)=>[n,i]));
  const day=f=>f.shot?.slice(0,10)||frames[edition.neighbours[f.no]]?.shot||"";
  const compare=(a,b)=>(day(a)||"z").localeCompare(day(b)||"z") ||
    position.get(a.no)-position.get(b.no);
  function sequenceBook(){
    sequence.length=0;visits.length=0;spreads.length=2;spreads[0]=[];spreads[1]=[];
    sequence.push(...published);sequence.sort(compare);
    for(const p of places){
      p.photos.sort(compare);
      p.photos.forEach((f,i)=>f.index=i);
    }
    for(const [rank,f] of sequence.entries()){
      const month=day(f).slice(0,7);
      let v=visits.at(-1);
      if(!v||v.id!==f.placeId||v.city!==f.city||v.month!==month){
        v={id:f.placeId,city:f.city,country:f.country,no:visits.length+1,month,photos:[]};
        visits.push(v);
      }
      f.visit=v.no;f.rank=rank;f.visitFrame=v.photos.length;
      v.photos.push(f);
    }
    for(const v of visits){
      v.start=spreads.length;
      for(let i=0;i<v.photos.length;){
        const left=v.photos.length-i;
        const n=left<=3?left:left>=5&&i===0&&v.photos[i].portrait&&v.photos[i+1].portrait?3:2;
        const group=v.photos.slice(i,i+n);
        group.forEach(f=>{f.spread=spreads.length;});
        spreads.push(group);i+=n;
      }
    }
    places.sort((a,b)=>(a.photos[0]?.rank??Infinity)-(b.photos[0]?.rank??Infinity));
  }
  sequenceBook();
  function stamp(place,journeyId){
    const choice=edition.tripStamps[journeyId]?.[place.id]??edition.stamps[place.id];
    return place.photos.find(f=>f.no===choice)||place.photos[0];
  }
  return {published,sequence,visits,categories,stamp,
    satellite:p=>satelliteIds.has(p?.id),onMap:f=>globe.some(p=>p.id===f.placeId)};
})();
