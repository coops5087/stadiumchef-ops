"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, AlertTriangle, Search, X, ChevronRight, ChevronDown, BookOpen, CookingPot, Wine, UtensilsCrossed } from "lucide-react";
import { majorAllergens, menuCategories, menuEntries, matchesMenu, type MenuEntry, type MenuCategory } from "./menu-data";
import { matrixAllergens, matrixCaution } from "./mls-matrix";
import styles from "./allergens.module.css";

function MatrixDetails({entry}:{entry:MenuEntry}) {
  const direct=entry.menu==="MLS";
  const caution=matrixCaution(entry.name,entry.menu);
  return <div className={styles.detailSection}>
    <h3>{direct?"MLS Allergen Spreadsheet":"MLS Spreadsheet Cross-Reference — Not NFL Verified"}</h3>
    {entry.matrix.length ? <>
      {!direct&&<p className={styles.muted}>Similar MLS dish name only. Confirm the NFL recipe and ingredients independently.</p>}
      {entry.matrix.map(row=>{
        const blank=matrixAllergens.filter(a=>!row.yes.includes(a)&&!row.conditional.includes(a));
        return <div className={styles.matrixRow} key={row.row}>
          <p className={styles.matrixName}>{row.name} <span>· Row {row.row}</span></p>
          <div className={styles.pills}>{row.yes.map(a=><span className={direct?styles.indicated:styles.checkPill} key={a}>{a} · YES</span>)}{row.conditional.map(a=><span className={styles.checkPill} key={a}>{a} · (YES)</span>)}</div>
          {!row.yes.length&&!row.conditional.length&&<p className={styles.muted}>No positive marks in this row. All nine cells are blank; not an allergen-free declaration.</p>}
          {row.conditional.length>0&&<p className={styles.muted}>(YES) is recorded exactly as supplied; the spreadsheet has no legend explaining it.</p>}
          {row.yes.includes("Shellfish")&&<p className={styles.muted}>The sheet specifies Shellfish, without identifying the type.</p>}
          {!!(row.yes.length||row.conditional.length)&&blank.length>0&&<p className={styles.muted}>Blank / not specified: {blank.join(" · ")}</p>}
        </div>;
      })}
      <p className={styles.source}>Allergen_MLS2026.xlsx · Sheet1. Blank cells are not treated as NO.</p>
    </>:<p className={styles.muted}>No corresponding row in the supplied MLS allergen sheet. Check current recipes and supplier labels.</p>}
    {caution&&<p className={styles.note}><AlertTriangle size={16} aria-hidden="true"/><span>{caution}</span></p>}
  </div>;
}
function AllergenDetails({entry}:{entry:MenuEntry}) {
  const other = [
    ...(/\bmustard\b/i.test(entry.description)?["Mustard"]:[]),
    ...(/\bcelery\b/i.test(entry.description)?["Celery"]:[]),
    ...(/\bcoconut\b/i.test(entry.description)?["Coconut"]:[]),
  ];
  const remaining = majorAllergens.filter(a=>!entry.indicated.includes(a)&&!entry.check.includes(a)&&!(entry.menu==="MLS"&&entry.matrix.some(r=>r.yes.includes(a)||r.conditional.includes(a))));
  const nutTag=entry.markers.includes("Contains Nuts");
  return <div className={styles.details}>
    <p className={styles.description}>{entry.description}</p>
    <MatrixDetails entry={entry}/>
    <div className={styles.detailSection}>
      <h3>Allergens Indicated By Menu</h3>
      {entry.indicated.length||nutTag ? <div className={styles.pills}>{entry.indicated.map(a=><span key={a} className={styles.indicated}>{a}</span>)}{nutTag&&<span className={styles.indicated}>Nuts — Type Unspecified</span>}</div> : <p className={styles.muted}>No definite major allergen identified from the menu wording alone. This does not mean allergen-free.</p>}
    </div>
    {entry.check.length>0&&<div className={styles.detailSection}>
      <h3>Specific Recipe / Label Checks</h3>
      <div className={styles.pills}>{entry.check.map(a=><span key={a} className={styles.checkPill}>{a}</span>)}</div>
      <p className={styles.muted}>Possible sources to investigate, not confirmed ingredients.</p>
    </div>}
    {remaining.length>0&&<div className={styles.detailSection}><h3>Other Major Allergens — Unverified</h3><p className={styles.unknown}>{remaining.join(" · ")}</p></div>}
    {other.length>0&&<div className={styles.detailSection}><h3>Other Named Ingredients</h3><div className={styles.pills}>{other.map(a=><span key={a} className={styles.otherPill}>{a}</span>)}</div></div>}
    {entry.markers.length>0&&<div className={styles.detailSection}><h3>Menu Dietary Markers</h3><div className={styles.pills}>{entry.markers.map(a=><span key={a} className={styles.marker}>{a}</span>)}</div><p className={styles.muted}>These menu symbols are not an allergen-free certification.</p></div>}
    {entry.note&&<p className={styles.note}><AlertTriangle size={16} aria-hidden="true"/><span>{entry.note}</span></p>}
    <div className={styles.verification}><strong>Verify With Culinary Before Serving</strong><p>{entry.review||"Check the complete recipe and supplier ingredient labels."} Confirm current ingredients, substitutions and cross-contact with Culinary.</p></div>
    <p className={styles.source}>{entry.sheetOnly?"MLS Allergen Spreadsheet Only · Menu Availability Unverified":`2026 ${entry.menu} Suites Menu · ${entry.menu==="MLS"?"Printed Page":"PDF Page"} ${entry.page}`}</p>
  </div>;
}

