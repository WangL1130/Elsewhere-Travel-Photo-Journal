"use strict";

function glyph(name) {
  const paths = {
    book:'<path d="M2 4.5c4-1 7-.4 10 1.7 3-2.1 6-2.7 10-1.7v15c-4-1-7-.4-10 1.7-3-2.1-6-2.7-10-1.7zM12 6.2v15"/>',
    place:'<circle cx="12" cy="10" r="2.7"/><path d="M19.5 10c0 5-7.5 12-7.5 12S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0Z"/>',
    index:'<path d="M4 5h16M4 12h16M4 19h16"/>',
    grid:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
    full:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
    exit:'<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>',
    plus:'<path d="M4 12h16M12 4v16"/>',
    minus:'<path d="M4 12h16"/>',
    center:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
    globe:'<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/>',
    pause:'<path d="M8 5v14m8-14v14" stroke-width="3"/>',
    play:'<path d="M6 4v16l13-8z" fill="currentColor"/>',
    close:'<path d="m5 5 14 14M19 5 5 19"/>'
  };
  return '<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
}
function focusButton() {
  return '<button type="button" class="quiet focus-view" aria-label="Hide navigation" title="Hide navigation">'+glyph("full")+'</button>';
}
function setupView() {
  const ac=new AbortController(), signal=ac.signal;
  const focus=main.querySelector(".focus-view");
  function toggle() {
    const active=document.body.classList.toggle("immersive");
    focus.innerHTML=glyph(active?"exit":"full");
    focus.title=active?"Show navigation":"Hide navigation";
    focus.setAttribute("aria-label",focus.title);
    window.dispatchEvent(new Event("resize"));
  }
  focus.addEventListener("click",toggle,{signal});
  document.addEventListener("keydown",e=>{
    if(viewer.open || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
    if(e.key==="Escape" && document.body.classList.contains("immersive")){e.preventDefault(); toggle();}
  },{signal});
  return {signal,dispose(){
    ac.abort();
    document.body.classList.remove("immersive");
  }};
}

function gallery(place,start,context){
  const trip=window.routeIndex.journeys.find(j=>j.id===context);
  const filtered=trip?trip.stops.filter(p=>p.photos.length):places;
  const group=filtered.includes(place)?filtered:places;
  const mapBack=place.coords?"#map/"+(trip?.id||"all")+"/"+place.id:"#map";
  const list=place.photos,many=list.length>1,chapter=group.indexOf(place);
  const neighbor=dir=>group[(chapter+dir+group.length)%group.length];
  const link=p=>"#place/"+p.id+"/0/"+(trip?.id||"all");
  const indexRow=(p,i)=>`<a class="roll-row" href="${link(p)}" ${p===place?'aria-current="true"':""}>
    <span class="roll-ordinal">${numberLabel(i+1)}</span><span><strong>${escapeText(p.name)}</strong><small>${escapeText(p.country)}</small></span>
    <span class="roll-mosaic">${p.photos.slice(0,10).map(f=>image(f,'loading="lazy" sizes="96px" draggable="false"')).join("")}</span>
    <span class="roll-total">${numberLabel(p.photos.length)}</span></a>`;
  const next=neighbor(1),prev=neighbor(-1);
  photoGroups.place=list;
  main.innerHTML=`<section class="stage city-roll" aria-label="${escapeText(place.name)} photographs">
    <aside class="roll-rail">
      <div class="roll-nav"><a class="quiet" href="${mapBack}">← Map</a><button class="quiet roll-browse">${glyph("grid")} Index</button></div>
      <div class="roll-lead">
        <span class="roll-chapter">City ${numberLabel(chapter+1)} / ${numberLabel(group.length)}</span>
        <h1>${escapeText(place.name)}</h1>
        <span class="roll-country">${escapeText(place.country)}</span>
      </div>
      <div class="roll-numbers" role="group" aria-label="Choose photo">
        ${list.map((f,i)=>`<button type="button" data-slide="${i}" title="${escapeText(f.label||f.city)}" aria-label="Photo ${i+1} · ${escapeText(f.label||f.city)}">${numberLabel(i+1)}</button>`).join("")}
      </div>
      <div class="roll-note" aria-live="polite"></div>
      <div class="roll-options"><a class="roll-sat quiet" ${window.photoCatalog.satellite(place)?"":"hidden"}>${glyph("center")}Satellite</a><a class="quiet" id="match-page">${glyph("book")}Magazine</a></div>
      ${group.length>1?`<div class="roll-adjacent"><a aria-label="Previous city, ${escapeText(prev.name)}" title="${escapeText(prev.name)}" href="${link(prev)}">←</a><a href="${link(next)}">${escapeText(next.name)} →</a></div>`:""}
    </aside>
    <div class="roll-stage">
      <button type="button" class="roll-photo" aria-label="Enlarge photo" data-photos="place"></button>
      <div class="roll-actions">${focusButton()}</div>
      <div class="roll-foot">
        <button class="quiet" data-step="-1" aria-label="Previous photo">←</button>
        <div class="roll-scrub"><div class="roll-counter"><span id="frame-no"></span><span class="roll-name"></span></div>
        <div class="roll-bars">${list.map((f,i)=>`<button aria-label="Go to photo ${i+1}" data-slide="${i}"></button>`).join("")}</div></div>
        <button class="quiet" data-step="1" aria-label="Next photo">→</button>
      </div>
    </div>
    <dialog class="roll-index" aria-label="City index">
      <div class="roll-heading"><div><span class="roll-chapter">${escapeText(trip?.name||"All cities")}</span><h2>Index</h2></div><button class="quiet" aria-label="Close index">${glyph("close")}</button></div>
      <div class="roll-rows">${group.map(indexRow).join("")}</div>
    </dialog>
  </section>`;
  const {signal,dispose}=setupView();
  const $=s=>main.querySelector(s),panel=$(".city-roll"),screen=$(".roll-photo"),index=$(".roll-index");
  let current=-1,drag=null,moved=false,token=0;
  function show(n,dir=0){
    n=(n+list.length)%list.length;
    if(n===current)return;
    const first=current<0,serial=++token;
    dir=dir||Math.sign(n-current);
    current=n;
    const f=list[n];
    screen.dataset.photoIndex=current;
    const old=screen.lastElementChild;
    const slide=document.createElement("span");
    slide.className="roll-frame";
    slide.innerHTML=image(f,'draggable="false" fetchpriority="high" sizes="(max-width:760px) 100vw, 80vw"',true);
    const img=slide.firstElementChild;
    $(".roll-lead h1").textContent=f.city;
    $(".roll-lead h1").style.setProperty("--city-scale",Math.min(21,150/Math.max(5,f.city.length))+"cqw");
    $(".roll-country").textContent=f.country===f.city?"":f.country;
    $(".roll-sat").href="#satellite/"+place.id+"/"+current+"/"+(trip?.id||"all");
    $("#match-page").href="#magazine/"+f.no;
    const note=$(".roll-note");
    note.innerHTML=(f.label?"<h2>"+escapeText(f.label)+"</h2>":"")+"<small>"+escapeText(frameDate(f))+"</small>";
    $("#frame-no").textContent=numberLabel(current+1)+" / "+numberLabel(list.length);
    $(".roll-name").textContent=cameraLine(f);
    main.querySelectorAll("[data-slide]").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.slide===current)));
    const picked=$(".roll-numbers [aria-pressed=true]");
    if(picked)picked.parentElement.scrollTop=Math.max(0,picked.offsetTop-picked.parentElement.clientHeight/2);
    function reveal(){
      if(signal.aborted||serial!==token)return;
      const smooth=!calm()&&!first;
      screen.replaceChildren(...(smooth&&old?[old]:[]),slide);
      if(!smooth)return;
      const opt={duration:590,easing:"cubic-bezier(.16,.72,.22,1)"};
      if(old){
        old.getAnimations().forEach(a=>a.cancel());
        const fade=old.animate([{opacity:1},{opacity:0,transform:"translateX("+(-dir*9)+"%) scale(.97)"}],opt);
        fade.onfinish=()=>{if(old!==screen.lastElementChild)old.remove()};
      }
      const start=dir>0?"inset(0 0 0 99%)":"inset(0 99% 0 0)";
      slide.animate([{clipPath:start},{clipPath:"inset(0 0 0 0)"}],opt);
      img.animate([{transform:"translateX("+dir*5+"%) scale(1.06)"},{transform:"none"}],{...opt,duration:780});
      note.animate([{opacity:.2,transform:"translateY(7px)"},{opacity:1,transform:"none"}],{...opt,duration:400});
    }
    if(first||img.complete)reveal();else img.decode().catch(()=>{}).then(reveal);
    history.replaceState(null,"","#place/"+place.id+"/"+current+"/"+(trip?.id||"all"));
  }
  function step(dir){
    if(many)show(current+dir,dir);
    else if(group.length>1)location.hash=link(neighbor(dir));
  }
  $(".roll-browse").onclick=()=>{index.showModal();$(".roll-row[aria-current]")?.scrollIntoView({block:"center"})};
  $(".roll-heading button").onclick=()=>index.close();
  index.onclick=e=>{if(e.target===index||e.target.closest("a"))index.close()};
  main.querySelectorAll("[data-slide]").forEach(b=>b.onclick=()=>show(+b.dataset.slide));
  main.querySelectorAll("[data-step]").forEach(b=>{b.disabled=!many&&group.length<2;b.onclick=()=>step(+b.dataset.step)});
  document.addEventListener("keydown",e=>{
    if(viewer.open||index.open||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();step(e.key==="ArrowLeft"?-1:1)}
    if(e.key==="Home"||e.key==="End"){e.preventDefault();show(e.key==="Home"?0:list.length-1)}
    if(e.key==="Escape"&&!e.defaultPrevented&&!document.body.classList.contains("immersive"))location.hash=mapBack;
  },{signal});
  let sum=0,last=-500,locked=false;
  panel.addEventListener("wheel",e=>{
    if(index.open||viewer.open||e.ctrlKey||e.target.closest(".roll-numbers,.roll-index"))return;
    e.preventDefault();
    const delta=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*(e.deltaMode?30:1);
    if(!delta)return;
    if(e.timeStamp-last>165||delta*sum<0){sum=0;locked=false}
    last=e.timeStamp;if(locked)return;
    sum+=delta;
    if(Math.abs(sum)>41){locked=true;step(Math.sign(sum))}
  },{passive:false,signal});
  screen.onpointerdown=e=>{if(e.button!==0||!e.isPrimary)return;drag=[e.clientX,e.clientY];moved=false;screen.setPointerCapture(e.pointerId)};
  screen.onpointermove=e=>{
    if(!drag)return;
    const dx=e.clientX-drag[0];if(Math.abs(dx)>8)moved=true;
    if(!calm())screen.style.transform="translate3d("+Math.max(-60,Math.min(dx*.3,60))+"px,0,0)";
  };
  screen.onpointerup=screen.onpointercancel=e=>{
    if(!drag)return;
    const dx=e.clientX-drag[0],dy=e.clientY-drag[1];drag=null;
    screen.style.transform="";
    if(e.type==="pointerup"&&Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy))step(dx<0?1:-1);
  };
  screen.onclick=e=>{if(moved&&e.detail)e.stopPropagation()};
  show(Math.min(Math.max(0,Math.floor(start)),list.length-1));
  return ()=>{token++;if(index.open)index.close();dispose()};
}

