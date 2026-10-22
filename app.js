
let DATA = null, byId = {};
const STEPS = ["Not started","Studying","Concepts done","Past questions practised","Secure"];
const FACTOR = [0.25,0.40,0.60,0.80,0.95];
const state = {topics:{}, paper1:null, open:new Set()};
const esc = s => String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const cls = c => "c-"+c.replace(/ /g,"-");
const st = id => (state.topics[id] && Number.isInteger(state.topics[id].status)) ? state.topics[id].status : 0;
const today = () => new Date().toISOString().slice(0,10);
function daysTo(d){ return Math.ceil((new Date(d+"T00:00:00") - new Date(today()+"T00:00:00"))/86400000); }
function toast(msg){ const t=document.getElementById("toast"); t.textContent=msg; t.hidden=false; clearTimeout(toast._t); toast._t=setTimeout(()=>t.hidden=true,2200); }

function projection(){
  let p2 = DATA.unreadable*0.25; const unit = {};
  for(const t of DATA.topics){ const v = t.avg*FACTOR[st(t.id)]; p2 += v; unit[t.unit]=(unit[t.unit]||0)+v; }
  const p1 = state.paper1 ?? DATA.paper1Default;
  return {p1, p2, total:p1+p2, unit};
}

function renderTop(){
  const pr = projection(), d = daysTo(DATA.examStart);
  const secure = DATA.topics.filter(t=>st(t.id)===4).length;
  const bank = DATA.topics.filter(t=>t.band==="Bank first"), bankSec = bank.filter(t=>st(t.id)===4).length;
  document.getElementById("meta").innerHTML = `Exam from <b>14 Dec 2026</b> · <span class="num">${d}</span> days left<br>Built from the Exam Decode, ${esc(DATA.built)}`;
  const gap = DATA.target - pr.total;
  document.getElementById("stats").innerHTML = `
    <div class="stat"><div class="label">Target</div><div class="val">${DATA.target}<span class="muted" style="font-size:15px">/300</span></div><div class="sub">120 of 150 right</div></div>
    <div class="stat"><div class="label">Projected now</div><div class="val">${pr.total.toFixed(0)}</div><div class="sub">${gap>0?`${gap.toFixed(0)} short of target`:`${(-gap).toFixed(0)} above target`}</div></div>
    <div class="stat"><div class="label">Paper 2 projected</div><div class="val">${pr.p2.toFixed(0)}<span class="muted" style="font-size:15px">/200</span></div><div class="sub">target about 155–160</div></div>
    <div class="stat"><div class="label">Bank-first subtopics secure</div><div class="val">${bankSec}<span class="muted" style="font-size:15px">/${bank.length}</span></div><div class="sub">all subtopics: ${secure}/${DATA.topics.length}</div></div>`;
  const bar=document.getElementById("bar");
  document.getElementById("barfill").style.width = Math.min(100,pr.total/300*100)+"%";
  bar.querySelectorAll(".mark,.marklab").forEach(e=>e.remove());
  for(const [v,lab] of [[DATA.target,"240 target"],[216,"OBC JRF high 216"]]){
    const m=document.createElement("div"); m.className="mark"; m.style.left=(v/300*100)+"%"; bar.appendChild(m);
    const l=document.createElement("div"); l.className="marklab"; l.style.left=(v/300*100)+"%"; l.textContent=lab; if(v===216) l.style.top="20px"; bar.appendChild(l);
  }
  const p1=document.getElementById("p1"); if(document.activeElement!==p1) p1.value = state.paper1 ?? "";
  document.getElementById("p1note").textContent = state.paper1==null ? `not set; using ${DATA.paper1Default} (the plan in Decode section 10)` : "saved";
  document.getElementById("nnew").textContent = DATA.nNew;
}

