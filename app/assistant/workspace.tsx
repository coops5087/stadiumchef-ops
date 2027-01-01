"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowLeft,Mic,MicOff,LockKeyhole,LogOut,Send,Volume2,Square,FileText,ChevronRight,Search,CalendarDays,ShieldCheck,Sparkles} from "lucide-react";
import {examples,type Answer} from "./model";
import s from "./assistant.module.css";
type RecognitionEvent={results:ArrayLike<ArrayLike<{transcript:string}>>};
type SpeechRecognizer={lang:string;continuous:boolean;interimResults:boolean;onresult:((event:RecognitionEvent)=>void)|null;onerror:((event:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;stop:()=>void;abort:()=>void};
type SpeechWindow=Window&{SpeechRecognition?:new()=>SpeechRecognizer;webkitSpeechRecognition?:new()=>SpeechRecognizer};
type Turn={question:string;answer:Answer};
export default function Workspace({authenticated,today}:{authenticated:boolean;today:string}){
 const [pin,setPin]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[question,setQuestion]=useState(""),[date,setDate]=useState(today),[dates,setDates]=useState<{date:string;name:string}[]>([]),[history,setHistory]=useState<Turn[]>([]),[listening,setListening]=useState(false),[speech,setSpeech]=useState(false),[readAloud,setReadAloud]=useState(false);
 const recognizer=useRef<SpeechRecognizer|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),answerRef=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{
  setSpeech(!!((window as SpeechWindow).SpeechRecognition||(window as SpeechWindow).webkitSpeechRecognition));
  if(authenticated)fetch("/api/assistant",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(data=>{if(data){setDates(data.dates||[]);}}).catch(()=>{});
  return()=>{recognizer.current?.abort();if(timer.current)clearTimeout(timer.current);window.speechSynthesis?.cancel();};
 },[authenticated]);
 async function request(payload:object){
  const r=await fetch("/api/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),cache:"no-store"});const data=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(data.error||"Please try again.");
  return data;
 }
 async function unlock(e:FormEvent){e.preventDefault();if(busy||pin.length!==4)return;setBusy(true);setError("");try{await request({action:"login",pin});window.location.reload();}catch(e){setPin("");setError(e instanceof Error?e.message:"Unable to unlock.");setBusy(false);}}
 async function logout(){setBusy(true);try{window.speechSynthesis?.cancel();await request({action:"logout"});window.location.reload();}catch{setBusy(false);setError("Unable to lock. Please try again.");}}
 function listen(){
  if(listening){recognizer.current?.stop();return;}
  const Ctor=(window as SpeechWindow).SpeechRecognition||(window as SpeechWindow).webkitSpeechRecognition;
  if(!Ctor){input.current?.focus();setError("Use the microphone on your iPhone keyboard to dictate your question.");return;}
  try{
   setError("");const r=new Ctor();recognizer.current=r;r.lang="en-US";r.continuous=false;r.interimResults=true;
   r.onresult=e=>{setQuestion(Array.from(e.results).map(x=>x[0].transcript).join(" ").slice(0,500));};
   r.onerror=e=>{setListening(false);if(e.error!=="aborted")setError("Microphone recognition was unavailable. Use your keyboard microphone or type instead.");};
   r.onend=()=>{setListening(false);if(timer.current)clearTimeout(timer.current);recognizer.current=null;};
   r.start();setListening(true);timer.current=setTimeout(()=>r.stop(),20000);
  }catch{setError("Unable to start voice recognition. You can type or use keyboard dictation.");setListening(false);}
 }
 function speak(a:Answer){
  if(!window.speechSynthesis)return;
  window.speechSynthesis.cancel();
  const summary=[a.title,a.message,...(a.sections||[]).flatMap(section=>section.lines.slice(0,15))].join(". ").slice(0,1800);
  const utterance=new SpeechSynthesisUtterance(summary);utterance.lang="en-US";utterance.rate=0.95;window.speechSynthesis.speak(utterance);
 }
 async function ask(e?:FormEvent){e?.preventDefault();if(busy||listening||question.trim().length<3)return;
  const q=question.trim();setError("");setBusy(true);window.speechSynthesis?.cancel();
  try{const data=await request({action:"ask",question:q,date});if(!data.answer)throw Error("No response received.");
   setHistory(prev=>[{question:q,answer:data.answer},...prev].slice(0,6));setQuestion("");if(readAloud)speak(data.answer);
   setTimeout(()=>answerRef.current?.scrollIntoView({behavior:"smooth",block:"start"}),100);
  }catch(e){setError(e instanceof Error?e.message:"Unable to search.");}finally{setBusy(false);}
 }
 return <main className={s.shell}>
  <header className={s.brand}><a href="/">STADIUM <span>OPS</span></a></header>
  <div className={s.container}>
   <div className={s.nav}><a className="back-button" href="/"><ArrowLeft size={17}/> Back To Dashboard</a>{authenticated&&<button type="button" className={s.lock} onClick={logout} disabled={busy}><LogOut size={16}/> Lock</button>}</div>
   <header className={s.hero}><div className={s.heroIcon}><Sparkles size={29}/></div><div><h1>StadiumOps AI</h1><p>Culinary Operations Assistant</p></div></header>
   {!authenticated?<section className={s.pinPanel}><LockKeyhole size={36}/><h2>Management PIN</h2><p>Access StadiumOps operational records.</p><form onSubmit={unlock}><label htmlFor="assistant-pin">Enter four-digit PIN</label><input id="assistant-pin" className={s.pin} type="password" inputMode="numeric" autoComplete="current-password" pattern="[0-9]{4}" maxLength={4} required value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))} disabled={busy} placeholder="••••"/>{error&&<p className={s.error} role="alert">{error}</p>}<button className={s.primary} type="submit" disabled={busy||pin.length!==4}>{busy?"Unlocking…":"Unlock"}</button></form></section>:
   <>
    <section className={s.panel}>
     <div className={s.secure}><ShieldCheck size={17}/> Mercedes-Benz Stadium · Read-only</div>
     <div className={s.voiceArea}><button type="button" aria-label={listening?"Stop listening":"Start voice question"} aria-pressed={listening} className={s.mic+" "+(listening?s.recording:"")} onClick={listen} disabled={busy}>{listening?<MicOff size={37}/>:<Mic size={39}/>}</button><strong>{listening?"Listening…":"Tap To Speak"}</strong><span>{speech?"Review your question before asking.":"Or use your keyboard microphone."}</span></div>
     <form onSubmit={ask}>
      <label htmlFor="assistant-question">Ask StadiumOps</label><textarea id="assistant-question" ref={input} value={question} onChange={e=>setQuestion(e.target.value.slice(0,500))} placeholder="Who is working in stand 133?" rows={3} maxLength={500} disabled={busy}/>
      <div className={s.dateRow}><label htmlFor="assistant-date"><CalendarDays size={17}/> Event Date</label><input id="assistant-date" type="date" value={date} onChange={e=>setDate(e.target.value||today)} disabled={busy}/></div>
      {dates.length>0&&<select aria-label="Choose uploaded staffing event" value="" disabled={busy} onChange={e=>{if(e.target.value)setDate(e.target.value);}}><option value="">Choose An Uploaded Staffing Event…</option>{dates.map(d=><option key={d.date} value={d.date}>{d.date} — {d.name}</option>)}</select>}
      {error&&<div className={s.error} role="alert">{error}</div>}
      <button type="submit" className={s.primary} disabled={busy||listening||question.trim().length<3}><Send size={18}/>{busy?"Searching StadiumOps…":"Ask StadiumOps"}</button>
      <label className={s.read}><input type="checkbox" checked={readAloud} onChange={e=>setReadAloud(e.target.checked)}/> Read Answers Aloud</label>
     </form>
    </section>
    {history.length>0&&<div ref={answerRef} className={s.conversation} aria-live="polite">{history.map(({question:q,answer:a},i)=><section className={s.result} key={i}><div className={s.question}><Search size={15}/>{q}</div><div className={s.answerTitle}><Sparkles size={21}/><h2>{a.title}</h2><button type="button" className={s.speak} aria-label="Read answer aloud" onClick={()=>speak(a)}><Volume2 size={19}/></button><button type="button" className={s.speak} aria-label="Stop reading" onClick={()=>window.speechSynthesis?.cancel()}><Square size={15}/></button></div><p>{a.message}</p>{a.sections?.map((group,j)=><div className={s.group} key={j}><h3>{group.title}</h3>{group.lines.length?<ul>{group.lines.map((line,k)=><li key={k}>{line}</li>)}</ul>:<p>No matching records.</p>}</div>)}{a.note&&<p className={s.note}>{a.note}</p>}{a.sources.length>0&&<div className={s.sources}><h3>Sources</h3>{a.sources.map((src,j)=><a key={j} href={src.href}><FileText size={17}/><span>{src.title}{src.detail&&<small>{src.detail}</small>}</span><ChevronRight size={16}/></a>)}</div>}</section>)}</div>}
    <section className={s.examples}><h2>Try Asking</h2>{examples.map(q=><button type="button" key={q} disabled={busy||listening} onClick={()=>{setQuestion(q);input.current?.focus();}}>{q}<ChevronRight size={17}/></button>)}<button type="button" disabled={busy||listening} onClick={()=>{setQuestion("Scale the Commanders test recipe Caesar Dressing to 15 gallons");input.current?.focus();}}>Scale a Commanders test recipe<ChevronRight size={17}/></button></section>
    <p className={s.footer}>Only information recorded in StadiumOps. Voice recognition uses your device or browser; questions and answers are not saved by this assistant.</p>
   </>}
  </div>
 </main>;
}
