"use client";
import { useState } from "react";
import { COST_MENU_ENABLED } from "../feature-flags";
import { ArrowLeft, ChevronRight, FileText, LockKeyhole, LogOut, Truck, Calculator, UsersRound, ChartNoAxesCombined, Sparkles } from "lucide-react";

export default function AdminHome({owner}:{owner:boolean}){
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function authenticate(action:"login"|"logout"){
    setError("");setBusy(true);
    try{
      const r=await fetch("/api/one-sheet/owner?action="+action,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(action==="login"?{password}:{})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(j.error||"Please try again.");
      setPassword("");window.location.reload();
    }catch(e){setError(e instanceof Error?e.message:"Please try again.");setBusy(false);}
  }
  return <main className="one-admin-shell sc-admin-shell">
    <div className="ops-unlock-brand">STADIUM <strong>OPS</strong></div>
    <div className="one-admin-nav">
      <a href="/" className="back-button persistent-back"><ArrowLeft size={17}/> BACK TO DASHBOARD</a>
      {owner&&<button className="one-admin-logout sc-signout" disabled={busy} onClick={()=>authenticate("logout")}><LogOut size={16}/> Lock admin</button>}
    </div>
    {!owner?<section className="ops-unlock-card sc-login">
      <div className="sc-monogram">SC</div>
      <h1>StadiumChef Admin</h1>
      <p>Enter your personal password.</p>
      <form onSubmit={e=>{e.preventDefault();void authenticate("login")}}>
        <label htmlFor="sc-password">Password</label>
        <input id="sc-password" type="password" autoComplete="current-password" required maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/>
        {error&&<div className="ops-unlock-error" role="alert">{error}</div>}
        <button type="submit" className="ops-launch" disabled={busy||!password}>{busy?"Signing in…":"Sign in"}<LockKeyhole size={18}/></button>
      </form>
    </section>:<>
      <header className="sc-admin-heading">
        <div className="sc-monogram">SC</div>
        <div><h1>StadiumChef Admin</h1><span><LockKeyhole size={14}/> Private controls</span></div>
      </header>
      <nav className="sc-admin-actions" aria-label="Administration">
        <a href="/admin/analytics" className="sc-admin-action sc-doc-action">
          <span className="sc-action-icon"><ChartNoAxesCombined size={25}/></span><span><strong>Usage Analytics</strong><small>App adoption &amp; feature usage</small></span><ChevronRight size={22}/>
        </a>
        <a href="/admin/assistant" className="sc-admin-action sc-doc-action"><span className="sc-action-icon"><Sparkles size={25}/></span><span><strong>StadiumOps AI Pilot</strong><small>Usage &amp; approval</small></span><ChevronRight size={22}/></a>
        <a href="/one-sheet-admin" className="sc-admin-action sc-doc-action">
          <span className="sc-action-icon"><FileText size={25}/></span><span><strong>Culinary One-Sheeter</strong><small>Upload &amp; publish</small></span><ChevronRight size={22}/>
        </a>
        {COST_MENU_ENABLED&&<a href="/cost-a-menu/admin" className="sc-admin-action sc-doc-action">
          <span className="sc-action-icon"><Calculator size={25}/></span><span><strong>Vendor Price Upload</strong><small>Weekly vendor &amp; MOG price sheets</small></span><ChevronRight size={22}/>
        </a>}
        <a href="/concessions/staffing-grids" className="sc-admin-action sc-doc-action">
          <span className="sc-action-icon"><UsersRound size={25}/></span><span><strong>Staffing Grids</strong><small>Manage Concessions event library</small></span><ChevronRight size={22}/>
        </a>
        <a href="/admin/hot-box" className="sc-admin-action sc-tracker-action">
          <span className="sc-action-icon"><Truck size={25}/></span><span><strong>Hot Box Tracker</strong><small>Reset for a new event</small></span><ChevronRight size={22}/>
        </a>
      </nav>
      {error&&<p role="alert" className="ops-unlock-error">{error}</p>}
    </>}
  </main>;
}