function stepsHTML(t){
  const s=st(t.id);
  return `<div class="steps"><div class="bubbles" role="group" aria-label="Step for ${esc(t.name)}">${STEPS.map((lab,i)=>
    `<button type="button" class="bub${i<=s && s>0?" on":""}${i===0&&s===0?"":""}" data-step="${i}" data-id="${esc(t.id)}" aria-pressed="${i===s}" title="${lab}">${i+1}</button>`).join("")}</div>
    <span class="steplab">${STEPS[s]}</span></div>`;
}
function conceptsHTML(t){
  const done=(state.topics[t.id]||{}).concepts||{};
  return `<div class="concepts">${t.concepts.map((c,i)=>`<label class="chip${done[c.name]?" done":""}"><input type="checkbox" data-id="${esc(t.id)}" data-concept="${i}" ${done[c.name]?"checked":""}>
    ${esc(c.name)} <span class="n">${c.now}·${c.old}</span></label>`).join("")}</div>`;
}
function questionsHTML(t, limit){
  const q=t.questions.slice(0,limit);
  return `<div class="qtable"><table><thead><tr><th>Question</th><th>Paper</th><th>Format</th><th>Concept</th><th>Start of question</th></tr></thead><tbody>
    ${q.map(x=>`<tr><td class="code">${esc(x.code)}${x.key?` <span class="muted">key ${esc(x.key)}</span>`:""}</td><td>${esc(x.paper)}</td><td>${esc(x.format)}</td><td>${esc(x.concept)}</td><td>${esc(x.stem)}</td></tr>`).join("")}
    </tbody></table></div>${t.questions.length>limit?`<button type="button" class="btn ghost" data-more="${esc(t.id)}" data-limit="${limit}">Show ${Math.min(30,t.questions.length-limit)} more of ${t.questions.length-limit}</button>`:""}`;
}
function factsHTML(t){
  return `<div class="facts"><span class="pill ${cls(t.class)}">${esc(t.class)}</span>
    <span>${esc(DATA.unitNames[t.unit]||t.unit)}</span>
    <span><b>${t.avg.toFixed(1)}</b> marks per paper</span>
    <span>asked in <b>${t.now}/${DATA.nNew}</b> current papers · <b>${t.old}/${DATA.nOld}</b> old sittings · <b>${t.last6}/6</b> of the last 6</span>
    <span><b>${t.questions.length}</b> past questions</span></div>${t.note?`<div class="legend">${esc(t.note)}</div>`:""}`;
}

function renderNext(){
  const t = DATA.topics.find(x=>st(x.id)<4);
  const el=document.getElementById("next");
  if(!t){ el.innerHTML=`<h3>Every topic is secure.</h3><p class="muted">Switch to full timed papers.</p>`; return; }
  const s=st(t.id);
  el.innerHTML = `<div class="eyebrow">Next up · #${t.rank} in the queue</div>
    <h3>${esc(t.id)} ${esc(t.name)}</h3>${factsHTML(t)}
    ${stepsHTML(t)}
    <div><button type="button" class="btn" data-advance="${esc(t.id)}">Mark: ${STEPS[Math.min(4,s+1)]}</button></div>
    <div><div class="legend" style="margin-bottom:6px">Concepts inside it, most asked first (asked now · asked 2009–2017). Tick each one you can answer.</div>${conceptsHTML(t)}</div>
    <details><summary class="steplab" style="cursor:pointer">Past questions on this topic (${t.questions.length})</summary>${questionsHTML(t,20)}</details>`;
}

function renderPace(){
  const left = DATA.topics.filter(t=>t.band==="Bank first" && st(t.id)<4);
  const marks = left.reduce((a,t)=>a+t.avg,0);
  const days = Math.max(1,daysTo(DATA.finishCore)), weeks = days/7;
  const per = left.length/weeks;
  const then = DATA.topics.filter(t=>t.band==="Then" && st(t.id)<4).length;
  document.getElementById("pace").innerHTML = `<div class="score-row">
    <div class="stat"><div class="label">Bank-first topics left</div><div class="val">${left.length}</div><div class="sub">${marks.toFixed(0)} marks per paper still to secure</div></div>
    <div class="stat"><div class="label">Days to 7 Dec</div><div class="val">${days}</div><div class="sub">the last week before the exam is for full papers</div></div>
    <div class="stat"><div class="label">Pace needed</div><div class="val">${per.toFixed(1)}</div><div class="sub">topics secured per week</div></div>
    <div class="stat"><div class="label">After that</div><div class="val">${then}</div><div class="sub">rising topics (about 31 marks)</div></div></div>`;
}

