"use client";
import { useEffect,useRef,useState } from "react";
import { ArrowLeft,CalendarDays,ChevronLeft,ChevronRight,FileText,LockKeyhole,Maximize2 } from "lucide-react";

export default function CalendarViewer({allowed,configured,months,version}:{allowed:boolean;configured:boolean;months:{label:string,page:number}[];version:string}){
  const [index,setIndex]=useState(0),[password,setPassword]=useState(""),[error,setError]=useState(""),[working,setWorking]=useState(false);
  const list=useRef<HTMLDivElement>(null),items=useRef<(HTMLElement|null)[]>([]),current=useRef(0),scrollFrame=useRef(0);
  function go(next:number){const clamped=Math.min(months.length-1,Math.max(0,next));if(clamped<0)return;current.current=clamped;setIndex(clamped);const element=items.current[clamped];if(list.current&&element)list.current.scrollTo({top:clamped*list.current.clientHeight,behavior:"smooth"});}
  useEffect(()=>{
    const el=list.current;if(!el)return;
    let lastWheel=0,lastMove=0;
    const wheel=(event:WheelEvent)=>{
      if(event.ctrlKey||Math.abs(event.deltaY)<1)return;
      event.preventDefault();
      const now=Date.now(),newGesture=now-lastWheel>180;lastWheel=now;
      if(!newGesture||now-lastMove<440)return;
      lastMove=now;go(current.current+(event.deltaY>0?1:-1));
    };
    const scroll=()=>{
      cancelAnimationFrame(scrollFrame.current);scrollFrame.current=requestAnimationFrame(()=>{
        if(!el.clientHeight)return;
        const found=Math.max(0,Math.min(months.length-1,Math.round(el.scrollTop/el.clientHeight)));
        setIndex(found);
        // Record the visible month after the scroll settles (including touch).
        if(Math.abs(el.scrollTop-found*el.clientHeight)<5)current.current=found;
      });
    };
    el.addEventListener("wheel",wheel,{passive:false});el.addEventListener("scroll",scroll,{passive:true});
    return()=>{el.removeEventListener("wheel",wheel);el.removeEventListener("scroll",scroll);cancelAnimationFrame(scrollFrame.current)};
  },[months.length]);
  async function unlock(e:React.FormEvent){
    e.preventDefault();setWorking(true);setError("");
    try{const r=await fetch("/api/calendar/access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});const data=await r.json();if(!r.ok)throw new Error(data.error);window.location.reload();}
    catch(e){setError((e as Error).message||"Try again.");setWorking(false);}
  }
  if(!allowed)return <main className="ops-unlock-shell"><div className="ops-unlock-brand">STADIUM <strong>OPS</strong></div><a className="back-button ops-unlock-back" href="/"><ArrowLeft size={18}/> BACK TO DASHBOARD</a><section className="ops-unlock-card"><div className="ops-tool-icon"><LockKeyhole size={26}/></div><h1>Event Calendar</h1><p>{configured?"Internal calendar for stadium staff. Enter the calendar password to continue on this device.":"The internal calendar is being prepared for staff access."}</p>{configured&&<form onSubmit={unlock}><label htmlFor="calendar-password">Calendar password</label><input id="calendar-password" type="password" required value={password} onChange={e=>setPassword(e.target.value)}/>{error&&<div className="ops-unlock-error" role="alert">{error}</div>}<button className="ops-launch" disabled={working}>{working?"Unlocking…":"Open calendar"}</button></form>}</section></main>;
  return <main className="event-calendar-shell">
    <header className="calendar-top"><a className="back-button" href="/"><ArrowLeft size={18}/> DASHBOARD</a><h1><CalendarDays size={23}/> EVENT CALENDAR</h1>{months.length>0&&<a className="calendar-pdf" href="/api/calendar/pdf" target="_blank" rel="noreferrer"><FileText size={17}/> PDF</a>}</header>
    {months.length?<><div className="calendar-controls"><button onClick={()=>go(current.current-1)} disabled={index===0} aria-label="Previous month"><ChevronLeft size={23}/></button><div><h2>{months[index]?.label}</h2><span>{index+1} of {months.length}</span></div><button onClick={()=>go(current.current+1)} disabled={index===months.length-1} aria-label="Next month"><ChevronRight size={23}/></button></div>
      <div className="calendar-pages" ref={list} tabIndex={0} aria-label="Scroll to move month by month" onKeyDown={e=>{if(["ArrowDown","PageDown","ArrowRight"].includes(e.key)){e.preventDefault();go(current.current+1)}if(["ArrowUp","PageUp","ArrowLeft"].includes(e.key)){e.preventDefault();go(current.current-1)}}}>
        {months.map((m,i)=><section ref={node=>{items.current[i]=node}} className="calendar-page" key={m.page} aria-label={m.label}><a href={"/api/calendar/pdf#page="+m.page} target="_blank" rel="noreferrer" className="calendar-page-image" aria-label={"Open "+m.label+" at full size"}><img src={"/api/calendar/image/"+m.page+"?v="+version} alt={m.label+" event calendar"} loading={i===0?"eager":"lazy"} draggable={false}/><span className="calendar-zoom"><Maximize2 size={15}/> Full size</span></a></section>)}
      </div>
    </>:<div className="one-sheet-placeholder">No calendar published yet.</div>}
  </main>;
}