// Wheel events from a trackpad carry no "fingers up" signal. Lock the dominant
// axis, drive the first part of the fold from the swipe, then eat its inertial tail.
function pageSwipes({preview, release, canStart, blocked, reduced, panel, signal}){
  const quiet=195, lift=9, threshold=60;
  let timer, last=-Infinity, axis="", x=0, y=0, latched=false, direction=0;
  function clear(){
    clearTimeout(timer);
    axis="";x=0;y=0;latched=false;direction=0;
  }
  function close(commit){
    if(direction){
      direction=0;
      release(commit);
    }
  }
  function rest(){
    close(false);
    clear();
  }
  function interrupt(){
    if(!direction)return;
    latched=true;
    close(false);
  }
  function scroll(e){
    if(e.ctrlKey||e.metaKey||e.altKey||blocked()||e.target.closest?.("dialog"))return;
    const unit=e.deltaMode===1?20:e.deltaMode===2?panel.clientHeight:1;
    const dx=e.deltaX*unit,dy=e.deltaY*unit;
    if(!(dx||dy))return;
    if(e.cancelable)e.preventDefault();
    if(e.timeStamp-last>quiet)rest();
    last=e.timeStamp;
    clearTimeout(timer);
    timer=setTimeout(rest,quiet);
    if(latched)return;
    if(!direction&&!canStart()){latched=true;return;}
    x+=dx;y+=dy;
    if(!axis){
      if(Math.max(Math.abs(x),Math.abs(y))<lift)return;
      axis=Math.abs(x)>=Math.abs(y)?"x":"y";
    }
    const distance=axis==="x"?x:y;
    const sign=Math.sign(distance);
    if(direction&&sign!==direction){
      // Returning to the starting position folds the paper back in place.
      interrupt();return;
    }
    const commit=Math.abs(distance)>=threshold;
    if(!commit&&reduced())return;
    const progress=Math.min(.29,Math.max(0,Math.abs(distance)-lift)/220);
    if(!preview(sign,commit&&!direction?0:progress)){latched=true;return;}
    direction=sign;
    if(commit){
      latched=true;
      close(true);
    }
  }
  panel.addEventListener("wheel",scroll,{passive:false,signal});
  signal.addEventListener("abort",clear,{once:true});
  return {interrupt,clear};
}

