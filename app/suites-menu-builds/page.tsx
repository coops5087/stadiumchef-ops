"use client";
import { useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, ChevronRight, Search, X, ExternalLink } from "lucide-react";
import { menuBuilds } from "./builds";
import styles from "./catalog.module.css";
const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const imageUrl=(id:string)=>"/api/operations-media/suites-build/"+id;
export default function SuitesMenuBuilds(){
  const [query,setQuery]=useState("");
  const [selected,setSelected]=useState<(typeof menuBuilds)[number]|null>(null);
  const [imageError,setImageError]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const results=useMemo(()=>{const terms=normalize(query).split(" ").filter(Boolean);return [...menuBuilds].sort((a,b)=>a.name.localeCompare(b.name)).filter(b=>terms.every(t=>normalize(b.name+" "+b.aliases).includes(t)));},[query]);
  function open(build:(typeof menuBuilds)[number]){setSelected(build);setImageError(false);dialog.current?.showModal();}
  return <main className={styles.shell}>
    <a href="/?section=suites" className={styles.back}><ArrowLeft size={19}/> Back to Suites</a>
    <header className={styles.header}><BookOpen size={29}/><div><h1>Suites Menu Builds</h1><p>Search or select an item to view its build sheet.</p></div></header>
    <div className={styles.search}><Search size={21} aria-hidden="true"/><input type="search" placeholder="Search menu items" aria-label="Search menu builds" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button onClick={()=>setQuery("")} aria-label="Clear search"><X size={21}/></button>}</div>
    <p className={styles.count} aria-live="polite">{results.length} of {menuBuilds.length} builds</p>
    <div className={styles.list}>{results.map(build=><button className={styles.item} key={build.id} onClick={()=>open(build)}><span>{build.name}</span><ChevronRight size={22} aria-hidden="true"/></button>)}</div>
    {!results.length&&<p className={styles.empty}>No matching menu items. Try a different name.</p>}
    <dialog ref={dialog} className={styles.dialog} onClose={()=>{setSelected(null);setImageError(false)}} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
      {selected&&<div className={styles.viewer}><div className={styles.modalHeader}><h2>{selected.name}</h2><button onClick={()=>dialog.current?.close()} aria-label="Close build sheet"><X size={26}/></button></div><div className={styles.imageBox}>{imageError?<p>Unable to load this build sheet. <button onClick={()=>{setImageError(false)}}>Try again</button></p>:<img src={imageUrl(selected.id)} alt={selected.name+" original menu build sheet with photo, ingredients, method and vessels"} onError={()=>setImageError(true)}/>}</div><a className={styles.full} href={imageUrl(selected.id)} target="_blank" rel="noopener noreferrer">Open full-size build <ExternalLink size={17}/></a></div>}
    </dialog>
  </main>
}
