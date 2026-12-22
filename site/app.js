"use strict";

const {trips, credits, unplaced, places, frames:works, spreads} = window.journalContent;
const main = document.querySelector("main");
const viewer = document.querySelector("#viewer");
let disposeView;
let photoGroups = {};
let viewerItems = [];
let viewerIndex = 0;

const escapeText = value => String(value ?? "").replace(/[&<>"']/g, char =>
  ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
const photoCount = count => count + (count === 1 ? " photo" : " photos");

function image(photo,attributes="",allowFull=false){
  const query=photo.assetQuery||"";
  let sources="",src=photo.src;
  if(!photo.local&&/^assets\/work-\d+\.webp$/.test(src)){
    const proof=src.replace("assets/","assets/proofs/").slice(0,-5);
    const sizes=attributes.includes("sizes=")?"":'sizes="(max-width:700px) 95vw, 48vw"';
    sources=`srcset="${proof}-480.webp${query} 480w, ${proof}-960.webp${query} 960w${allowFull?", "+src+query+" "+photo.width+"w":""}" ${sizes}`;
    src=proof+"-480.webp";
  }
  return `<img src="${escapeText(src+query)}" ${sources} alt="${escapeText(photo.alt)}" ${attributes}>`;
}
const findTrip = id => trips.find(trip => trip.id === id);


// Hold only the two neighbouring proofs. No speculative full-size downloads.
let viewerTurn=0, hdTimer, neighbours=[];
function primeNeighbours(){
  const n=viewerItems.length;
  neighbours=[];
  if(n<2||navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType))return;
  for(const d of n===2?[1]:[1,-1]){
    const f=viewerItems[(viewerIndex+d+n)%n];
    if(f.local)continue;
    const im=new Image();
    im.decoding="async";im.fetchPriority="low";
    im.src=proofUrl(f);
    im.decode().catch(()=>{});
    neighbours.push(im);
  }
}
const proofUrl=f=>f.src.replace("assets/work-","assets/proofs/work-").replace(".webp","-480.webp")+(f.assetQuery||"");
viewer.addEventListener("close",()=>{
  if(viewer.open)return;
  viewerTurn++;neighbours=[];
  viewer.querySelector("img").removeAttribute("src");
});
const resetZoom=installZoom(viewer);
installWallLoupe(main);
const journal=installJournal(viewer,resetZoom);
function showPhoto() {
  const photo = viewerItems[viewerIndex];
  if (!photo) return;
  const img = viewer.querySelector("img");
  resetZoom();
  const ticket=++viewerTurn, full=photo.src+(photo.assetQuery||"");
  const preview=main.querySelector('[data-open="'+viewerIndex+'"] img, .reel-print[aria-current] img, .roll-frame:last-child img');
  const cached=preview?.complete&&preview.naturalWidth&&preview.currentSrc.includes("/work-"+String(photo.no).padStart(2,"0")+"-");
  img.alt=photo.alt;
  img.style.width=photo.width?"min(100%, "+photo.width+"px, "+(100*photo.width/photo.height)+"cqh)":"";
  img.style.aspectRatio=photo.width?photo.width+"/"+photo.height:"";
  img.src=photo.local?full:cached?preview.currentSrc:proofUrl(photo);
  clearTimeout(hdTimer);
  // Scrubbing through the viewer should only start a large request for the final selection.
  hdTimer=setTimeout(()=>{
    if(ticket!==viewerTurn||!viewer.open)return;
    const hd=new Image();
    hd.decoding="async";hd.fetchPriority="high";hd.src=full;
    hd.decode().then(()=>{
      if(ticket===viewerTurn&&viewer.open)img.src=full;
    }).catch(()=>{}).finally(()=>{
      if(ticket===viewerTurn&&viewer.open)primeNeighbours();
    });
  },viewer.open?90:0);
  journal.load(photo);
  viewer.querySelector("figcaption").innerHTML = viewerCaption(photo,viewerIndex,viewerItems.length);
  viewer.querySelector(".viewer-prev").disabled = viewerItems.length <= 1;
  viewer.querySelector(".viewer-next").disabled = viewerItems.length <= 1;
}

function switchPhoto(delta) {
  if (!viewerItems.length||!journal.canLeave()) return;
  viewerIndex = (viewerIndex + delta + viewerItems.length) % viewerItems.length;
  showPhoto();
}

const getPlace = id => places.find(place => place.id === id);
const numberLabel = n => String(n).padStart(2,"0");
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function route(){
  if(viewer.open) viewer.close();
  disposeView?.();
  disposeView = null;
  photoGroups={};
  viewerTurn++;neighbours=[];
  viewerItems=[];
  viewer.querySelector("img").removeAttribute("src");
  const [page,id,num,context]=location.hash.slice(1).split("/");
  if(!["home","map","journey","magazine","place","satellite",""].includes(page)){
    location.replace("#home");return;
  }
  const current=(page==="place"||page==="satellite")?"map":page==="journey"?"magazine":page||"home";
  document.body.dataset.view=page==="place"?"place":current;
  document.querySelectorAll("[data-nav]").forEach(link=>{
    if(link.dataset.nav===current) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  });
  if(page==="map") disposeView=atlas(id,num);
  else if(page==="satellite" && window.photoCatalog.satellite(getPlace(id))) disposeView=localMap(getPlace(id),Number(num)||0,context);
  else if((page==="place"||page==="satellite") && getPlace(id)) disposeView=gallery(getPlace(id),Number(num)||0,context);
  else if(current==="magazine") disposeView=magazine(page==="journey"?findTrip(id)?.cover:works[window.photoEdition.redirects[id]||Number(id)]);
  else { document.body.dataset.view="home"; disposeView=home(); }
  window.scrollTo({top:0,behavior:"instant"});
}

main.addEventListener("click",event => {
  const trigger = event.target.closest("[data-photos]");
  if (!trigger || !photoGroups[trigger.dataset.photos]?.length) return;
  viewerItems = photoGroups[trigger.dataset.photos];
  viewerIndex = Number(trigger.dataset.photoIndex) || 0;
  showPhoto();
  viewer.showModal();
});
viewer.querySelector(".viewer-close").addEventListener("click",() => {if(journal.canLeave())viewer.close()});
viewer.querySelector(".viewer-prev").addEventListener("click",() => switchPhoto(-1));
viewer.querySelector(".viewer-next").addEventListener("click",() => switchPhoto(1));
viewer.addEventListener("keydown",event => {
  if (event.target.closest("#note-back"))return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    switchPhoto(event.key === "ArrowLeft" ? -1 : 1);
    event.preventDefault();
  }
});
viewer.addEventListener("click",event => {
  const link=event.target.closest("a:not([download])");
  if(!link&&event.target!==viewer)return;
  if(!journal.canLeave()){event.preventDefault();return}
  viewer.close();
});
document.querySelector("#photo-credits").addEventListener("click",() => {
  document.querySelector("#credit-list").innerHTML = credits.map(credit =>
    '<li>' + (credit.href ? '<a href="' + escapeText(credit.href) + '" target="_blank" rel="noreferrer">' +
      escapeText(credit.label) + '</a>' : escapeText(credit.label)) + '</li>').join("");
  document.querySelector("#credits").showModal();
});
document.querySelector(".skip-link").addEventListener("click",event => { event.preventDefault(); main.focus(); });
window.addEventListener("hashchange",event=>{
  if(viewer.open&&!journal.canLeave()){
    history.replaceState(history.state,"",event.oldURL);
    return;
  }
  route();
});
route();