function matches(t){
  const u=document.getElementById("fUnit").value, s=document.getElementById("fStatus").value, q=document.getElementById("fText").value.trim().toLowerCase();
  if(u && t.unit!==u) return false;
  const v=st(t.id);
  if(s==="todo" && v===4) return false; if(s==="secure" && v!==4) return false; if(s==="started" && (v===0||v===4)) return false;
  if(q && !(t.name.toLowerCase().includes(q) || t.id.toLowerCase().includes(q) || t.concepts.some(c=>c.name.toLowerCase().includes(q)))) return false;
  return true;
}
function topicRow(t, showUnit){
  return `<details class="row${st(t.id)===4?" secure":""}" data-row="${esc(t.id)}" ${state.open.has(t.id)?"open":""}>
    <summary><span class="rank">${t.rank}</span>
      <span class="tname"><span class="t">${esc(t.id)} ${esc(t.name)}</span><br><span class="s"><span class="pill ${cls(t.class)}">${esc(t.class)}</span> ${esc(t.band)}${showUnit?` · ${esc(DATA.unitNames[t.unit]||t.unit)}`:""} · <b>${STEPS[st(t.id)]}</b></span></span>
      <span class="rmarks">${t.avg.toFixed(1)}<span class="muted"> marks/paper</span><br><span class="muted" style="font-size:12px">asked ${t.now}/${DATA.nNew} now · ${t.old}/${DATA.nOld} old</span></span></summary>
    <div class="rbody">${factsHTML(t)}${stepsHTML(t)}
      ${t.concepts.length?`<div class="legend">Concepts inside it, most asked first (asked now · asked 2009–2017):</div>${conceptsHTML(t)}`:""}
      ${t.questions.length?`<details><summary class="steplab" style="cursor:pointer">Past questions (${t.questions.length})</summary>${questionsHTML(t,20)}</details>`:""}</div>
  </details>`;
}
function renderQueue(){
  const bands=[["Bank first","Evergreen and steady subtopics: asked in at least half the sittings in both eras. Secure these first."],
               ["Then","Subtopics that became regular after 2018."],["Leave for last","Faded and occasional subtopics: close to guessing is acceptable."]];
  const html = bands.map(([b,desc])=>{
    const all=DATA.topics.filter(t=>t.band===b), list=all.filter(matches);
    const marks=all.reduce((a,t)=>a+t.avg,0), sec=all.filter(t=>st(t.id)===4).length;
    if(!list.length) return "";
    return `<div class="band"><div class="band-head"><h2>${b}</h2><span class="legend">${all.length} subtopics · ${marks.toFixed(0)} marks per paper · ${sec} secure</span></div>
      <p class="legend" style="margin:0">${desc}</p>${list.map(t=>topicRow(t,true)).join("")}</div>`;
  }).join("");
  document.getElementById("queue").innerHTML = html || `<p class="muted">No subtopic matches these filters.</p>`;
}
const SEGCOL = ["var(--line)","var(--warn)","var(--pen-soft)","var(--pen)","var(--good)"];
function renderSubjectTree(){
  const pr=projection();
  const order=Object.keys(DATA.units).sort((a,b)=>DATA.units[b].avg-DATA.units[a].avg);
  const fu=document.getElementById("fUnit").value;
  const html=order.filter(u=>!fu||u===fu).map((u,i)=>{
    const U=DATA.units[u], ts=DATA.topics.filter(t=>t.unit===u), shown=ts.filter(matches);
    if(!shown.length) return "";
    const tgt=U.avg*0.8, now=pr.unit[u]||0, sec=ts.filter(t=>st(t.id)===4).length;
    const counts=[0,0,0,0,0]; ts.forEach(t=>counts[st(t.id)]++);
    const arrow={up:"rising",down:"falling",steady:"steady"}[U.trend];
    const key="u:"+u;
    return `<details class="unit" data-row="${esc(key)}" ${state.open.has(key)?"open":""}>
      <summary><span class="urank">${order.indexOf(u)+1}</span>
        <span style="min-width:0"><span class="uname">${esc(DATA.unitNames[u]||u)}</span><br>
          <span class="unums"><b>${U.avg.toFixed(1)}</b> marks of 200 · <b>${(U.avg/2).toFixed(1)}%</b> of Paper 2 · about <b>${Math.round(U.avg/2)}</b> questions · ${arrow} · <b>${ts.length}</b> subtopics</span></span>
        <span class="uprog"><span>Projected <b class="num" style="color:var(--ink)">${now.toFixed(1)}</b> of target ${tgt.toFixed(1)}</span>
          <span class="mini"><span style="width:${Math.min(100,now/tgt*100)}%"></span></span><span>${sec}/${ts.length} secure</span></span></summary>
      <div class="ubody">
        <div class="ufacts">Range in past papers <b class="num">${U.min}–${U.max}</b> marks · last 6 papers <b class="num">${U.last6}</b> · old pattern (2009–2017) <b class="num">${U.old}</b> · <b class="num">${U.reliable}%</b> of its marks come from evergreen or steady subtopics</div>
        <div class="seg" aria-label="Subtopic status">${counts.map((c,j)=>c?`<span style="width:${c/ts.length*100}%;background:${SEGCOL[j]}" title="${STEPS[j]}: ${c}"></span>`:"").join("")}</div>
        <div class="legend">${counts.map((c,j)=>`${STEPS[j]} ${c}`).join(" · ")}</div>
        ${shown.map(t=>topicRow(t,false)).join("")}
      </div></details>`;
  }).join("");
  document.getElementById("subjects").innerHTML = html || `<p class="muted">No subtopic matches these filters.</p>`;
}
function renderSubjects(){
  const pr=projection();
  const units=Object.keys(DATA.unitAvg).sort((a,b)=>DATA.unitAvg[b]-DATA.unitAvg[a]);
  document.getElementById("subjBody").innerHTML = units.map(u=>{
    const avg=DATA.unitAvg[u], tgt=avg*0.8, now=pr.unit[u]||0, ts=DATA.topics.filter(t=>t.unit===u);
    return `<tr><td>${esc(DATA.unitNames[u]||u)}</td><td class="n">${avg.toFixed(1)}</td><td class="n">${(avg/2).toFixed(1)}%</td><td class="n">${tgt.toFixed(1)}</td><td class="n">${now.toFixed(1)}</td>
      <td><div class="mini"><span style="width:${Math.min(100,now/tgt*100)}%"></span></div></td><td class="n">${ts.filter(t=>st(t.id)===4).length}/${ts.length}</td></tr>`;}).join("");
  document.getElementById("foot").textContent = `Data: ${DATA.topics.length} topics and ${DATA.topics.reduce((a,t)=>a+t.questions.length,0)} past questions from the NET Economics Exam Decode (v${DATA.version} tracker). Marks are averages per current paper, out of 200 for Paper 2.`;
}
function renderAll(){ renderTop(); renderNext(); renderPace(); renderQueue(); renderSubjects(); renderSubjectTree(); }

