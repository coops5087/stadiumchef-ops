"use client";

import { useEffect, useRef, useState } from "react";
import OpsLinks from "./ops-links";
import CollapsibleToolGroup from "./collapsible-tool-group";
import OneSheetButton from "./one-sheet-button";
import { COST_MENU_ENABLED } from "./feature-flags";
import {
  Home, Sandwich, Wine, CookingPot, Utensils, ChefHat, Calculator,
  CalendarDays, ShieldCheck, Bell, ChevronRight, UtensilsCrossed, BookOpen, Warehouse, PackagePlus, LockKeyhole, Wrench, GraduationCap,
  UploadCloud, FileSpreadsheet, FileText, Download, ArrowLeft, CheckCircle2, AlertCircle, Video, PlayCircle, ExternalLink, ClipboardCheck, UsersRound,
} from "lucide-react";

const departments = [
  { name: "CONCESSIONS", description: "Production, pars, stands, ordering, tags, and game-day execution tools.", icon: Sandwich, status: "OPEN", active: true },
  { name: "CLUBS", description: "Club production tools, breakout sheets, and service support.", icon: Wine, status: "OPEN", active: true },
  { name: "SUITES", description: "Hot-box tracking, menu readiness, and team notifications.", icon: CookingPot, status: "OPEN", active: true },
  { name: "CATERING", description: "Banquet production, BEO support, prep organization, and event execution.", icon: Utensils, status: "OPEN", active: true },
];

const sharedTools = [
  { name: "CULINARY DOCUMENTS", description: "Access and save culinary forms and cart tags.", icon: FileText },
  COST_MENU_ENABLED
    ? { name: "COST A MENU ITEM", description: "Quick menu and per-guest costing tools.", icon: Calculator }
    : { name: "RECIPE LIBRARY", description: "Access culinary recipes and reference guides.", icon: BookOpen },
  { name: "EVENT CALENDAR", description: "View upcoming stadium events and key culinary dates.", icon: CalendarDays },
  { name: "WAREHOUSE", description: "Backup product requests and fulfillment tracking.", icon: Warehouse },
  { name: "MAINTENANCE REQUEST", description: "Report equipment issues and track repairs.", icon: Wrench },
  { name: "CULINARY TRAINING", description: "Training resources and culinary standards.", icon: GraduationCap },
];

const navigation = [
  ["Dashboard", Home], ["Concessions", Sandwich], ["Clubs", Wine],
  ["Suites", CookingPot], ["Catering", Utensils],
] as const;

const sharedNavigation = [
  ["Culinary Documents", FileText], COST_MENU_ENABLED ? (["Cost a Menu Item", Calculator] as const) : (["Recipe Library", BookOpen] as const),
  ["Event Calendar", CalendarDays], ["Warehouse", Warehouse], ["Maintenance Request", Wrench], ["Culinary Training", GraduationCap], ["Food Safety", ShieldCheck],
] as const;

type Screen = "dashboard" | "concessions" | "concession-videos" | "warehouse" | "clubs" | "suites" | "catering" | "food-safety";
type IconType = typeof Home;

function SidebarItem({ label, Icon, active = false, comingSoon = false, onClick }: { label: string; Icon: IconType; active?: boolean; comingSoon?: boolean; onClick?: () => void }) {
  return <button className={`sidebar-item ${active ? "sidebar-active" : ""}`} data-ops-tap-nav={onClick ? "" : undefined} disabled={comingSoon} onClick={onClick}><Icon size={21} strokeWidth={1.7} /><span>{label}{comingSoon&&<small className="sidebar-coming-soon">Coming soon</small>}</span></button>;
}

function Sidebar({ screen, setScreen }: { screen: Screen; setScreen: (screen: Screen) => void }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-stadium">STAD<span className="knife-letter">I</span>UM</div>
        <div className="brand-ops">OPS</div>
      </div>
      <nav className="sidebar-nav">
        {navigation.map(([label, Icon]) => <SidebarItem key={label} label={label} Icon={Icon} active={(label === "Dashboard" && screen === "dashboard") || (label === "Concessions" && (screen === "concessions" || screen === "concession-videos")) || (label === "Clubs" && screen === "clubs") || (label === "Suites" && screen === "suites") || (label === "Catering" && screen === "catering")} onClick={label === "Dashboard" ? () => setScreen("dashboard") : label === "Concessions" ? () => setScreen("concessions") : label === "Clubs" ? () => setScreen("clubs") : label === "Suites" ? () => setScreen("suites") : label === "Catering" ? () => setScreen("catering") : undefined} />)}
      </nav>
      <div className="sidebar-heading">SHARED TOOLS</div>
      <nav className="sidebar-nav">{sharedNavigation.map(([label, Icon]) => <SidebarItem key={label} label={label} Icon={Icon} active={(label === "Food Safety" && screen === "food-safety") || (label === "Warehouse" && screen === "warehouse")} comingSoon={label === "Recipe Library" || label === "Culinary Training"} onClick={label === "Maintenance Request" ? () => window.location.assign("/maintenance") : label === "Warehouse" ? () => setScreen("warehouse") : label === "Food Safety" ? () => setScreen("food-safety") : label === "Event Calendar" ? () => window.location.assign("/event-calendar") : label === "Culinary Documents" ? () => window.location.assign("/culinary-documents") : label === "Cost a Menu Item" ? () => window.location.assign("/cost-a-menu") : undefined} />)}</nav>
      <div className="sidebar-footer"><div className="footer-icon"><UtensilsCrossed size={30} strokeWidth={1.4} /></div><div>BUILT FOR OPERATIONS.</div><strong>DRIVEN BY PASSION.</strong></div>
    </aside>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div className="section-title"><span className="chevrons">»</span><span>{children}</span><div className="section-line" /></div>;
}

