"use strict";

// Load the cartography only for Map. Geometry, terrain and scripts are same-origin.
let globeAssets, coarseWorld, detailedWorld;
function loadGlobe() {
  const script=src=>new Promise((resolve,reject)=>{
    const el=document.createElement("script");
    el.src=src; el.onload=resolve; el.onerror=reject;
    document.head.appendChild(el);
  });
  if (!globeAssets) globeAssets=Promise.all([
    script("assets/d3-array.min.js").then(()=>script("assets/d3-geo.min.js")),
    script("assets/topojson-client.min.js"),script("assets/basemap.js"),localPreviewData()
  ]).then(()=>{
    function geometry(t){
      return {land:topojson.feature(t,t.objects.land),
        borders:topojson.mesh(t,t.objects.countries,(a,b)=>a!==b)};
    }
    coarseWorld=geometry(window.smallEarthData);
    detailedWorld=geometry(window.earthData);
    delete window.smallEarthData; delete window.earthData;
  }).catch(err=>{globeAssets=null;throw err;});
  return globeAssets;
}
// Only the map view decodes imagery. Keep a compact global raster in memory
// for the Canvas fallback when the browser cannot allocate a WebGL texture.
const rasterCache=new Map();
function raster(name,limit){
  if(!rasterCache.has(name)) rasterCache.set(name,new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>{
      const c=document.createElement("canvas");
      const w=c.width=Math.min(limit,img.width),h=c.height=Math.round(img.height*w/img.width);
      try{
        const g=c.getContext("2d",{willReadFrequently:true});
        g.drawImage(img,0,0,w,h);
        resolve({w,h,data:g.getImageData(0,0,w,h).data});
      }catch{resolve(null);}
      c.width=c.height=1;
    };
    img.onerror=()=>resolve(null);
    img.src=globeImage(name);
  }));
  return rasterCache.get(name);
}
function atlas(filterId,focusId) {
  const {journeys,all,places:allPlaces}=window.routeIndex;
  const chosen=journeys.find(j=>j.id===filterId);
  const legs=chosen?.legs||all;
  const group=chosen?chosen.stops:allPlaces;
  const selectedKey=chosen?.id||"all";
  // The stamp and the city it opens share a print, independent of capture order.
  const cover=p=>window.photoCatalog.stamp(p,selectedKey);
  const placeHref=p=>p.photos.length?"#place/"+p.id+"/"+cover(p).index+"/"+selectedKey:"#map/"+selectedKey+"/"+p.id;
  const initial=group.find(p=>p.id===focusId)||group.find(p=>p.photos.length)||group[0];
  const counts=kind=>legs.filter(l=>l.kind===kind).length;
  const legMode=kind=>({train:"Train",flight:"Flight",coach:"Coach"})[kind];
  const vehicle=kind=>kind==="coach"?
    '<svg class="vehicle coach" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="5" width="20" height="13" rx="3"/><path d="M2 12h20M7 5v7m5-7v7m5-7v13"/><circle cx="6" cy="18" r="2.25" fill="#162d3a"/><circle cx="17" cy="18" r="2.25" fill="#162d3a"/></svg>':
    kind==="train"?
    '<svg class="vehicle train" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="2" width="14" height="16" rx="4"/><path d="M5 11h14M5 6h14m-7 0v5M9 18l-4 4m10-4 4 4M7 21h10"/><circle cx="9" cy="14.5" r=".85" fill="currentColor"/><circle cx="15" cy="14.5" r=".85" fill="currentColor"/></svg>':
    '<svg class="vehicle flight" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M21.5 2.5c-1.2-1.2-3 .1-4.2 1.3l-4.1 4.1L3 5.7 1.4 7.3l8.1 4.1-4.1 4.3-3.4-.4L1 16.5l4.1 2.4L7.5 23l1.2-1-.4-3.4 4.3-4.1 4.1 8.1 1.6-1.6-2.2-10.2 4.1-4.1c1.2-1.2 2.5-3 1.3-4.2Z"/></svg>';
  const routeName=leg=>leg.kind==="flight"?leg.a.city.name+" to "+leg.b.city.name:leg.a.title+" to "+leg.b.title;
  const codes=leg=>leg.connection?"Connecting flight":leg.kind==="coach"?"Coach":leg.kind==="flight"?(leg.a.approximate||leg.b.approximate?"Flight":leg.a.code+" – "+leg.b.code):leg.via.length?"via "+leg.via.map(n=>n.title).join(", "):"Rail";
  const list=group.map(p=>`<a href="${placeHref(p)}" data-city="${p.id}"><span>${escapeText(p.name)}</span><small>${p.photos.length?photoCount(p.photos.length):"No photos"}</small></a>`).join("");
  function overviewLink(j){
    const stops=j.stops;
    const kinds=[...new Set(j.legs.map(leg=>leg.kind))];
    return '<a class="journey-link" href="#map/'+j.id+'" aria-label="View '+escapeText(j.name)+' route"><h2><span>'+escapeText(j.name)+'</span><small>'+escapeText(j.month)+'</small></h2>'+
      '<span class="trip-summary">'+kinds.map(vehicle).join("")+'<span>'+stops.length+' places · '+j.legs.length+' legs</span></span></a>';
  }
  const airportNames=leg=>leg.connection?"Connecting flight":leg.kind==="flight"?[leg.a,leg.b].filter(n=>n.code!==n.title).map(n=>n.title).join(" · "):"";
  const scheduleList=(chosen?[chosen]:journeys).map(j=>
    `<div class="route-group">${chosen?'<h2><span>'+escapeText(j.name)+'</span><small>'+escapeText(j.month)+'</small></h2>':overviewLink(j)}`+
    j.legs.map(l=>`<button type="button" data-leg="${legs.indexOf(l)}" title="${escapeText(airportNames(l)||codes(l))}" aria-label="${legMode(l.kind)} · ${escapeText(routeName(l))}${l.date?" · "+escapeText(l.date):""}${airportNames(l)?" · "+escapeText(airportNames(l)):""}">
      ${vehicle(l.kind)}<span>${escapeText(routeName(l))}<small>${escapeText(codes(l))}${l.date?" · "+escapeText(l.date):""}</small></span></button>`).join("")+"</div>").join("");
  const legend=(kind,label)=>counts(kind)?`<span>${vehicle(kind)}${counts(kind)} ${label}${counts(kind)===1?"":kind==="coach"?"es":"s"}</span>`:"";
  main.innerHTML=`<section class="atlas stage ${chosen?"journey-view":"city-view"}">
    <div class="atlas-space" aria-hidden="true"></div>
    <header class="atlas-head"><h1>Travel Atlas</h1>
      <div class="key">${legend("flight","flight")}${legend("train","train")}${legend("coach","coach")}</div>
    </header>
    <aside class="atlas-index"><div class="choose-trip"><select aria-label="Filter by journey">
      <option value="all">All journeys</option>${journeys.map(t=>'<option value="'+t.id+'"'+(t===chosen?' selected':'')+'>'+escapeText(t.name)+'</option>').join("")}
    </select></div>
    <div class="tabs"><button id="show-routes" aria-pressed="true">Itinerary</button><button id="show-places" aria-pressed="false">Places (${group.length})</button></div>
    <div class="route-list">${scheduleList}</div><div class="places" hidden><div class="pin-key"><span>With photos</span><span>No photos yet</span></div>${list}</div></aside>
    <button class="quiet atlas-menu" aria-expanded="false">${glyph("index")}Itinerary</button>
    <div class="earth" tabindex="0" aria-label="Globe. Drag to rotate. Use plus and minus to zoom.">
      <canvas class="surface" aria-hidden="true"></canvas><canvas class="flights" aria-hidden="true"></canvas>
      <div class="pins"></div><div class="postcard" hidden></div>
      <p class="loading" role="status">Opening the atlas…</p>
    </div>
    <div class="atlas-actions">${focusButton()}
      <button type="button" class="quiet" id="world-view" title="World view" aria-label="World view">${glyph("globe")}</button>
      <button type="button" class="quiet" id="zoom-in" title="Zoom in" aria-label="Zoom in">${glyph("plus")}</button>
      <button type="button" class="quiet" id="zoom-out" title="Zoom out" aria-label="Zoom out">${glyph("minus")}</button>
      <button type="button" class="quiet" id="return-home" title="Reset globe" aria-label="Reset globe">${glyph("center")}</button>
    </div>
    <div class="map-deck">
      <div class="leg-strip" hidden></div>
      <div class="modes">${chosen?'<a class="overview-link" href="#map">All cities</a>':""}<button type="button" aria-pressed="true" id="still">${chosen?"Static routes":"All cities"}</button><button type="button" aria-pressed="false" id="replay">${glyph("play")}Replay</button></div>
      <div class="player" hidden>
        <div class="player-row"><button class="quiet" id="back-leg" aria-label="Previous leg">‹</button>
        <button class="quiet" id="play" aria-label="Pause">${glyph("pause")}</button>
        <button class="quiet" id="next-leg" aria-label="Next leg">›</button>
        <div class="now-playing" aria-live="polite"></div>
        <button id="rate" aria-label="Change playback speed">1×</button></div>
        <input type="range" id="time" min="0" step="0.001" max="${legs.length}" value="0" aria-label="Route progress">
      </div>
    </div>
    <div class="atlas-caption"><span class="route-note">${chosen?"Routes are approximate":"Choose a journey to see its route"}</span><span><a href="assets/NOTICE.txt" target="_blank" rel="noopener">NASA Earth Observatory · Natural Earth</a></span></div>
  </section>`;
  const {signal,dispose}=setupView();
  const root=main.querySelector(".atlas"),earth=root.querySelector(".earth"),post=earth.querySelector(".postcard");
  const menu=root.querySelector(".atlas-menu"),aside=root.querySelector(".atlas-index");
  const $=selector=>root.querySelector(selector);
  function tab(places){
    $(".route-list").hidden=places;$(".places").hidden=!places;
    $("#show-places").setAttribute("aria-pressed",String(places));
    $("#show-routes").setAttribute("aria-pressed",String(!places));
  }
  $("#show-places").onclick=()=>tab(true);$("#show-routes").onclick=()=>tab(false);
  const toggle=()=>{
    const visible=aside.classList.toggle("expanded");
    menu.setAttribute("aria-expanded",String(visible));
    menu.innerHTML=glyph(visible?"close":"index")+(visible?"Close":"Itinerary");
  };
  menu.onclick=toggle;
  root.querySelector("select").onchange=e=>{location.hash=e.target.value==="all"?"#map":"#map/"+e.target.value};
  let cleanup;
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&aside.classList.contains("expanded"))toggle();
  },{signal});
  function mount(){
    const rad=Math.PI/180,deg=1/rad, {cos,sin,sqrt,atan2,asin,acos}=Math;
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    const coords=p=>[p.coords[1],p.coords[0]];
    const coarse=matchMedia("(pointer: coarse)");
    const surface=earth.querySelector(".surface"),overlay=earth.querySelector(".flights");
    const base=surface.getContext("2d"),fx=overlay.getContext("2d");
    const pins=earth.querySelector(".pins");
    const hiddenStatus=earth.querySelector(".loading");
    const grid=d3.geoGraticule().step([10,10])();
    const cities=group.map(p=>{
      const el=document.createElement("a");
      el.className="map-pin"+(p.photos.length?"":" empty"); el.href=placeHref(p);
      el.setAttribute("aria-label",p.photos.length?"View "+p.name+" photos":p.name+" · No photos yet");
      el.innerHTML='<span class="city-light"></span><span class="map-name">'+escapeText(p.name)+'</span>';
      pins.appendChild(el);
      return {p,el,label:el.lastElementChild,list:root.querySelector('[data-city="'+p.id+'"]')};
    });
    // Keep a regional overview legible without hiding stops during replay.
    const reveal=new Map(),cores=[];
    for(const {p} of cities.slice().sort((a,b)=>b.p.photos.length-a.p.photos.length)){
      const near=cores.find(q=>d3.geoDistance(coords(p),coords(q))<.019);
      if(near)reveal.set(p.id,{core:near.id,at:Math.min(22,.09/Math.max(.001,d3.geoDistance(coords(p),coords(near))))});
      else cores.push(p);
    }
    for(const item of cities){
      item.detail=reveal.get(item.p.id);
      if(item.detail)item.el.classList.add("secondary-pin");
    }
    function markerSet(){
      if(chosen||active>=0)return null;
      const ids=new Set();
      for(const {p,detail} of cities){
        if(!detail||zoom>=detail.at)ids.add(p.id);
      }
      if(showPost&&!ids.has(focus.id)){
        // A place selected via the directory remains available at any scale.
        ids.delete(reveal.get(focus.id)?.core);
        ids.add(focus.id);
      }
      return ids;
    }
    let visibleIds=null;
    // Preserve every booked leg in playback. Draw identical repeated legs once
    // within a selected journey. Airport and station coordinates remain separate.
    const seen=new Set();
    const arcs=legs.map(leg=>{
      const sequence=leg.nodes.map(n=>n.at);
      const chain=sequence.slice(1).map((b,i)=>d3.geoInterpolate(sequence[i],b));
      const distance=chain.reduce((s,t)=>s+t.distance,0);
      const points=Array.from({length:81},(_,j)=>{
        let remaining=distance*j/80;
        for(const t of chain){
          if(remaining<=t.distance+1e-9)return t(Math.min(1,remaining/(t.distance||1)));
          remaining-=t.distance;
        }
        return sequence.at(-1);
      });
      const key=leg.nodes.map(n=>n.code).join("/");
      const repeated=seen.has(key);seen.add(key);
      return {leg,points,a:leg.a.city,b:leg.b.city,angle:distance,repeated,rail:leg.kind!=="flight",coach:leg.kind==="coach"};
    });
    let origin=d3.geoCentroid({type:"MultiPoint",coordinates:group.map(coords)});
    if(!origin.every(Number.isFinite))origin=coords(initial);
    const extent=Math.max(...group.map(p=>d3.geoDistance(coords(p),origin)));
    const homeZoom=clamp(1.13/Math.max(.05,extent),1.075,chosen?10:4.5);
    const maxZoom=44;
    let active=-1,mode="static",speed=1,elapsed=0;
    let showPost=false,pinned=null;
    function dismissPost(){
      pinned=null;showPost=false;
      for(const {p,el,list} of cities){
        el.classList.toggle("chosen",!!legs[active]?.nodes.some(n=>n.city===p));
        list.classList.remove("chosen");
      }
      placePost();schedule(true);
    }
    earth.addEventListener("keydown",e=>{
      if(e.key==="Escape"&&showPost){
        if(post.contains(document.activeElement))cities.find(c=>c.p===focus)?.el.focus({preventScroll:true});
        dismissPost();
      }
    },{signal});
    const mapRows=[...root.querySelectorAll("[data-leg]")];
    const player=$(".player"),time=$("#time"),play=$("#play"),strip=$(".leg-strip");
    const railIcon=new Path2D("M-8 -8 Q-8 -11 0 -11 Q8 -11 8 -8 V5 Q8 9 4 9 H-4 Q-8 9 -8 5Z");
    const duration=2667;
    let width,height,r,cx,cy,dpr,cam,horizon,focal,rotation,projection,world,europe,pose=origin.slice(),zoom=homeZoom;
    let gpu=null,zoomGoal=null,zoomTarget=null,spin=null,inputFrame=0;
    let frame=0,dirty=true,rough=false,raf=0,tween=null,delay=0,last=0,paused=true;
    let focus=initial,pointers=new Map(),anchor=null,pinch=null,block=false;
    const points=new Map(),dotPaths=[];
    let rasterKey="", rasterCanvas;
    const shadow=document.createElement("canvas");
    const plane=new Path2D("M11 0Q10 -1.4 7 -1.5L2 -1.5 -4.9 -9 -6.6 -9 -3.6 -1.5 -8.4 -1 -10.4 -3.4 -11 -3.4 -10.5 0 -11 3.4 -10.4 3.4 -8.4 1 -3.6 1.5 -6.6 9 -4.9 9 2 1.5 7 1.5Q10 1.4 11 0Z");
    // A finite-distance perspective projection. Moving the camera changes both
    // magnification and the visible horizon. Keep pin and terrain transforms equal.
    function camera(){
      cam=(zoom*zoom+1)/(zoom*zoom-1);
      focal=sqrt(cam*cam-1);
      horizon=acos(1/cam);
      rotation=d3.geoRotation([-pose[0],-pose[1]]);
      projection=d3.geoProjection((a,b)=>{
        const k=focal/(cam-cos(a)*cos(b));
        return [k*sin(a)*cos(b),k*sin(b)];
      }).rotate([-pose[0],-pose[1]]).scale(r).translate([cx,cy]).clipAngle(horizon*deg-.0001).precision(rough ? 1.1 : .32);
    }
    function point(lonlat,altitude=0){
      const [a,b]=rotation(lonlat).map(n=>n*rad);
      const z=cos(a)*cos(b),k=1+altitude;
      const m=r*focal*k/(cam-k*z);
      return {x:cx+m*sin(a)*cos(b),y:cy-m*sin(b),visible:z>=1/cam,depth:z};
    }
    function satelliteLayer(){
      if(!world)return;
      const n=Math.round(Math.min(rough?410:1800,2*r*dpr*(rough?1:1.22)));
      const cacheKey=[pose[0],pose[1],zoom,n,!!europe].join(",");
      if(rasterKey!==cacheKey){
        const sheet=rasterCanvas||document.createElement("canvas");sheet.width=sheet.height=n;
        const ctx=sheet.getContext("2d"),map=ctx.createImageData(n,n),pixels=map.data;
        const north=sin(pose[1]*rad),front=cos(pose[1]*rad);
        const hi=europe && zoom>1.7;
        for(let j=0;j<n;j++){
          const y=1-(j+.5)*2/n;
          for(let i=0;i<n;i++){
            const x=(i+.5)*2/n-1,s=x*x+y*y;
            if(s>=1)continue;
            // Intersect the camera ray with the sphere, then undo globe rotation.
            const z=(cam*s+focal*focal*sqrt(1-s))/(s+focal*focal);
            const q=(cam-z)/focal,Y=y*q;
            const lon=((pose[0]+atan2(x*q,z*front-Y*north)*deg+900)%360)-180;
            const lat=asin(clamp(Y*front+z*north,-1,1))*deg;
            const local=hi&&lon>-11&&lon<21&&lat>35&&lat<59;
            const {w,h,data}=local?europe:world;
            const u=clamp((local?(lon+11)/32:(lon+180)/360)*w-.5,0,w-1.001);
            const v=clamp((local?(59-lat)/24:(90-lat)/180)*h-.5,0,h-1.001);
            const col=u|0,row=v|0,du=u-col,dv=v-row,k=(row*w+col)*4,stride=w*4;
            const ix=(j*n+i)*4;
            if(rough){
              pixels[ix]=data[k];pixels[ix+1]=data[k+1];pixels[ix+2]=data[k+2];
            }else{
              const tl=(1-du)*(1-dv),tr=du*(1-dv),bl=(1-du)*dv,br=du*dv;
              for(let c=0;c<3;c++)pixels[ix+c]=data[k+c]*tl+data[k+4+c]*tr+data[k+stride+c]*bl+data[k+stride+4+c]*br;
            }
            // Match the cooler, brighter satellite exposure on the WebGL path.
            pixels[ix]=pixels[ix]*1.03+7;
            pixels[ix+1]=pixels[ix+1]*1.08+8;
            pixels[ix+2]=pixels[ix+2]*1.13+9;
            pixels[ix+3]=255;
          }
        }
        ctx.putImageData(map,0,0);
        rasterCanvas=sheet;rasterKey=cacheKey;
      }
      base.drawImage(rasterCanvas,cx-r,cy-r,2*r,2*r);
    }
    function gradient(stops,x,y,radius){
      const g=base.createRadialGradient(cx+x*r,cy+y*r,0,cx+x*r,cy+y*r,r*radius);
      for(const [k,color] of stops)g.addColorStop(k,color);
      return g;
    }
    function paint(){
      camera();
      const path=d3.geoPath(projection,base);
      const data=rough?coarseWorld:detailedWorld;
      base.clearRect(0,0,width,height);
      const globe=()=>{base.beginPath();base.arc(cx,cy,r,0,2*Math.PI)};
      base.save();globe();
      if(gpu?.ready){
        gpu.paint(pose,zoom,focal,cam);
        base.clip();
      }else{
      base.shadowColor="#319dfa95";base.shadowBlur=34*dpr;
      base.fillStyle=gradient([[0,"#315e71"],[.5,"#183f54"],[1,"#061220"]],-.38,-.45,1.53);
      base.fill();base.shadowBlur=0;base.clip();
      if(world&&!gpu) satelliteLayer();
      else {
      base.beginPath();path(data.land);
      base.fillStyle=gradient([[0,"#92aaa2"],[.41,"#658884"],[.83,"#2c5158"],[1,"#153341"]],-.55,-.53,1.56);
      base.fill();base.strokeStyle="#c3d8ca8c";base.lineWidth=.72;base.stroke();
      }
      }
      // Project the actual outlines at the same scale as the imagery. The softer
      // falloff keeps the city legible at a distance without changing its boundary.
      visibleIds=markerSet();
      root.classList.toggle("near-cities",zoom>14);
      if(shadow.width!==surface.width||shadow.height!==surface.height){
        shadow.width=surface.width;shadow.height=surface.height;
      }
      const shade=shadow.getContext("2d");
      shade.setTransform(dpr,0,0,dpr,0,0);
      shade.globalCompositeOperation="copy";
      shade.fillStyle="rgba(2,16,37,.23)";shade.fillRect(0,0,width,height);
      shade.globalCompositeOperation="destination-out";
      const footprints=[];
      for(const {p} of cities){
        const v=point(coords(p));if(!v.visible)continue;
        const show=!visibleIds||visibleIds.has(p.id);
        const rings=window.visitedAreas?.[p.id];
        const selected=(showPost&&focus===p)||legs[active]?.nodes.some(n=>n.city===p);
        const radius=zoom>14&&rings?12:clamp(r*zoom*.014,8,42)*(selected?1.28:1);
        if(show){
          const glow=shade.createRadialGradient(v.x,v.y,0,v.x,v.y,radius);
          glow.addColorStop(0,"#000e");glow.addColorStop(.45,"#0006");glow.addColorStop(1,"#0000");
          shade.fillStyle=glow;shade.fillRect(v.x-radius,v.y-radius,2*radius,2*radius);
        }
        if(!rough&&rings&&zoom>1.35){
          const outline=new Path2D();
          for(const ring of rings){
            let drawn=false;
            for(const coord of ring){
              const q=point(coord);if(!q.visible)continue;
              if(!drawn)outline.moveTo(q.x,q.y);else outline.lineTo(q.x,q.y);
              drawn=true;
            }
            if(drawn)outline.closePath();
          }
          shade.fillStyle=show?"#000":"#0009";shade.fill(outline);
          footprints.push({outline,show,selected});
        }
      }
      base.drawImage(shadow,0,0,width,height);
      base.globalCompositeOperation="screen";
      for(const {outline,show,selected} of footprints){
        base.fillStyle=selected?"#ffca67bd":show?"#ffb8488c":"#ef9f3b42";
        base.strokeStyle=selected?"#fff7c7":show?"#ffd287ca":"#f8c97866";
        base.lineWidth=selected?1.1:show?.7:.45;
        base.fill(outline);base.stroke(outline);
      }
      for(const {p} of cities){
        if(visibleIds&&!visibleIds.has(p.id))continue;
        const v=point(coords(p));if(!v.visible)continue;
        const radius=zoom>14?8:visibleIds&&zoom>4.1?clamp(r*.027,6,11):clamp(r*.048,9,20);
        const light=base.createRadialGradient(v.x,v.y,0,v.x,v.y,radius);
        light.addColorStop(0,"#fff2a9bc");light.addColorStop(.38,"#f6a1384c");light.addColorStop(1,"#ff8d2000");
        base.fillStyle=light;base.fillRect(v.x-radius,v.y-radius,radius*2,radius*2);
      }
      base.globalCompositeOperation="source-over";
      if(!rough||!world){
      base.beginPath();path(data.borders);base.lineWidth=.65;base.strokeStyle=world?"#d8efff66":"#c8dfcd85";base.stroke();
      base.beginPath();path(grid);base.strokeStyle=world?"#99deff2b":"#cce5ed2b";base.lineWidth=.7;base.stroke();
      }
      globe();base.fillStyle=gradient([[0,"#b7efff17"],[.52,"#12619804"],[.86,"#0419324a"],[1,"#010c206f"]],-.28,-.36,1.5);base.fill();
      globe();base.fillStyle=gradient([[0,"#1269a300"],[.8,"#1269a300"],[.928,"#1787c225"],[.976,"#47c4fa55"],[.996,"#a8efffc4"],[1,"#e1fffff0"]],0,0,1);base.fill();
      base.restore();globe();base.strokeStyle="#c1f3fff2";base.lineWidth=1;base.stroke();
      // Fine dial marks sit outside the limb, clear of the pins and flight paths.
      const gap=Math.min(cx,cy)-r;
      if(gap>8){
        base.beginPath();
        const steps=r>220?120:60;
        for(let i=0;i<steps;i++){
          const a=i*2*Math.PI/steps,dx=Math.cos(a),dy=Math.sin(a);
          const from=r+Math.min(7,gap*.38),to=Math.min(r+gap-1,from+(i%(steps/4)===0?10:i%5===0?5:1.8));
          base.moveTo(cx+from*dx,cy+from*dy);
          base.lineTo(cx+to*dx,cy+to*dy);
        }
        base.strokeStyle="#a6eaff91";base.lineWidth=.9;base.stroke();
      }
      dotPaths.length=0;
      // The unfiltered atlas is a city index. Replay always draws just one leg.
      const drawJourney=!!chosen&&mode==="static"&&active<0;
      for(let k=0;k<arcs.length;k++){
        const line=arcs[k],selected=(k===active);
        if(!drawJourney&&!selected)continue;
        const h=line.rail?0:Math.min(.022,line.angle*.11,(cam-1)*.19);
        const A=point(line.points[0]),B=point(line.points.at(-1));
        const len=Math.hypot(B.y-A.y,B.x-A.x)||1;
        const reciprocal=arcs.some(l=>l.a===line.b&&l.b===line.a);
        const orientation=reciprocal?1:(B.x>=A.x?1:-1);
        const bow=line.rail?0:Math.min(65,len*.24)*orientation;
        const pts=line.points.map((ll,j)=>{
          const curve=sin(Math.PI*j/80),p=point(ll,h*curve);
          p.x+=(B.y-A.y)/len*bow*curve;
          p.y-=(B.x-A.x)/len*bow*curve;
          if(!(A.visible&&B.visible)&&Math.hypot(p.x-cx,p.y-cy)>r)p.visible=false;
          return p;
        });
        dotPaths[k]=pts;
        if(mode==="replay"||(line.repeated&&!selected))continue;
        base.save();
        base.globalAlpha=selected?1:.92;
        trace(base,pts,1,line.rail,selected,line.coach);
        base.restore();
      }
      positionPins();
      hiddenStatus.hidden=true;
      const worldControl=root.querySelector("#world-view");
      worldControl.title=zoom<2?"Focus on places":"World view";worldControl.setAttribute("aria-label",worldControl.title);
    }
    function positionPins(){
      const busy=[];
      const current=legs[active];
      // Keep approximate pins apart on the globe, tethering each to its reference.
      const priority=c=>(c.el.classList.contains("chosen")?2:0)+(c.p.photos.length?1:0);
      const visible=[...cities].sort((a,b)=>priority(b)-priority(a));
      // Keep cluster centres fixed while a pointer moves between the small pins.
      // Label priority remains independent of marker placement.
      const expanded=visibleIds&&zoom>=4.15;
      const markers=expanded?[...cities].sort((a,b)=>(a.detail?.at||0)-(b.detail?.at||0)):visible;
      for(const item of markers){
        const {p,el}=item;
        const stop=current?.nodes.find(n=>n.city===p);
        const v=point(stop?.at||coords(p));item.bounds=null;
        if(visibleIds&&!visibleIds.has(p.id))v.visible=false;
        points.set(p.id,v);
        if(el.hidden===v.visible)el.hidden=!v.visible;
        if(!v.visible)continue;
        const ox=v.x,oy=v.y;
        const spread=expanded&&item.detail;
        const dist=spread?(width<600?19:16):width<600?19:21;
        const occupied=()=>busy.some(([l,t,right,b])=>Math.hypot(v.x-(l+right)/2,v.y-(t+b)/2)<dist);
        if(visibleIds&&!spread&&occupied()){v.visible=false;el.hidden=true;continue;}
        if(spread&&occupied()){
          // Fan very close neighbours out in their true direction only until
          // their projected positions are far enough apart to stand alone.
          const core=points.get(item.detail.core);
          const bearing=core?.visible?Math.atan2(oy-core.y,ox-core.x):0;
          let best=Infinity,bx=ox,by=oy;
          for(let k=0;k<24;k++){
            const theta=bearing+Math.PI/12*k,dx=cos(theta),dy=sin(theta);
            let travel=0;
            for(let j=0;j<3;j++){
              for(const [l,t,right,b] of busy){
                const x=(l+right)/2-ox,y=(t+b)/2-oy;
                const along=x*dx+y*dy,normal=x*dy-y*dx;
                if(Math.abs(normal)>=dist)continue;
                const half=sqrt(dist*dist-normal*normal);
                if(travel>=along-half-.01&&travel<along+half)travel=along+half+.2;
              }
            }
            const x=ox+travel*dx,y=oy+travel*dy;
            const score=travel+dist*(1-cos(bearing-theta))*.75+Math.max(0,Math.hypot(x-cx,y-cy)-r+4)*2;
            if(score<best){best=score;bx=x;by=y;}
          }
          v.x=bx;v.y=by;
        }
        for(let k=0;occupied()&&k<65;k++){
          const d=dist*(1+Math.floor(k/12)*.57),theta=k*Math.PI/6;
          v.x=ox+d*cos(theta);v.y=oy+d*sin(theta);
        }
        if((spread|| (active>=0?stop:chosen))&&Math.hypot(v.x-ox,v.y-oy)>3){
          base.beginPath();base.moveTo(ox,oy);base.lineTo(v.x,v.y);
          base.lineWidth=.9;base.strokeStyle=spread?"#ffedc580":"#ffedc5ab";base.stroke();
        }
        el.style.transform="translate3d("+(v.x-9).toFixed(2)+"px,"+(v.y-9).toFixed(2)+"px,0)";
        busy.push([v.x-8,v.y-8,v.x+8,v.y+8]);
      }
      // Measure only when font size or selected label changes, before any label writes.
      for(const item of visible){
        if(!item.el.hidden){
          const size=item.el.classList.contains("chosen")?"wide":"normal";
          if(!item[size])item[size]=item.label.offsetWidth;
          item.labelWidth=item[size];
        }
      }
      const preferred={};
      for(const item of visible){
        const {p,el,label}=item;if(el.hidden)continue;
        const v=points.get(p.id);
        if(((width<575&&cities.length>8&&zoom<6)||active>=0||zoom<2.5)&&!el.classList.contains("chosen")&&(!p.photos.length||active>=0||zoom<2.5)){label.style.visibility="hidden";continue;}
        const w=item.labelWidth||65,h=20;
        const sides=[[14,-10],[-14-w,-10],[-w/2,-33],[-w/2,13],[9,-28],[-9-w,-28],[9,11],[-9-w,11]];
        const options=[sides[preferred[p.id]??0],...sides];
        let ok=false;
        for(const [dx,dy] of options){
          const x=v.x+dx,y=v.y+dy;
          if(x<2||x+w>width-2||y<0||y+h>height)continue;
          if(busy.some(([l,t,right,b])=>x<right&&x+w>l&&y<b&&y+h>t))continue;
          label.style.left=(dx+9)+"px";label.style.top=(dy+9)+"px";busy.push([x-3,y-1,x+w+3,y+h+1]);ok=true;break;
        }
        label.style.visibility=ok?"visible":"hidden";
        item.bounds=ok?busy[busy.length-1]:null;
      }
      placePost();
    }
    function placePost(){
      const v=points.get(focus.id);
      post.hidden=!showPost || rough || !v?.visible;
      for(const item of cities) if(item.bounds)item.label.style.visibility="visible";
      if(post.hidden||window.innerWidth<=760)return;
      const w=post.offsetWidth,h=post.offsetHeight;
      const left=v.x<cx,up=v.y<cy;
      // Bias the print toward the limb to leave the denser central pins free.
      const x=clamp(left?v.x-w-28:v.x+29,3,width-w-3);
      let y=clamp(v.y-(up?h-18:15),6,height-h-6);
      if(x<v.x+10&&x+w>v.x-10)y=clamp(v.y>cy?v.y-h-26:v.y+26,3,height-h-3);
      const candidates=[[x,y],[x,clamp(v.y-h-25,3,height-h-3)],[x,clamp(v.y+25,3,height-h-3)],[left?3:width-w-4,y],[x,6],[x,height-h-6]];
      const gutter=v.x+(left?-1:1)*(Math.min(106,focus.name.length*7.4+24));
      const sideX=clamp(left?gutter-w:gutter,4,width-w-4);
      candidates.splice(1,0,[sideX,y],[sideX,clamp(v.y-h/2,5,height-h-5)]);
      const overlaps=(item,a,b)=>item.bounds&&item.bounds[2]>a&&item.bounds[0]<a+w&&item.bounds[3]>b&&item.bounds[1]<b+h;
      const cost=([a,b])=>100*[...points.values()].filter(pt=>pt.visible&&pt.x>=a-12&&pt.x<a+w+12&&pt.y>=b-12&&pt.y<b+h+12).length+
        cities.filter(item=>overlaps(item,a,b)).length;
      const [px,py]=candidates.sort((a,b)=>cost(a)-cost(b))[0];
      for(const item of cities)if(overlaps(item,px,py))item.label.style.visibility="hidden";
      post.style.left=px+"px";post.style.top=py+"px";
    }
    function stampMarkup(p,f){
      const city=escapeText(p.name),country=escapeText(p.country);
      if(!f)return `<div class="empty-place"><strong>${city}</strong><small>${country}</small><p>No photos yet</p></div>`;
      const date=frameDate(f);
      // Keep the original photo number as the stamp value, even in a filtered itinerary.
      const number=String(f.no??p.photos.length).padStart(2,"0");
      const seal=`<svg class="postmark" viewBox="0 0 115 63" aria-hidden="true">
          <g fill="none" stroke="currentColor" stroke-width="1.15">
            <circle cx="32" cy="31" r="29"/><circle cx="32" cy="31" r="26"/>
            <path d="M7 24h50M7 38h50M60 22q7 -4 14 0t14 0t14 0t12 0M61 28q7 -4 14 0t14 0t14 0t11 0M61 34q7 -4 14 0t14 0t14 0t11 0M60 40q7 -4 14 0t14 0t14 0t12 0"/>
          </g>
          <text x="32" y="34" text-anchor="middle">${date?date.toUpperCase():escapeText(editionData.brand.toUpperCase())}</text>
          <path fill="currentColor" d="M32 10q1 6 7 7q-6 1 -7 6q-1 -5 -7 -6q6 -1 7 -7M32 41l2 4 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z"/>
        </svg>`;
      return `<a class="to-gallery" href="${placeHref(p)}" aria-label="Open ${city} gallery">
        <div class="stamp-sheet">
          <div class="stamp-art">${image(f,'draggable="false" sizes="220px"')}<span aria-hidden="true">${escapeText(number)}</span>${seal}</div>
          <div class="stamp-caption">
            <small class="stamp-country">${country}</small><strong>${city}</strong>
            <small class="stamp-count">${photoCount(p.photos.length)} <span aria-hidden="true">↗</span></small>
          </div>
        </div>
      </a>`+(window.photoCatalog.satellite(p)?`<a class="to-detail" href="#satellite/${p.id}/${f.index}/${selectedKey}">${glyph("center")}Satellite view</a>`:"");
    }
    function pick(p,goTo=false){
      const changed=post.dataset.current!==p.id;post.dataset.current=p.id;showPost=true;
      focus=p;
      for(const item of cities){
        item.el.classList.toggle("chosen",item.p===p||!!legs[active]?.nodes.some(n=>n.city===item.p));
        item.list.classList.toggle("chosen",item.p===p);
      }
      if(changed||!post.childElementCount){

        const f=cover(p);
        post.classList.toggle("no-photo",!f);
        post.innerHTML=stampMarkup(p,f);
        post.classList.toggle("tall",!!f?.portrait);
        post.classList.toggle("long-name",p.name.length>7);
        if(!calm())post.animate([{opacity:.4,transform:"translateY(5px)"},{opacity:1,transform:"none"}],{duration:200});
      }
      if(goTo && (!point(coords(p)).visible || zoom<2))travel(coords(p),homeZoom);
      else {placePost();schedule(true);}
    }
    for(const {p,el,list} of cities){
      for(const trigger of [el,list]){
        trigger.onpointerenter=e=>{
          if(e.pointerType!=="mouse"||pointers.size||(trigger===el&&(rough||tween||pinned)))return;
          if(trigger===list)pinned=null;
          pick(p,trigger===list);
        };
        trigger.onfocus=()=>{
          if(!pointers.size&&!coarse.matches&&(!rough||trigger===list)&&trigger.matches(":focus-visible")){
            pinned=null;pick(p,trigger===list);
          }
        };
      }
      if(!p.photos.length){list.onclick=e=>{e.preventDefault();if(aside.classList.contains("expanded"))toggle();pinned=p;pick(p,true);}}
      el.onclick=e=>{
        if(block){e.preventDefault();return;}
        // First tap pins the stamp. Open the gallery from the stamp or the same pin.
        if(p.photos.length&&(e.metaKey||e.ctrlKey||e.shiftKey||(pinned===p&&!post.hidden)))return;
        e.preventDefault();
        pinned=p;pick(p);
      };
    }
    function trace(ctx,pts,frac,rail,activeLine,coach=false) {
      ctx.beginPath();
      const n=(pts.length-1)*frac;
      for(let i=1;i<=Math.ceil(n);i++){
        const a=pts[i-1],b=pts[i];if(!a?.visible||!b?.visible)continue;
        if(i===1||!pts[i-2].visible)ctx.moveTo(a.x,a.y);
        const t=Math.min(1,n-i+1);
        ctx.lineTo(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
      }
      ctx.lineCap="round";ctx.lineJoin="round";
      ctx.strokeStyle="#02101b9e";ctx.lineWidth=rail?4.8:activeLine?4:2.2;ctx.stroke();
      ctx.strokeStyle=coach?"#f4b5ce":rail?"#83e5e9":activeLine?"#ffe5ad":"#f9c179";
      ctx.lineWidth=rail?3:activeLine?2.35:1.2;
      ctx.shadowColor=coach?"#ff85ac":rail?"#52e4e9":"#ffac4c";ctx.shadowBlur=activeLine?8:1.4;
      ctx.stroke();ctx.shadowBlur=0;
      if(rail){
        ctx.setLineDash(coach?[5,7]:[2,4]);ctx.lineWidth=1.2;ctx.strokeStyle=coach?"#6b374e":"#134958";ctx.stroke();ctx.setLineDash([]);
      }
    }
    function drawVehicle(pts,fraction,rail,large,coach=false){
      const idx=clamp(fraction,0,.9999)*(pts.length-1),i=Math.floor(idx),a=pts[i],b=pts[i+1];
      if(!a?.visible||!b?.visible)return;
      const x=a.x+(b.x-a.x)*(idx-i),y=a.y+(b.y-a.y)*(idx-i);
      fx.save();fx.translate(x,y);
      const size=large?1.3:.88;fx.scale(size,size);
      fx.shadowColor="#04131d";fx.shadowBlur=6;
      if(coach){
        fx.fillStyle="#ffcade";fx.strokeStyle="#4d2538";fx.lineWidth=1;
        fx.beginPath();fx.roundRect(-11,-7,22,14,3);fx.fill();fx.stroke();
        fx.shadowBlur=0;fx.fillStyle="#442135";
        for(let i=0;i<4;i++)fx.fillRect(-9+i*5,-5,3.8,5.5);
        for(const dx of [-6,6]){fx.beginPath();fx.arc(dx,7,2.5,0,Math.PI*2);fx.fill();fx.strokeStyle="#ffcade";fx.stroke()}
      }else if(rail){
        fx.fillStyle="#9cfaff";fx.strokeStyle="#052e3c";fx.lineWidth=1.25;
        fx.fill(railIcon);fx.shadowBlur=0;fx.stroke(railIcon);
        fx.fillStyle="#083344";fx.fillRect(-5.6,-5.5,11.2,5.4);
        fx.fillRect(-4.9,2,2.4,2.4);fx.fillRect(2.5,2,2.4,2.4);
        fx.beginPath();fx.moveTo(-3,8);fx.lineTo(-7,12);fx.moveTo(3,8);fx.lineTo(7,12);
        fx.strokeStyle="#bcffff";fx.lineWidth=2;fx.stroke();
      }else{
        fx.rotate(atan2(b.y-a.y,b.x-a.x));fx.fillStyle="#ffedc9";fx.strokeStyle="#79562f";
        fx.lineWidth=.85;fx.stroke(plane);fx.fill(plane);
      }
      fx.restore();
    }
    function flying(){
      fx.clearRect(0,0,width,height);
      if(!dotPaths.length||rough)return;
      if(active>=0){
        const pts=dotPaths[active],rail=arcs[active].rail,coach=arcs[active].coach;
        if(!pts)return;
        if(rail)strip.style.setProperty("--progress",(mode==="replay"?Math.min(1,elapsed/.86)*100:50)+"%");
        if(mode==="replay"){
          fx.globalAlpha=.4;trace(fx,pts,1,rail,false,coach);fx.globalAlpha=1;
          trace(fx,pts,Math.min(1,elapsed/.86),rail,true,coach);
          drawVehicle(pts,Math.min(1,elapsed/.86),rail,true,coach);
        }else drawVehicle(pts,.5,rail,true,coach);
        return;
      }
      if(!chosen)return;
      // Leave short train segments visible without a pile of overlapping icons.
      const used=[];
      for(const rail of [true,false])for(let i=0;i<arcs.length;i++){
        const pts=dotPaths[i],line=arcs[i],p=pts?.[40];
        if(line.repeated||rail!==line.rail||!p?.visible)continue;
        if(used.some(v=>Math.hypot(v.x-p.x,v.y-p.y)<(width<560?55:66)))continue;
        if([...points.values()].some(v=>v.visible&&Math.hypot(v.x-p.x,v.y-p.y)<(rail?12:23)))continue;
        if(used.length>(width<560?3:6))continue;
        drawVehicle(pts,.5,rail,false,line.coach);used.push(p);
      }
    }
    function schedule(redraw=false){
      if(signal.aborted)return;
      dirty=dirty||redraw;
      if(!raf) raf=requestAnimationFrame(tick);
    }
    function tick(now){
      raf=0;
      const dt=Math.max(1,Math.min(36,now-inputFrame||16));inputFrame=now;
      if(zoomGoal!==null){
        const next=zoom+(zoomGoal-zoom)*(1-Math.exp(-dt/60));
        const done=Math.abs(zoomGoal-next)<.002;
        applyZoom(done?zoomGoal:next);dirty=true;
        if(done){zoomGoal=null;zoomTarget=null;rough=false;}
      }
      if(spin){
        const fall=Math.exp(-dt/162),distance=162*(1-fall);
        pose=[(pose[0]+spin.x*distance+540)%360-180,clamp(pose[1]+spin.y*distance,-89,89)];
        spin.x*=fall;spin.y*=fall;dirty=true;
        if(Math.hypot(spin.x,spin.y)*r*zoom<.1){spin=null;rough=false;}
      }
      if(tween){
        const progress=Math.min(1,(now-tween.time)/tween.ms),t=1-(1-progress)**3;
        pose=tween.interpolate(t);zoom=tween.a+(tween.b-tween.a)*t;
        rough=progress<1;dirty=true;
        if(!rough)tween=null;
      }
      const repaint=dirty;
      if(dirty){paint();dirty=false;}
      if(repaint||now-frame>=15){
        if(!paused&&!rough&&!document.hidden&&mode==="replay"){
          elapsed+=Math.min(80,now-last)*speed/duration;
          if(elapsed>=1){
            if(active<legs.length-1)setActive(active+1);
            else {elapsed=1;paused=true;syncPlay();}
          }
          time.value=active+elapsed;
        }
        last=now;frame=now;flying();
      }
      if(tween||spin||zoomGoal!==null||(!paused&&arcs.length&&!document.hidden))schedule();
    }
    function travel(to,z,ms=650){
      clearTimeout(delay);spin=null;zoomGoal=null;
      if(calm()){pose=to.slice();zoom=z;tween=null;rough=false;}
      else tween={interpolate:d3.geoInterpolate(pose,to),time:performance.now(),ms,a:zoom,b:z};
      schedule(true);
    }
    function resize(){
      width=earth.clientWidth;height=earth.clientHeight;if(!width||!height)return;
      dpr=Math.min(devicePixelRatio||1,2);cx=width/2;cy=height/2;
      r=Math.max(1,Math.min(width*.454,height*.467));
      gpu?.resize(cx,cy,r,dpr);
      for(const item of cities){item.wide=item.normal=0;}
      for(const c of [surface,overlay]){
        c.width=Math.round(width*dpr);c.height=Math.round(height*dpr);
        c.getContext("2d").setTransform(dpr,0,0,dpr,0,0);
      }
      schedule(true);
    }
    function zoomCity(x,y){
      if(chosen||active>=0)return null;
      const rect=earth.getBoundingClientRect();
      let nearest=null,dist=clamp(r*.15,32,70);
      for(const {p,el} of cities){
        const pt=points.get(p.id);if(!pt?.visible||el.hidden)continue;
        const d=Math.hypot(x-rect.left-pt.x,y-rect.top-pt.y);
        if(d<dist){dist=d;nearest=coords(p);}
      }
      return nearest;
    }
    function applyZoom(next){
      // Gently bring a city under the wheel or pinch towards the centre.
      if(zoomTarget&&next>zoom)pose=d3.geoInterpolate(pose,zoomTarget)(1-(zoom/next)**1.65);
      zoom=next;
    }
    function updateZoom(z,direct=false){
      clearTimeout(delay);tween=null;spin=null;
      zoomGoal=clamp(z,1.075,maxZoom);rough=!calm();
      if(direct||!rough){applyZoom(zoomGoal);zoomGoal=null;}
      if(direct&&rough)delay=setTimeout(()=>{rough=false;schedule(true)},100);
      schedule(true);
    }
    const worldToggle=root.querySelector("#world-view");
    worldToggle.onclick=()=>{
      if(zoom<2)travel(origin,homeZoom,950);
      else travel([-12,25],1.075,950);
    };
    const scale=dir=>{
      if(window.photoCatalog.satellite(focus) && dir>0 && zoom>=maxZoom-.01 && points.get(focus.id)?.visible){
        location.hash="#satellite/"+focus.id+"/0/"+selectedKey;return;
      }
      const center=dir>0&&showPost&&points.get(focus.id)?.visible?coords(focus):pose;
      travel(center,clamp((tween?.b||zoom)*1.45**dir,1.075,maxZoom),350);
    };
    root.querySelector("#zoom-in").onclick=()=>scale(1);
    root.querySelector("#zoom-out").onclick=()=>scale(-1);
    root.querySelector("#return-home").onclick=()=>{switchMode("static");};
    function syncPlay(){
      play.innerHTML=glyph(paused?"play":"pause");play.setAttribute("aria-label",paused?"Play":"Pause");
      root.classList.toggle("paused",paused);
    }
    function setActive(i,move=true,t=0){
      active=i;elapsed=t;showPost=false;pinned=null;
      for(const [n,btn] of mapRows.entries()){
        btn.setAttribute("aria-pressed",String(i===n));
        if(i===n&&!$(".route-list").hidden){
          const list=$(".route-list"),rect=btn.getBoundingClientRect(),bd=list.getBoundingClientRect();
          if(rect.top<bd.top||rect.bottom>bd.bottom)list.scrollTop+=rect.top-bd.top-30;
        }
      }
      const leg=legs[i];
      $(".route-note").textContent=leg||chosen?"Routes are approximate":"Choose a journey to see its route";

      strip.hidden=!leg||leg.kind==="flight";
      root.classList.toggle("rail-focus",!strip.hidden);
      if(leg){
        focus=leg.a.city;
        if(!strip.hidden){
          const same=leg.a.city===leg.b.city;
          strip.innerHTML="<span>"+escapeText(same||!leg.a.approximate?leg.a.title:leg.a.city.name)+'</span><i>'+vehicle(leg.kind)+'</i><span>'+escapeText(same?leg.b.title:leg.b.city.name)+'</span>';
        }
        $(".now-playing").innerHTML=vehicle(leg.kind)+'<span><strong>'+escapeText(routeName(leg))+'</strong><small>'+
          (i+1)+' / '+legs.length+' · '+escapeText(codes(leg))+(leg.date?' · '+escapeText(leg.date):'')+'</small></span>';
        time.value=active+elapsed;
        if(move){
          const line=arcs[i],z=clamp(1.48/Math.max(line.angle,.02),1.075,11);
          travel(line.points[40],z,mode==="replay"?435:650);
        }
      }
      for(const item of cities){
        const match=leg?.nodes.some(n=>n.city===item.p);
        item.el.classList.toggle("chosen",!!match);item.el.classList.toggle("dim",!!leg&&!match);
      }
      post.hidden=true;schedule(true);
    }
    function switchMode(next,i=active){
      mode=next;paused=mode==="static";syncPlay();
      const still=mode==="static";
      root.classList.toggle("replaying",!still);
      $("#still").setAttribute("aria-pressed",String(still));
      $("#replay").setAttribute("aria-pressed",String(!still));
      player.hidden=still;
      if(still){
        if(!chosen)$(".route-list").scrollTop=0;
        setActive(-1,false);travel(origin,homeZoom);
        if(location.hash.endsWith("/replay"))history.replaceState(null,"",chosen?"#map/"+chosen.id:"#map");
      }
      else {tab(false);setActive(Math.max(0,i));}
    }
    $("#still").onclick=()=>switchMode("static");
    $("#replay").onclick=()=>switchMode("replay");
    mapRows.forEach((btn,i)=>btn.onclick=()=>{
      if(aside.classList.contains("expanded"))toggle();
      if(mode==="static"&&active===i){switchMode("static");return;}
      setActive(i);
    });
    play.onclick=()=>{
      if(elapsed>=1&&active===legs.length-1){setActive(0);paused=false;}
      else paused=!paused;
      syncPlay();schedule(true);
    };
    $("#back-leg").onclick=()=>setActive(Math.max(0,active-1));
    $("#next-leg").onclick=()=>setActive(Math.min(legs.length-1,active+1));
    $("#rate").onclick=()=>{speed=speed===1?2:speed===2?4:1;$("#rate").textContent=speed+"×";};
    time.oninput=()=>{
      const v=Number(time.value),i=Math.min(Math.floor(v),legs.length-1);
      paused=true;syncPlay();
      if(i!==active)setActive(i,true,v-i);
      else{elapsed=v-i;schedule();}
    };
    syncPlay();
    document.addEventListener("visibilitychange",()=>schedule(),{signal});
    earth.onwheel=e=>{
      if(!e.deltaY)return;
      e.preventDefault();
      if(zoomGoal===null||e.deltaY>0)zoomTarget=e.deltaY<0?zoomCity(e.clientX,e.clientY):null;
      const scale=e.ctrlKey?.008:.0016;
      updateZoom((zoomGoal??zoom)*Math.exp(-clamp(e.deltaY*(e.deltaMode?32:1),-180,180)*scale));
    };
    earth.onkeydown=e=>{
      const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
      if(e.key in dirs){
        e.preventDefault();const [a,b]=dirs[e.key];
        travel([pose[0]+a*20/zoom,clamp(pose[1]+b*14/zoom,-88,88)],zoom,210);
      }
      if(e.key==="+"||e.key==="=")scale(1);
      if(e.key==="-")scale(-1);
      if(e.key==="Home")travel(origin,homeZoom);
    };
    const pinchDistance=()=>{const [a,b]=pointers.values();return Math.hypot(a[0]-b[0],a[1]-b[1]);};
    earth.ondragstart=e=>e.preventDefault();
    earth.onpointerdown=e=>{
      if(e.target.closest(".postcard")||e.button!==0)return;
      block=false;spin=null;tween=null;zoomGoal=null;clearTimeout(delay);
      pointers.set(e.pointerId,[e.clientX,e.clientY]);
      if(pointers.size===2){
        const [a,b]=pointers.values();
        zoomTarget=zoomCity((a[0]+b[0])/2,(a[1]+b[1])/2);
        pinch={dist:pinchDistance(),zoom};anchor=null;block=true;return;
      }
      anchor={x:e.clientX,y:e.clientY,pose:pose.slice(),t:e.timeStamp,vx:0,vy:0};
    };
    earth.onpointermove=e=>{
      if(!pointers.has(e.pointerId))return;
      pointers.set(e.pointerId,[e.clientX,e.clientY]);
      if(pinch&&pointers.size===2){updateZoom(pinch.zoom*pinchDistance()/Math.max(pinch.dist,1),true);return;}
      if(!anchor)return;
      const dx=e.clientX-anchor.x,dy=e.clientY-anchor.y;
      if(Math.hypot(dx,dy)<4&&!block)return;
      if(!block)earth.setPointerCapture(e.pointerId);
      block=true;tween=null;rough=true;
      clearTimeout(delay);
      earth.classList.add("grabbing");
      const k=deg/(r*zoom);
      const prev=pose,ms=clamp(e.timeStamp-anchor.t,4,90);
      pose=[(anchor.pose[0]-dx*k/Math.max(.32,cos(anchor.pose[1]*rad))+540)%360-180,clamp(anchor.pose[1]+dy*k,-89,89)];
      const blend=1-Math.exp(-ms/35);
      anchor.vx+=(((pose[0]-prev[0]+540)%360-180)/ms-anchor.vx)*blend;
      anchor.vy+=((pose[1]-prev[1])/ms-anchor.vy)*blend;anchor.t=e.timeStamp;
      schedule(true);
    };
    function release(e){
      if(!pointers.delete(e.pointerId))return;
      if(!block&&!e.target.closest(".map-pin,.postcard"))dismissPost();
      if(!pointers.size&&anchor&&block&&e.type==="pointerup"&&!calm()&&e.timeStamp-anchor.t<65){
        const limit=deg*1.15/(r*zoom);
        if(Math.hypot(anchor.vx,anchor.vy)>limit*.055)spin={x:clamp(anchor.vx,-limit,limit),y:clamp(anchor.vy,-limit,limit)};
      }
      pinch=null;anchor=null;
      if(pointers.size===1){
        const [[x,y]]=pointers.values();anchor={x,y,pose:pose.slice(),t:e.timeStamp,vx:0,vy:0};
      }
      if(!pointers.size){
        earth.classList.remove("grabbing");
        rough=!!spin;schedule(true);
        setTimeout(()=>{block=false;},0);
      }
    }
    window.addEventListener("pointerup",release,{signal});window.addEventListener("pointercancel",release,{signal});
    const ro=new ResizeObserver(resize);ro.observe(earth);
    cleanup=()=>{ro.disconnect();cancelAnimationFrame(raf);clearTimeout(delay);window.terrainLayer?.release()};
    const useCanvas=()=>{
      if(signal.aborted)return;
      gpu=null;world=null;europe=null;
      raster("earth",4200).then(buf=>{
        if(signal.aborted)return;
        world=buf;schedule(true);
        if(world)raster("europe-detail",4096).then(detail=>{if(!signal.aborted){europe=detail;schedule(true)}});
      });
      schedule(true);
    };
    const ready=()=>{if(!signal.aborted){world=gpu?.ready;schedule(true)}};
    gpu=window.terrainLayer?.acquire(earth,ready,useCanvas);
    if(!gpu)useCanvas();else ready();
    resize();
    if(!legs.length){tab(true);$("#replay").hidden=true;$("#show-routes").disabled=true;$(".route-note").textContent="Choose a place to see its photographs";}
    if(legs.length&&focusId==="replay")switchMode("replay",0);
    else if(focusId){tab(true);pick(initial);}
    if(!calm()&&!focusId){zoom=1.4;travel(origin,homeZoom,1300);}
  }
  loadGlobe().then(()=>{if(!signal.aborted)mount();}).catch(()=>{
    if(signal.aborted)return;
    earth.innerHTML='<section class="atlas-fallback"><p>The globe could not load. Choose a place below.</p><div class="places">'+list+'</div><button class="quiet" type="button">Try again</button></section>';
    earth.querySelector("button").onclick=route;
  });
  return ()=>{cleanup?.();dispose();};
}