function saveTopic(id, patch){
  const cur = Object.assign({status:0, concepts:{}}, state.topics[id]||{});
  const next = Object.assign({}, cur, patch, {updated: new Date().toISOString()});
  state.topics[id] = next; renderAll();
  Store.changed("topic", id, next);
}
function showBanner(msg){ const b=document.getElementById("banner"); b.textContent=msg; b.hidden=false; }

document.addEventListener("click", e=>{
  const b=e.target.closest(".bub"); if(b){ e.preventDefault(); const id=b.dataset.id, step=+b.dataset.step;
    saveTopic(id,{status: step===st(id)?Math.max(0,step-1):step}); toast(`${id}: ${STEPS[st(id)]}`); return; }
  const a=e.target.closest("[data-advance]"); if(a){ const id=a.dataset.advance; saveTopic(id,{status:Math.min(4,st(id)+1)}); toast(`${id}: ${STEPS[st(id)]}`); return; }
  const m=e.target.closest("[data-more]"); if(m){ const t=byId[m.dataset.more], lim=+m.dataset.limit+30; m.parentElement.innerHTML=questionsHTML(t,lim); return; }
});
document.addEventListener("change", e=>{
  const c=e.target.closest("input[data-concept]"); if(c){ const t=byId[c.dataset.id], name=t.concepts[+c.dataset.concept].name;
    const done=Object.assign({}, (state.topics[t.id]||{}).concepts||{}); if(c.checked) done[name]=true; else delete done[name];
    const patch={concepts:done}; if(c.checked && st(t.id)===0) patch.status=1; saveTopic(t.id,patch); }
});
document.addEventListener("toggle", e=>{ const r=e.target.closest && e.target.closest("details[data-row]"); if(r && e.target===r){ r.open?state.open.add(r.dataset.row):state.open.delete(r.dataset.row); } }, true);
for(const id of ["fUnit","fStatus"]) document.getElementById(id).addEventListener("change", ()=>{renderQueue();renderSubjectTree();});
document.getElementById("fText").addEventListener("input", ()=>{renderQueue();renderSubjectTree();});
function showTab(name){
  for(const b of document.querySelectorAll(".tabs button")){ const on=b.dataset.tab===name; b.setAttribute("aria-selected",on); }
  document.getElementById("tab-subjects").hidden = name!=="subjects";
  document.getElementById("tab-priority").hidden = name!=="priority";
  try{ localStorage.setItem("v2tab",name); }catch(_){}
}
document.querySelector(".tabs").addEventListener("click", e=>{ const b=e.target.closest("button[data-tab]"); if(b) showTab(b.dataset.tab); });
try{ const t=localStorage.getItem("v2tab"); if(t==="priority") showTab(t); }catch(_){}
if(location.hash==="#priority") showTab("priority");
document.getElementById("p1").addEventListener("input", e=>{
  const v=e.target.value===""?null:Math.max(0,Math.min(100,Number(e.target.value)));
  state.paper1=v; renderTop(); renderSubjects(); renderSubjectTree();
  Store.changed("settings","paper1",v);
});

