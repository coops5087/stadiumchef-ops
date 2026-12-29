"use client";
import {useEffect,useState} from "react";
import {ArrowRight,Download,Ellipsis,PlusSquare,Share,Smartphone} from "lucide-react";
import styles from "./install.module.css";

type InstallPrompt=Event & {prompt:()=>Promise<void>;userChoice:Promise<{outcome:"accepted"|"dismissed"}>};

export default function InstallStadiumOps(){
  const [prompt,setPrompt]=useState<InstallPrompt|null>(null);
  const [device,setDevice]=useState<"ios"|"android">("ios");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  useEffect(()=>{
    const nav=navigator as Navigator & {standalone?:boolean};
    // If Safari saves this exact URL instead of the manifest start URL, launch
    // the existing dashboard from the saved app rather than the install guide.
    if(nav.standalone===true||matchMedia("(display-mode: standalone)").matches){
      window.location.replace("/");return;
    }
    const apple=/iPhone|iPad|iPod/i.test(nav.userAgent)||(/Mac/i.test(nav.platform)&&nav.maxTouchPoints>1);
    setDevice(!apple&&/Android/i.test(nav.userAgent)?"android":"ios");
    const capture=(event:Event)=>{event.preventDefault();setPrompt(event as InstallPrompt);};
    const installed=()=>{setPrompt(null);setNotice("StadiumOps is ready to open from your home screen.");};
    window.addEventListener("beforeinstallprompt",capture);
    window.addEventListener("appinstalled",installed);
    return()=>{window.removeEventListener("beforeinstallprompt",capture);window.removeEventListener("appinstalled",installed);};
  },[]);
  async function install(){
    if(!prompt||busy)return;
    setBusy(true);setNotice("");
    try{
      await prompt.prompt();
      const {outcome}=await prompt.userChoice;
      if(outcome==="accepted")setNotice("StadiumOps is ready to open from your home screen.");
    }catch{setNotice("Use your browser's install option below.");}
    finally{setPrompt(null);setBusy(false);}
  }
  const iphone=<section className={styles.guide} id="device-instructions" aria-label="iPhone and iPad installation instructions">
    <ol>
      <li><span>Open this page in <strong>Safari</strong>.</span></li>
      <li><span>Tap <strong>Share</strong> <Share size={18} aria-hidden="true"/><small className={styles.stepNote}>(or the page menu, then Share).</small></span></li>
      <li><span>Choose <strong>Add to Home Screen</strong> <PlusSquare size={18} aria-hidden="true"/>.</span></li>
      <li><span>Turn on <strong>Open as Web App</strong>, then tap <strong>Add</strong>.</span></li>
    </ol>
  </section>;
  const android=<section className={styles.guide} id="device-instructions" aria-label="Android installation instructions">
    <ol>
      <li><span>Open this page in <strong>Chrome</strong>.</span></li>
      <li><span>Tap the browser menu <Ellipsis size={18} aria-hidden="true"/>.</span></li>
      <li><span>Choose <strong>Install</strong> or <strong>Add to Home screen</strong> and confirm.</span></li>
    </ol>
  </section>;
  return <main className={styles.shell}>
    <section className={styles.hero}>
      <div className={styles.brand}>
        <img className={styles.appIcon} src="/pwa-icon/192" alt="" width="62" height="62"/>
        <h1>StadiumOps</h1>
      </div>
      <div className={styles.venue}>
        <div className={styles.venueLogo}><img src="/mercedes-benz-stadium-logo.png" alt="Mercedes-Benz Stadium logo" width="250" height="124"/></div>
        <p className={styles.venueText}>Built for <strong>Mercedes-Benz Stadium<span>Food &amp; Beverage Operations</span></strong></p>
      </div>
      {prompt&&<button className={styles.installButton} disabled={busy} onClick={install}><Download size={21}/>{busy?"Installing…":"Install StadiumOps"}</button>}
      {notice&&<p role="status" className={styles.notice}>{notice}</p>}
      <a href="/" className={styles.openButton}>Open StadiumOps <ArrowRight size={19}/></a>
    </section>
    <section className={styles.guides} aria-labelledby="install-guide-title">
      <h2 id="install-guide-title" className={styles.installHeading}>ADD TO YOUR HOME SCREEN</h2>
      <div className={styles.deviceTabs} role="group" aria-label="Choose your device">
        <button type="button" className={styles.deviceTab} aria-pressed={device==="ios"} aria-controls="device-instructions" onClick={()=>setDevice("ios")}><Smartphone size={19} aria-hidden="true"/> iPhone &amp; iPad</button>
        <button type="button" className={styles.deviceTab} aria-pressed={device==="android"} aria-controls="device-instructions" onClick={()=>setDevice("android")}><Smartphone size={19} aria-hidden="true"/> Android</button>
      </div>
      {device==="android"?android:iphone}
    </section>
    <p className={styles.footer}>After installing, open StadiumOps from your home screen and enable any alerts you need.</p>
  </main>;
}
