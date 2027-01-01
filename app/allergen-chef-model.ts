import {menuEntries} from "./suites/menu-allergens/menu-data";

export const CHEF_PAGE_PATH="/suites/menu-allergens";
export const CHEF_INBOX_PATH=CHEF_PAGE_PATH+"/chef-pages";
export const CHEF_HISTORY_LIMIT=1000;
export const CHEF_PAGE_API="/api/suites/allergen-chef";
export const DEMO_NOTE_MAX=300;
export type ChefPage={id:string;itemId:string;itemName:string;menu:"MLS"|"NFL";suite:string;notes:string;createdAt:number;status:"pending"|"sent"|"failed"};
export type PageInput=Pick<ChefPage,"id"|"itemId"|"suite"|"notes">;
export class ChefPageError extends Error{constructor(message:string,public status=400){super(message);}}
export function parseChefPage(input:unknown,now=Date.now()):ChefPage{
 const v=input as Partial<PageInput>|null;
 const entry=typeof v?.itemId==="string"?menuEntries.find(e=>e.id===v.itemId):null;
 const suite=typeof v?.suite==="string"?v.suite.trim().replace(/\s+/g," "):"";
 const notes=typeof v?.notes==="string"?v.notes.trim().replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g," ").trim():"";
 if(!v||typeof v.id!=="string"||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v.id)||!entry)throw new ChefPageError("Choose a valid menu item.");
 if(!/^[A-Za-z0-9][A-Za-z0-9 -]{0,15}$/.test(suite))throw new ChefPageError("Enter a valid suite number.");
 if(!notes||notes.length>DEMO_NOTE_MAX)throw new ChefPageError("Enter the allergy question (up to "+DEMO_NOTE_MAX+" characters).");
 return {id:v.id,itemId:entry.id,itemName:entry.name,menu:entry.menu,suite,notes,createdAt:now,status:"pending"};
}
export const recentChefPages=(pages:ChefPage[],now=Date.now())=>pages.filter(p=>p.createdAt>now-24*60*60*1000).slice(0,50);
export const chefPageHistory=(pages:ChefPage[])=>[...pages].sort((a,b)=>b.createdAt-a.createdAt).slice(0,CHEF_HISTORY_LIMIT);
export function reserveChefPage(pages:ChefPage[],page:ChefPage,now=Date.now()){
 const history=chefPageHistory(pages);
 const recent=recentChefPages(history,now);
 const existing=history.find(p=>p.id===page.id);
 if(existing){
  if(existing.itemId!==page.itemId||existing.suite!==page.suite||existing.notes!==page.notes)throw new ChefPageError("This page has already been submitted. Start a new page.",409);
  return {pages:history,record:existing,newPage:false};
 }
 if(recent.some(p=>p.createdAt>now-2500)||recent.filter(p=>p.createdAt>now-10*60*1000).length>=20)throw new ChefPageError("Demo paging is busy. Please wait a moment and contact the chef directly if needed.",429);
 return {pages:[page,...history].slice(0,CHEF_HISTORY_LIMIT),record:page,newPage:true};
}
export function chefPageNotification(p:ChefPage){
 // Suite number comes first because iOS may ellipsize notification titles.
 return {title:"Suite "+p.suite+" · Chef Page (Demo)",body:p.itemName+"\n"+p.notes,tag:"allergen-chef-"+p.id,url:CHEF_PAGE_PATH+"?chefPage="+encodeURIComponent(p.id),inboxUrl:CHEF_INBOX_PATH+"?chefPage="+encodeURIComponent(p.id)};
}