/* ---------- Storage: data/progress.json in this GitHub repository ----------
   Without a key: progress is kept on this device (localStorage) and the page shows the repository copy.
   With a key (fine-grained GitHub token, Contents read/write on this one repository): every change is
   committed to data/progress.json, so all devices and the workspace see it. Newest change per topic wins. */
const REPO = {owner:"Pal669", repo:"net-exam-tracker-v2", branch:"main", path:"data/progress.json"};
const LS = {token:"v2.token", pending:"v2.pending", cache:"v2.cache"};
const lsGet = k => { try{ return localStorage.getItem(k); }catch(_){ return null; } };
const lsSet = (k,v) => { try{ v==null?localStorage.removeItem(k):localStorage.setItem(k,v); }catch(_){} };
const b64 = { enc: s => { const u=new TextEncoder().encode(s); let bin=""; u.forEach(c=>bin+=String.fromCharCode(c)); return btoa(bin); },
              dec: s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g,"")), c=>c.charCodeAt(0))) };
function newer(a,b){ return (a&&a.updated||"") >= (b&&b.updated||""); }
function mergeProgress(base, extra){
  const out = {topics:Object.assign({}, base.topics||{}), settings:Object.assign({}, base.settings||{})};
  for(const [id,t] of Object.entries(extra.topics||{})) if(!out.topics[id] || newer(t,out.topics[id])) out.topics[id]=t;
  const es=extra.settings||{}, bs=out.settings;
  if(es.updated && (!bs.updated || es.updated>=bs.updated)) out.settings=Object.assign({}, es);
  return out;
}
const Store = {
  sha:null, timer:null, busy:false,
  token(){ return lsGet(LS.token); },
  pending(){ try{ return JSON.parse(lsGet(LS.pending)||'{"topics":{},"settings":{}}'); }catch(_){ return {topics:{},settings:{}}; } },
  setPending(p){ lsSet(LS.pending, JSON.stringify(p)); },
  changed(kind, id, val){
    const p=this.pending();
    if(kind==="topic") p.topics[id]=val; else p.settings={paper1:val, updated:new Date().toISOString()};
    this.setPending(p); this.status(this.token()?"Saving…":"Saved on this device only");
    clearTimeout(this.timer); this.timer=setTimeout(()=>this.sync(), 1500);
  },
  api(path, opts={}){
    return fetch(`https://api.github.com/repos/${REPO.owner}/${REPO.repo}/contents/${path}`, Object.assign({cache:"no-store"}, opts, {headers:Object.assign({
      "Accept":"application/vnd.github+json","Authorization":"Bearer "+this.token(),"X-GitHub-Api-Version":"2022-11-28"}, opts.headers||{})}));
  },
  async loadRemote(){
    if(this.token()){
      const r = await this.api(`${REPO.path}?ref=${REPO.branch}`);
      if(r.status===401||r.status===403){ this.status("The GitHub key was refused. Check it under Saving."); throw new Error("auth"); }
      if(r.status===404){ this.sha=null; return {topics:{},settings:{}}; }
      if(!r.ok) throw new Error("http "+r.status);
      const j = await r.json(); this.sha=j.sha; return JSON.parse(b64.dec(j.content));
    }
    const r = await fetch("data/progress.json?t="+Date.now(), {cache:"no-store"});
    return r.ok ? await r.json() : {topics:{},settings:{}};
  },
  async sync(){
    const p=this.pending();
    if(!this.token() || this.busy) return;
    if(!Object.keys(p.topics).length && !p.settings.updated) return;
    this.busy=true;
    try{
      for(let attempt=0; attempt<2; attempt++){
        const remote = await this.loadRemote();
        const merged = mergeProgress(remote, p);
        merged.updated = new Date().toISOString();
        const ids = Object.keys(p.topics);
        const body = {message:`Progress: ${ids.length?ids.join(", "):"Paper 1 estimate"}`, content:b64.enc(JSON.stringify(merged,null,1)+"\n"), branch:REPO.branch};
        if(this.sha) body.sha=this.sha;
        const r = await this.api(REPO.path, {method:"PUT", body:JSON.stringify(body), headers:{"Content-Type":"application/json"}});
        if(r.ok){ const j=await r.json(); this.sha=j.content.sha; this.setPending({topics:{},settings:{}}); lsSet(LS.cache, JSON.stringify(merged));
          apply(merged); this.status("Saved to GitHub "+new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})); return; }
        if(r.status===409||r.status===422) continue;
        if(r.status===401||r.status===403){ this.status("The GitHub key was refused. Your change is kept on this device."); return; }
        throw new Error("http "+r.status);
      }
      this.status("Could not save to GitHub just now. Your change is kept on this device and will be sent next time.");
    }catch(e){ if(e.message!=="auth") this.status("Offline or GitHub unreachable. Your change is kept on this device."); }
    finally{ this.busy=false; }
  },
  status(msg){ const el=document.getElementById("syncStatus"); if(el) el.textContent=msg; const s=document.getElementById("syncShort"); if(s) s.textContent=msg; }
};
function apply(progress){
  const merged = mergeProgress(progress, Store.pending());
  state.topics = merged.topics || {};
  const v = merged.settings && merged.settings.paper1; state.paper1 = (typeof v==="number") ? v : null;
  renderAll();
}
document.getElementById("keySave").addEventListener("click", ()=>{
  const v=document.getElementById("keyInput").value.trim(); if(!v) return;
  lsSet(LS.token, v); document.getElementById("keyInput").value=""; keyUI(); Store.status("Key saved. Checking…");
  refresh().then(()=>Store.sync());
});
document.getElementById("keyForget").addEventListener("click", ()=>{ lsSet(LS.token, null); keyUI(); Store.status("Key removed from this device. Changes now stay on this device."); });
function keyUI(){ const has=!!Store.token(); document.getElementById("keyState").textContent = has ? "A key is saved on this device." : "No key on this device: changes are saved on this device only.";
  document.getElementById("keyForget").hidden=!has; }