function ItemRow({entry,open,onToggle,showCategory=false}:{entry:MenuEntry;open:boolean;onToggle:()=>void;showCategory?:boolean}) {
  return <article className={styles.item} data-open={open}>
    <button type="button" className={styles.itemButton} aria-expanded={open} aria-controls={entry.id+"-details"} onClick={onToggle} data-ops-tap-nav="">
      <span className={styles.itemText}>
        <strong>{entry.name}</strong>
        {showCategory&&<small>{entry.menu} · {entry.category}</small>}
        {entry.matrix.length===1&&(entry.matrix[0].yes.length>0||entry.matrix[0].conditional.length>0)&&<span className={entry.menu==="MLS"?styles.preview:styles.pending}>{entry.menu==="MLS"?"MLS Sheet: ":"MLS Cross-Reference: "}{[...entry.matrix[0].yes,...entry.matrix[0].conditional.map(a=>a+" (YES)")].join(" · ")}</span>}
        {entry.matrix.length>1&&<span className={styles.pending}>See Individual Wing Flavor Markings</span>}
        {entry.indicated.length>0||entry.markers.includes("Contains Nuts")?<span className={styles.preview}>{[...entry.indicated,...(entry.markers.includes("Contains Nuts")?["Nuts (Unspecified)"]:[])].join(" · ")} <span>· Menu Indicated</span></span>:(!entry.matrix.length||entry.matrix.every(r=>!r.yes.length&&!r.conditional.length))&&<span className={styles.pending}>Allergen Review Needed</span>}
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
      <div className={styles.alert}><AlertTriangle size={21} aria-hidden="true"/><div><strong>Allergen Reference · Verify Before Serving</strong><p>MLS sheet markings and menu descriptions are shown separately. NFL matches are cross-references only. Blank cells do not mean allergen-free. Verify actual recipes, labels and cross-contact with Culinary.</p></div></div>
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
      <footer className={styles.footer}><p>Source: 2026 MLS and NFL Suites Menus and MLS allergen spreadsheet. No item is certified allergen-free. Search covers both menus, including MLS beverages; it does not filter for safe foods.</p><a href="https://www.fda.gov/consumers/consumer-updates/have-food-allergies-read-label" target="_blank" rel="noopener noreferrer">FDA Food Allergen Guidance</a></footer>
    </div>
  </main>;
}