// Single-place mosaic snapshots are registered to a WGS84 bounding box
// centered on place.coords. These point to landmarks, not the camera positions.
function localMap(place,start,context){
  const key=window.routeIndex.journeys.find(j=>j.id===context)?.id||"all";
  const back="#map/"+key+"/"+place.id,photos=place.photos;
  const galleryHref=i=>"#place/"+place.id+"/"+i+"/"+key;
  const landmarks={};
  const [lat,lon]=place.coords;
  const aerial=null;
  for(const f of photos){
    const location=Array.isArray(f.pin)?f.pin:landmarks[f.pin];
    if(!landmarks[f.no]&&location)landmarks[f.no]=location;
  }
  const pos=f=>{const [a,b]=landmarks[f.no]||place.coords;return [(b-lon)*Math.cos(lat*Math.PI/180)/.136,(lat-a)/.136]};
  // A museum or basilica may have several subjects at the very same pin.
  const sameSite=(a,b)=>landmarks[a.no]&&String(landmarks[a.no])===String(landmarks[b.no]);
  const stops=photos.filter((f,i)=>landmarks[f.no]&&f.label&&photos.findIndex(o=>o.label&&sameSite(o,f))===i);
  let active=photos[start]||photos[0];
  main.innerHTML=`<section class="local-atlas stage">
    <div class="local-head"><a class="quiet" href="${back}">${glyph("globe")}Globe</a>
      <p class="kicker">${escapeText(place.country)}</p><h1>${escapeText(place.name)}</h1></div>
    <div class="local-screen" aria-label="Satellite view of ${escapeText(place.name)}" tabindex="0">
      <div class="local-land"><img src="assets/satellite/${place.id}.jpg" draggable="false" alt="Satellite image of ${escapeText(place.name)}"></div>
      <div class="local-pins">${stops.map(f=>`<a class="local-marker" href="${galleryHref(f.index)}" aria-label="Open ${escapeText(f.label)} photos">
        <span class="city-light"></span><span class="marker-name">${escapeText(f.label)}</span></a>`).join("")}</div>
      <div class="local-zoom">
        ${focusButton()}
        <button class="quiet" title="Zoom in" aria-label="Zoom in" id="local-in">${glyph("plus")}</button>
        <button class="quiet" title="Zoom out" aria-label="Zoom out" id="local-out">${glyph("minus")}</button>
        <button class="quiet" title="Recenter" aria-label="Recenter" id="local-reset">${glyph("center")}</button>
      </div>
      <div class="scale-bar"></div>
    </div>
    <div class="local-notes">
      <a id="local-photo"></a>
      <div class="local-thumbs">${photos.length>1?photos.map(f=>`<button aria-label="Preview ${escapeText(f.alt)}" data-locate="${f.index}">${image(f,'sizes="60px"'+(f.width&&f.height?' width="'+f.width+'" height="'+f.height+'"':''))}</button>`).join(""):""}</div>
      <p class="local-hint">Pins mark nearby landmarks.</p>
    </div>
    <div class="eox-credit">${escapeText(place.credit)}</div>
  </section>`;
  const {dispose,signal}=setupView();
  const screen=main.querySelector(".local-screen"),land=main.querySelector(".local-land");
  const links=[...main.querySelectorAll(".local-marker")],photo=main.querySelector("#local-photo");
  const thumbs=main.querySelectorAll("[data-locate]");
  const scale=main.querySelector(".scale-bar");
  let level=1,dx=0,dy=0,w,h,side,drag=null,pinch=null,unitSize=0;
  let raf=0,last=0,target=null,switched=false;
  const bitmap=land.querySelector("img");
  if(aerial){
    const hd=new Image();hd.decoding="async";
    hd.draggable=false;hd.alt="Aerial view of "+place.name;
    hd.onload=async()=>{
      try{await hd.decode()}catch{return}
      if(signal.aborted)return;
      bitmap.replaceWith(hd);
      if(!calm())hd.animate([{opacity:.8},{opacity:1}],{duration:230});
      screen.setAttribute("aria-label","Aerial view of "+place.name);
      main.querySelector(".eox-credit").innerHTML=aerial+' · <a href="assets/satellite/credits.txt" target="_blank" rel="noreferrer">Sources</a>';
    };
    hd.src="assets/satellite/"+place.id+"-hd.jpg";
  }
  land.style.transformOrigin="0 0";
  const zoomIn=main.querySelector("#local-in"),zoomOut=main.querySelector("#local-out");
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
  // Measure the captions once per viewport. Choose a free quadrant around each
  // landmark, favouring the active print and keeping the pin itself fixed.
  let labelSizes=[];
  function measureLabels(){
    labelSizes=links.map(el=>{
      const label=el.querySelector(".marker-name");
      return {label,w:label.offsetWidth,h:label.offsetHeight};
    });
  }
  function placeLabels(pinPositions){
    const blocks=pinPositions.filter(p=>!p.el.hidden).map(p=>[p.x-12,p.y-12,p.x+12,p.y+12]);
    const top=stops.findIndex(f=>sameSite(f,active));
    for(const {el,i,x,y} of pinPositions.sort((a,b)=>(b.i===top)-(a.i===top))){
      if(el.hidden)continue;
      const {label,w:lw,h:lh}=labelSizes[i];
      const right=x+18,left=x-18-lw,below=y+12,above=y-12-lh;
      const [u,v]=x>w*.52?[left,right]:[right,left];
      const [a,b]=y>h*.55?[above,below]:[below,above];
      let occupied=true;
      for(const [l,t] of [[u,a],[v,a],[u,b],[v,b],[x-lw/2,y-20-lh],[x-lw/2,y+20]]){
        if(l<4||t<4||l+lw>w-4||t+lh>h-4)continue;
        if(blocks.some(([l0,t0,r0,b0])=>l<r0+5&&l+lw>l0-5&&t<b0+5&&t+lh>t0-5))continue;
        label.style.left=(l-x)+"px";label.style.top=(t-y)+"px";
        blocks.push([l,t,l+lw,t+lh]);occupied=false;break;
      }
      label.style.visibility=occupied?"hidden":"visible";
    }
  }
  function position(){
    side=Math.max(w,h)*level;
    const limitX=(side-w)/2,limitY=(side-h)/2;
    dx=clamp(dx,-limitX,limitX);dy=clamp(dy,-limitY,limitY);
    land.style.transform="translate3d("+((w-side)/2+dx)+"px,"+((h-side)/2+dy)+"px,0) scale("+(side/unitSize)+")";
    const pins=[];
    for(const [i,el] of links.entries()){
      const [x,y]=pos(stops[i]),u=w/2+x*side+dx,v=h/2+y*side+dy;
      el.style.transform="translate3d("+u+"px,"+v+"px,0)";
      pins.push({el,i,x:u,y:v});
      el.hidden=u<0||v<0||u>w||v>h;
    }
    placeLabels(pins);
    const unit=side>5600?.2:side>2700?.5:side>920?1:2;
    const label=unit<1?unit*1000+" m":unit+" km";
    if(scale.textContent!==label)scale.textContent=label;
    scale.style.width=(side*unit/15.12)+"px";
    zoomIn.disabled=(target?.level??level)>=4;
    zoomOut.disabled=(target?.level??level)<=1;
  }
  function frame(now){
    raf=0;
    if(target){
      const a=1-Math.exp(-clamp(now-last,1,40)/64);last=now;
      dx+=(target.x-dx)*a;dy+=(target.y-dy)*a;level+=(target.level-level)*a;
      if(calm()||Math.abs(target.level-level)<.001&&Math.hypot(target.x-dx,target.y-dy)<.3){
        dx=target.x;dy=target.y;level=target.level;target=null;
      }
    }
    position();
    if(target)raf=requestAnimationFrame(frame);
  }
  function update(goal){
    if(goal){
      const size=unitSize*goal.level;
      const limitX=(size-w)/2,limitY=(size-h)/2;
      goal.x=clamp(goal.x,-limitX,limitX);goal.y=clamp(goal.y,-limitY,limitY);
    }
    if(!target)last=performance.now();
    target=goal;
    if(!raf)raf=requestAnimationFrame(frame);
  }
  function selectWork(f,center){
    active=f;
    if(photo.dataset.no!==String(f.no)){
      photo.dataset.no=f.no;
      photo.href=galleryHref(f.index);
      photo.innerHTML=image(f,'draggable="false" sizes="180px"')+'<div><h2>'+escapeText(f.label||f.city)+'</h2><span>View photos</span></div>';
      for(const btn of thumbs)btn.setAttribute("aria-pressed",String(+btn.dataset.locate===f.index));
      const thumb=thumbs[f.index];
      if(thumb){
        const strip=thumb.parentElement;
        const offset=thumb.getBoundingClientRect().left-strip.getBoundingClientRect().left;
        if(offset<0||offset+thumb.offsetWidth>strip.clientWidth)
          strip.scrollLeft+=offset-(strip.clientWidth-thumb.offsetWidth)/2;
      }
      let changed=false;
      links.forEach((el,i)=>{
        const chosen=sameSite(stops[i],f),print=chosen?f:stops[i];
        el.classList.toggle("chosen",!!chosen);
        el.href=galleryHref(print.index);
        if(el.lastElementChild.textContent===print.label)return;
        el.lastElementChild.textContent=print.label;
        el.setAttribute("aria-label","Open "+print.label+" photos");
        changed=true;
      });
      if(changed){
        for(const el of links)el.hidden=false;
        measureLabels();
      }
      history.replaceState(null,"","#satellite/"+place.id+"/"+f.index+"/"+key);
      if(!center&&unitSize)position();
    }
    if(center){
      const [x,y]=pos(f);
      if(switched)update({level,x:-x*side,y:-y*side});
      else{dx=-x*side;dy=-y*side;position();switched=true;}
    }
  }
  function resize(){
    w=screen.clientWidth;h=screen.clientHeight;
    if(!w||!h)return;
    for(const el of links)el.hidden=false;
    measureLabels();
    const prev=unitSize;target=null;unitSize=Math.max(w,h);
    side=unitSize*level;land.style.width=land.style.height=unitSize+"px";
    if(prev){dx*=unitSize/prev;dy*=unitSize/prev;position()}else selectWork(active,true);
  }
  const ro=new ResizeObserver(resize);ro.observe(screen);
  for(const [i,el] of links.entries()){
    el.onpointerenter=e=>{if(!drag&&e.pointerType==="mouse"&&!sameSite(stops[i],active))selectWork(stops[i],false);};
    el.onfocus=()=>{if(!sameSite(stops[i],active))selectWork(stops[i],false);};
  }
  for(const btn of thumbs)btn.onclick=()=>selectWork(photos[+btn.dataset.locate],true);
  function zoomBy(factor,x,y,direct=false){
    const current=target||{level,x:dx,y:dy},next=clamp(current.level*factor,1,4);
    if(x===undefined){
      const [a,b]=pos(active);
      x=current.x+a*current.level*unitSize;y=current.y+b*current.level*unitSize;
      if(Math.abs(x)>w/2||Math.abs(y)>h/2)x=y=0;
    }
    const a=x-(x-current.x)*next/current.level,b=y-(y-current.y)*next/current.level;
    if(direct){level=next;dx=a;dy=b;update(null)}
    else update({level:next,x:a,y:b});
  }
  const center=()=>update({level:1,x:0,y:0});
  main.querySelector("#local-in").onclick=()=>zoomBy(1.5);
  main.querySelector("#local-out").onclick=()=>zoomBy(1/1.5);
  main.querySelector("#local-reset").onclick=center;
  const points=new Map();
  const dist=()=>{const [a,b]=points.values();return Math.hypot(a[0]-b[0],a[1]-b[1]);};
  screen.onpointerdown=e=>{
    if(e.target.closest("a,button")||e.button!==0)return;
    target=null;screen.setPointerCapture(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY]);
    if(points.size===2){pinch=dist();drag=null;return;}
    drag=[e.clientX-dx,e.clientY-dy];
  };
  screen.onpointermove=e=>{
    if(!points.has(e.pointerId))return;
    points.set(e.pointerId,[e.clientX,e.clientY]);
    if(points.size===2&&pinch){const d=dist(),[a,b]=points.values(),rect=screen.getBoundingClientRect();
      zoomBy(d/pinch,(a[0]+b[0])/2-rect.left-w/2,(a[1]+b[1])/2-rect.top-h/2,true);pinch=d;return;}
    if(drag){dx=e.clientX-drag[0];dy=e.clientY-drag[1];update(null);}
  };
  screen.onpointerup=screen.onpointercancel=e=>{points.delete(e.pointerId);drag=null;pinch=null;
    if(points.size===1){const [[x,y]]=points.values();drag=[x-dx,y-dy]}};
  screen.onwheel=e=>{
    e.preventDefault();const rect=screen.getBoundingClientRect();
    zoomBy(Math.exp(-clamp(e.deltaY*(e.deltaMode?32:1),-180,180)*(e.ctrlKey?.009:.0024)),e.clientX-rect.left-w/2,e.clientY-rect.top-h/2);
  };
  screen.ondblclick=e=>{
    if(e.target.closest("a,button"))return;
    const rect=screen.getBoundingClientRect();
    zoomBy(1.6,e.clientX-rect.left-w/2,e.clientY-rect.top-h/2);
  };
  document.addEventListener("keydown",e=>{
    if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.key==="Escape")location.hash=back;
    if(e.key==="+"||e.key==="=")zoomBy(1.5);
    if(e.key==="-")zoomBy(1/1.5);
    if(e.key==="Home")center();
    const move={ArrowUp:[0,60],ArrowDown:[0,-60],ArrowLeft:[60,0],ArrowRight:[-60,0]}[e.key];
    if(move){e.preventDefault();update({level,x:dx+move[0],y:dy+move[1]});}
  },{signal});
  resize();
  return ()=>{ro.disconnect();cancelAnimationFrame(raf);dispose()};
}
