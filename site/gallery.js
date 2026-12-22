"use strict";

function exposureLine(f){
  const {aperture,shutter,iso}=f.gear||{};
  const round=n=>Number(Number(n).toFixed(3));
  const speed=shutter>=.5?round(shutter)+" s":shutter?
    (Math.abs(Math.round(1/shutter)-1/shutter)<.0001?"1/"+Math.round(1/shutter)+" s":round(shutter*1000)+" ms"):"";
  return [speed,aperture&&"ƒ/"+round(aperture),iso&&"ISO "+iso].filter(Boolean).join("  ·  ");
}
function cameraLine(f){return [f.gear?.camera,exposureLine(f)].filter(Boolean).join("  ·  ")}
const formatDate=new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"});
function frameDate(f){
  if(!f?.shot)return "";
  const day=new Date(f.shot.slice(0,10)+"T00:00:00Z");
  return Number.isFinite(+day)?formatDate.format(day):"";
}
function cityCountry(f){
  const city=escapeText(f.city),country=escapeText(f.country);
  if(f.country==="United Kingdom")return '<span class="uk-location">'+city+'<span class="loc-slash"> / </span>UK</span>';
  return !country||country===city?city:city+'<span class="loc-slash"> / </span><span class="nation">'+country+'</span>';
}
function printActions(f){
  const map=window.photoCatalog.onMap(f)?`<a href="#map/all/${f.placeId}">Map ↗</a>`:"";
  const magazine=`<a href="#magazine/${f.no}">Magazine ↗</a>`;
  if(!editionData.downloads||f.local||window.document?.body.dataset.view==="magazine")return map+magazine;
  const file="Elsewhere-"+String(f.no).padStart(3,"0")+".jpg";
  return map+magazine+`<a class="download-print" href="assets/downloads/${file}${f.assetQuery||""}" download="${file}"
    title="Save a watermarked JPEG" aria-label="Download ${escapeText(f.label||f.city)} · watermarked JPEG">
    <span><svg aria-hidden="true" width="15" height="15" viewBox="0 0 20 20" stroke="currentColor" fill="none" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v11m-4-4 4 4 4-4M3 14v3h14v-3"/></svg>Download</span></a>`;
}
function viewerCaption(f,index,total){
  const links=f.no?`<div class="viewer-links">${printActions(f)}</div>`:"";
  const detail=[f.tags?.[0],frameDate(f),cameraLine(f)].filter(Boolean);
  return `<div class="title-pair"><strong>${escapeText(f.label||"")}</strong><b>${cityCountry(f)}</b></div><div class="viewer-line"><span>${numberLabel(index+1)} / ${numberLabel(total)}</span><span>${escapeText(detail.join("   ·   "))}</span>${links}</div>`;
}
// Keep the chronological masonry flow until a nearly level seam. At the
// bottom, choose short rows of uncropped photographs with a shared height.
function wallPlan(heights,ratios,columns,width,gap){
  const size=(width-gap*(columns-1))/columns;
  const ends=Array(columns).fill(0),slots=[],n=heights.length;
  const tail=Math.max(0,n-15),seams=[];
  const seam=()=>({top:Math.max(...ends),spread:Math.max(...ends)-Math.min(...ends)});
  heights.forEach((h,i)=>{
    if(i>=tail)seams[i]=seam();
    const col=ends.indexOf(Math.min(...ends));
    slots.push({x:(size+gap)*col,y:ends[col]});
    ends[col]+=h;
  });
  const last=seam();
  const basic={slots,top:last.top,rows:[]};
  if(columns===1||n<2||last.spread<Math.max(36,size*.12))return basic;

  // Work backwards. Penalise very small captions and abrupt scale changes,
  // as well as a large gap where the regular wall meets the closing rows.
  const best=[];
  best[n]={cost:0,rows:[]};
  let score=Infinity,result=basic;
  for(let i=n-2;i>=tail;i--){
    for(let count=1;count<=columns+1&&i+count<=n;count++){
      const rest=best[i+count];
      if(!rest||count===1&&columns>2)continue;
      const part=ratios.slice(i,i+count);
      if(!part.every(r=>r>0&&Number.isFinite(r)))continue;
      const h=Math.min(size*1.74,(width-(count-1)*gap)/part.reduce((sum,r)=>sum+r,0));
      const widths=part.map(r=>r*h);
      if(Math.min(...widths)<134)continue;
      const penalty=widths.reduce((s,w)=>s+Math.log(w/size)**2+Math.max(0,(222-w)/60)**2,0);
      const cost=rest.cost+.18+penalty;
      if(!best[i]||cost<best[i].cost)best[i]={cost,rows:[widths,...rest.rows]};
    }
    if(!best[i]||i>0&&i<columns)continue;
    const cost=best[i].cost+(seams[i].spread/(size*.19))**2;
    if(cost<score){
      score=cost;
      result={slots:slots.slice(0,i),top:seams[i].top,rows:best[i].rows};
    }
  }
  // Ease a small height difference into the preceding gutters. Work backwards
  // so a print cannot cross the next one or crowd its caption.
  if(result.rows.length&&result.slots.length){
    let limit=result.top;
    ends.fill(limit);
    for(let i=result.slots.length-1;i>=0;i--){
      const slot=result.slots[i],col=Math.round(slot.x/(size+gap));
      limit=ends[col]=Math.min(limit,ends[col]-heights[i]);
      slot.y+=Math.max(0,Math.min(limit-slot.y,slot.y*.05))*slot.y/result.top;
    }
  }
  return result;
}