function Dashboard({ openConcessions, openClubs, openSuites, openCatering, openFoodSafety, openWarehouse }: { openConcessions: () => void; openClubs: () => void; openSuites: () => void; openCatering: () => void; openFoodSafety: () => void; openWarehouse: () => void }) {
  return (
    <section className="main-content">
      <header className="hero">
        <div className="hero-copy"><div className="welcome">WELCOME BACK,</div><h1>MERCEDES-BENZ STADIUM<br />CULINARY DEPARTMENT</h1><OneSheetButton /></div>
        <div className="hero-design" />
        <div className="user-area"><div className="notification"><Bell size={24} /><span>3</span></div><a className="sc-entry" href="/admin" aria-label="StadiumChef private admin"><span className="avatar">SC</span><span className="user-name">StadiumChef</span><span className="user-arrow">⌄</span></a></div>
      </header>
      <SectionTitle>DEPARTMENTS</SectionTitle>
      <div className="department-grid">
        {departments.map((item) => { const Icon = item.icon; return <article className="tool-card department-card" key={item.name}><Icon className="department-icon" size={67} strokeWidth={1.35} /><h2>{item.name}</h2><p>{item.description}</p>{item.active ? <button className="open-button" onClick={item.name === "SUITES" ? openSuites : item.name === "CONCESSIONS" ? openConcessions : item.name === "CATERING" ? openCatering : openClubs}>OPEN <ChevronRight size={21} /></button> : <div className="coming-soon">{item.status} <ChevronRight size={17} /></div>}</article>; })}
      </div>
      <SectionTitle>SHARED TOOLS</SectionTitle>
      <div className="shared-grid">{sharedTools.map((item) => { const Icon = item.icon; return <article className="tool-card shared-card" key={item.name}><Icon className="shared-icon" size={49} strokeWidth={1.35} /><h3>{item.name}</h3><p>{item.description}</p>{item.name === "WAREHOUSE" ? <button className="open-button" onClick={openWarehouse}>OPEN <ChevronRight size={20}/></button> : item.name === "MAINTENANCE REQUEST" ? <a className="open-button" href="/maintenance">OPEN <ChevronRight size={20}/></a> : (item.name === "EVENT CALENDAR" || item.name === "CULINARY DOCUMENTS" || item.name === "COST A MENU ITEM") ? <a className="open-button" href={item.name === "EVENT CALENDAR" ? "/event-calendar" : item.name === "COST A MENU ITEM" ? "/cost-a-menu" : "/culinary-documents"}>OPEN <ChevronRight size={20}/></a> : <div className="coming-soon">COMING SOON <ChevronRight size={16} /></div>}</article>; })}</div>
      <section className="food-safety-banner"><div className="shield-wrap"><ShieldCheck size={48} strokeWidth={1.4} /></div><div className="food-safety-copy"><h2>FOOD SAFETY</h2><p>Temperature log capture, location archives, and manager review.</p></div><button className="ops-food-open" onClick={openFoodSafety}>OPEN <ChevronRight size={20}/></button></section>
    </section>
  );
}

// Add more stand-specific videos here without changing the navigation.
const concessionVideos = [
  { name: "FreshMex", url: "https://youtu.be/Q3hjv_-sHbg?si=7f-kIpKV2UUzOpJ5" },
  { name: "West Nest", url: "https://youtu.be/k0zp83OocCw?si=toc8950C0du2K4qp" },
  { name: "Chili Reheat Video", url: "/concessions/chili-reheat" },
];

