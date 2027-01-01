"use client";

import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowLeft,ArrowUp,BookOpen,CalendarDays,Check,ChevronDown,ChevronRight,Clock3,FileText,LockKeyhole,Mic,ShieldCheck,Sparkles,Square,Truck,Users,Volume2,Wrench,ClipboardCheck,PackageCheck,LoaderCircle,X,Keyboard} from "lucide-react";
import {examples,localIntent,questionEventDate,type Answer} from "./model";
import s from "./assistant.module.css";

type RecognitionEvent={results:ArrayLike<ArrayLike<{transcript:string}>>};
type SpeechRecognizer={lang:string;continuous:boolean;interimResults:boolean;onresult:((event:RecognitionEvent)=>void)|null;onerror:((event:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;stop:()=>void;abort:()=>void};
type SpeechWindow=Window&{SpeechRecognition?:new()=>SpeechRecognizer;webkitSpeechRecognition?:new()=>SpeechRecognizer};
type Turn={id:number;question:string;answer:Answer};
type EventOption={date:string;name:string};
type MicState="idle"|"listening"|"finishing";
const suggested=[
 {label:"Staffing By Stand",question:examples[0],icon:Users},
 {label:"Warehouse Requests",question:examples[1],icon:PackageCheck},
 {label:"Game Day Builds",question:examples[2],icon:ClipboardCheck},
 {label:"Maintenance Issues",question:examples[3],icon:Wrench},
 {label:"Hot Box Movement",question:examples[4],icon:Truck},
 {label:"Temperature Logs",question:examples[5],icon:ShieldCheck},
 {label:"Event Schedule",question:examples[6],icon:CalendarDays},
 {label:"Commanders Test Recipe",question:"Scale the Commanders test recipe Caesar Dressing to 15 gallons",icon:BookOpen},
];
const dateLabel=(date:string)=>new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z"));
class RequestError extends Error {constructor(message:string,readonly status:number){super(message);}}
async function request(payload:object,signal:AbortSignal){
 const r=await fetch("/api/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),cache:"no-store",signal});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw new RequestError(data.error||"Unable to connect. Please try again.",r.status);
 return data;
}
const failure=(e:unknown)=>e instanceof DOMException&&e.name==="AbortError"?"The search took too long. Please try again.":e instanceof TypeError?"Unable to connect. Check your connection and try again.":e instanceof Error?e.message:"Unable to connect. Please try again.";

// Use the same assignment groups for the spoken words and scroll target.
const isStaffingResponse=(a:Answer)=>a.status==="found"&&/^Stand\s+\d{3}[a-z]?\s+·\s+Staffing$/i.test(a.title);
function staffingSpokenGroups(a:Answer){
 if(!isStaffingResponse(a))return [];
 return (a.sections||[]).map((group,index)=>{
  const label=group.title.replace(/^\d+\s*\|\s*/,"").replace(/\s*·\s*Page\s+\d+\s*$/i,"").trim();
  const names=/^\d+\s*\|/.test(group.title)?group.lines.filter(line=>/^\d+\s+\S/.test(line)).map(line=>line.replace(/^\d+\s+/,"").replace(/\s+(?:Levy|WF|WorkForce|InstaWork|Wonolo)\s*$/i,"").replace(/\*/g,"").trim()).filter(name=>name&&/[A-Za-z\u00C0-\uFFFF]/.test(name)):[];
  return {index,label,names};
 }).filter(group=>group.names.length>0);
}
function staffingSpeech(a:Answer):string|null{
 if(!isStaffingResponse(a))return null;
 const groups=staffingSpokenGroups(a);
 if(!groups.length)return "Open the matching staffing grid to confirm the assignments.";
 return groups.map(group=>(groups.length>1?group.label+": ":"")+group.names.join("; ")).join(". ");
}
function scrollToResult(id:number,spoken:boolean){
 const article=document.getElementById("assistant-result-"+id);
 const target=spoken?article?.querySelector<HTMLElement>('[data-speech-start="true"]')??article:article;
 target?.scrollIntoView({block:"start",inline:"nearest",behavior:"instant"});
}

export default function Workspace({authenticated,today}:{authenticated:boolean;today:string}){
 const [unlocked,setUnlocked]=useState(authenticated),[pin,setPin]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[question,setQuestion]=useState(""),[date,setDate]=useState<string|null>(null),[dates,setDates]=useState<EventOption[]>([]),[dateOpen,setDateOpen]=useState(false),[history,setHistory]=useState<Turn[]>([]),[historyOpen,setHistoryOpen]=useState(false),[micState,setMicState]=useState<MicState>("idle"),[speech,setSpeech]=useState<boolean|null>(null),[voiceNote,setVoiceNote]=useState(""),[speaking,setSpeaking]=useState<number|null>(null),[voiceReplies,setVoiceReplies]=useState(false),[audioNotice,setAudioNotice]=useState("");
 const recognizer=useRef<SpeechRecognizer|null>(null),recordTimer=useRef<ReturnType<typeof setTimeout>|null>(null),stopTimer=useRef<ReturnType<typeof setTimeout>|null>(null),answerRef=useRef<HTMLElement>(null),input=useRef<HTMLTextAreaElement>(null),pinInput=useRef<HTMLInputElement>(null),operation=useRef<AbortController|null>(null),turnId=useRef(0),utteranceRef=useRef<SpeechSynthesisUtterance|null>(null),scrollToAnswer=useRef(false);
 const active=history[0],listening=micState!=="idle",staffingQuestion=localIntent(question).kind==="staffing";
 const latest=dates[0],dateInQuestion=questionEventDate(question,today),latestMode=date===null&&staffingQuestion&&dateInQuestion===null,effectiveDate=dateInQuestion??date??(staffingQuestion?latest?.date??today:today),selected=dates.find(d=>d.date===effectiveDate);
 const stopVoice=useCallback(()=>{
  utteranceRef.current=null;
  if(typeof window!=="undefined")window.speechSynthesis?.cancel();
  setSpeaking(null);
 },[]);
 const clearTimers=useCallback(()=>{if(recordTimer.current)clearTimeout(recordTimer.current);if(stopTimer.current)clearTimeout(stopTimer.current);recordTimer.current=null;stopTimer.current=null;},[]);
 const cancelMic=useCallback(()=>{const r=recognizer.current;recognizer.current=null;clearTimers();if(r){r.onend=null;r.onresult=null;r.onerror=null;try{r.abort();}catch{}}},[clearTimers]);
 useEffect(()=>{
  setSpeech(!!((window as SpeechWindow).SpeechRecognition||(window as SpeechWindow).webkitSpeechRecognition));
  return()=>{cancelMic();operation.current?.abort();utteranceRef.current=null;window.speechSynthesis?.cancel();};
 },[cancelMic]);
 const lockLocal=useCallback((message="")=>{cancelMic();setMicState("idle");stopVoice();setUnlocked(false);setQuestion("");setHistory([]);setHistoryOpen(false);setDateOpen(false);setDates([]);setDate(null);setPin("");setVoiceNote("");setVoiceReplies(false);setAudioNotice("");setError(message);},[cancelMic,stopVoice]);
 useEffect(()=>{
  if(!unlocked)return;
  const controller=new AbortController();
  fetch("/api/assistant",{cache:"no-store",signal:controller.signal}).then(async r=>{
   if(r.status===401){lockLocal("Your session expired. Enter your Management PIN again.");return;}
   if(r.ok){const data=await r.json();if(!controller.signal.aborted)setDates(Array.isArray(data.dates)?data.dates:[]);}
  }).catch(()=>{});
  return()=>controller.abort();
 },[unlocked,lockLocal]);
 useEffect(()=>{
  // Wait until the answer has rendered and its loading row has disappeared.
  if(busy)return;
  const spoken=speaking!==null;
  if(!spoken&&(!active||!scrollToAnswer.current))return;
  const id=speaking??active?.id;if(id===undefined)return;
  scrollToAnswer.current=false;
  const frame=requestAnimationFrame(()=>scrollToResult(id,spoken));
  return()=>cancelAnimationFrame(frame);
 },[active,busy,speaking]);
 // One request at a time, including rapid taps before React has updated the UI.
 async function run(work:(signal:AbortSignal)=>Promise<void>){
  if(operation.current)return;
  const controller=new AbortController();operation.current=controller;setBusy(true);setError("");
  const timer=setTimeout(()=>controller.abort(),65000);
  try{await work(controller.signal);}catch(e){if(e instanceof RequestError&&e.status===401&&unlocked)lockLocal("Your session expired. Enter your Management PIN again.");else setError(failure(e));}
  finally{clearTimeout(timer);if(operation.current===controller){operation.current=null;setBusy(false);}}
 }
 function unlock(e:FormEvent){e.preventDefault();if(pin.length!==4)return;void run(async signal=>{try{await request({action:"login",pin},signal);pinInput.current?.blur();setPin("");setUnlocked(true);}catch(e){setPin("");throw e;}});}
 function logout(){if(operation.current)return;cancelMic();setMicState("idle");stopVoice();void run(async signal=>{await request({action:"logout"},signal);lockLocal();});}
 function dictate(){setVoiceNote("Use the microphone on your iPhone keyboard, or type your question.");input.current?.focus();}
 function listen(){
  if(operation.current)return;
  if(recognizer.current){
   const r=recognizer.current;if(micState==="finishing")return;
   setMicState("finishing");clearTimers();try{r.stop();}catch{cancelMic();setMicState("idle");return;}
   stopTimer.current=setTimeout(()=>{if(recognizer.current===r){cancelMic();setMicState("idle");}},1800);return;
  }
  const Ctor=(window as SpeechWindow).SpeechRecognition||(window as SpeechWindow).webkitSpeechRecognition;
  if(!Ctor){dictate();return;}
  input.current?.blur();stopVoice();setVoiceNote("");setError("");let received=false;
  try{
   const r=new Ctor();recognizer.current=r;r.lang="en-US";r.continuous=false;r.interimResults=true;
   const finish=()=>{if(recognizer.current!==r)return;cancelMic();setMicState("idle");};
   r.onresult=e=>{if(recognizer.current!==r)return;const text=Array.from(e.results).map(x=>x[0].transcript).join(" ").trim();if(text){received=true;setQuestion(text.slice(0,500));}};
   r.onerror=e=>{if(recognizer.current!==r)return;finish();if(e.error!=="aborted")setVoiceNote(e.error==="no-speech"?"No speech detected. Try again or use keyboard dictation.":"Voice recognition is unavailable. Use keyboard dictation instead.");};
   r.onend=()=>{if(recognizer.current!==r)return;finish();if(!received)setVoiceNote("No speech detected. Tap to try again.");};
   setMicState("listening");r.start();
   if(recognizer.current===r)recordTimer.current=setTimeout(()=>{if(recognizer.current!==r)return;setMicState("finishing");try{r.stop();}catch{finish();return;}stopTimer.current=setTimeout(finish,1800);},20000);
  }catch{cancelMic();setMicState("idle");setVoiceNote("Voice recognition is unavailable. Use keyboard dictation instead.");}
 }
 function startSpeech(content:string,id:number|null){
  if(!window.speechSynthesis||typeof window.SpeechSynthesisUtterance!=="function"){
   setAudioNotice("Spoken answers are not supported by this browser.");return false;
  }
  stopVoice();setAudioNotice("");
  const utterance=new SpeechSynthesisUtterance(content);utterance.lang="en-US";utterance.rate=.95;
  utteranceRef.current=utterance;
  const done=()=>{if(utteranceRef.current===utterance){utteranceRef.current=null;setSpeaking(null);}};
  utterance.onend=done;utterance.onerror=e=>{if(utteranceRef.current!==utterance)return;done();if(e.error!=="canceled"&&e.error!=="interrupted")setAudioNotice("Audio could not play automatically. Tap Read Aloud on the answer to try again.");};
  setSpeaking(id);try{window.speechSynthesis.speak(utterance);return true;}catch{done();setAudioNotice("Audio could not play. Tap Read Aloud to try again.");return false;}
 }
 function speak(turn:Turn){
  if(speaking===turn.id){stopVoice();return;}
  const a=turn.answer;
  const content=staffingSpeech(a)??[a.title,a.message,...(a.sections||[]).flatMap(group=>[group.title,...group.lines.slice(0,15)])].join(". ").slice(0,1800);
  startSpeech(content,turn.id);
 }
 function toggleVoiceReplies(){
  if(voiceReplies){stopVoice();setVoiceReplies(false);setAudioNotice("");return;}
  // Start playback directly in the tap gesture, which helps unlock iOS audio.
  if(startSpeech("Voice replies on.",null))setVoiceReplies(true);
 }
 function ask(e:FormEvent){e.preventDefault();const q=question.trim();if(recognizer.current||q.length<3||operation.current)return;
  input.current?.blur();stopVoice();setVoiceNote("");setAudioNotice("");setDateOpen(false);
  // A short spoken status is triggered by the Ask gesture itself for mobile Safari.
  if(voiceReplies)startSpeech("Checking StadiumOps.",null);
  void run(async signal=>{const data=await request({action:"ask",question:q,date:date??today,staffingDateMode:date===null?"latest":"selected"},signal);if(!data.answer)throw Error("No answer was received. Please try again.");scrollToAnswer.current=true;const turn={id:++turnId.current,question:q,answer:data.answer};setHistory(previous=>[turn,...previous].slice(0,6));setQuestion("");setHistoryOpen(false);if(voiceReplies)speak(turn);});
 }
 function pickQuestion(q:string){if(operation.current||recognizer.current)return;setQuestion(q);setError("");setVoiceNote("");input.current?.scrollIntoView({block:"nearest",behavior:"instant"});}
 function renderAnswer(turn:Turn){const a=turn.answer,firstSpokenGroup=staffingSpokenGroups(a)[0]?.index??-1;return <article id={"assistant-result-"+turn.id} className={s.result} key={turn.id} style={{scrollMarginTop:16}}>
  <div className={s.resultTop}><span className={s.resultTag}><span className={s.resultMark}><Sparkles size={15}/></span> StadiumOps</span><button type="button" className={s.readAnswer} onClick={()=>speak(turn)} disabled={busy||listening} aria-label={speaking===turn.id?"Stop reading answer":"Read answer aloud"}>{speaking===turn.id?<Square size={16}/>:<Volume2 size={18}/>}<span>{speaking===turn.id?"Stop":"Read Aloud"}</span></button></div>
  <div className={s.questionText}>{turn.question}</div>
  <h2 data-speech-start={firstSpokenGroup===-1?"true":undefined} style={{scrollMarginTop:16}}>{a.title}</h2><p className={s.message}>{a.message}</p>
  {a.sections?.map((group,j)=><div className={s.group} key={j} data-speech-start={j===firstSpokenGroup?"true":undefined} style={{scrollMarginTop:16}}><h3>{group.title}</h3>{group.lines.length?<ul>{group.lines.map((line,k)=><li key={k}>{line}</li>)}</ul>:<p>No matching records.</p>}</div>)}
  {a.note&&<p className={s.note}>{a.note}</p>}
  {a.sources.length>0&&<div className={s.sources}><h3>Source Records</h3>{a.sources.map((src,j)=><a key={j} href={src.href}><FileText size={18}/><span>{src.title}{src.detail&&<small>{src.detail}</small>}</span><ChevronRight size={17}/></a>)}</div>}
 </article>;}
 return <main className={s.shell}>
  <header className={s.brand}><a href="/">STADIUM <span>OPS</span></a></header>
  <div className={s.container}>
   <nav className={s.nav} aria-label="Assistant navigation"><a className={s.back} href="/"><ArrowLeft size={17}/> Dashboard</a>{unlocked&&<button type="button" className={s.lock} onClick={logout} disabled={busy}><LockKeyhole size={16}/> Lock</button>}</nav>
   <header className={s.hero}><div className={s.heroIcon}><Sparkles size={27}/></div><div><h1>StadiumOps AI</h1><p>Culinary Operations Assistant</p></div></header>
   {!unlocked?<section className={s.pinPanel}><div className={s.pinIcon}><LockKeyhole size={26}/></div><h2>Management PIN</h2><p>Enter your PIN to access the assistant.</p><form onSubmit={unlock}><label htmlFor="assistant-pin">Four-Digit PIN</label><input ref={pinInput} id="assistant-pin" className={s.pin} type="password" inputMode="numeric" autoComplete="current-password" pattern="[0-9]{4}" maxLength={4} required value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))} disabled={busy} placeholder="••••"/>{error&&<p className={s.error} role="alert">{error}</p>}<button className={s.primary} type="submit" disabled={busy||pin.length!==4}>{busy?<><LoaderCircle className={s.spin} size={19}/> Unlocking…</>:<>Unlock <ChevronRight size={19}/></>}</button></form></section>:
   <div className={s.workspace}>
    <div className={s.composerColumn}>
     <section className={s.composer}>
      <div className={s.context}><ShieldCheck size={17}/><span>Mercedes-Benz Stadium</span><span className={s.contextDivider}/><span>Read-Only</span></div>
      <div className={s.voiceArea}>
       <button type="button" className={`${s.mic} ${listening?s.recording:""}`} aria-label={listening?"Stop voice recording":speech===false?"Use keyboard dictation":"Start voice question"} aria-pressed={listening} onClick={listen} disabled={busy||micState==="finishing"}>{micState==="finishing"?<LoaderCircle size={27} className={s.spin}/>:listening?<Square fill="currentColor" size={24}/>:speech===false?<Keyboard size={31}/>:<Mic size={33}/>}</button>
       <div className={s.voiceText}><h2>{micState==="finishing"?"Finishing…":listening?"Listening…":speech===false?"Use Voice Dictation":"Tap To Speak"}</h2><p>{listening?"Tap again when finished.":speech===false?"Use your keyboard microphone.":"Ask a question about your operation."}</p></div>
      </div>
      {voiceNote&&<div className={s.voiceNote} role="status"><span>{voiceNote}</span><button type="button" onClick={dictate} disabled={busy}><Keyboard size={17}/> Dictate</button></div>}
      <form onSubmit={ask} className={s.form}>
       <label htmlFor="assistant-question">Your Question</label><div className={s.textField}><textarea id="assistant-question" ref={input} value={question} onChange={e=>setQuestion(e.target.value.slice(0,500))} placeholder="Who is working in stand 133?" rows={3} maxLength={500} disabled={busy} readOnly={listening}/>{question&&!busy&&!listening&&<button type="button" className={s.clear} aria-label="Clear question" onClick={()=>{setQuestion("");setError("");}}><X size={16}/></button>}</div>
       <div className={s.eventControl}><button className={s.eventButton} type="button" aria-expanded={dateOpen} aria-controls="assistant-event-options" disabled={busy||listening} onClick={()=>setDateOpen(v=>!v)}><CalendarDays size={19}/><span className={s.eventText}><small>{dateInQuestion?"Date In Your Question":latestMode?"Latest Staffing Grid":"Event Date"}</small><strong>{latestMode&&!latest?"Latest Available Grid":date===null&&!staffingQuestion&&!dateInQuestion?"Automatic":dateLabel(effectiveDate)}</strong>{latestMode&&latest?<span>{latest.name}</span>:date===null&&!staffingQuestion&&!dateInQuestion?<span>Uses latest grid for staffing questions</span>:selected&&<span>{selected.name}</span>}</span>{dateOpen?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>
        {dateOpen&&<div id="assistant-event-options" className={s.eventOptions}><label htmlFor="assistant-date">Choose Date</label><input id="assistant-date" type="date" value={effectiveDate} onChange={e=>{if(e.target.value)setDate(e.target.value);}}/>{dates.length>0&&<><label htmlFor="assistant-event">Uploaded Staffing Events</label><select id="assistant-event" value={selected?effectiveDate:""} onChange={e=>{if(e.target.value){setDate(e.target.value);setDateOpen(false);}}}><option value="">Select an event…</option>{dates.map(d=><option key={d.date} value={d.date}>{dateLabel(d.date)} — {d.name}</option>)}</select></>}<div className={s.dateActions}><button type="button" className={s.textButton} onClick={()=>{setDate(null);setDateOpen(false);}}>Use Automatic</button><button type="button" className={s.dateDone} onClick={()=>setDateOpen(false)}><Check size={16}/> Done</button></div></div>}
       </div>
       {error&&<div className={s.error} role="alert">{error}</div>}
       <button type="submit" className={s.primary} disabled={busy||listening||question.trim().length<3}>{busy?<><LoaderCircle className={s.spin} size={20}/> Searching StadiumOps…</>:<>Ask StadiumOps <ArrowUp size={21}/></>}</button>
       <button type="button" className={s.voiceSwitch} role="switch" aria-checked={voiceReplies} onClick={toggleVoiceReplies} disabled={busy||listening}><Volume2 size={20}/><span>Read Answers Aloud</span><span className={`${s.switchTrack} ${voiceReplies?s.switchOn:""}`} aria-hidden="true"><span/></span><strong>{voiceReplies?"On":"Off"}</strong></button>
       {audioNotice&&<p className={s.audioNotice} role="status">{audioNotice}</p>}
      </form>
     </section>
     <section className={s.examples}><h2>Suggested Questions</h2><div className={s.suggestionGrid}>{suggested.map(({label,question:q,icon:Icon})=><button type="button" key={q} disabled={busy||listening} onClick={()=>pickQuestion(q)}><Icon size={19}/><span>{label}</span><ChevronRight size={15}/></button>)}</div></section>
    </div>
    <section ref={answerRef} className={`${s.answerColumn} ${!busy&&!active?s.emptyColumn:""}`} aria-label="Assistant answers" aria-busy={busy}>
     {busy&&<div className={s.loading} role="status"><LoaderCircle className={s.spin} size={20}/><div><strong>Searching StadiumOps</strong><span>Checking your operational records…</span></div></div>}
     {active&&renderAnswer(active)}
     {!busy&&!active&&<div className={s.empty}><div className={s.emptyIcon}><FileText size={23}/></div><h2>Your Answers</h2><p>Ask a question to see the matching records and source links here.</p></div>}
     {history.length>1&&<div className={s.history}><button className={s.historyButton} type="button" aria-expanded={historyOpen} onClick={()=>setHistoryOpen(v=>!v)}><Clock3 size={19}/> Previous Answers <span>{history.length-1}</span>{historyOpen?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>{historyOpen&&<div className={s.historyList}>{history.slice(1).map(renderAnswer)}</div>}</div>}
    </section>
    <p className={s.footer}><LockKeyhole size={13}/> Only StadiumOps records. Questions and answers are not saved by this assistant. Voice recognition uses your device or browser.</p>
   </div>}
  </div>
 </main>;
}
