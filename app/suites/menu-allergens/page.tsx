"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Search, X, ChevronRight, ChevronDown, BookOpen, CookingPot, Wine, UtensilsCrossed } from "lucide-react";
import { menuCategories, menuEntries, matchesMenu, type MenuEntry, type MenuCategory } from "./menu-data";
import { allergenSummary } from "./allergen-summary";
import styles from "./allergens.module.css";
import {ChefPageForm,ChefDemoAlerts} from "./chef-pager";

function AllergenDetails({entry}:{entry:MenuEntry}) {
  const {listed,verify,note}=allergenSummary(entry);
  return <div className={styles.details}>
    <div className={styles.detailSection}>
      <h3>Listed Allergens</h3>
      {listed.length>0?<div className={styles.pills}>{listed.map(a=><span key={a} className={styles.indicated}>{a}</span>)}</div>:<p className={styles.muted}>Not Listed</p>}
    </div>
    {verify.length>0&&<div className={styles.detailSection}>
      <h3>{entry.menu==="NFL"?"To Confirm · MLS Reference":"To Confirm"}</h3>
      <div className={styles.pills}>{verify.map(a=><span key={a} className={styles.checkPill}>{a}</span>)}</div>
    </div>}
    {note&&<p className={styles.compactNote}>{note}</p>}
    <ChefPageForm entry={entry}/>
  </div>;
}

function ItemRow({entry,open,onToggle,showCategory=false}:{entry:MenuEntry;open:boolean;onToggle:()=>void;showCategory?:boolean}) {
  return <article className={styles.item} data-open={open}>
    <button type="button" className={styles.itemButton} aria-expanded={open} aria-controls={entry.id+"-details"} onClick={onToggle} data-ops-tap-nav="">
      <span className={styles.itemText}>
        <strong>{entry.name}</strong>
        {showCategory&&<small>{entry.menu} · {entry.category}</small>}
      </span>
      {open?<ChevronDown className={styles.chevron} size={21} aria-hidden="true"/>:<ChevronRight className={styles.chevron} size={21} aria-hidden="true"/>}
    </button>
    {open&&<div id={entry.id+"-details"}><AllergenDetails entry={entry}/></div>}
  </article>;
}

const sections=["Food","Beverages"] as const;
export default function SuiteMenuAllergens(){
  const [query,setQuery]=useState("");
  const [category,setCategory]=useState<string|null>(null);
  const [opened,setOpened]=useState<string|null>(null);
  const [menu,setMenu]=useState<"MLS"|"NFL">("MLS");
  const [section,setSection]=useState<"Food"|"Beverages">("Food");
  const searching=query.trim().length>0;
  const results=useMemo(()=>searching?menuEntries.filter(item=>matchesMenu(item,query)):[],[query,searching]);
  function changeSearch(value:string){setQuery(value);setOpened(null);}
  function toggleItem(entry:MenuEntry){setOpened(value=>value===entry.id?null:entry.id);}
  function toggleCategory(c:MenuCategory){setCategory(value=>value===c.id?null:c.id);setOpened(null);}
  return <main className={styles.shell}>
    <header className={styles.brand}><a href="/" aria-label="StadiumOps Dashboard">STADIUM <span>OPS</span></a></header>
    <div className={styles.content}>
      <a className={styles.back} href="/?section=suites"><ArrowLeft size={18} aria-hidden="true"/> Back To Suites</a>
      <div className={styles.heading}>
        <span className={styles.headingIcon}><BookOpen size={28} strokeWidth={1.7} aria-hidden="true"/></span>
        <div><h1>Suite Menu Allergens</h1><p>2026 MLS + NFL Menus</p></div>
      </div>
      <p className={styles.legend}>Unlisted allergens are unverified. Confirm allergies with Culinary.</p>
      <ChefDemoAlerts/>
      <div className={styles.searchArea}>
        <label className={styles.searchLabel} htmlFor="menu-search">Find A Menu Item</label>
        <div className={styles.searchBox}><Search size={22} aria-hidden="true"/><input id="menu-search" type="search" autoComplete="off" placeholder="Search MLS + NFL menu items..." value={query} onChange={e=>changeSearch(e.target.value)}/>{query&&<button type="button" onClick={()=>changeSearch("")} aria-label="Clear search"><X size={21}/></button>}</div>
        {searching&&<div className={styles.resultBar} role="status">{results.length} {results.length===1?"result":"results"} · Both Menus · All Categories</div>}
      </div>
      {searching ? <section aria-label="Search results" className={styles.list}>
        {results.length===0?<div className={styles.empty}><Search size={27} aria-hidden="true"/><strong>No Matching Menu Items</strong><p>Try a different name or ingredient.</p></div>:results.map(entry=><ItemRow key={entry.id} entry={entry} open={opened===entry.id} onToggle={()=>toggleItem(entry)} showCategory/>)}
      </section> : <>
        <div className={styles.menuTabs} role="group" aria-label="Choose menu">
          {(["MLS","NFL"] as const).map(m=><button type="button" key={m} aria-pressed={menu===m} onClick={()=>{setMenu(m);setSection("Food");setCategory(null);setOpened(null);}} data-ops-tap-nav="">{m} Menu</button>)}
        </div>
        {menu==="MLS"&&<div className={styles.tabs} role="group" aria-label="Menu sections">
          {sections.map(label=><button key={label} type="button" data-ops-tap-nav="" aria-pressed={section===label} onClick={()=>{setSection(label);setCategory(null);setOpened(null);}}>{label==="Food"?<CookingPot size={19} aria-hidden="true"/>:<Wine size={19} aria-hidden="true"/>}{label}</button>)}
        </div>}
        <div className={styles.categoryHeader}><h2>Browse By Category</h2><span>{menuCategories.filter(c=>c.menu===menu&&c.section===section).reduce((count,c)=>count+c.entries.length,0)} Listings</span></div>
        <section className={styles.categories} aria-label={section+" categories"}>
          {menuCategories.filter(c=>c.menu===menu&&c.section===section).map(c=><section key={c.id} className={styles.category} data-open={category===c.id}>
            <button className={styles.categoryButton} type="button" aria-expanded={category===c.id} aria-controls={c.id+"-list"} onClick={()=>toggleCategory(c)} data-ops-tap-nav="">
              <span className={styles.categoryIcon}>{section==="Food"?<UtensilsCrossed size={20} aria-hidden="true"/>:<Wine size={20} aria-hidden="true"/>}</span><span className={styles.categoryText}><strong>{c.name}</strong><small>{c.entries.length} Items</small></span>{category===c.id?<ChevronDown size={22} className={styles.chevron} aria-hidden="true"/>:<ChevronRight size={22} className={styles.chevron} aria-hidden="true"/>}
            </button>
            {category===c.id&&<div id={c.id+"-list"} className={styles.categoryItems}>{c.entries.map(entry=><ItemRow key={entry.id} entry={entry} open={opened===entry.id} onToggle={()=>toggleItem(entry)}/>)}</div>}
          </section>)}
        </section>
      </>}
    </div>
  </main>;
}
