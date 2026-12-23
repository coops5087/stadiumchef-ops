"use client";

import { ArrowLeft, BellRing, ChevronRight, ClipboardCheck, CookingPot, LockKeyhole, LockKeyholeOpen, ShieldCheck, Truck, type LucideIcon } from "lucide-react";
import { links, isProtectedLink, type LinkId } from "./ops-link-config";

function AccessTile({ id }: { id: LinkId }) {
  const item = links[id];
  const locked = isProtectedLink(id);
  const AccessIcon = locked ? LockKeyhole : LockKeyholeOpen;

  return (
    <a className="ops-access-tile" href={"/api/hub/launch/" + id} rel="noreferrer">
      <div className="ops-tile-meta">
        <span className="ops-role">{item.role}</span>
        <span className={`ops-access-status ${locked ? "is-protected" : "is-open"}`}>
          <AccessIcon size={13} aria-hidden="true" />
          {locked ? "Password required" : "No password"}
        </span>
      </div>
      <div className="ops-tile-title">
        <h3>{item.title}</h3>
        <ChevronRight size={23} strokeWidth={2} aria-hidden="true" />
      </div>
    </a>
  );
}

function ToolGroup({ name, accent, Icon, ids }: {
  name: string;
  accent: "hot-box" | "game-day" | "food-safety";
  Icon: LucideIcon;
  ids: LinkId[];
}) {
  return (
    <section className={`ops-tool-group ops-group-${accent}`}>
      <div className="ops-tool-heading">
        <div className="ops-tool-icon"><Icon size={25} strokeWidth={1.8} aria-hidden="true" /></div>
        <h2>{name}</h2>
      </div>
      <div className="ops-access-list">
        {ids.map(id => <AccessTile key={id} id={id} />)}
      </div>
    </section>
  );
}

export default function OpsLinks({ section, goBack }: {
  section: "suites" | "food-safety";
  goBack: () => void;
}) {
  const suites = section === "suites";
  const Icon = suites ? CookingPot : ShieldCheck;

  return (
    <section className="main-content ops-directory">
      <button className="back-button persistent-back" onClick={goBack}><ArrowLeft size={18} /> BACK TO DASHBOARD</button>
      {!suites && <header className="ops-directory-heading">
        <div className="ops-tool-icon"><Icon size={30} strokeWidth={1.7} aria-hidden="true" /></div>
        <h1>FOOD SAFETY</h1>
      </header>}
      {suites ? (
        <>
          <ToolGroup name="Suites Hot Box Tracker" accent="hot-box" Icon={Truck} ids={["push-crew", "push-manager"]} />
          <ToolGroup name="Game Day Builds" accent="game-day" Icon={BellRing} ids={["food-team", "food-chef"]} />
        </>
      ) : (
        <ToolGroup name="MBS Temperature Log Tracker" accent="food-safety" Icon={ClipboardCheck} ids={["temp-capture", "temp-review"]} />
      )}
    </section>
  );
}
