"use strict";

// The glass loupe follows the pointer only over a photograph.
function installWallLoupe(root){
  const enabled=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
  let active,frame=0,x,y;
  function clear(){
    if(!active)return;
    cancelAnimationFrame(frame);frame=0;
    active.classList.remove("tracking");
    active.style.removeProperty("--mx");
    active.style.removeProperty("--my");
    active=null;
  }
  function paint(){
    frame=0;
    if(!active.isConnected)return clear();
    const r=active.getBoundingClientRect();
    const axis=(pos,size)=>Math.max(23,Math.min(pos,size-23));
    active.style.setProperty("--mx",axis(x-r.left,r.width)+"px");
    active.style.setProperty("--my",axis(y-r.top,r.height)+"px");
    active.classList.add("tracking");
  }
  root.addEventListener("pointermove",e=>{
    if(!enabled.matches||e.pointerType!=="mouse"||e.buttons)return clear();
    const target=e.target.closest(".wall-mat");
    if(active!==target)clear();
    if(!target)return;
    active=target;x=e.clientX;y=e.clientY;
    if(!frame)frame=requestAnimationFrame(paint);
  },{passive:true});
  root.addEventListener("pointerout",e=>{if(active&&!active.contains(e.relatedTarget))clear()});
  root.addEventListener("scroll",clear,{capture:true,passive:true});
  root.addEventListener("pointercancel",clear);
  root.addEventListener("click",clear);
  enabled.addEventListener("change",clear);
}

function contactOpening(prints,ctrl){
  if(calm()||!prints.length)return;
  // Keep the title clear of the landmarks at either side of the contact sheet.
  const narrow=innerWidth<640,cols=narrow?3:5;
  const selection=Object.values(window.photoEdition.featured).flat();
  const byNo=new Map(prints.map(f=>[f.no,f]));
  const tiles=[...new Set([...selection.map(n=>byNo.get(n)).filter(Boolean),...prints])].slice(0,cols*3);
  while(tiles.length<cols*3)tiles.push(tiles[tiles.length%prints.length]);
  const panel=document.createElement("div");
  panel.className="contact-intro";
  panel.style.setProperty("--cols",cols);
  // The opening needs only small proofs, even on high-DPI displays.
  panel.innerHTML=[0,1,2].map(i=>
    `<div class="intro-row" aria-hidden="true">${tiles.slice(i*cols,(i+1)*cols).map(f=>
      `<span class="intro-print"><img src="${escapeText(f.src.replace(/^assets\/(work-\d+)\.webp$/,"assets/previews/$1.webp"))}" alt="" decoding="async" draggable="false"></span>`).join("")}</div>`).join("")+
    `<button type="button" aria-label="Skip intro"><span class="intro-lockup"><b>${escapeText(editionData.brand)}</b><em>${escapeText(editionData.tagline)}</em></span><small>Skip intro &nbsp; ↗</small></button>`;
  document.body.append(panel);
  const done=new AbortController(),{signal}=done;
  const stop=()=>{
    if(signal.aborted)return;
    done.abort();panel.remove();
  };
  panel.addEventListener("click",stop,{signal});
  for(const type of ["wheel","touchmove","keydown"])window.addEventListener(type,stop,{passive:true,signal});
  ctrl.signal.addEventListener("abort",stop,{once:true,signal});
  // Start the three gentle track movements together, with a bounded wait for
  // decoding and the display face. A slow image cannot hold up the gallery.
  const ready=[...panel.querySelectorAll("img")].map(im=>im.decode());
  if(document.fonts)ready.push(document.fonts.load('64px "Against"'));
  const timeout=setTimeout(stop,3400);
  signal.addEventListener("abort",()=>clearTimeout(timeout),{once:true});
  Promise.race([Promise.allSettled(ready),new Promise(resolve=>setTimeout(resolve,260))]).then(()=>{
    if(signal.aborted)return;
    panel.classList.add("playing");
    panel.addEventListener("animationend",event=>{
      if(event.target===panel)stop();
    },{signal});
  });
  return stop;
}

function installZoom(dialog){
  const field=dialog.querySelector(".zoom-field"),img=field.querySelector("img"),key=dialog.querySelector(".viewer-zoom");
  let zoom=false,x=0,y=0,drag;
  function place(){
    const dx=Math.max(0,(img.offsetWidth*2.25-field.clientWidth)/2),
      dy=Math.max(0,(img.offsetHeight*2.25-field.clientHeight)/2);
    x=Math.min(dx,Math.max(-dx,x));y=Math.min(dy,Math.max(-dy,y));
    img.style.transform=zoom?`translate3d(${x}px,${y}px,0) scale(2.25)`:"";
  }
  function set(on,event){
    zoom=on;x=y=0;drag=null;
    if(event&&zoom){
      const r=field.getBoundingClientRect();
      x=(r.x+r.width/2-event.clientX)*1.25;y=(r.y+r.height/2-event.clientY)*1.25;
    }
    field.classList.remove("dragging");field.classList.toggle("enlarged",zoom);
    key.setAttribute("aria-pressed",String(zoom));key.setAttribute("aria-label",zoom?"Zoom out":"Zoom in");
    key.textContent=zoom?"−":"+";
    place();
  }
  key.onclick=()=>set(!zoom);
  field.onpointerdown=e=>{
    if(e.button!==0||drag||!e.isPrimary)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:x,startY:y,moved:false};
    field.setPointerCapture(e.pointerId);
  };
  field.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.abs(dx)+Math.abs(dy)>6)drag.moved=true;
    if(!zoom||!drag.moved)return;
    field.classList.add("dragging");x=drag.startX+dx;y=drag.startY+dy;place();
  };
  field.onpointerup=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y,moved=drag.moved;
    drag=null;field.classList.remove("dragging");
    if(!moved)set(!zoom,e);
    else if(!zoom&&Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)&&viewerItems.length>1)switchPhoto(dx<0?1:-1);
  };
  field.onlostpointercapture=field.onpointercancel=()=>{drag=null;field.classList.remove("dragging")};
  dialog.addEventListener("close",()=>set(false));
  dialog.addEventListener("keydown",e=>{
    if(!zoom||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
    e.stopImmediatePropagation();e.preventDefault();
    if(e.key==="ArrowLeft")x+=60;if(e.key==="ArrowRight")x-=60;
    if(e.key==="ArrowUp")y+=60;if(e.key==="ArrowDown")y-=60;place();
  },true);
  window.addEventListener("resize",()=>{if(zoom)place()});
  return ()=>{
    set(false);
    for(const a of img.getAnimations())a.cancel();
    if(!calm())img.animate([{opacity:.65},{opacity:1}],{duration:190,easing:"ease-out"});
  };
}
