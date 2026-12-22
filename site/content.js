"use strict";

// The browser only sees the public projection created by tools/build.cjs.
const editionData=window.ELSEWHERE;
const localPreviewData=()=>Promise.resolve();
const globeImage=name=>"assets/"+name+".jpg";
const destinations=new Map(editionData.places.map(p=>[p.id,{...p,photos:[]}]));
window.journalContent={
  places:[],frames:{},spreads:[],trips:[],unplaced:[],
  credits:[{label:"Photography © "+editionData.author},{label:"NASA Earth Observatory · Natural Earth · Licenses",href:"assets/NOTICE.txt"}]
};
window.photoEdition={
  rows:editionData.rows,order:editionData.rows.map(r=>r[0]),
  featured:{picks:editionData.featured},stamps:editionData.stamps,
  revisions:editionData.revisions,redirects:{},tripStamps:{},neighbours:editionData.neighbours||{}
};
window.routeIndex=(()=>{
  function endpoint(stop){
    const city=destinations.get(stop.place);
    return {city,code:stop.code||city.id,title:stop.title||stop.code||city.name,
      at:[...(stop.coords||city.coords)].reverse(),approximate:!stop.code};
  }
  const journeys=editionData.journeys.map(trip=>{
    const journey={...trip};
    journey.legs=trip.legs.map(leg=>{
      const nodes=leg.stops.map(endpoint);
      return {kind:leg.kind,date:leg.date||trip.month,connection:leg.connection,
        a:nodes[0],b:nodes.at(-1),via:nodes.slice(1,-1),nodes,journey};
    });
    journey.stops=[...new Set([...journey.legs.flatMap(l=>l.nodes.map(n=>n.city)),
      ...trip.visits.map(id=>destinations.get(id))])];
    return journey;
  });
  return {journeys,all:journeys.flatMap(j=>j.legs),places:[...destinations.values()]};
})();
