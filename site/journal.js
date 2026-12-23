"use strict";

function installJournal(viewer,resetZoom){
  const el=s=>viewer.querySelector(s);
  const toggle=el(".note-turn"),stage=el(".photo-stage"),front=el(".zoom-field"),back=el("#note-back");
  const input=el("#note-input"),read=el(".note-read"),status=el(".note-status");
  const author=document.querySelector("#author"),form=author.querySelector("form");
  const info=author.querySelector("#author-info"),error=author.querySelector("#author-status");
  const logout=author.querySelector(".author-logout"),file=form.querySelector("input[type=file]");
  const local=!!window.JOURNAL_API&&location.hostname==="127.0.0.1",offline=location.protocol==="file:";
  const news=typeof BroadcastChannel==="function"?new BroadcastChannel("elsewhere-journal"):null;
  let current=null,note=null,owner=false,flipped=false,editing=false,saving=false,serial=0;
  const visibility=()=>el("[name=note-access]:checked").value;
  const dirty=()=>editing&&(input.value!==(note?.body||"")||visibility()!==(note?.visibility||"private"));
  const canLeave=()=>!saving&&(!dirty()||confirm("Discard unsaved changes to this note?"));

  async function api(action,data){
    const options={cache:"no-store",credentials:"same-origin",signal:AbortSignal.timeout(12000)};
    if(data)Object.assign(options,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
    const response=await fetch("/api/"+action,options);
    if(!response.ok)throw Object.assign(new Error("Journal request failed"),{status:response.status});
    return response.json();
  }
  function setOwner(value){
    owner=value;
    document.body.classList.toggle("author-active",value);
  }
  function label(){
    toggle.hidden=!current||(!owner&&!note&&!local);
    toggle.setAttribute("aria-expanded",String(flipped));
    toggle.querySelector("span").textContent=flipped?"Back to photo":note?"Flip photo":owner?"Write a note":"Author sign in";
  }
  function face(reverse,instant=false){
    if(reverse&&front.classList.contains("enlarged"))resetZoom();
    if(instant)stage.classList.add("no-turn");
    flipped=reverse;
    front.inert=reverse;
    front.setAttribute("aria-hidden",String(reverse));
    back.setAttribute("aria-hidden",String(!reverse));
    back.inert=!reverse;
    stage.classList.toggle("turned",reverse);
    el(".viewer-zoom").hidden=reverse;
    if(instant){void stage.offsetWidth;stage.classList.remove("no-turn")}
    label();
  }
  function editor(on){
    editing=on;
    input.hidden=el(".note-tools").hidden=!on;
    read.hidden=el(".note-byline").hidden=on;
    el(".note-remove").hidden=!note||!!note.staticNote;
    el(".note-edit").hidden=!owner;
    el(".note-scope").textContent=owner&&note?(note.staticNote?"Static":note.visibility==="private"?"Private":"Public"):"";
    read.textContent=note?.body||"";
    read.scrollTop=0;
    input.value=on?note?.body||"":"";
    el('[value="'+(note?.visibility==="public"?"public":"private")+'"]').checked=true;
    status.textContent="";
    if(on){hint();input.focus({preventScroll:true})}
  }
  function hint(){
    status.textContent=visibility()==="private"?"Only you can read this note.":"Anyone who opens this photo can read this note.";
  }
  function reset(){
    serial++;current=null;note=null;saving=false;
    input.readOnly=false;el(".note-tools").inert=false;
    face(false,true);editor(false);
    el(".note-series span").textContent=el(".note-location").textContent="";
  }
  async function load(photo,open=false){
    reset();
    if(!photo?.no)return;
    const id=serial;
    try{
      const fallback=editionData.notes[photo.no]?{body:editionData.notes[photo.no],staticNote:true}:null;
      const result=window.JOURNAL_API?await api("notes/"+photo.no+(open?"":"?preview=1")):
        {author:false,note:fallback};
      if(id!==serial)return;
      current=photo;note=result.note||fallback;setOwner(result.author);
      el(".note-series span").textContent="No. "+String(photo.no).padStart(3,"0");
      el(".note-location").textContent=[photo.city,frameDate(photo)].filter(Boolean).join("   ·   ");
      label();
      if(open&&(owner||note)){face(true);editor(!note)}
    }catch{
      if(id===serial&&(owner||local||open)){
        toggle.hidden=false;
        toggle.querySelector("span").textContent="Retry journal";
      }
    }
  }
  toggle.onclick=()=>{
    if(!current){load(viewerItems[viewerIndex]);return}
    if(flipped){
      if(!canLeave())return;
      editor(false);face(false);
    }else if(note)load(current,true);
    else if(owner){face(true);editor(true)}
    else openAccount();
  };
  el(".note-edit").onclick=()=>editor(true);
  el(".note-cancel").onclick=()=>{
    if(!canLeave())return;
    editor(false);if(!note)face(false);
    toggle.focus({preventScroll:true});
  };
  el(".note-choice").onchange=hint;
  async function save(remove=false){
    if(saving||!owner||!current||!editing)return;
    if(remove&&!confirm("Delete this note permanently?"))return;
    if(!remove&&!input.value.trim()){status.textContent="Write something first.";input.focus();return}
    const id=serial,number=current.no;
    saving=true;input.readOnly=true;
    el(".note-tools").inert=true;
    status.textContent=remove?"Deleting…":"Saving…";
    try{
      const result=await api("notes/"+number,{revision:note?.revision??null,body:input.value,visibility:visibility(),remove});
      if(id!==serial)return;
      note=result.note;
      editor(false);
      if(!note)face(false);
      toggle.focus({preventScroll:true});
      news?.postMessage({number});
    }catch(e){
      if(id!==serial)return;
      status.textContent=e.status===409?"Another edit was saved. Copy your text and reopen this photo.":
        e.status===401?"Session expired. Sign in again to save.":"Could not save. Your draft is still here.";
      if(e.status===401)openAccount();
    }finally{
      if(id===serial){saving=false;input.readOnly=false;el(".note-tools").inert=false}
    }
  }
  el(".note-save").onclick=()=>save();
  el(".note-remove").onclick=()=>save(true);
  input.addEventListener("keydown",event=>{
    if(!event.isComposing&&(event.ctrlKey||event.metaKey)&&event.key==="Enter"){event.preventDefault();save()}
  });
  viewer.addEventListener("cancel",e=>{
    if(flipped){e.preventDefault();toggle.click()}
  });
  viewer.addEventListener("close",()=>{if(!viewer.open)reset()});
  window.addEventListener("beforeunload",event=>{
    if(dirty()||saving){event.preventDefault();event.returnValue=true}
  });

  function showAccount(signed){
    setOwner(signed);
    author.querySelector("h2").textContent=signed?editionData.author:"Author sign in";
    info.textContent=signed?"Open a photograph to write a note or turn it over to edit.":local?
      "Select Author.key from the private/author folder.":"Use your private author key to edit the journal.";
    form.hidden=signed;logout.hidden=!signed;
  }
  async function openAccount(){
    if(author.open)return;
    error.textContent="";form.reset();form.hidden=logout.hidden=true;
    author.querySelector("h2").textContent="Author sign in";
    info.textContent=offline?"Run npm start to use the journal on this computer.":"Checking session…";
    author.showModal();
    if(offline)return;
    try{const session=await api("session");if(author.open)showAccount(session.author)}
    catch{info.textContent="Journal unavailable. Reopen the local preview or try again later."}
  }
  async function authenticate(key){
    if(!/^[0-9a-f]{64}$/.test(key)){error.textContent="Choose your original Author.key file.";return}
    error.textContent="Signing in…";form.inert=true;
    try{
      await api("login",{key});
      setOwner(true);author.close();news?.postMessage({auth:true});
      if(viewer.open&&!editing){
        const photo=viewerItems[viewerIndex];
        await load(photo,true);
      }
    }catch(e){error.textContent=e.status===401?"This key was not accepted.":"Could not sign in. Please try again."}
    finally{form.reset();form.inert=false}
  }
  form.onsubmit=e=>{e.preventDefault();authenticate(form.elements.authorKey.value.trim())};
  file.onchange=async()=>{
    const selected=file.files[0];
    if(!selected)return;
    if(selected.size>128){error.textContent="Select Author.key.";file.value="";return}
    try{const key=await selected.text();if(author.open)authenticate(key.trim())}
    catch{error.textContent="Could not read the key file."}
  };
  logout.onclick=async()=>{
    try{
      await api("logout",{});
      setOwner(false);reset();author.close();news?.postMessage({auth:false});
      if(viewer.open)load(viewerItems[viewerIndex]);
    }catch{error.textContent="Sign out failed. Try again."}
  };
  author.querySelector(".author-close").onclick=()=>author.close();
  author.addEventListener("close",()=>form.reset());
  document.addEventListener("click",event=>{if(window.JOURNAL_API&&event.target.closest("[data-author]"))openAccount()});
  if(news&&window.JOURNAL_API)news.onmessage=({data})=>{
    if(data.auth!==undefined)setOwner(data.auth);
    if(!viewer.open||(!current&&data.auth===undefined))return;
    if(data.auth===false||(!editing&&(data.auth||data.number===current?.no)))load(viewerItems[viewerIndex]);
  };
  if(!offline&&window.JOURNAL_API)api("session").then(s=>{if(!viewer.open&&!author.open)setOwner(s.author)}).catch(()=>{});
  return {load,canLeave};
}
