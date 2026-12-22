"use strict";
const bookData=editionData.issue;
const zineName=bookData.title.replace(/[&<>"']/g, ch=>"&#"+ch.charCodeAt(0)+";");
const zineMasthead=zineName;
const zineChapters=bookData.chapters;
const zineIds=zineChapters.flatMap(c=>c.ids);
const zinePlates=bookData.labels;
const zineCover=bookData.cover, zineBackCover=bookData.back;
const zineArtPath = no => "assets/veil/plate-" + no + ".jpg";
const zineFrames = () => zineIds.map(n => works[n]);

function zineMatch(entry, order) {
  if (!entry || order.includes(entry)) return entry;
  const candidates = order.filter(f => f.city === entry.city && f.placeId === entry.placeId);
  return candidates.sort((a,b) => Math.abs(a.rank - entry.rank) - Math.abs(b.rank - entry.rank))[0];
}
function zineChapter(f) {
  return zineChapters.findIndex(c => c.ids.includes(f.no));
}
function zineMeta(f) {
  return frameDate(f) || (f.country === f.city ? "" : f.country);
}
function contentsRow(f, i) {
  const meta = zineMeta(f);
  return `<button type="button" data-jump="${f.no}">
    <span class="directory-key">${numberLabel(zineChapter(f) + 1)}</span>
    <img src="assets/previews/plate-${f.no}.webp" alt="" loading="lazy" decoding="async">
    <span class="directory-title">${escapeText(zinePlates[f.no])}<small><span class="directory-city">${escapeText(f.city)}</span>${meta?" · "+escapeText(meta):""}</small></span>
    <span class="directory-page">${numberLabel(i + 4)}</span></button>`;
}

function zineTitle(single) {
  return `<div class="z-titlepage">
    <div class="z-line"><span>${escapeText(editionData.brand)}</span><span>${escapeText(bookData.volume)}</span></div>
    <div class="z-preface">
      <svg class="z-seal" viewBox="0 0 64 68" aria-hidden="true">
        <path fill="currentColor" d="M6 61V31a26 26 0 0 1 52 0v30Z"/>
        <path fill="var(--paper)" d="M13 26q12 1 17 7 6-8 22-12-13 7-21 18-5-8-18-13Z"/>
      </svg>
      <h2>${zineMasthead}</h2>
      <p class="z-deck">${escapeText(bookData.deck)}</p>
      <p class="z-note">${escapeText(bookData.preface)}</p>
      <span class="z-by">Photographs by ${escapeText(editionData.author)}</span>
    </div>
    <div class="z-line"><span>02</span>${single?'<button type="button" data-page="2">Contents →</button>':`<span>${escapeText(bookData.period)}</span>`}</div>
  </div>`;
}

function zineIndex() {
  const sections=zineChapters.map(({name,ids},i)=>{
    const list=ids.map(no=>{
      const city=escapeText(works[no].city), title=escapeText(zinePlates[no]);
      const folio=numberLabel(zineIds.indexOf(no)+4);
      return `<button type="button" data-plate="${no}" class="z-plate-row"
        aria-label="${city}, ${title}, page ${folio}" title="${title}">
        <span class="z-plate-city">${city}</span>
        <span class="z-plate-folio">${folio}</span>
      </button>`;
    }).join("");
    return `<section class="z-part">
      <button class="z-part-title" type="button" data-story="${ids[0]}"><span>${numberLabel(i+1)}</span>${escapeText(name)}</button>
      ${list}
    </section>`;
  }).join("");
  return `<div class="z-index">
    <div class="z-line"><span>${zineName}</span><span>${escapeText(bookData.period)}</span></div>
    <h2>Contents</h2>
    <div class="z-ledger">${sections}</div>
    <div class="z-line"><span class="z-route">${escapeText(bookData.route)}</span><span>03</span></div>
  </div>`;
}

function journalPage({f,side,folio,single,order,spreadIndex,backCover=false}) {
  const position = side ? "right" : "left";
  const blank = `<section class="paper ${position} cover-void" aria-hidden="true"></section>`;
  if (backCover) {
    if (!single && side) return blank;
    return `<section class="paper left z-back-cover" aria-label="Back cover">
      <button type="button" class="z-back" data-page="0" aria-label="Return to the front cover of ${zineName}">
        <span class="z-imprint">
          <span class="z-window"><img src="${works[zineBackCover].src}" alt="${escapeText(works[zineBackCover].alt)}"></span>
          <span class="z-publisher">${escapeText(editionData.brand)}</span>
          <span class="z-edition">Photo Journal</span>
        </span>
        <span class="z-line z-credit"><span>© ${escapeText(editionData.author)}</span><span>${escapeText(bookData.volume)}</span></span>
      </button></section>`;
  }
  if (spreadIndex===0) {
    if (!single && !side) return blank;
    return `<section class="paper right z-cover">
      <button type="button" data-page="1" aria-label="Open ${zineName}">
        <img src="${zineArtPath(zineCover)}" alt="${escapeText(works[zineCover].alt)}" fetchpriority="high">
        <span class="z-coverline z-line"><span>${escapeText(editionData.brand)}</span><span>${escapeText(bookData.volume)}</span></span>
        <span class="z-mast">${zineMasthead}</span>
        <span class="z-line z-credit"><span>${escapeText(editionData.author)}</span><span>${escapeText(bookData.period)}</span></span>
      </button></section>`;
  }
  if (!f) {
    if (folio!=="02" && folio!=="03") return blank;
    return `<section class="paper ${position}">${folio==="02"?zineTitle(single):zineIndex()}</section>`;
  }
  const i=order.indexOf(f), city=escapeText(f.city);
  const map=window.photoCatalog.onMap(f)?`<a class="z-map" href="#map/all/${f.placeId}">${city}</a>`:city;
  const back=i===order.length-1?`<button type="button" class="z-close-book" data-page="${spreadIndex+1}">Back cover →</button>`:"";
  const meta=escapeText(zineMeta(f));
  return `<section class="paper ${position} z-art z-art-${f.no}">
    <button type="button" class="z-poster" data-photos="issue" data-photo-index="${i}" aria-label="View original photograph of ${escapeText(f.alt)}">
      <img src="${zineArtPath(f.no)}" alt="${escapeText(zinePlates[f.no])} — ${escapeText(f.alt)}">
    </button>
    <div class="z-art-base">
      <span class="z-art-place">${map}${meta?`<i>·</i><span>${meta}</span>`:""}</span>
      <span class="z-art-end">${back}<span>${folio}</span></span>
    </div>
  </section>`;
}