function WarehouseLinks() {
  return <>
        <a className="ops-access-tile" href="/concessions/warehouse/backup-product-request"><div className="ops-tile-title"><div style={{display:"flex",alignItems:"center",gap:12,minWidth:0}}><PackagePlus size={25} strokeWidth={1.8} style={{color:"var(--group-accent)",flexShrink:0}} aria-hidden="true"/><h3>Backup Product Request</h3></div><ChevronRight size={23} aria-hidden="true"/></div></a>
        <a className="ops-access-tile" href="/concessions/warehouse/backup-product-request/fulfillment"><div className="ops-tile-title"><div style={{display:"flex",alignItems:"center",gap:12,minWidth:0}}><LockKeyhole size={25} strokeWidth={1.8} style={{color:"var(--group-accent)",flexShrink:0}} aria-hidden="true"/><h3>Backup Product Fulfillment</h3></div><ChevronRight size={23} aria-hidden="true"/></div></a>
  </>;
}

function WarehouseDirectory({goBack}:{goBack:()=>void}) {
  return <section className="main-content ops-directory">
    <header className="department-page-title"><h1>WAREHOUSE</h1></header>
    <button className="back-button persistent-back" onClick={goBack}><ArrowLeft size={18} aria-hidden="true"/> BACK TO DASHBOARD</button>
    <div className="ops-tool-group ops-group-hot-box"><div className="ops-access-list"><WarehouseLinks/></div></div>
  </section>;
}

function ConcessionsDirectory({ videos, goBack }: { videos: boolean; goBack: () => void }) {
  return (
    <section className="main-content ops-directory">
      <header className="department-page-title"><h1>CONCESSIONS</h1></header>
      <button className="back-button persistent-back" onClick={goBack}><ArrowLeft size={18} aria-hidden="true" /> {videos ? "Back" : "BACK TO DASHBOARD"}</button>
      <CollapsibleToolGroup key={videos?"video-return":"concessions"} name="Concession Stand Operational Videos" accent="game-day" Icon={Video} initiallyOpen={videos}>
        {concessionVideos.map(video => (
          <a key={video.name} className="ops-access-tile" href={video.url} target="_blank" rel="noopener noreferrer" aria-label={video.name + " — open video in a new tab"}>
            <div className="ops-tile-title">
              <div style={{display:"flex",alignItems:"center",gap:12,minWidth:0}}>
                <PlayCircle size={27} strokeWidth={1.75} aria-hidden="true" style={{color:"var(--group-accent)",flexShrink:0}} />
                <h3>{video.name}</h3>
              </div>
              <ExternalLink size={21} aria-hidden="true" />
            </div>
          </a>
        ))}
      </CollapsibleToolGroup>
      <CollapsibleToolGroup name="Staffing Grids" accent="game-day" Icon={UsersRound}>
        <a className="ops-access-tile" href="/concessions/staffing-grids"><div className="ops-tile-title"><h3>Open Staffing Grids Library</h3><ChevronRight size={23} aria-hidden="true"/></div></a>
      </CollapsibleToolGroup>
      <CollapsibleToolGroup name="Concessions Portion Audit" accent="food-safety" Icon={ClipboardCheck}>
        <a className="ops-access-tile" href="https://petersottile-portion-control-audit.share.connect.posit.cloud/" target="_blank" rel="noopener noreferrer" aria-label="Concessions Portion Audit — open audit in a new tab">
          <div className="ops-tile-title"><h3>Open Portion Audit</h3><ExternalLink size={21} aria-hidden="true" /></div>
        </a>
      </CollapsibleToolGroup>
    </section>
  );
}

