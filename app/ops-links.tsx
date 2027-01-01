"use client";

import { ArrowLeft, BellRing, ChevronRight, ClipboardCheck, ClipboardList, CookingPot, LockKeyhole, LockKeyholeOpen, ShieldCheck, Truck, FileText, ThermometerSun, Snowflake, BookOpen, FolderClosed, type LucideIcon } from "lucide-react";
import CollapsibleToolGroup from "./collapsible-tool-group";
import { FOOD_CATCH_PATH } from "./food-error-catch-types";
import { foodSafetyDocuments } from "./food-safety-documents";
import { links, isProtectedLink, type LinkId } from "./ops-link-config";

function AccessTile({ id }: { id: LinkId }) {
  const item = links[id];
  const locked = isProtectedLink(id);
  const AccessIcon = locked ? LockKeyhole : LockKeyholeOpen;

  return (
    <a className="ops-access-tile" href={id === "food-team" ? "/game-day-builds" : "/api/hub/launch/" + id} rel="noreferrer">
      <div className="ops-tile-meta">
        <span className="ops-role">{item.role}</span>
        <span className={`ops-access-status ${locked ? "is-protected" : "is-open"}`}>
          <AccessIcon size={13} aria-hidden="true" />
          {locked ? "Management PIN" : "No password"}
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
    <CollapsibleToolGroup name={name} accent={accent} Icon={Icon}>
      {ids.map(id => <AccessTile key={id} id={id} />)}
    </CollapsibleToolGroup>
  );
}

const safetyIcons = { "hot-holding": ThermometerSun, "hot-holding-batch": ThermometerSun, "cold-holding": Snowflake, "temperature-training": BookOpen };
function FoodSafetyDocuments() {
  return <CollapsibleToolGroup name="Food Safety Documents" accent="safety-documents" Icon={FileText} bodyClassName="ops-access-list food-safety-document-list">
      {foodSafetyDocuments.map(doc=>{
        const Icon=safetyIcons[doc.id];
        return <a key={doc.id} className="ops-access-tile food-safety-doc-tile" style={{"--document-accent":doc.accent} as React.CSSProperties} href={"/document/food-safety/"+doc.id}>
          <span className="food-safety-doc-icon"><Icon size={24} strokeWidth={1.8} aria-hidden="true"/></span>
          <span className="food-safety-doc-name"><strong>{doc.title}</strong><small>{doc.format==="xlsx"?"Excel & PDF":"PDF"} · No password</small></span>
          <ChevronRight size={22} aria-hidden="true"/>
        </a>;
      })}
  </CollapsibleToolGroup>;
}

