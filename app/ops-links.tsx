"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, BellRing, ClipboardCheck, CookingPot, ExternalLink, Link2, LockKeyhole, ShieldCheck, Truck } from "lucide-react";
import { links, validateLink, type LinkId, type LinkSpec } from "./ops-link-config";

const storagePrefix = "stadiumchef-ops:access-v1:";
type Saved = { url: string; mode: "device" | "session" | "current" };

function readLink(spec: LinkSpec): Saved | null {
  try {
    const stored = sessionStorage.getItem(storagePrefix + spec.id);
    const url = stored && validateLink(spec, stored);
    if (url) return { url, mode: "session" };
  } catch {}
  try {
    const stored = localStorage.getItem(storagePrefix + spec.id);
    const url = stored && validateLink(spec, stored);
    if (url) return { url, mode: "device" };
  } catch {}
  return null;
}

function forgetLink(id: LinkId) {
  try { sessionStorage.removeItem(storagePrefix + id); } catch {}
  try { localStorage.removeItem(storagePrefix + id); } catch {}
}

function AccessRow({ id }: { id: LinkId }) {
  const item = links[id];
  const [saved, setSaved] = useState<Saved | null>(null);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { setSaved(readLink(item)); }, [item]);

  function save(e: React.FormEvent) {
    e.preventDefault();
    const url = validateLink(item, value);
    if (!url) {
      setError("This link does not match the app and access role. Use your assigned link, not the site's home page.");
      return;
    }
    forgetLink(id);
    let mode: Saved["mode"] = remember ? "device" : "session";
    try {
      (remember ? localStorage : sessionStorage).setItem(storagePrefix + id, url);
    } catch { mode = "current"; }
    setSaved({ url, mode });
    setValue(""); setError(""); setEditing(false);
  }

  function startEdit() {
    setValue(""); setRemember(false); setError(""); setEditing(true);
  }

  return (
    <div className="ops-access-row">
      <div className="ops-access-main">
        <div className="ops-access-copy">
          <div className="ops-role">{item.role}</div>
          <h3>{item.title}</h3>
          <p>{item.description}</p>
          {saved && <div className="ops-connected"><span /> Link saved · {saved.mode === "device" ? "this device" : saved.mode === "session" ? "this session" : "this page"}</div>}
        </div>
        <div className="ops-access-actions">
          {saved
            ? <><a className="ops-launch" href={saved.url} target="_blank" rel="noopener noreferrer" aria-label={"Open " + item.title}>Open app <ExternalLink size={16}/></a><button className="ops-text-button" type="button" onClick={() => {forgetLink(id);setSaved(null);setEditing(false);setValue("");setError("");}}>Forget link</button></>
            : !editing && <button className="ops-launch" type="button" onClick={startEdit}><Link2 size={17}/> Connect link</button>}
        </div>
      </div>
      {editing && <form className="ops-link-form" onSubmit={save}>
        <label htmlFor={"access-" + id}>{item.format}</label>
        <input id={"access-" + id} type="password" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} value={value} onChange={e => {setValue(e.target.value);setError("");}} placeholder="https://…" required autoFocus/>
        <label className="ops-remember"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}/> Remember on this trusted device</label>
        <p className="ops-form-note">If unchecked, the link is saved only in this browser tab's session. Don't remember private links on a shared device.</p>
        {error && <p className="ops-link-error" role="alert">{error}</p>}
        <div className="ops-form-actions"><button className="ops-launch" type="submit">Save link</button><button className="ops-neutral" type="button" onClick={() => {setEditing(false);setValue("");setError("");}}>Cancel</button></div>
      </form>}
    </div>
  );
}

function ToolGroup({ name, description, Icon, ids }: { name: string; description: string; Icon: typeof Truck; ids: LinkId[] }) {
  return <section className="ops-tool-group">
    <div className="ops-tool-heading"><div className="ops-tool-icon"><Icon size={27} strokeWidth={1.7}/></div><div><h2>{name}</h2><p>{description}</p></div></div>
    <div className="ops-access-list">{ids.map(id => <AccessRow key={id} id={id}/>)}</div>
  </section>;
}

export default function OpsLinks({ section, goBack }: { section: "suites" | "food-safety"; goBack: () => void }) {
  const suites = section === "suites";
  const Icon = suites ? CookingPot : ShieldCheck;
  return <section className="main-content ops-directory">
    <button className="back-button" onClick={goBack}><ArrowLeft size={18}/> BACK TO DASHBOARD</button>
    <header className="ops-directory-heading">
      <div className="ops-tool-icon"><Icon size={31} strokeWidth={1.7}/></div>
      <div><h1>{suites ? "SUITES" : "FOOD SAFETY"}</h1><p>{suites ? "Production readiness and food delivery tracking." : "Temperature log capture and manager review."}</p></div>
    </header>
    <div className="ops-private-notice"><LockKeyhole size={19}/><div><strong>Your existing access links</strong><p>Connect each link once on your device or for this session. Links open the original live apps, and their existing access rules still apply. No private links are shared by this hub.</p></div></div>
    {suites ? <>
      <ToolGroup name="Suites Push Tracker" description="Hot-box dispatch and arrival tracking." Icon={Truck} ids={["push-crew","push-manager","push-owner"]}/>
      <ToolGroup name="Suites Food Ready" description="Menu readiness and team alerts." Icon={BellRing} ids={["food-team","food-chef"]}/>
    </> : <ToolGroup name="MBS Temperature Log Tracker" description="Capture and archive temperature log photos." Icon={ClipboardCheck} ids={["temp-capture","temp-review"]}/>}
  </section>;
}
