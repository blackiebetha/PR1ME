(() => {
  const KEY = "pr1me_v1_data";
  const empty = {trainings:[],matches:[],recovery:[],goals:[],profile:{}};
  let data = load();
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  function load(){try{return {...empty,...JSON.parse(localStorage.getItem(KEY)||"{}")}}catch{return {...empty}}}
  function save(){localStorage.setItem(KEY,JSON.stringify(data));renderAll()}
  function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2200)}
  function uid(){return crypto.randomUUID ? crypto.randomUUID() : String(Date.now())+Math.random().toString(16).slice(2)}
  function dateToday(){return new Date().toISOString().slice(0,10)}
  function prettyDate(value){if(!value)return "";return new Date(value+"T12:00:00").toLocaleDateString("it-CH",{day:"2-digit",month:"short",year:"numeric"})}
  function esc(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
  function showPage(name){const valid=["home","training","unihockey","analytics","coach","recovery","goals","profile"];if(!valid.includes(name))name="home";$$(".page").forEach(p=>p.classList.toggle("active",p.dataset.page===name));$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===name));if(name==="coach")renderCoach();window.scrollTo({top:0,behavior:"smooth"})}
  function card(title,meta,body,id,type){return `<article class="list-card"><div class="list-card-head"><div><b>${esc(title)}</b><div class="meta">${esc(meta)}</div></div><button class="delete-button" data-delete="${type}" data-id="${esc(id)}" aria-label="Elimina">×</button></div>${body?`<p>${esc(body)}</p>`:""}</article>`}
  function renderLists(){
    $("#trainingList").innerHTML=data.trainings.length?data.trainings.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>card(x.sport,`${prettyDate(x.date)} · ${x.duration} min · Intensità ${x.intensity}/10`,x.notes,x.id,"trainings")).join(""):'<div class="empty-state"><b>Nessun allenamento registrato</b><p>La tua cronologia apparirà qui.</p></div>';
    $("#matchList").innerHTML=data.matches.length?data.matches.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>card(`vs ${x.opponent}`,`${prettyDate(x.date)} · ${x.competition||"Partita"} · ${x.teamGoals??0}–${x.opponentGoals??0} · ${x.goals||0} gol / ${x.assists||0} assist`,[`Bene: ${x.good||"—"}`,`Da migliorare: ${x.improve||"—"}`,`Sensazioni: ${x.feeling||"—"}`].join("\\n"),x.id,"matches")).join(""):'<div class="empty-state"><b>Nessuna partita registrata</b><p>Le tue analisi personali appariranno qui.</p></div>';
    $("#goalList").innerHTML=data.goals.length?data.goals.map(x=>card(x.title,x.category,x.description,x.id,"goals")).join(""):'<div class="empty-state"><b>Nessun obiettivo ancora</b><p>Aggiungi un traguardo su cui lavorare.</p></div>';
    $("#recoveryList").innerHTML=data.recovery.length?data.recovery.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>card(`Check-in · ${prettyDate(x.date)}`,`Sonno ${x.sleep}/5 · Energia ${x.energy}/5 · Stanchezza ${x.fatigue}/5`,x.notes,x.id,"recovery")).join(""):"";
  }
  function renderStats(){
    const now=new Date(),start=new Date(now);start.setDate(now.getDate()-now.getDay()+1);start.setHours(0,0,0,0);
    const week=data.trainings.filter(x=>new Date(x.date+"T12:00:00")>=start);
    const mins=week.reduce((s,x)=>s+Number(x.duration||0),0);
    $("#weekSessions").textContent=week.length;$("#weekMinutes").innerHTML=`${mins} <small>min</small>`;$("#matchCount").textContent=data.matches.length;$("#goalCount").textContent=data.goals.length;
    $("#allSessions").textContent=data.trainings.length;$("#allMinutes").textContent=data.trainings.reduce((s,x)=>s+Number(x.duration||0),0);$("#allGoals").textContent=data.matches.reduce((s,x)=>s+Number(x.goals||0),0);$("#allAssists").textContent=data.matches.reduce((s,x)=>s+Number(x.assists||0),0);
    const counts={};data.trainings.forEach(x=>counts[x.sport]=(counts[x.sport]||0)+1);const max=Math.max(1,...Object.values(counts));
    $("#sportBreakdown").innerHTML=Object.keys(counts).length?Object.entries(counts).map(([name,n])=>`<div class="breakdown-row"><div class="breakdown-label"><span>${esc(name)}</span><b>${n}</b></div><div class="bar"><span style="width:${n/max*100}%"></span></div></div>`).join(""):'<p class="muted">Registra le tue attività per visualizzare le statistiche.</p>';
    const recent=[...data.trainings.map(x=>({...x,kind:"training",title:x.sport,meta:`${prettyDate(x.date)} · ${x.duration} min`})),...data.matches.map(x=>({...x,kind:"match",title:`Partita vs ${x.opponent}`,meta:`${prettyDate(x.date)} · ${x.goals||0} gol, ${x.assists||0} assist`}))].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4);
    $("#recentActivity").innerHTML=recent.length?recent.map(x=>`<div class="activity-row"><span class="activity-mark">${x.kind==="match"?"🏑":"◈"}</span><div><b>${esc(x.title)}</b><small>${esc(x.meta)}</small></div></div>`).join(""):'<div class="empty-state"><span>◷</span><b>Ancora nessuna attività</b><p>Registra il tuo primo allenamento per iniziare a costruire il tuo storico.</p></div>';
  }
  function renderCoach(){const n=data.trainings.length,m=data.matches.length,mins=data.trainings.reduce((s,x)=>s+Number(x.duration||0),0);$("#coachSummary").textContent=n||m?`Nel tuo archivio ci sono ${n} allenamenti (${mins} minuti complessivi) e ${m} partite. Continua a registrare anche le sensazioni: aiuteranno a dare contesto ai numeri.`:"Registra alcuni allenamenti e partite: qui apparirà una sintesi basata sui tuoi dati."}
  function renderAll(){renderLists();renderStats();renderCoach()}
  document.addEventListener("click",e=>{const nav=e.target.closest("[data-page]");if(nav)showPage(nav.dataset.page);const go=e.target.closest("[data-go]");if(go)showPage(go.dataset.go);const del=e.target.closest("[data-delete]");if(del){if(confirm("Vuoi eliminare questo elemento?")){data[del.dataset.delete]=data[del.dataset.delete].filter(x=>x.id!==del.dataset.id);save();toast("Elemento eliminato")}}});
  $("#trainingForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.currentTarget);data.trainings.push({id:uid(),sport:f.get("sport"),date:f.get("date"),duration:Number(f.get("duration")),intensity:Number(f.get("intensity")),notes:f.get("notes")});save();e.currentTarget.reset();e.currentTarget.date.value=dateToday();$("#intensityValue").textContent="5/10";toast("Allenamento salvato")});
  $("#matchForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.currentTarget);data.matches.push({id:uid(),opponent:f.get("opponent"),date:f.get("date"),competition:f.get("competition"),teamGoals:f.get("teamGoals"),opponentGoals:f.get("opponentGoals"),goals:Number(f.get("goals")||0),assists:Number(f.get("assists")||0),good:f.get("good"),improve:f.get("improve"),feeling:f.get("feeling")});save();e.currentTarget.reset();e.currentTarget.date.value=dateToday();toast("Partita salvata")});
  $("#recoveryForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.currentTarget);data.recovery.push({id:uid(),date:f.get("date"),sleep:f.get("sleep"),energy:f.get("energy"),fatigue:f.get("fatigue"),notes:f.get("notes")});save();e.currentTarget.reset();e.currentTarget.date.value=dateToday();toast("Check-in salvato")});
  $("#goalForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.currentTarget);data.goals.push({id:uid(),title:f.get("title"),category:f.get("category"),description:f.get("description")});save();e.currentTarget.reset();toast("Obiettivo aggiunto")});
  $("#profileForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.currentTarget);data.profile={name:f.get("name"),sports:f.get("sports"),objective:f.get("objective")};save();toast("Profilo salvato")});
  $("#exportButton").addEventListener("click",()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="pr1me-backup.json";a.click();URL.revokeObjectURL(url);toast("Backup esportato")});
  $("#intensityRange").addEventListener("input",e=>$("#intensityValue").textContent=e.target.value+"/10");
  $("#profileButton").addEventListener("click",()=>showPage("profile"));
  $$('input[type="date"]').forEach(x=>x.value=dateToday());
  if(data.profile.name)$("#profileForm").elements.name.value=data.profile.name;
  if(data.profile.sports)$("#profileForm").elements.sports.value=data.profile.sports;
  if(data.profile.objective)$("#profileForm").elements.objective.value=data.profile.objective;
  renderAll();
})();