let openedGallery=false;
const featuredNumbers=new Set(Object.values(window.photoEdition.featured).flat());
const matchesTheme=(photo,tag)=>tag==="Featured" ? featuredNumbers.has(photo.no) : !tag||photo.tags.includes(tag);
const galleryState={mode:"wall",country:"",tag:"",id:null,scroll:0};
function home(){
  const ctrl=new AbortController(),{signal}=ctrl;
  const state=galleryState;
  const all=window.photoCatalog.sequence.slice();
  let items=[],at=0,position=0,target=0,raf=0,lastTime=0;
  let intro,drag=null,swiped=false,sizes,remembered="",layoutObserver,lastCols=0;
  const id=p=>p.no||p.id;
  const arrow=`<svg width="32" height="16" viewBox="0 0 32 16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M0 8h30m-7-7 7 7-7 7"/></svg>`;
  const reelIcon=`<svg width="19" height="19" viewBox="0 0 20 20" stroke="currentColor" fill="none" aria-hidden="true"><path d="M5.5 3.5h9v13h-9zm-4 3v7m17-7v7"/></svg>`;
  main.innerHTML=`<section class="exhibition" aria-label="Travel photography">
    <aside class="gallery-sidebar">
      <div class="country-index" role="group" aria-label="Countries">
        <div class="country-heading"><span>Countries</span><span class="country-total"></span></div>
        <div class="country-list"></div>
      </div>
      <address class="photographer">
        <button type="button" ${window.JOURNAL_API?"data-author":'disabled style="cursor:default"'} aria-label="Author account · ${escapeText(editionData.author)}" title="Author account">© ${escapeText(editionData.author)}</button>
        ${editionData.email?'<a href="mailto:'+escapeText(editionData.email)+'">'+escapeText(editionData.email)+'</a>':""}
      </address>
    </aside>
    <div class="gallery-body">
    <div class="exhibition-bar">
      <select class="country-small" aria-label="Country"></select>
      <div class="theme-list" role="group" aria-label="Filter by tag"></div>
      <div class="theme-small"><select aria-label="Tag"></select></div>
      <div class="wall-modes" role="group" aria-label="Gallery view">
        <button data-layout="wall" title="Photo wall" aria-label="Wall">${glyph("grid")} <span>Wall</span></button>
        <button data-layout="reel" title="Photo reel" aria-label="Reel">${reelIcon} <span>Reel</span></button></div>
    </div>
    <div class="reel" role="region" aria-label="Photo reel" aria-roledescription="carousel" tabindex="0"></div>
    <div class="print-wall" aria-label="Photo wall" hidden></div>
    <div class="reel-caption">
      <div class="print-label" aria-live="polite"></div>
      <div class="film-controls">
        <div class="counter"><button aria-label="Previous photograph">${arrow}</button>
          <span></span><button aria-label="Next photograph">${arrow}</button></div>
        <div class="film-ticks"><i></i><input type="range" min="1" max="18" step="1" aria-label="Select photograph"></div>
      </div>
      <div class="print-technical"></div>
    </div>
    </div>
  </section>`;
  const $=s=>main.querySelector(s);
  const region=$(".exhibition"),reel=$(".reel"),wall=$(".print-wall"),foot=$(".reel-caption");
  const range=$(".film-ticks input"),strip=$(".film-ticks"),left=$(".print-label"),right=$(".print-technical");
  const back=$(".counter button:first-child"),next=$(".counter button:last-child");
  const lookup=n=>(n%items.length+items.length)%items.length;
  const nodes=new Map();
  const countries=[...new Set(all.map(p=>p.country).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"en"));
  const subjects=["","Featured",...window.photoCatalog.categories];
  const tags=p=>`<span class="print-tags">${p.tags.map(t=>`<button type="button" data-theme="${escapeText(t)}">${escapeText(t)}</button>`).join("")}</span>`;
  function filters(countryPhotos){
    const entry=c=>escapeText(c||"All countries");
    const pool=state.tag==="Featured"?all.filter(p=>matchesTheme(p,state.tag)):all;
    const count=c=>numberLabel(c?pool.filter(p=>p.country===c).length:pool.length);
    const options=["",...countries];
    $(".country-total").textContent=numberLabel(countries.length);
    $(".country-list").innerHTML=options.map(c=>`<button type="button" aria-pressed="${state.country===c}" data-country="${escapeText(c)}"><span>${entry(c)}</span><small>${count(c)}</small></button>`).join("");
    $(".country-small").innerHTML=options.map(c=>`<option value="${escapeText(c)}" ${state.country===c?"selected":""}>${entry(c)}  ·  ${count(c)}</option>`).join("");
    const total=t=>countryPhotos.filter(p=>matchesTheme(p,t)).length;
    $(".theme-list").innerHTML=subjects.map(t=>`<button data-theme="${t}" aria-pressed="${t===state.tag}" ${total(t)?"":"disabled"}>${t||"All"}<sup>${total(t)}</sup></button>`).join("");
    $(".theme-small select").innerHTML=subjects.map(t=>`<option value="${t}" ${t===state.tag?"selected":""} ${total(t)?"":"disabled"}>${t||"All tags"} · ${total(t)}</option>`).join("");
  }
  function caption(){
    const f=items[at],key=[id(f),at,items.length].join(":");
    if(remembered===key)return;
    remembered=key;state.id=id(f);
    left.innerHTML=`<h1>${escapeText(f.label)}</h1><div class="print-location">${escapeText(cameraLine(f))}</div>${tags(f)}${f.local?'<small class="local-badge">On this device</small>':""}`;
    right.innerHTML=`<strong>${cityCountry(f)}</strong><div>${escapeText(frameDate(f))}</div><div class="print-links">${printActions(f)}</div>`;
    $(".counter span").innerHTML=numberLabel(at+1)+" <em>/</em> "+numberLabel(items.length);
    range.max=items.length;range.value=at+1;
    strip.style.setProperty("--count",Math.min(40,items.length));
    strip.style.setProperty("--progress",((at+.5)/items.length*100)+"%");
    back.disabled=next.disabled=range.disabled=items.length<2;
    if(!calm())for(const box of [left,right])box.animate([{opacity:.35,transform:"translateY(4px)"},{opacity:1,transform:"none"}],{duration:280,easing:"ease-out"});
  }
  function measure(){
    const w=reel.clientWidth,h=reel.clientHeight;
    if(!w||!h)return;
    const narrow=w<680;
    sizes={w,h,gap:Math.max(8,Math.min(19,w*.011)),maxW:w*(narrow?.79:.50),
      maxH:h*(narrow?.92:.90),smallH:Math.min(h*.39,w*(narrow?.32:.148)),smallW:w*(narrow?.38:.193)};
  }
  // Positions interpolate between two centered spreads. A frame always keeps
  // its original aspect ratio, even while the user is dragging between photos.
  function arrange(){
    if(!sizes||state.mode!=="reel"||!items.length)return;
    const {w,h,gap,maxW,maxH,smallH,smallW}=sizes;
    const index=Math.round(position),n=items.length;
    const count=Math.min(n,9),first=index-Math.floor((count-1)/2)-(count%2===0&&position<index?1:0);
    const shown=new Set();
    let x=0,mid=0;
    const slots=[];
    for(let i=first;i<first+count;i++){
      const j=lookup(i),f=items[j],key=id(f);
      let btn=nodes.get(key);
      if(!btn){
        btn=document.createElement("button");btn.className="reel-print";
        btn.innerHTML=image(f,'draggable="false" decoding="async" sizes="'+(i===index?Math.ceil(maxW):"144")+'px" fetchpriority="'+(i===index?"high":"low")+'"');
        btn.setAttribute("aria-label",f.city+(f.label?", "+f.label:""));
        reel.appendChild(btn);nodes.set(key,btn);
        if(!f.width)btn.firstChild.onload=()=>{f.width=btn.firstChild.naturalWidth;f.height=btn.firstChild.naturalHeight;arrange()};
      }
      shown.add(key);
      const ratio=f.width/f.height||1.5;
      const focus=Math.max(0,1-Math.abs(i-position));
      const baseH=Math.min(smallH,smallW/ratio);
      const fullH=Math.min(maxH,maxW/ratio),height=baseH+(fullH-baseH)*focus;
      const print=btn.firstElementChild;
      const size=Math.ceil(i===index?fullH*ratio:Math.min(144,baseH*ratio))+"px";
      if(print.sizes!==size){
        print.fetchPriority=i===index?"high":"low";
        print.sizes=size;
      }
      if(btn.__size!==fullH||btn.__aspect!==ratio){
        btn.__size=fullH;btn.__aspect=ratio;
        btn.style.height=fullH+"px";btn.style.width=fullH*ratio+"px";
      }
      const width=height*ratio;
      const center=x+width/2;
      mid+=focus*center;
      slots.push({btn,i,j,x,width,height,focus});
      x+=width+gap;
    }
    for(const [key,btn] of nodes)if(!shown.has(key)){btn.remove();nodes.delete(key)}
    for(const {btn,i,j,x,width,height,focus} of slots){
      const center=i===index;
      btn.style.transform=`translate3d(${(w/2+x-mid).toFixed(2)}px,${((h-height)/2).toFixed(2)}px,0) scale(${height/btn.__size})`;
      btn.style.opacity=.82+.18*focus;
      if(btn.dataset.slot!==String(i))btn.dataset.slot=i;
      if(center!==btn.hasAttribute("aria-current")){
        if(center)btn.setAttribute("aria-current","true");else btn.removeAttribute("aria-current");
      }
      btn.tabIndex=center?0:-1;
    }
  }
  function animate(now){
    raf=0;
    const dt=Math.min(40,now-lastTime||16);lastTime=now;
    const diff=target-position;
    position=calm()||Math.abs(diff)<.002?target:position+diff*(1-Math.exp(-dt/81));
    arrange();
    if(position!==target)raf=requestAnimationFrame(animate);
  }
  function move(to,instant=false){
    endOpening();cancelAnimationFrame(raf);raf=0;
    target=to;at=lookup(to);caption();
    if(instant||calm()||Math.abs(to-position)>3){position=target;arrange();return}
    lastTime=performance.now();raf=requestAnimationFrame(animate);
  }
  function step(d){
    if(items.length>1)move(target+d);
  }
  let masonryFrame=0;
  function columns(){
    return wall.clientWidth>835?3:wall.clientWidth>510?2:1;
  }
  // Keep DOM, keyboard and lightbox order chronological. Position each print
  // at the next free point, measured with the current typeface and column width.
  function layOut(){
    const group=wall.firstElementChild;
    if(!group||wall.hidden)return;
    const columns=lastCols,gap=parseFloat(getComputedStyle(group).columnGap)||24;
    const cards=Array.from(group.children);
    const hint=Math.ceil((group.clientWidth-gap*(columns-1))/columns)+"px";
    if(!cards.length)return;
    for(const card of cards){
      card.style.width="";
      const img=card.querySelector("img");
      if(img.sizes!==hint)img.sizes=hint;
    }
    const margin=parseFloat(getComputedStyle(cards[0]).marginBottom);
    const heights=cards.map(el=>el.getBoundingClientRect().height+margin);
    const plan=wallPlan(heights,items.map(f=>f.width/f.height),columns,group.clientWidth,gap);
    const start=plan.slots.length;
    let count=start;
    for(const widths of plan.rows){
      let x=Math.max(0,(group.clientWidth-widths.reduce((sum,w)=>sum+w,0)-(widths.length-1)*gap)/2);
      for(const width of widths){
        cards[count++].style.width=width+"px";
        plan.slots.push({x});x+=width+gap;
      }
    }
    // Measure titles after setting all widths so wrapped labels never overlap.
    const actual=cards.slice(start).map(el=>el.getBoundingClientRect().height+margin);
    let i=0,bottom=plan.top;
    for(const row of plan.rows){
      const height=Math.max(...actual.slice(i,i+row.length));
      for(let j=0;j<row.length;j++)plan.slots[start+i++].y=bottom;
      bottom+=height;
    }
    cards.forEach((card,j)=>{
      card.style.left=plan.slots[j].x+"px";
      card.style.top=plan.slots[j].y+"px";
    });
    group.style.height=bottom+"px";
  }
  function sizeWall(){
    cancelAnimationFrame(masonryFrame);
    masonryFrame=requestAnimationFrame(layOut);
  }
  function renderWall(){
    layoutObserver?.disconnect();
    const n=lastCols=columns();
    const cards=items.map((f,j)=>{
      const city=cityCountry(f),site=escapeText(f.label);
      const date=frameDate(f);
      return `<article class="print-card">
        <button data-open="${j}" aria-label="Open ${site?site+', ':''}${escapeText(f.city)}">
          <span class="wall-mat">
           ${image(f,`${j<n*2?'fetchpriority="high"':'loading="lazy"'} decoding="async" sizes="${Math.ceil(wall.clientWidth/n)}px" ${f.width?'width="'+f.width+'" height="'+f.height+'"':''}`)}
           <span class="zoom-sign" aria-hidden="true">+</span>
          </span>
          <span class="wall-title"><b>${site}</b><small>${city}</small></span>
        </button>
        <div class="print-detail">${tags(f)}<span>${escapeText(date)}</span></div>
        <div class="wall-actions">${printActions(f)}</div>
      </article>`;
    });
    wall.innerHTML=`<div class="print-columns" style="--columns:${n}">${cards.join("")}</div>`;
    layOut();
    wall.scrollTop=state.scroll;
    if(!calm()&&window.IntersectionObserver){
      layoutObserver=new IntersectionObserver(entries=>{
        for(const entry of entries)if(entry.isIntersecting){
          layoutObserver.unobserve(entry.target);
          entry.target.querySelector(".wall-mat").animate([{opacity:.45,transform:"translateY(9px) scale(.992)"},{opacity:1,transform:"none"}],
            {duration:530,easing:"cubic-bezier(.2,.75,.18,1)"});
        }
      },{root:wall,rootMargin:"35px"});
      // The opening wall is already in view. Animate only newly scrolled-in work.
      const bounds=wall.getBoundingClientRect();
      for(const el of wall.querySelectorAll("article")){
        const r=el.getBoundingClientRect();
        if(r.top>bounds.bottom||r.bottom<bounds.top)layoutObserver.observe(el);
      }
    }
  }
  function display(mode,selectedId=state.id){
    cancelAnimationFrame(raf);raf=0;drag=null;reel.classList.remove("sliding");
    if(state.mode==="wall"&&!wall.hidden)state.scroll=wall.scrollTop;
    state.mode=mode;
    region.dataset.mode=mode;
    if(!countries.includes(state.country))state.country="";
    const countryPhotos=state.country?all.filter(p=>p.country===state.country):all;
    items=countryPhotos.filter(f=>matchesTheme(f,state.tag));
    if(!items.length){state.tag="";items=countryPhotos;}
    photoGroups.reel=items;
    at=Math.max(0,items.findIndex(f=>id(f)===selectedId));
    target=position=at;
    for(const b of region.querySelectorAll("[data-layout]"))b.setAttribute("aria-pressed",String(mode===b.dataset.layout));
    wall.hidden=mode!=="wall";reel.hidden=foot.hidden=mode==="wall";
    filters(countryPhotos);
    if(!wall.hidden)renderWall();
    else {
      wall.replaceChildren();layoutObserver?.disconnect();
      caption();measure();arrange();
    }
  }
  function endOpening(){intro?.();intro=null}
  function transitionTo(mode){
    display(mode);
    if(calm())return;
    if(mode==="reel")reel.animate([{opacity:.65},{opacity:1}],{duration:280});
    else {
      const bounds=wall.getBoundingClientRect();
      let delay=0;
      for(const card of wall.firstElementChild.children){
        const r=card.getBoundingClientRect();
        if(r.top>bounds.bottom)break;
        if(r.bottom<bounds.top)continue;
        card.animate([{opacity:.35,translate:"0 12px"},{opacity:1,translate:"0 0"}],
          {duration:410,delay,fill:"backwards",easing:"cubic-bezier(.2,.7,.25,1)"});
        delay=Math.min(120,delay+26);
      }
    }
  }
  function theme(tag,country=state.country){
    if(tag===state.tag&&country===state.country)return;
    endOpening();wall.scrollTop=state.scroll=0;state.tag=tag;state.country=country;
    transitionTo(state.mode);
  }
  region.addEventListener("click",e=>{
    endOpening();
    const b=e.target.closest("button");if(!b)return;
    const d=b.dataset;
    if(d.layout&&state.mode!==d.layout){transitionTo(d.layout)}
    else if(d.country!==undefined){theme(state.tag==="Featured"?state.tag:"",d.country);$(".country-list [aria-pressed=true]")?.focus({preventScroll:true})}
    else if(d.theme!==undefined){theme(d.theme);$(".theme-list [aria-pressed=true]")?.focus({preventScroll:true})}
    else if(d.open!==undefined){
      at=+d.open;state.id=id(items[at]);viewerItems=items;viewerIndex=at;showPhoto();viewer.showModal();
    }
    else if(d.slot!==undefined){
      if(swiped&&e.detail)return;
      if(+d.slot!==target)move(+d.slot);
      else{
        viewerItems=items;viewerIndex=at;showPhoto();viewer.showModal();
      }
    }
  });
  $(".country-small").onchange=e=>theme(state.tag==="Featured"?state.tag:"",e.target.value);
  $(".theme-small select").onchange=e=>theme(e.target.value);
  back.onclick=()=>step(-1);next.onclick=()=>step(1);
  range.oninput=()=>move(Number(range.value)-1,true);
  document.addEventListener("keydown",e=>{
    if(e.defaultPrevented||viewer.open||document.getElementById("author").open||e.ctrlKey||e.metaKey||e.altKey||e.target.closest("select,input"))return;
    endOpening();if(state.mode!=="reel")return;
    if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();step(e.key==="ArrowRight"?1:-1)}
    if(e.key==="Home"||e.key==="End"){e.preventDefault();move(e.key==="Home"?0:items.length-1)}
  },{signal});
  let sum=0,last=0,stepped=0,previous=0;
  region.addEventListener("wheel",e=>{
    if(e.ctrlKey||state.mode!=="reel"||e.target.closest("select,.photographer"))return;
    e.preventDefault();endOpening();
    if(drag||items.length<2)return;
    const delta=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*(e.deltaMode?28:1);
    const now=performance.now(),gap=now-last;
    if(!delta)return;
    if(gap>140||delta*previous<0){sum=0;stepped=0}
    else if(stepped&&now-stepped>280&&Math.abs(delta)>Math.max(12,Math.abs(previous)*1.5)){sum=0;stepped=0}
    previous=delta;last=now;
    if(stepped&&!(gap>55&&Math.abs(delta)>=54&&now-stepped>150))return;
    sum+=delta;
    if(Math.abs(sum)>33){step(Math.sign(sum));sum=0;stepped=now;}
  },{passive:false});
  reel.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    endOpening();swiped=false;
    if(items.length<=1)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:position,time:e.timeStamp};
  };
  reel.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
    const diff=e.pointerType==="touch"&&Math.abs(dy)>Math.abs(dx)?dy:dx;
    if(!swiped&&Math.abs(diff)<5)return;
    if(!swiped){reel.setPointerCapture(e.pointerId);reel.classList.add("sliding");swiped=true;cancelAnimationFrame(raf);}
    const distance=Math.max(130,Math.min(430,sizes.w*.42));
    drag.offset=Math.max(-1,Math.min(1,diff/distance));
    position=drag.start+drag.offset;
    cancelAnimationFrame(raf);raf=requestAnimationFrame(arrange);
  };
  reel.onpointerup=reel.onpointercancel=reel.onlostpointercapture=e=>{
    if(e.pointerId!==drag?.id)return;
    if(swiped){
      const finish=Math.abs(drag.offset)>(e.timeStamp-drag.time<260?.105:.30);
      move(Math.round(drag.start)+(finish&&e.type==="pointerup"?Math.sign(drag.offset):0));
    }
    drag=null;reel.classList.remove("sliding");
  };
  const ro=new ResizeObserver(()=>{
    if(state.mode==="reel"){measure();arrange()}
    else if(wall.clientWidth&&lastCols!==columns()){state.scroll=wall.scrollTop;renderWall()}
    else if(!wall.hidden)sizeWall();
  });
  ro.observe(reel);
  ro.observe(wall);
  document.fonts?.ready.then(()=>{if(!signal.aborted)sizeWall()});
  wall.addEventListener("load",e=>{if(!e.target.hasAttribute("height"))sizeWall()},{capture:true,signal});
  display(state.mode);
  if(!openedGallery){openedGallery=true;intro=contactOpening(items,ctrl)}
  return ()=>{
    if(!wall.hidden)state.scroll=wall.scrollTop;
    endOpening();ctrl.abort();layoutObserver?.disconnect();ro.disconnect();cancelAnimationFrame(raf);cancelAnimationFrame(masonryFrame);
  };
}