function ClubsBuilder({ goBack }: { goBack: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "processing" | "ready" | "error">("idle");
  const [message, setMessage] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadName, setDownloadName] = useState("");

  function selectFile(selected?: File) {
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith(".xlsx")) { setStatus("error"); setMessage("Please select an Excel .xlsx workbook."); return; }
    setFile(selected); setStatus("idle"); setMessage("");
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    setDownloadUrl("");
  }

  async function buildWorkbook() {
    if (!file) return;
    setStatus("processing"); setMessage("");
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    try {
      const formData = new FormData(); formData.append("file", file);
      const response = await fetch("/api/clubs-breakouts", { method: "POST", body: formData });
      if (!response.ok) { const data = await response.json().catch(() => ({ error: "The workbook could not be processed." })); throw new Error(data.error || "The workbook could not be processed."); }
      const blob = await response.blob(); const url = URL.createObjectURL(blob);
      const match = (response.headers.get("content-disposition") || "").match(/filename="([^"]+)"/);
      setDownloadName(match?.[1] || `${file.name.replace(/\.xlsx$/i, "")} - CLUB BREAKOUTS.xlsx`);
      setDownloadUrl(url); setStatus("ready");
      const count = response.headers.get("x-club-count");
      setMessage(count ? `${count} club breakout tabs created.` : "Your breakout workbook is ready.");
    } catch (error) { setStatus("error"); setMessage(error instanceof Error ? error.message : "The workbook could not be processed."); }
  }

  return (
    <section className="main-content clubs-page">
      <header className="department-page-title"><h1>CLUBS</h1></header>
      <button className="back-button persistent-back" onClick={goBack}><ArrowLeft size={18} /> BACK TO DASHBOARD</button>
      <CollapsibleToolGroup name="Clubs Production Tools" Icon={Wine} bodyClassName="ops-disclosure-tool-body">
      <div className="clubs-hero"><div className="clubs-kicker">CLUBS DEPARTMENT</div><Wine size={54} strokeWidth={1.35} /><h2>PRODUCTION SHEET BUILDER</h2><p>Upload the completed Clubs master production sheet and create individual breakout tabs for every club space.</p></div>
      <div className="process-steps"><div><strong>1</strong><span>UPLOAD</span><small>Select the master workbook</small></div><div><strong>2</strong><span>BUILD</span><small>Create club-specific tabs</small></div><div><strong>3</strong><span>DOWNLOAD</span><small>Use the finished workbook</small></div></div>
      <div className="builder-panel">
        <div className={`upload-zone ${file ? "has-file" : ""}`} onClick={() => inputRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); selectFile(event.dataTransfer.files[0]); }} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") inputRef.current?.click(); }}>
          <input ref={inputRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(event) => selectFile(event.target.files?.[0])} />
          {file ? <FileSpreadsheet size={48} /> : <UploadCloud size={48} />}<h2>{file ? file.name : "UPLOAD CLUBS MASTER SHEET"}</h2><p>{file ? "Click to choose a different workbook" : "Drag and drop the Excel file here, or click to browse"}</p>
        </div>
        <button className="build-button" disabled={!file || status === "processing"} onClick={buildWorkbook}>{status === "processing" ? <><span className="spinner" /> BUILDING CLUB BREAKOUTS...</> : <>CREATE CLUB BREAKOUT SHEETS <ChevronRight size={21} /></>}</button>
        {status === "ready" && <div className="result-panel success"><CheckCircle2 size={27} /><div><strong>CLUB BREAKOUT WORKBOOK IS READY</strong><span>{message}</span></div><a href={downloadUrl} download={downloadName}><Download size={19} /> DOWNLOAD COMPLETED WORKBOOK</a></div>}
        {status === "error" && <div className="result-panel error"><AlertCircle size={25} /><div><strong>WE COULDN&apos;T PROCESS THAT WORKBOOK</strong><span>{message}</span></div></div>}
      </div>
      </CollapsibleToolGroup>
    </section>
  );
}

function CateringDirectory({goBack}:{goBack:()=>void}) {
  return <section className="main-content ops-directory"><header className="department-page-title"><h1>CATERING</h1></header><button className="back-button persistent-back" onClick={goBack}><ArrowLeft size={18} aria-hidden="true"/> BACK TO DASHBOARD</button><div className="department-empty"><Utensils size={27} aria-hidden="true"/><p>No Catering applications have been added yet.</p></div></section>;
}

export default function HomePage() {
  const [screen,setScreenState]=useState<Screen>("dashboard");
  function setScreen(next:Screen){setScreenState(next);window.scrollTo({top:0,behavior:"instant"});}
  useEffect(()=>{
    const url=new URL(window.location.href);
    const section=url.searchParams.get("section");
    if(section==="suites"||section==="food-safety"||section==="clubs"||section==="concessions"||section==="concession-videos"||section==="catering"||section==="warehouse") {
      setScreen(section);
      url.searchParams.delete("section");
    }
    if(url.hash.startsWith("#access="))url.hash="";
    url.searchParams.delete("access");
    url.searchParams.delete("activate");
    if(url.href!==window.location.href)window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
  },[]);
  const department=screen==="concession-videos"?"concessions":screen==="dashboard"||screen==="food-safety"?undefined:screen;
  return <main className="app-shell" data-department={department}><Sidebar screen={screen} setScreen={setScreen}/><div className="hub-main">{screen==="dashboard"?<Dashboard openConcessions={()=>setScreen("concessions")} openClubs={()=>setScreen("clubs")} openSuites={()=>setScreen("suites")} openCatering={()=>setScreen("catering")} openFoodSafety={()=>setScreen("food-safety")} openWarehouse={()=>setScreen("warehouse")}/>:screen==="concessions"||screen==="concession-videos"?<ConcessionsDirectory videos={screen==="concession-videos"} goBack={()=>setScreen(screen==="concession-videos"?"concessions":"dashboard")}/>:screen==="warehouse"?<WarehouseDirectory goBack={()=>setScreen("dashboard")}/>:screen==="clubs"?<ClubsBuilder goBack={()=>setScreen("dashboard")}/>:screen==="catering"?<CateringDirectory goBack={()=>setScreen("dashboard")}/>:<OpsLinks key={screen} section={screen} goBack={()=>setScreen("dashboard")}/>}</div></main>;
}


