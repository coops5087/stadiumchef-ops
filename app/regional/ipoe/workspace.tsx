"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowLeft,ArrowRight,AlertTriangle,Camera,Check,CheckCircle2,ChevronDown,ChevronRight,ClipboardCheck,ClipboardList,Clock3,Download,FileText,ImagePlus,LockKeyhole,Mail,MapPin,Plus,RefreshCw,Save,Search,Send,ShieldAlert,Target,X} from "lucide-react";
import {IPOE_API,accountName,auditRef,dateKey,dateLabel,stamp,newAuditId,emptyAnswer,emptyAction,answered,stats,isFinding,findingTitle,findingRef,photoUrl,type Audit,type AuditSummary,type AccountId,type IpoeTemplate,type Answer,type ActionItem} from "../../ipoe-model";
import {preparePhoto} from "../prepare-photo";
import s from "../regional.module.css";
import a from "./ipoe.module.css";

type Screen="history"|"new"|"audit";
type Tab="checklist"|"actions"|"summary";
const err=(e:unknown)=>e instanceof Error?e.message:"Something went wrong. Please retry.";
const title=(v:{period:string;auditDate:string})=>v.period||dateLabel(v.auditDate);
const scoreText=(v:number|null)=>v===null?"—":v.toFixed(1)+"%";
const fetchApi=async (params:string,init?:RequestInit)=>{
 const r=await fetch(IPOE_API+params,{...init,cache:"no-store"}),data=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(data.error||"Unable to complete the request. Please retry.");return data;
};
const post=(body:Record<string,unknown>)=>fetchApi("",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
const strip=(value:string)=>value.replace(/\*\*/g,"");
function Tag({value,children}:{value:string;children?:React.ReactNode}){return <span className={a.tag} data-status={value}>{children||value}</span>;}
function Scorecard({audit,template}:{audit:Audit;template:IpoeTemplate}){
 const st=stats(audit,template);
 return <section className={a.scorecard}>
   <div className={a.scoreTop}><div><span className={a.scoreLabel}>{audit.submittedAt?"Overall Score":"Weighted Score · Draft"}</span><strong>{scoreText(st.score)}</strong><span className={a.scoreStatus}><Tag value={st.gate==="RED"?"RED":st.status}>{st.gate==="RED"?"Hard Gate Failed":st.status==="COMPLETE"?"Standard Complete":"Standard Incomplete"}</Tag></span></div><div className={a.scoreRight}><span>{st.done} / {st.total}</span><small>Measures Scored</small><div className={a.progress}><div style={{width:100*st.done/st.total+"%"}}/></div><span className={a.gateStatus}><ShieldAlert size={17}/> <Tag value={st.gate}>{st.gate==="PENDING"?"Gates Pending":st.gate==="PASS"?"Gates Pass":"Gates RED"}</Tag></span></div></div>
   <div className={a.metrics}><div><CheckCircle2 size={18}/><strong>{st.yes}</strong><span>Yes</span></div><div><AlertTriangle size={18}/><strong>{st.no}</strong><span>No</span></div><div><Clock3 size={18}/><strong>{st.total-st.done}</strong><span>Unscored</span></div></div>
   {st.gateFailures>0&&<p className={a.critical}><ShieldAlert size={19}/> {st.gateFailures} hard gate {st.gateFailures===1?"failure":"failures"} — immediate corrective action required.</p>}
   {!st.complete&&!audit.submittedAt&&<p className={a.hint}>Unanswered measures are not credited in the weighted score.</p>}
 </section>;
}
function ExportReport({audit,template}:{audit:Audit;template:IpoeTemplate}){
 const [file,setFile]=useState<File|null>(null),[working,setWorking]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const guard=useRef(false);
 async function prepare(){if(guard.current)return;guard.current=true;setWorking(true);setError("");setMessage("Preparing Scorecard…");try{const {buildIpoePdf}=await import("./report-pdf");setFile(await buildIpoePdf(audit,template,(n,total)=>setMessage("Preparing "+n+" / "+total+"…")));}catch(e){setError(err(e));}finally{guard.current=false;setWorking(false);}}
 function download(){if(!file)return;const url=URL.createObjectURL(file),link=document.createElement("a");link.href=url;link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
 async function share(){if(!file)return;try{if(navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:"I.P.O.E. — "+accountName(audit.account),text:"I.P.O.E. audit and corrective-action report"});return;}download();window.location.href="mailto:?subject="+encodeURIComponent("I.P.O.E. Audit — "+accountName(audit.account)+" — "+audit.auditDate)+"&body="+encodeURIComponent("Please attach the downloaded I.P.O.E. scorecard and corrective action report.");}catch(e){if(!(e instanceof Error&&e.name==="AbortError"))setError("Download the PDF and attach it to your email.");}}
 return <section className={s.reportPanel}><div className={s.reportHeading}><span className={s.reportIcon}><FileText size={26}/></span><div><h2>Audit Scorecard</h2><p>Weighted scores, all findings, evidence and corrective-action status.</p></div></div>{file?<div className={s.actions}><button className={s.primary} onClick={share}><Mail size={19}/> Email / Share PDF</button><button className={s.secondary} onClick={download}><Download size={19}/> Download PDF</button></div>:<button className={s.primary} disabled={working} onClick={prepare}><FileText size={19}/>{working?message:"Prepare PDF Scorecard"}</button>}{error&&<p className={s.error} role="alert">{error}</p>}</section>;
}
export default function IpoeWorkspace({account,name,template}:{account:AccountId;name:string;template:IpoeTemplate}){
 const [screen,setScreen]=useState<Screen>("history"),[tab,setTab]=useState<Tab>("checklist"),[audit,setAudit]=useState<Audit|null>(null);
 const [rows,setRows]=useState<AuditSummary[]>([]),[cursor,setCursor]=useState<string|null>(null),[query,setQuery]=useState(""),[activeQuery,setActiveQuery]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [period,setPeriod]=useState(""),[reviewer,setReviewer]=useState(""),[auditDate,setAuditDate]=useState(dateKey),[section,setSection]=useState("gates"),[key,setKey]=useState<string|null>(null),[draft,setDraft]=useState<Answer>(emptyAnswer);
 const [photo,setPhoto]=useState<File|null>(null),[preview,setPreview]=useState(""),[removePhoto,setRemovePhoto]=useState(false),[preparing,setPreparing]=useState(false),[evidenceOpen,setEvidenceOpen]=useState(false);
 const [actionKey,setActionKey]=useState<string|null>(null),[actionDraft,setActionDraft]=useState<ActionItem>(emptyAction),[filter,setFilter]=useState<"all"|"open"|"closed">("open");
 const [overall,setOverall]=useState(""),[confirm,setConfirm]=useState(false);
 const working=useRef(false),newId=useRef(""),camera=useRef<HTMLInputElement>(null),picker=useRef<HTMLInputElement>(null),editorRef=useRef<HTMLElement>(null),actionRef=useRef<HTMLElement>(null);
 const original=key&&audit?audit.answers[key]||emptyAnswer():emptyAnswer();
 const originalAction=actionKey&&audit?audit.actions[actionKey]||{...emptyAction(),finding:audit.answers[actionKey]?.notes||""}:emptyAction();
 const checkDirty=!!key&&(draft.completion!==original.completion||draft.rating!==original.rating||draft.location!==original.location||draft.notes!==original.notes||!!photo||removePhoto);
 const actionDirty=!!actionKey&&Object.keys(actionDraft).some(k=>k!=="updatedAt"&&actionDraft[k as keyof ActionItem]!==originalAction[k as keyof ActionItem]);
 const overallDirty=!!audit&&!audit.submittedAt&&overall!==audit.overallNotes;
 const dirty=checkDirty||actionDirty||overallDirty;
 const ordered=[...template.gates.map(g=>g.id),...template.checks.map(c=>c.id)];
 const st=audit?stats(audit,template):null;
 const selectedCheck=template.checks.find(c=>c.id===key),selectedGate=template.gates.find(g=>g.id===key);
 const isGate=!!selectedGate;
 const keySection=(k:string)=>template.gates.some(g=>g.id===k)?"gates":template.checks.find(c=>c.id===k)?.pillar||"gates";
 const isAnswered=(v:Audit,k:string)=>keySection(k)==="gates"?v.answers[k]?.completion!=null:answered(v.answers[k],v.mode);
 const answerCount=(v:Audit,keys:string[])=>keys.filter(k=>isAnswered(v,k)).length;
 const nextUnanswered=(v:Audit)=>ordered.find(k=>!isAnswered(v,k));
 useEffect(()=>{if(!photo){setPreview("");return;}const url=URL.createObjectURL(photo);setPreview(url);return()=>URL.revokeObjectURL(url);},[photo]);
 useEffect(()=>{if(!dirty&&!preparing)return;const guard=(e:BeforeUnloadEvent)=>e.preventDefault();window.addEventListener("beforeunload",guard);return()=>window.removeEventListener("beforeunload",guard);},[dirty,preparing]);
 useEffect(()=>{void loadHistory("",false);},[]);
 function resetCheck(){setKey(null);setDraft(emptyAnswer());setPhoto(null);setRemovePhoto(false);setEvidenceOpen(false);if(camera.current)camera.current.value="";if(picker.current)picker.current.value="";}
 function resetAction(){setActionKey(null);setActionDraft(emptyAction());}
 function guard(){return !busy&&!preparing&&(!dirty||window.confirm("Leave without saving these changes? Previously saved audit answers and actions will be kept."));}
 function discardChanges(){resetCheck();resetAction();if(audit)setOverall(audit.overallNotes);setConfirm(false);}
 function goTab(next:Tab){if(next===tab||!guard())return;discardChanges();setTab(next);setNotice("");setError("");}
 function back(){
  if(!guard())return;discardChanges();setError("");setNotice("");
  if(screen==="audit"||screen==="new"){setScreen("history");setAudit(null);void loadHistory("",false);window.scrollTo({top:0,behavior:"instant"});}
  else window.location.assign("/regional?account="+account);
 }
 async function lock(){if(!guard())return;try{const r=await fetch("/api/regional/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"logout"})});if(!r.ok)throw Error("Unable to lock.");window.location.reload();}catch(e){setError(err(e));}}
 async function run(work:()=>Promise<void>){if(working.current)return;working.current=true;setBusy(true);setError("");setNotice("");try{await work();}catch(e){setError(err(e));}finally{working.current=false;setBusy(false);}}
 async function loadHistory(q=activeQuery,append=false){await run(async()=>{
  const p=new URLSearchParams({account});if(q)p.set("q",q);if(append&&cursor)p.set("cursor",cursor);
  const data=await fetchApi("?"+p);const list=data.audits as AuditSummary[];
  setRows(old=>append?[...old,...list.filter(v=>!old.some(o=>o.id===v.id))]:list);setCursor(data.cursor||null);setActiveQuery(q);
 });}
 function openAudit(v:Audit){
  setAudit(v);setOverall(v.overallNotes);resetCheck();resetAction();setSection("gates");setTab(v.submittedAt?"summary":"checklist");setScreen("audit");setConfirm(false);window.scrollTo({top:0,behavior:"instant"});
 }
 async function retrieve(id:string){await run(async()=>{const data=await fetchApi("?account="+account+"&id="+encodeURIComponent(id));openAudit(data.audit);});}
 async function create(e:FormEvent){e.preventDefault();await run(async()=>{
  if(!newId.current)newId.current=newAuditId();
  const data=await post({action:"create",account,id:newId.current,period,reviewer,auditDate});newId.current="";openAudit(data.audit);
 });}
 function start(){if(busy)return;setPeriod("");setReviewer("");setAuditDate(dateKey());newId.current="";setError("");setScreen("new");window.scrollTo({top:0,behavior:"instant"});}
 function editMeasure(k:string,v:Audit,override=false){
  if(!override&&!guard())return;resetAction();setTab("checklist");setSection(keySection(k));setKey(k);setDraft(v.answers[k]||emptyAnswer());setPhoto(null);setRemovePhoto(false);setEvidenceOpen(!!v.answers[k]?.notes||!!v.answers[k]?.photo||!!v.answers[k]?.location);setConfirm(false);setError("");
  if(!override)setNotice("");setTimeout(()=>editorRef.current?.scrollIntoView({block:"start",behavior:"smooth"}),50);
 }
 function selectSection(k:string){if(!guard())return;resetCheck();setSection(k);setNotice("");setError("");}
 async function choose(f?:File){
  if(!f||busy||preparing)return;setPreparing(true);setError("");
  try{setPhoto(await preparePhoto(f));setRemovePhoto(false);}catch(e){setError(err(e));}finally{setPreparing(false);if(camera.current)camera.current.value="";if(picker.current)picker.current.value="";}
 }
 async function saveMeasure(advance:boolean){
  if(!audit||!key||preparing)return;
  if(advance&&draft.completion===null){setError("Select Yes or No before continuing.");return;}
  const currentKey=key;
  await run(async()=>{
   const f=new FormData();f.set("account",account);f.set("id",audit.id);f.set("key",currentKey);f.set("revision",String(audit.revision));f.set("answer",JSON.stringify({completion:draft.completion,rating:null,location:draft.location,notes:draft.notes}));f.set("removePhoto",String(removePhoto));if(photo)f.set("photo",photo);
   const data=await fetchApi("",{method:"POST",body:f}),v=data.audit as Audit;setAudit(v);setPhoto(null);setRemovePhoto(false);setNotice("Measure saved.");
   if(advance){const i=ordered.indexOf(currentKey),next=ordered.slice(i+1).find(k=>!isAnswered(v,k))||nextUnanswered(v);if(next){editMeasure(next,v,true);setNotice("Previous measure saved.");}else{resetCheck();setTab("summary");window.scrollTo({top:0,behavior:"instant"});}}
   else{setDraft(v.answers[currentKey]||emptyAnswer());}
  });
 }
 function move(step:number){if(!audit||!key)return;const next=ordered[ordered.indexOf(key)+step];if(next)editMeasure(next,audit);}
 function openAction(k:string){
  if(!audit||!guard())return;resetCheck();setActionKey(k);const item=audit.actions[k];setActionDraft(item||{...emptyAction(),finding:audit.answers[k]?.notes||""});setNotice("");setError("");setTimeout(()=>actionRef.current?.scrollIntoView({block:"start",behavior:"smooth"}),50);
 }
 async function saveFinding(e:FormEvent){
  e.preventDefault();if(!audit||!actionKey)return;
  await run(async()=>{const data=await post({action:"action",account,id:audit.id,revision:audit.revision,key:actionKey,details:actionDraft});setAudit(data.audit);setActionDraft(data.audit.actions[actionKey]);setNotice("Corrective action saved.");});
 }
 async function saveOverall(){if(!audit)return;await run(async()=>{const data=await post({action:"overall",account,id:audit.id,revision:audit.revision,overallNotes:overall});setAudit(data.audit);setOverall(data.audit.overallNotes);setNotice("Overall evidence saved.");});}
 async function refreshAudit(){
  if(!audit)return;await run(async()=>{const data=await fetchApi("?account="+account+"&id="+encodeURIComponent(audit.id));openAudit(data.audit);setNotice("Audit refreshed. Unsaved changes were discarded.");});
 }
 async function submitAudit(){
  if(!audit||!st?.complete||dirty)return;
  await run(async()=>{const data=await post({action:"submit",account,id:audit.id,revision:audit.revision});setAudit(data.audit);setConfirm(false);setNotice("Audit submitted. Corrective actions remain available for follow-up.");setTab("summary");window.scrollTo({top:0,behavior:"instant"});});
 }
 const displayedImage=preview||(!removePhoto&&draft.photo&&audit&&key?photoUrl(audit,key):"");
 const currentKeys=section==="gates"?template.gates.map(g=>g.id):template.checks.filter(c=>c.pillar===section).map(c=>c.id);
 const selectedPillar=template.pillars.find(p=>p.id===section);
 return <>
  <nav className={s.toolbar}><button className={s.back} disabled={busy||preparing} onClick={back}><ArrowLeft size={18}/>{screen==="history"?"Account":"Audit History"}</button><button className={s.lockButton} disabled={busy||preparing} onClick={lock}><LockKeyhole size={16}/> Lock</button></nav>
  <header className={s.hero}><span className={s.heroIcon}><ClipboardCheck size={30}/></span><div><h1>I.P.O.E.</h1><p>{name} · Culinary In Pursuit of Excellence</p></div></header>
  {screen==="history"&&<div className={s.section}>
   <section className={a.intro}><div><h2>Culinary Walkthrough</h2><p>55 Measures · 5 Weighted Pillars · 3 Hard Gates</p></div><button className={s.primary} disabled={busy} onClick={start}><Plus size={22}/> Start New Audit</button></section>
   <div className={s.historyHeader}><h2 className={s.sectionTitle}>Audit History</h2><button className={s.iconButton} aria-label="Refresh audit history" disabled={busy} onClick={()=>loadHistory(activeQuery,false)}><RefreshCw size={18}/></button></div>
   <form className={s.search} onSubmit={e=>{e.preventDefault();void loadHistory(query.trim(),false);}}><label className={s.searchField}><Search size={18}/><input aria-label="Search audits" maxLength={160} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search review period, date, reviewer"/></label><button className={s.secondary} disabled={busy}>Search</button></form>
   {activeQuery&&<button className={s.clearSearch} onClick={()=>{setQuery("");void loadHistory("",false);}} disabled={busy}><X size={16}/> Clear Search</button>}
   {busy&&!rows.length?<p className={s.empty}>Loading audits…</p>:!rows.length?<p className={s.empty}>{activeQuery?"No matching audits.":"No I.P.O.E. audits yet. Start a walkthrough to begin."}</p>:<div className={s.visitList}>{rows.map(v=><button className={a.historyCard} key={v.id} disabled={busy} onClick={()=>retrieve(v.id)}><span className={s.visitIcon}>{v.submittedAt?<ClipboardList size={22}/>:<Clock3 size={22}/>}</span><span className={a.historyText}><strong>{title(v)}</strong><small>{dateLabel(v.auditDate)} · {v.reviewer}</small><small>{v.answered}/{v.total} scored · {v.open} open findings</small></span><span className={a.historyScore}><strong>{scoreText(v.score)}</strong><Tag value={v.gate==="RED"?"RED":v.submittedAt?"PASS":"PENDING"}>{v.gate==="RED"?"Gate RED":v.submittedAt?"Submitted":"Draft"}</Tag></span><ChevronRight size={18}/></button>)}</div>}
   {cursor&&<button className={s.secondary+" "+s.full} disabled={busy} onClick={()=>loadHistory(activeQuery,true)}>Load More Audits</button>}
  </div>}
  {screen==="new"&&<section className={s.panel}><h2 className={s.sectionTitle}>Start I.P.O.E. Audit</h2><form className={s.form} onSubmit={create}>
   <label>Location<input value={name} readOnly/></label>
   <label>Review Period<input required value={period} maxLength={140} placeholder="e.g. P2 / Q6 or Event Name" onChange={e=>{setPeriod(e.target.value);newId.current="";}} disabled={busy}/></label>
   <label>Reviewer<input required value={reviewer} maxLength={120} placeholder="Regional reviewer name" onChange={e=>{setReviewer(e.target.value);newId.current="";}} disabled={busy}/></label>
   <label>Audit Date<input required type="date" value={auditDate} onChange={e=>{setAuditDate(e.target.value);newId.current="";}} disabled={busy}/></label>
   <button className={s.primary} disabled={busy}><Plus size={20}/>{busy?"Starting…":"Start Walkthrough"}</button>
  </form></section>}
  {screen==="audit"&&audit&&st&&<>
   <div className={a.auditHeader}><div><Tag value={audit.submittedAt?"PASS":"PENDING"}>{audit.submittedAt?"Submitted":"Draft"}</Tag><h2>{title(audit)}</h2><p>{dateLabel(audit.auditDate)} · {audit.reviewer}</p></div><span className={a.auditRef}>{auditRef(audit.id)}</span></div>
   <Scorecard audit={audit} template={template}/>
   <nav className={a.tabs} aria-label="Audit sections">{([["checklist","Checklist"],["actions","Action Plan"],["summary","Summary"]] as const).map(([v,label])=><button key={v} className={a.tab} data-active={tab===v} aria-pressed={tab===v} disabled={busy||preparing} onClick={()=>goTab(v)}>{label}{v==="actions"&&<span className={a.tabCount}>{st.findingKeys.length}</span>}</button>)}</nav>
   {tab==="checklist"&&<>
    {!audit.submittedAt&&nextUnanswered(audit)&&<button className={s.primary} disabled={busy||preparing} onClick={()=>editMeasure(nextUnanswered(audit)!,audit)}><ArrowRight size={20}/> Continue Walkthrough</button>}
    <div className={a.sections}>
     <button className={a.sectionCard} data-selected={section==="gates"} onClick={()=>selectSection("gates")} disabled={busy||preparing}><span className={a.sectionIcon}><ShieldAlert size={22}/></span><span><strong>Hard Gates</strong><small>{st.gateDone}/3 answered · Automatic RED</small></span><Tag value={st.gate}>{st.gate}</Tag><ChevronRight size={18}/></button>
     {st.pillars.map(p=><button key={p.id} className={a.sectionCard} data-selected={section===p.id} onClick={()=>selectSection(p.id)} disabled={busy||preparing}><span className={a.sectionIcon}><Target size={22}/></span><span><strong>{p.name}</strong><small>{p.done}/{p.total} scored · {Math.round(p.weight*100)}% weight</small></span><strong className={a.pillarScore}>{scoreText(p.score)}</strong><ChevronRight size={18}/></button>)}
    </div>
    {key&&(selectedCheck||selectedGate)&&<section className={a.editor} ref={editorRef}>
     <div className={a.editorTop}><span className={a.eyebrow}>{isGate?"HARD GATE":(ordered.indexOf(key)-2)+" OF "+template.checks.length+" · "+template.pillars.find(p=>p.id===selectedCheck?.pillar)?.name}</span><button className={s.iconButton} aria-label="Close measure" disabled={busy||preparing} onClick={()=>{if(guard())resetCheck();}}><X size={19}/></button></div>
     <h2>{selectedGate?.question||selectedCheck?.title}</h2>
     <p className={a.standard}>{strip(selectedCheck?.standard||"Any Yes response means this hard gate failed. "+selectedGate?.response)}</p>
     {selectedGate&&<div className={a.gateGuide}><strong>Evidence</strong><p>{selectedGate.evidence}</p><strong>Close When</strong><p>{selectedGate.closeWhen}</p></div>}
     {audit.submittedAt?<><Tag value={isFinding(audit,key,template)?"RED":"PASS"}>{draft.completion||"Not Scored"}</Tag>{draft.location&&<p className={a.standard}>Location: {draft.location}</p>}{draft.notes&&<p className={a.standard}>{draft.notes}</p>}{draft.photo&&<img className={a.readPhoto} src={photoUrl(audit,key)} alt="Audit evidence"/>}</>:<>
      <div className={a.answerGrid}>
       {(["Yes","No"] as const).map(v=><button key={v} className={a.answerButton} data-selected={draft.completion===v} data-tone={(isGate?v==="No":v==="Yes")?"pass":"fail"} aria-pressed={draft.completion===v} disabled={busy||preparing} onClick={()=>{setDraft(d=>({...d,completion:v}));if((isGate&&v==="Yes")||(!isGate&&v==="No"))setEvidenceOpen(true);}}>{(isGate?v==="No":v==="Yes")?<CheckCircle2 size={23}/>:<AlertTriangle size={23}/>}<span>{v}</span><small>{isGate?(v==="Yes"?"Gate Failed":"No Failure"):(v==="Yes"?"Standard Met":"Finding")}</small></button>)}
      </div>
      {((isGate&&draft.completion==="Yes")||(!isGate&&draft.completion==="No"))&&<p className={a.critical}><AlertTriangle size={17}/> This will be added to the corrective-action plan automatically.</p>}
      <button className={a.disclosure} aria-expanded={evidenceOpen} disabled={busy||preparing} onClick={()=>setEvidenceOpen(!evidenceOpen)}><span>Evidence &amp; Notes <small>(Optional)</small></span>{evidenceOpen?<ChevronDown size={20}/>:<ChevronRight size={20}/>}</button>
      {evidenceOpen&&<div className={s.form}><label>Observed Location<input value={draft.location} maxLength={160} disabled={busy} placeholder="Stand, kitchen, club or suite" onChange={e=>setDraft(d=>({...d,location:e.target.value}))}/></label><label>Evidence / Notes<textarea value={draft.notes} maxLength={2000} rows={4} disabled={busy} placeholder="Describe the observation, finding or evidence" onChange={e=>setDraft(d=>({...d,notes:e.target.value}))}/></label>
       <div className={s.photoField}><strong>Photo <small>(Optional)</small></strong><input ref={camera} type="file" className={s.hiddenInput} accept="image/*" capture="environment" onChange={e=>choose(e.target.files?.[0])}/><input ref={picker} type="file" className={s.hiddenInput} accept="image/*" onChange={e=>choose(e.target.files?.[0])}/>
        {displayedImage&&<div className={s.photoPreview}><img alt="Evidence preview" src={displayedImage}/><button className={s.secondary} disabled={busy||preparing} onClick={()=>{setPhoto(null);setRemovePhoto(true);}}><X size={16}/> Remove Photo</button></div>}
        <div className={s.actions}><button className={s.upload} disabled={busy||preparing} onClick={()=>camera.current?.click()}><Camera size={22}/> Take Photo</button><button className={s.upload} disabled={busy||preparing} onClick={()=>picker.current?.click()}><ImagePlus size={22}/> Choose Photo</button></div>{preparing&&<p className={s.muted}>Preparing photo…</p>}
       </div>
      </div>}
      {error&&<p className={s.error} role="alert">{error}</p>}
      {notice&&<p className={s.success} role="status"><CheckCircle2 size={17}/>{notice}</p>}
      <div className={a.saveRow}><button className={s.secondary} disabled={busy||preparing||!checkDirty} onClick={()=>saveMeasure(false)}><Save size={18}/> Save</button><button className={s.primary} disabled={busy||preparing||draft.completion===null} onClick={()=>saveMeasure(true)}>{busy?"Saving…":"Save & Next"}<ArrowRight size={18}/></button></div>
     </>}
     <div className={a.navMeasure}><button className={s.secondary} disabled={busy||preparing||ordered.indexOf(key)===0} onClick={()=>move(-1)}><ArrowLeft size={17}/> Previous</button><button className={s.secondary} disabled={busy||preparing||ordered.indexOf(key)===ordered.length-1} onClick={()=>move(1)}>Next <ArrowRight size={17}/></button></div>
    </section>}
    <section className={a.measureList}><div className={a.listHeading}><h2>{section==="gates"?"Hard Gates":selectedPillar?.name}</h2><span>{answerCount(audit,currentKeys)} / {currentKeys.length}</span></div>
     {section==="gates"&&<p className={a.hint}>Answer Yes if the listed failure occurred. Any Yes automatically produces RED gate status.</p>}
     {currentKeys.map(k=>{const val=audit.answers[k]?.completion,gate=keySection(k)==="gates",status=val==null?"PENDING":isFinding(audit,k,template)?"RED":"PASS";return <button key={k} className={a.measureRow} data-selected={key===k} onClick={()=>editMeasure(k,audit)} disabled={busy||preparing}><span className={a.measureId}>{gate?<ShieldAlert size={19}/>:k.padStart(2,"0")}</span><span className={a.measureName}><strong>{gate?template.gates.find(g=>g.id===k)?.question:findingTitle(k,template)}</strong>{audit.answers[k]?.location&&<small><MapPin size={12}/>{audit.answers[k].location}</small>}</span><Tag value={status}>{val||"Not Scored"}</Tag><ChevronRight size={17}/></button>;})}
    </section>
   </>}
   {tab==="actions"&&<>
    <section className={a.actionSummary}><div><strong>{st.findingKeys.length}</strong><span>Findings</span></div><div><strong>{st.open}</strong><span>Open / In Progress</span></div><div><strong>{st.closed}</strong><span>Closed</span></div></section>
    <div className={a.filters}>{(["open","all","closed"] as const).map(f=><button key={f} data-active={f===filter} onClick={()=>{if(guard()){resetAction();setFilter(f);}}} disabled={busy}>{f==="open"?"Open":f==="all"?"All":"Closed"}</button>)}</div>
    {st.findingKeys.filter(k=>filter==="all"||(filter==="closed"?audit.actions[k]?.status==="Closed":audit.actions[k]?.status!=="Closed")).map(k=>{const item=audit.actions[k]||emptyAction(),gate=keySection(k)==="gates";return <button key={k} className={a.findingCard} data-gate={gate} data-selected={actionKey===k} onClick={()=>openAction(k)} disabled={busy}><div><span className={a.eyebrow}>{findingRef(k)}{gate?" · HARD GATE":""}</span><h3>{findingTitle(k,template)}</h3><p>{audit.answers[k]?.location||"Location not specified"}{item.owner?" · "+item.owner:""}</p>{item.dueDate&&<small>Due {dateLabel(item.dueDate)}</small>}</div><div><Tag value={item.status==="Closed"?"PASS":item.status==="In Progress"?"PENDING":"RED"}>{item.status}</Tag><ChevronRight size={19}/></div></button>;})}
    {!st.findingKeys.some(k=>filter==="all"||(filter==="closed"?audit.actions[k]?.status==="Closed":audit.actions[k]?.status!=="Closed"))&&<p className={s.empty}>No {filter==="all"?"":filter+" "}findings. Measures marked No and failed hard gates will appear automatically.</p>}
    {actionKey&&<section className={a.editor} ref={actionRef}><div className={a.editorTop}><span className={a.eyebrow}>{findingRef(actionKey)} · CORRECTIVE ACTION</span><button className={s.iconButton} aria-label="Close action" disabled={busy} onClick={()=>{if(guard())resetAction();}}><X size={19}/></button></div><h2>{findingTitle(actionKey,template)}</h2><p className={a.standard}>{audit.answers[actionKey]?.notes||"No audit notes added."}</p>{audit.answers[actionKey]?.photo&&<img className={a.readPhoto} src={photoUrl(audit,actionKey)} alt="Finding evidence"/>}
     {template.gates.filter(g=>g.id===actionKey).map(g=><div key={g.id} className={a.gateGuide}><strong>Required Response</strong><p>{g.response}</p><strong>Close When</strong><p>{g.closeWhen}</p></div>)}
     <form className={s.form} onSubmit={saveFinding}><fieldset disabled={busy}><label>Finding &amp; Risk<textarea rows={3} maxLength={2000} value={actionDraft.finding} onChange={e=>setActionDraft(d=>({...d,finding:e.target.value}))}/></label><label>Corrective Action<textarea rows={3} maxLength={2000} value={actionDraft.action} onChange={e=>setActionDraft(d=>({...d,action:e.target.value}))}/></label><label>Owner<input maxLength={120} value={actionDraft.owner} onChange={e=>setActionDraft(d=>({...d,owner:e.target.value}))}/></label><label>Due Date<input type="date" value={actionDraft.dueDate} onChange={e=>setActionDraft(d=>({...d,dueDate:e.target.value}))}/></label><label>Evidence / Link<textarea rows={2} maxLength={1000} value={actionDraft.evidence} onChange={e=>setActionDraft(d=>({...d,evidence:e.target.value}))}/></label><label>Closure Status<select value={actionDraft.status} onChange={e=>setActionDraft(d=>({...d,status:e.target.value as ActionItem["status"]}))}><option>Open</option><option>In Progress</option><option>Closed</option></select></label><div className={a.twoCol}><label>Validation Date<input type="date" value={actionDraft.validationDate} onChange={e=>setActionDraft(d=>({...d,validationDate:e.target.value}))}/></label><label>Verified By<input maxLength={120} value={actionDraft.verifiedBy} onChange={e=>setActionDraft(d=>({...d,verifiedBy:e.target.value}))}/></label></div><label>Follow-Up Notes<textarea rows={3} maxLength={2000} value={actionDraft.notes} onChange={e=>setActionDraft(d=>({...d,notes:e.target.value}))}/></label>{error&&<p className={s.error} role="alert">{error}</p>}{notice&&<p className={s.success} role="status"><CheckCircle2 size={16}/>{notice}</p>}<button className={s.primary} disabled={busy}><Save size={19}/>{busy?"Saving…":"Save Corrective Action"}</button></fieldset></form>
    </section>}
   </>}
   {tab==="summary"&&<>
    <section className={a.breakdown}><h2 className={s.sectionTitle}>Pillar Scorecard</h2>{st.pillars.map(p=><div className={a.breakdownRow} key={p.id}><div><strong>{p.name}</strong><small>{p.yes} Yes / {p.total} Measures · {Math.round(p.weight*100)}% Weight</small></div><strong>{scoreText(p.score)}</strong><div className={a.progress}><div style={{width:(p.score||0)+"%"}}/></div></div>)}</section>
    <section className={a.breakdown}><h2 className={s.sectionTitle}>Hard Gate Review</h2>{template.gates.map(g=><div className={a.gateReview} key={g.id}><span>{g.title}</span><Tag value={audit.answers[g.id]?.completion==="Yes"?"RED":audit.answers[g.id]?.completion==="No"?"PASS":"PENDING"}>{audit.answers[g.id]?.completion==="Yes"?"Failed":audit.answers[g.id]?.completion==="No"?"Pass":"Not Scored"}</Tag></div>)}</section>
    <section className={s.panel}><h2 className={s.sectionTitle}>Overall Evidence / Decision</h2>{audit.submittedAt?<p className={a.standard}>{audit.overallNotes||"No overall notes."}</p>:<div className={s.form}><label>Overall Notes<textarea rows={4} maxLength={3000} placeholder="Summarize observations, decisions, and priorities" value={overall} onChange={e=>setOverall(e.target.value)} disabled={busy}/></label><button className={s.secondary} disabled={busy||!overallDirty} onClick={saveOverall}><Save size={17}/> Save Overall Notes</button></div>}</section>
    <section className={a.breakdown}><h2 className={s.sectionTitle}>Corrective Action Plan</h2><div className={a.actionSummary}><div><strong>{st.findingKeys.length}</strong><span>Total Findings</span></div><div><strong>{st.open}</strong><span>Open</span></div><div><strong>{st.closed}</strong><span>Closed</span></div></div><button className={s.secondary+" "+s.full} onClick={()=>goTab("actions")} disabled={busy}><ClipboardList size={18}/> View Action Plan</button></section>
    {audit.submittedAt?<ExportReport key={audit.id+"-"+audit.revision} audit={audit} template={template}/>:<section className={s.finishPanel}>
     {confirm?<><h2>Submit This Audit?</h2><p>All 55 measures and three hard gates will be locked into the final scorecard. Corrective actions can still be updated after submission.</p><div className={s.actions}><button className={s.secondary} disabled={busy} onClick={()=>setConfirm(false)}>Keep Reviewing</button><button className={s.primary} disabled={busy||dirty} onClick={submitAudit}><Send size={19}/>{busy?"Submitting…":"Submit Audit"}</button></div></>:<><button className={s.primary} disabled={busy||!st.complete||dirty} onClick={()=>setConfirm(true)}><Send size={19}/> Submit Completed Audit</button>{!st.complete&&<p className={s.muted}>Complete {st.total-st.done} remaining measures and {template.gates.length-st.gateDone} hard gates before submitting.</p>}{overallDirty&&<p className={s.muted}>Save overall notes before submitting.</p>}</>}
    </section>}
   </>}
   {error?.includes("updated elsewhere")&&<button className={s.secondary+" "+s.full} disabled={busy} onClick={()=>{if(window.confirm("Reload the saved audit and discard unsaved changes?"))void refreshAudit();}}><RefreshCw size={17}/> Reload Saved Audit</button>}
  </>}
  {error&&!(screen==="audit"&&(tab==="checklist"&&key||tab==="actions"&&actionKey))&&<p className={s.error} role="alert">{error}</p>}
  {notice&&!(screen==="audit"&&(tab==="checklist"&&key||tab==="actions"&&actionKey))&&<p className={s.success} role="status"><CheckCircle2 size={17}/>{notice}</p>}
 </>;
}
