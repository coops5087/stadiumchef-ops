"use client";
import {useEffect,useRef,useState} from "react";
import {ArrowLeft,ChevronLeft,ChevronRight,FileText,Maximize2} from "lucide-react";
import {gridAsset,gridDateLabel,gridLibraryPath,type StaffingGrid} from "../../../staffing-grid-types";
export default function StaffingGridViewer({grid}:{grid:StaffingGrid}){
 const [index,setIndex]=useState(0),list=useRef<HTMLDivElement>(null),current=useRef(0),frame=useRef(0);
 const count=grid.pageCount,full=gridLibraryPath+"/"+grid.id+"/document";
 function go(next:number){
  const el=list.current;if(!el)return;
  const found=Math.max(0,Math.min(count-1,next));current.current=found;setIndex(found);
  el.scrollTo({top:found*el.clientHeight,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
 }
 useEffect(()=>{
  const el=list.current;if(!el)return;
  let lastWheel=0,lastMove=0;
  const wheel=(e:WheelEvent)=>{
   if(e.ctrlKey||Math.abs(e.deltaY)<1)return;
   e.preventDefault();const now=Date.now(),newGesture=now-lastWheel>180;lastWheel=now;
   if(!newGesture||now-lastMove<440)return;
   lastMove=now;go(current.current+(e.deltaY>0?1:-1));
  };
  const scroll=()=>{cancelAnimationFrame(frame.current);frame.current=requestAnimationFrame(()=>{
   if(!el.clientHeight)return;
   const found=Math.max(0,Math.min(count-1,Math.round(el.scrollTop/el.clientHeight)));
   setIndex(found);
   if(Math.abs(el.scrollTop-found*el.clientHeight)<5)current.current=found;
  });};
  el.addEventListener("wheel",wheel,{passive:false});el.addEventListener("scroll",scroll,{passive:true});
  return()=>{el.removeEventListener("wheel",wheel);el.removeEventListener("scroll",scroll);cancelAnimationFrame(frame.current);};
 },[count]);
 return <main className="event-calendar-shell staffing-viewer">
  <header className="calendar-top staffing-viewer-top"><a className="back-button persistent-back" href={gridLibraryPath}><ArrowLeft size={18}/> LIBRARY</a><h1><FileText size={22}/> STAFFING GRID</h1><a className="calendar-pdf" href={full+"?page="+(index+1)}><FileText size={17}/> PDF</a></header>
  <div className="staffing-viewer-title"><span>{gridDateLabel(grid.eventDate)}</span><h2>{grid.eventName}</h2><p>{grid.title}</p></div>
  <div className="calendar-controls staffing-page-controls"><button onClick={()=>go(current.current-1)} disabled={index===0} aria-label="Previous page"><ChevronLeft size={23}/></button><div><h2>Page {index+1}</h2><span>{index+1} of {count}</span></div><button onClick={()=>go(current.current+1)} disabled={index===count-1} aria-label="Next page"><ChevronRight size={23}/></button></div>
  <div className="calendar-pages staffing-viewer-pages" ref={list} tabIndex={0} aria-label="Scroll to move page by page" onKeyDown={e=>{if(["ArrowDown","PageDown","ArrowRight"].includes(e.key)){e.preventDefault();go(current.current+1)}if(["ArrowUp","PageUp","ArrowLeft"].includes(e.key)){e.preventDefault();go(current.current-1)}}}>
   {Array.from({length:count},(_,i)=><section className="calendar-page" key={i} aria-label={"Page "+(i+1)}><a className="calendar-page-image" href={full+"?page="+(i+1)} aria-label={"Open page "+(i+1)+" at full size"}><img src={gridAsset(grid.id,"page-"+(i+1))} alt={grid.title+" page "+(i+1)} loading={i===0?"eager":"lazy"} draggable={false}/><span className="calendar-zoom"><Maximize2 size={15}/> Full size</span></a></section>)}
  </div>
 </main>;
}