async function refresh(){
  try{ const remote = await Store.loadRemote(); lsSet(LS.cache, JSON.stringify(remote)); apply(remote);
       if(!Object.keys(Store.pending().topics).length) Store.status(Store.token()?"Up to date with GitHub":"Showing the saved copy from GitHub. Add a key to save changes there."); }
  catch(_){ const c=lsGet(LS.cache); if(c) apply(JSON.parse(c)); }
}

(async function boot(){
  try{
    const r = await fetch("data/tracker.json?t="+Date.now(), {cache:"no-store"});
    DATA = await r.json();
  }catch(e){ document.getElementById("next").innerHTML='<p>Could not load the topic data. Reload the page.</p>'; return; }
  byId = Object.fromEntries(DATA.topics.map(t=>[t.id,t]));
  const sel=document.getElementById("fUnit");
  Object.keys(DATA.units).sort((a,b)=>(+a||99)-(+b||99)).forEach(u=>{ const o=document.createElement("option"); o.value=u; o.textContent=DATA.unitNames[u]||u; sel.appendChild(o); });
  const c=lsGet(LS.cache); if(c){ try{ apply(JSON.parse(c)); }catch(_){ renderAll(); } } else renderAll();
  keyUI(); await refresh(); Store.sync();
  document.addEventListener("visibilitychange", ()=>{ if(!document.hidden){ refresh(); Store.sync(); } });
  window.addEventListener("online", ()=>Store.sync());
})();