function magazine(entry) {
  const previousTitle=document.title;
  document.title=editionData.issue.title+" — "+editionData.brand;
  const order=zineFrames(), groups=[[],[]];
  for(let k=0;k<order.length;k+=2)groups.push(order.slice(k,k+2));
  groups.push([]); // The back cover closes the book on its own.
  const totalPages=order.length+4;
  let atBack=location.hash==="#magazine/back";
  const small=matchMedia("(max-width: 740px) and (orientation:portrait), (max-width: 560px)");
  let frame=zineMatch(entry,order), single=small.matches, current, pages, openingSide=0;
  if(location.hash==="#magazine/title")openingSide=1;
  if(["#magazine/index","#magazine/index-2"].includes(location.hash))openingSide=2;
  photoGroups.issue=order;
  main.innerHTML=`<section class="reader stage" aria-label="${zineName}">
    <div class="view-tools"><button class="quiet" id="list-pages">${glyph("grid")}Contents</button>
      <div class="running-title">${escapeText(editionData.brand)} <span> / </span> ${zineName}</div>
      <div class="tool-right"><a class="quiet" id="page-map" href="#map">${glyph("globe")}Map</a>${focusButton()}</div>
    </div>
    <div class="desk"><div class="book" role="group" aria-label="Magazine pages"></div></div>
    <div class="reading-tools"><button class="quiet" id="prev-page">Previous</button>
      <div class="tracker"><span class="gesture-tip">Swipe to turn</span><input aria-label="Go to page" type="range" id="go-page" min="1" step="1">
      <span id="page-count" aria-live="polite"></span></div>
      <button class="quiet" id="next-page">Next</button></div>
    <dialog class="contents" aria-label="Contents"><form method="dialog"><h2>Contents</h2>
    <button type="submit" aria-label="Close contents" class="quiet">${glyph("close")}</button></form>
    <div class="book-find"><select aria-label="Find a city"><option value="">All places</option>${[...new Set(order.map(f=>f.city))].map(c=>'<option>'+escapeText(c)+'</option>').join("")}</select></div>
    <div class="contact-sheet"></div></dialog>
  </section>`;
  const {signal,dispose}=setupView();
  const book=main.querySelector(".book"),prev=main.querySelector("#prev-page"),next=main.querySelector("#next-page");
  const contents=main.querySelector(".contents"), slider=main.querySelector("#go-page");
  const bookCity=contents.querySelector("select");
  function filterBook(){
    contents.querySelectorAll("[data-jump]").forEach(b=>b.hidden=!!bookCity.value&&works[b.dataset.jump].city!==bookCity.value);
  }
  bookCity.onchange=filterBook;

  function paper(i,side){
    const pair=pages[i], f=pair[side];
    const backCover=i===pages.length-1;
    const folioNum=backCover?totalPages:single?i+1:(i===0?1:2*i+side);
    return journalPage({f,side:single?1:side,
      folio:numberLabel(folioNum),single,order,spreadIndex:i,backCover});
  }
  // The same page elements move from the desk to the fold and back.
  // Recreating their images mid-turn makes a blank frame on slower devices.
  const prepared=new Map();
  function sheets(i){
    if(!prepared.has(i)){
      const holder=document.createElement("div");
      holder.innerHTML=paper(i,0)+(single?"":paper(i,1));
      const pair=Array.from(holder.children);
      prepared.set(i,pair);
      for(const img of holder.querySelectorAll("img")){
        img.decoding="async";img.fetchPriority=i===current?"high":"low";
        img.decode?.().catch(()=>{});
      }
    }
    return prepared.get(i);
  }
  let turn=null, motion=null, bookMotion=null, drag=null, blockClick=false;
  // Centre the closed book at either end, including an unpaired final plate.
  function offset(i){
    if(single)return 0;
    if(i===0)return -25;
    return i===pages.length-1||pages[i].length===1?25:0;
  }
  function bookShift(fromIdx,toIdx,t){
    return (offset(fromIdx)*(1-t)+offset(toIdx)*t).toFixed(3)+"%";
  }
  function settle(i,chosen) {
    motion?.cancel();bookMotion?.cancel();motion=null;bookMotion=null;turn=null;drag=null;
    current=i;frame=chosen||pages[i][0];
    atBack=i===pages.length-1;
    openingSide=frame||i===0||atBack?0:single?i:openingSide||1;
    book.classList.remove("cover-stage");
    book.classList.toggle("is-cover",offset(i)<0);
    book.classList.toggle("is-back",offset(i)>0);
    book.style.transform="";
    book.replaceChildren(...sheets(i));
    for(const img of book.querySelectorAll("img"))img.fetchPriority="high";
    prev.disabled=i===0;next.disabled=i===pages.length-1;
    slider.max=pages.length;slider.value=i+1;
    const label=atBack?numberLabel(totalPages):single?numberLabel(i+1):i===0?"01":offset(i)>0?numberLabel(2*i):numberLabel(2*i)+"–"+numberLabel(2*i+1);
    main.querySelector("#page-count").textContent=label+" / "+numberLabel(totalPages);
    main.querySelector("#page-map").href=frame&&window.photoCatalog.onMap(frame)?"#map/all/"+frame.placeId:"#map";
    const hash=atBack?"#magazine/back":frame?"#magazine/"+frame.no:i===0?"#magazine":single&&i===1?"#magazine/title":"#magazine/index";
    if(location.hash!==hash){
      try{history.replaceState(null,"",hash);}
      catch(error){
        if(location.protocol!=="file:"||error.name!=="SecurityError")throw error;
        location.replace(hash);
      }
    }
    contents.querySelectorAll("[data-jump]").forEach(el=>el.setAttribute("aria-pressed",String(pages[i].includes(works[el.dataset.jump]))));
    for(const n of prepared.keys())if(Math.abs(i-n)>1)prepared.delete(n);
    if(i+1<pages.length)sheets(i+1);
    if(i>0)sheets(i-1);
  }
  function layout(){
    swipes.clear();
    prepared.clear();
    single=small.matches;
    pages=single?[[],[],[],...order.map(f=>[f]),[]]:groups;
    book.classList.toggle("single",single);
    main.querySelector(".contact-sheet").innerHTML=order.map(contentsRow).join("");
    filterBook();
    settle(atBack?pages.length-1:frame?pages.findIndex(pair=>pair.includes(frame)):Math.min(openingSide,single?2:1),frame);
  }
  function begin(target) {
    if(turn||target<0||target>=pages.length||target===current) return false;
    const forward=target>current, side=forward?1:0;
    const from=sheets(current),to=sheets(target);
    const leaf=document.createElement("div");
    leaf.className="leaf "+(forward?"forward":"backward");
    leaf.setAttribute("aria-hidden","true");
    leaf.inert=true;
    leaf.innerHTML='<div class="face"></div><div class="face reverse"></div>';
    if(offset(current)||offset(target)){
      book.classList.remove("is-cover","is-back");
      book.classList.add("cover-stage");
    }
    // The final unpaired print and the back cover occupy the same half of the desk.
    const endLeaf=offset(current)>0&&offset(target)>0;
    if(endLeaf)leaf.classList.add("end-leaf");
    if(single||endLeaf){
      leaf.firstElementChild.append((forward?from:to)[0]);
      book.replaceChildren((forward?to:from)[0],leaf);
    }else{
      leaf.firstElementChild.append(from[side]);
      leaf.lastElementChild.append(to[1-side]);
      book.replaceChildren(forward?from[0]:to[0],forward?to[1]:from[1],leaf);
    }
    turn={target,forward,el:leaf,progress:0,onePage:single||endLeaf};
    rotate(0);
    return true;
  }
  function transform(t){
    const angle=turn.onePage?(turn.forward?-105*t:-105*(1-t)):(turn.forward?-180:180)*t;
    return "rotateY("+angle+"deg)";
  }
  function rotate(t){
    turn.progress=t;
    turn.el.style.transform=transform(t);
    if(offset(current)||offset(turn.target)){
      book.style.transform="translateX("+bookShift(current,turn.target,t)+")";
    }
  }
  function finish(commit=true,chosen) {
    const to=commit?1:0, t=turn.progress, target=commit?turn.target:current;
    turn.landing=target;
    if(calm() || !turn.el.animate){settle(target,chosen);return;}
    const opts={duration:Math.max(120,(single?390:590)*Math.abs(to-t)),easing:"cubic-bezier(.3,.05,.16,1)",fill:"forwards"};
    if(offset(current)||offset(turn.target)){
      bookMotion=book.animate([{transform:"translateX("+bookShift(current,turn.target,t)+")"},{transform:"translateX("+bookShift(current,turn.target,to)+")"}],opts);
    }
    motion=turn.el.animate([{transform:transform(t)},{transform:transform((t+to)*.5),offset:.5},{transform:transform(to)}],opts);
    motion.onfinish=()=>settle(target,chosen);
  }
  const swipes=pageSwipes({
    signal, panel:main.querySelector(".reader"), reduced:calm,
    blocked:()=>viewer.open||contents.open,
    canStart:()=>!turn&&!drag&&!motion,
    preview:(direction,progress)=>{
      if(!turn&&!begin(current+direction))return false;
      rotate(progress);
      return true;
    },
    release:commit=>finish(commit)
  });
  function go(target,chosen){
    swipes.interrupt();
    if(motion)settle(turn.landing);
    if(target===current && chosen) settle(current,chosen);
    else if(begin(target)) finish(true,chosen);
  }
  const step=delta=>go((turn?.landing??current)+delta);
  prev.onclick=()=>step(-1);
  next.onclick=()=>step(1);
  slider.oninput=()=>{swipes.clear();settle(Number(slider.value)-1);};
  main.querySelector("#list-pages").onclick=()=>{swipes.interrupt();contents.showModal();};
  main.querySelector(".contents form").insertAdjacentHTML("afterend",'<button type="button" class="front-link quiet">Cover</button>');
  main.querySelector(".front-link").onclick=()=>{contents.close();go(0);};
  main.querySelector(".front-link").insertAdjacentHTML("afterend",'<button type="button" class="front-link quiet" data-list>Index</button>');
  main.querySelector("[data-list]").onclick=()=>{contents.close();openingSide=2;go(single?2:1);};
  main.querySelector("[data-list]").insertAdjacentHTML("afterend",'<button type="button" class="front-link quiet" data-back-cover>Back cover</button>');
  main.querySelector("[data-back-cover]").onclick=()=>{contents.close();go(pages.length-1);};
  contents.onclick=e=>{
    if(e.target===contents) contents.close();
    const trigger=e.target.closest("[data-jump]");
    if(trigger){
      contents.close();
      const f=works[trigger.dataset.jump];
      go(pages.findIndex(p=>p.includes(f)),f);
    }
  };
  document.addEventListener("keydown",e=>{
    if(viewer.open||contents.open||e.altKey||e.ctrlKey||e.metaKey||e.target===slider) return;
    const delta={ArrowRight:1,PageDown:1,ArrowLeft:-1,PageUp:-1}[e.key];
    if(delta){e.preventDefault();step(delta);}
    if(e.key==="Home"||e.key==="End"){e.preventDefault();go(e.key==="End"?pages.length-1:0);}
  },{signal});
  book.ondragstart=e=>e.preventDefault();
  book.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||turn||e.target.closest("a"))return;
    blockClick=false;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
  };
  book.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id||motion)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!turn){
      if(Math.abs(dx)<9||Math.abs(dy)>Math.abs(dx))return;
      blockClick=true;
      book.setPointerCapture(e.pointerId);
      if(!begin(current+(dx<0?1:-1))){drag=null;return;}
    }
    rotate(Math.min(.99,Math.max(0,(turn.forward?-dx:dx)/(book.offsetWidth*(single ? .88 : .65)))));
  };
  function release(e) {
    if(!drag)return;
    drag=null;
    if(turn&&!motion)finish(e.type==="pointerup"&&turn.progress>.095);
  }
  window.addEventListener("pointerup",release,{signal});
  window.addEventListener("pointercancel",release,{signal});
  book.addEventListener("click",e=>{
    if(blockClick&&e.detail){blockClick=false;e.preventDefault();e.stopPropagation();return;}
    if(turn){e.preventDefault();e.stopPropagation();return;}
    const pageJump=e.target.closest("[data-page]");
    if(pageJump){
      go(Number(pageJump.dataset.page));return;
    }
    const jump=e.target.closest("[data-story],[data-plate]");
    if(jump){
      const f=works[jump.dataset.story||jump.dataset.plate];
      go(pages.findIndex(p=>p.includes(f)),f);return;
    }
    if(e.target.closest("a,button"))return;
    const mid=book.getBoundingClientRect().left+book.clientWidth/2;
    if(!single&&current===0&&e.clientX<mid)return;
    go(current+(e.clientX<mid?-1:1));
  },true);
  small.addEventListener("change",layout,{signal});
  const showContents=location.hash==="#magazine/contents" || (entry && !frame);
  layout();
  if(showContents) contents.showModal();
  return ()=>{document.title=previousTitle;motion?.cancel();bookMotion?.cancel();if(contents.open)contents.close();dispose();};
}