export default function OpsLinks({ section, goBack }: {
  section: "suites" | "food-safety";
  goBack: () => void;
}) {
  const suites = section === "suites";
  const Icon = suites ? CookingPot : ShieldCheck;

  return (
    <section className="main-content ops-directory">
      {suites && <header className="department-page-title"><h1>SUITES</h1></header>}
      <button className="back-button persistent-back" onClick={goBack}><ArrowLeft size={18} /> BACK TO DASHBOARD</button>
      {!suites && <header className="ops-directory-heading">
        <div className="ops-tool-icon"><Icon size={30} strokeWidth={1.7} aria-hidden="true" /></div>
        <h1>FOOD SAFETY</h1>
      </header>}
      {suites ? (
        <>
          <ToolGroup name="Suites Hot Box Tracker" accent="hot-box" Icon={Truck} ids={["push-crew", "push-manager"]} />
          <ToolGroup name="Game Day Builds Alert" accent="game-day" Icon={BellRing} ids={["food-team", "food-chef"]} />
          <CollapsibleToolGroup name="Suites Menu Builds" accent="game-day" Icon={BookOpen}>
            <a className="ops-access-tile" href="/suites-menu-builds"><div className="ops-tile-title"><h3>Open Menu Build Catalog</h3><ChevronRight size={23} aria-hidden="true" /></div></a>
          </CollapsibleToolGroup>
          <div className="ops-tool-group ops-group-hot-box"><a className="ops-tool-heading ops-disclosure-heading" href="/suites/menu-allergens" style={{textDecoration:"none",color:"inherit",borderBottom:0}}><span className="ops-tool-icon"><ShieldCheck size={25} strokeWidth={1.8} aria-hidden="true"/></span><span className="ops-disclosure-name">Suite Menu Allergens</span><ChevronRight size={23} strokeWidth={2.2} style={{color:"var(--group-accent)",flexShrink:0}} aria-hidden="true"/></a></div>
          <CollapsibleToolGroup name="Commanders Testing" accent="game-day" Icon={FolderClosed} bodyClassName="ops-disclosure-tool-body">
            <div className="ops-tool-group ops-group-game-day"><a className="ops-tool-heading ops-disclosure-heading" href="/suites/recipe-library" style={{textDecoration:"none",color:"inherit",borderBottom:0}}><span className="ops-tool-icon"><BookOpen size={25} strokeWidth={1.8} aria-hidden="true"/></span><span className="ops-disclosure-name">Recipe Library</span><ChevronRight size={23} strokeWidth={2.2} style={{color:"var(--group-accent)",flexShrink:0}} aria-hidden="true"/></a></div>
            <div className="ops-tool-group ops-group-game-day"><a className="ops-tool-heading ops-disclosure-heading" href="/suites/event-planner" style={{textDecoration:"none",color:"inherit",borderBottom:0}}><span className="ops-tool-icon"><ClipboardCheck size={25} strokeWidth={1.8} aria-hidden="true"/></span><span className="ops-disclosure-name">Suites Event Planner</span><ChevronRight size={23} strokeWidth={2.2} style={{color:"var(--group-accent)",flexShrink:0}} aria-hidden="true"/></a></div>
            <div className="ops-tool-group ops-group-game-day"><a className="ops-tool-heading ops-disclosure-heading" href="/suites/order-guide" style={{textDecoration:"none",color:"inherit",borderBottom:0}}><span className="ops-tool-icon"><ClipboardList size={25} strokeWidth={1.8} aria-hidden="true"/></span><span className="ops-disclosure-name">Suites Order Guide</span><ChevronRight size={23} strokeWidth={2.2} style={{color:"var(--group-accent)",flexShrink:0}} aria-hidden="true"/></a></div>
            <div className="ops-tool-group ops-group-game-day"><a className="ops-tool-heading ops-disclosure-heading" href="/suites/prep-calculator" style={{textDecoration:"none",color:"inherit",borderBottom:0}}><span className="ops-tool-icon"><ClipboardCheck size={25} strokeWidth={1.8} aria-hidden="true"/></span><span className="ops-disclosure-name">Suites Prep Calculator</span><ChevronRight size={23} strokeWidth={2.2} style={{color:"var(--group-accent)",flexShrink:0}} aria-hidden="true"/></a></div>
          </CollapsibleToolGroup>
        </>
      ) : (
        <>
          <ToolGroup name="MBS Temperature Log Tracker" accent="food-safety" Icon={ClipboardCheck} ids={["temp-capture", "temp-review"]} />
          <div className="ops-tool-group ops-group-food-safety"><a className="ops-tool-heading ops-disclosure-heading" href={FOOD_CATCH_PATH} style={{textDecoration:"none",color:"inherit",borderBottom:0}}><span className="ops-tool-icon"><ShieldCheck size={25} strokeWidth={1.8} aria-hidden="true"/></span><span className="ops-disclosure-name">Food Error Catch</span><ChevronRight size={23} strokeWidth={2.2} style={{color:"var(--group-accent)",flexShrink:0}} aria-hidden="true"/></a></div>
          <FoodSafetyDocuments/>
        </>
      )}
    </section>
  );
}
