"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {ArrowLeft,BarChart3,CalendarDays,Download,LockKeyhole,MousePointerClick,RefreshCw,Smartphone,UsersRound,Activity,ShieldCheck,Mail} from "lucide-react";
import {FEATURES,TASKS,dayKey,offsetDay,validDay,type AnalyticsReport} from "../../analytics-types";
import styles from "./dashboard.module.css";

const fmt=(number:number)=>number.toLocaleString("en-US");
const dayLabel=(day:string)=>new Date(day+"T12:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const rangeOptions=[["7","Last 7 Days"],["30","Last 30 Days"],["month","This Month"],["all","Lifetime"],["custom","Custom Dates"]] as const;
type Range=typeof rangeOptions[number][0];
function csv(report:AnalyticsReport){
  const lines:(string|number)[][]=[
    ["StadiumOps Usage Analytics"],["From",report.firstTracked&&report.from==="2000-01-01"?report.firstTracked:report.from],["To",report.to],
    ["Anonymous Installations",report.unique],["Home Screen Installations Used",report.home],["Browser-Only Installations",report.browserOnly],["New Installations Observed",report.newUsers],["Returning Installations",report.returning],
    ["App Sessions",report.opens],["Feature Opens and Clicks",report.clicks],["Observed Workflow Confirmations",report.taskTotal],[],
    ["Date","Active Installations","Home Screen Installations","Sessions","Feature Opens and Clicks","Workflow Confirmations"],
    ...report.days.map(d=>[d.day,d.users,d.home,d.opens,d.clicks,d.tasks]),[],
    ["Feature","Clicks"],...report.features.map(f=>[FEATURES[f.id][0],f.count]),[],
    ["Department","Clicks"],...report.departments.map(d=>[d.name,d.count]),[],
    ["Observed Workflow","Count"],...report.tasks.map(t=>[TASKS[t.id],t.count]),
  ];
  return lines.map(row=>row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(",")).join("\r\n");
}
function fileDownload(report:AnalyticsReport){
  const url=URL.createObjectURL(new Blob(["\uFEFF"+csv(report)],{type:"text/csv;charset=utf-8;"}));
  const element=document.createElement("a");element.href=url;element.download="StadiumOps-Analytics-"+report.to+".csv";document.body.appendChild(element);element.click();element.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function Bars({rows,empty}:{rows:{name:string;count:number}[];empty:string}){
  const max=Math.max(1,...rows.map(x=>x.count));
  return rows.length?<div className={styles.bars}>{rows.map(r=><div className={styles.barRow} key={r.name}><div><span>{r.name}</span><strong>{fmt(r.count)}</strong></div><div className={styles.barTrack}><span style={{width:r.count/max*100+"%"}}/></div></div>)}</div>:<p className={styles.empty}>{empty}</p>;
}
function ActivityChart({report}:{report:AnalyticsReport}){
  const start=report.from==="2000-01-01"?report.firstTracked||report.to:report.from;
  const span=Math.round((Date.parse(report.to+"T12:00:00Z")-Date.parse(start+"T12:00:00Z"))/86400000)+1;
  if(!report.days.length)return <p className={styles.empty}>No activity recorded for this date range.</p>;
  // For long ranges group by month and display active installation-days.
  const monthly=span>62;
  const values=new Map<string,number>();
  for(const day of report.days){const key=monthly?day.day.slice(0,7):day.day;values.set(key,(values.get(key)||0)+day.users);}
  const series=monthly?[...values.entries()].sort((a,b)=>a[0].localeCompare(b[0])):Array.from({length:Math.max(1,span)},(_,i)=>{const day=offsetDay(start,i);return [day,values.get(day)||0] as [string,number];});
  const max=Math.max(1,...series.map(x=>x[1]));
  const width=Math.max(1,series.length);
  return <><div className={styles.chartTop}><span>{monthly?"Active installation-days per month":"Active installations per day"}</span><span>Peak: {fmt(max)}</span></div><div className={styles.chart} role="img" aria-label={"Activity, peak "+max} style={{gridTemplateColumns:"repeat("+width+", minmax(0,1fr))"}}>{series.map(([day,value])=><div className={styles.chartColumn} key={day} title={day+": "+fmt(value)}><span style={{height:Math.max(value?4:0,value/max*100)+"%"}}/></div>)}</div><div className={styles.chartLabels}><span>{series[0][0]}</span><span>{series[series.length-1][0]}</span></div></>;
}
export default function AnalyticsDashboard(){
  const [range,setRange]=useState<Range>("30"),[from,setFrom]=useState(()=>offsetDay(dayKey(),-29)),[to,setTo]=useState(dayKey),[report,setReport]=useState<AnalyticsReport|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
  const controller=useRef<AbortController|null>(null);
  const refresh=useCallback(async()=>{
    if(range==="custom"&&(!validDay(from)||!validDay(to)||from>to||to>dayKey())){setError("Choose valid dates up to today.");setReport(null);setLoading(false);return;}
    controller.current?.abort();const c=new AbortController();controller.current=c;setLoading(true);setError("");
    try{
      const params=new URLSearchParams({range,...(range==="custom"?{from,to}:{})});
      const r=await fetch("/api/analytics?"+params,{cache:"no-store",signal:c.signal});
      if(r.status===401){window.location.replace("/admin");return;}
      const data=await r.json();if(!r.ok)throw Error(data.error||"Unable to load analytics.");
      if(!c.signal.aborted)setReport(data);
    }catch(e){if(!c.signal.aborted){setReport(null);setError(e instanceof Error?e.message:"Unable to load analytics.");}}
    finally{if(!c.signal.aborted)setLoading(false);}
  },[range,from,to]);
  useEffect(()=>{void refresh();return()=>controller.current?.abort();},[refresh]);
  const rangeLabel=report?((report.from==="2000-01-01"?(report.firstTracked?dayLabel(report.firstTracked):"Since Tracking Started"):dayLabel(report.from))+" – "+dayLabel(report.to)):"";
  return <main className={styles.shell}>
    <div className="ops-unlock-brand">STADIUM <strong>OPS</strong></div>
    <a href="/admin" className="back-button persistent-back"><ArrowLeft size={18}/> BACK TO ADMIN</a>
    <header className={styles.header}><span className={styles.headerIcon}><BarChart3 size={29}/></span><div><h1>Usage Analytics</h1><p><LockKeyhole size={14}/> Owner Access Only</p></div></header>
    <section className={styles.filters}>
      <label><CalendarDays size={17}/> Date Range<select value={range} onChange={e=>setRange(e.target.value as Range)}>{rangeOptions.map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>
      {range==="custom"&&<div className={styles.dateInputs}><label>From<input type="date" value={from} max={to} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} min={from} max={dayKey()} onChange={e=>setTo(e.target.value)}/></label></div>}
      <div className={styles.filterFooter}><span>{loading?"Loading…":rangeLabel}</span><button type="button" className={styles.secondary} onClick={refresh} disabled={loading}><RefreshCw size={16}/> Refresh</button></div>
    </section>
    {error&&<div className={styles.error} role="alert">{error}</div>}
    {loading?<p className={styles.empty} role="status">Loading analytics…</p>:report&&<>
      {!report.firstTracked&&<div className={styles.notice}><Activity size={20}/> Analytics is ready. Results will appear as staff open and use StadiumOps.</div>}
      <div className={styles.metrics}>
        <article className={styles.metric}><Smartphone size={22}/><strong>{fmt(report.home)}</strong><span>Home Screen Users</span><small>Active installations in range</small></article>
        <article className={styles.metric}><UsersRound size={22}/><strong>{fmt(report.unique)}</strong><span>Unique App Users</span><small>Anonymous installations</small></article>
        <article className={styles.metric}><Activity size={22}/><strong>{fmt(report.opens)}</strong><span>App Sessions</span><small>30-minute inactivity window</small></article>
        <article className={styles.metric}><MousePointerClick size={22}/><strong>{fmt(report.clicks)}</strong><span>Feature Opens &amp; Clicks</span><small>Tracked app interactions</small></article>
      </div>
      <section className={styles.panel}><h2>App Adoption</h2><div className={styles.adoption}><div><span>Home Screen Installs Observed</span><strong>{fmt(report.lifetimeHome)}</strong></div><div><span>Lifetime Installations Observed</span><strong>{fmt(report.lifetimeUnique)}</strong></div><div><span>New In Selected Range</span><strong>{fmt(report.newUsers)}</strong></div><div><span>Returning In Selected Range</span><strong>{fmt(report.returning)}</strong></div></div><p className={styles.note}>Counts reflect anonymous browser or app installations, not identified employees. Installed apps are observed when opened.</p></section>
      <section className={styles.panel}><h2>Usage Over Time</h2><ActivityChart report={report}/></section>
      <section className={styles.panel}><h2>Most Used Applications</h2><Bars rows={report.features.map(({id,count})=>({name:FEATURES[id][0],count}))} empty="No feature clicks recorded in this range."/></section>
      <section className={styles.panel}><h2>Usage By Department</h2><Bars rows={report.departments} empty="No department activity recorded in this range."/></section>
      <section className={styles.panel}><h2>Operational Activity</h2><div className={styles.tasks}>{report.tasks.map(({id,count})=><div key={id}><span>{TASKS[id]}</span><strong>{fmt(count)}</strong></div>)}</div><p className={styles.note}>Observed confirmations from the built-in Warehouse and Maintenance tools. Use their underlying logs for official operational totals.</p></section>
      <section className={styles.panel}><h2><ShieldCheck size={20}/> Collection Limit</h2><div className={styles.limitRow}><strong>{fmt(report.monthEvents)}</strong><span>of {fmt(report.monthLimit)} tracked actions this month</span></div><div className={styles.limitTrack}><span style={{width:Math.min(100,report.monthEvents/report.monthLimit*100)+"%"}}/></div>{!!report.limitedShards&&<p className={styles.warning}>Part of the collection budget is near its cap. Some analytics may pause until next month.</p>}<p className={styles.note}>Analytics is batched, with bounded monthly collection. Operational tools continue independently. The limit is on analytics actions, not Vercel's total bill.</p></section>
      <div className={styles.actions}><button className={styles.primary} onClick={()=>fileDownload(report)}><Download size={19}/> Download CSV Report</button><a className={styles.secondary} href={"mailto:?subject="+encodeURIComponent("StadiumOps Analytics – "+rangeLabel)+"&body="+encodeURIComponent("StadiumOps Usage Analytics\n"+rangeLabel+"\n\nAnonymous installations: "+report.unique+"\nHome Screen installations: "+report.home+"\nApp sessions: "+report.opens+"\nFeature opens and clicks: "+report.clicks+"\n\nCounts represent observed installations, not individual employees.")}><Mail size={18}/> Email Summary</a></div>
      <p className={styles.note}>Tracking begins with this update. Historical usage prior to the rollout is not available; external apps are counted when launched from StadiumOps, not for activity inside those apps.</p>
    </>}
  </main>;
}
