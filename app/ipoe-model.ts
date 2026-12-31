import {REGIONAL_ACCOUNTS,regionalStamp} from "./regional-types";
export type AccountId=typeof REGIONAL_ACCOUNTS[number]["id"];
export type Mode="binary"|"rating"|"both";
// The audit uses the listed 55 measures, not the workbook's erroneous total of 56.
export const IPOE_MODE:Mode="binary";
export const IPOE_ALL_ACCOUNTS=false;
export const IPOE_VERSION="2026-12-31-v1";
export const IPOE_API="/api/regional/ipoe";
export const IPOE_ACCOUNTS=IPOE_ALL_ACCOUNTS?REGIONAL_ACCOUNTS:REGIONAL_ACCOUNTS.slice(0,1);
export function accountId(value:unknown):value is AccountId{return typeof value==="string"&&IPOE_ACCOUNTS.some(a=>a.id===value);}
export function accountName(id:AccountId){return REGIONAL_ACCOUNTS.find(a=>a.id===id)?.name||id;}
export function ipoePath(account:AccountId){return "/regional/ipoe?account="+encodeURIComponent(account);}
export type Pillar={id:string;name:string;weight:number};
export type Check={id:string;pillar:string;title:string;standard:string};
export type Gate={id:string;title:string;question:string;response:string;evidence:string;closeWhen:string};
export type IpoeTemplate={version:string;name:string;pillars:Pillar[];checks:Check[];gates:Gate[];ratings:{score:number;meaning:string;when:string}[]};
export type Completion="Yes"|"No"|null;
export type Rating=1|2|3|4|5|null;
export type Answer={completion:Completion;rating:Rating;location:string;notes:string;photo:boolean;updatedAt:string};
export type Closure="Open"|"In Progress"|"Closed";
export type ActionItem={finding:string;action:string;owner:string;dueDate:string;evidence:string;validationDate:string;verifiedBy:string;status:Closure;notes:string;updatedAt:string};
export type Audit={id:string;account:AccountId;version:string;mode:Mode;period:string;reviewer:string;auditDate:string;overallNotes:string;createdAt:string;updatedAt:string;submittedAt:string|null;revision:number;answers:Record<string,Answer>;actions:Record<string,ActionItem>};
export type AuditSummary=Pick<Audit,"id"|"account"|"period"|"reviewer"|"auditDate"|"createdAt"|"updatedAt"|"submittedAt"|"mode"> & {score:number|null;rating:number|null;answered:number;total:number;gate:string;findings:number;open:number};
export const newAuditId=()=>String(9999999999999-Date.now()).padStart(13,"0")+"-"+crypto.randomUUID();
export const auditRef=(id:string)=>"IPOE-"+id.split("-")[1].toUpperCase();
export const emptyAnswer=():Answer=>({completion:null,rating:null,location:"",notes:"",photo:false,updatedAt:""});
export const emptyAction=():ActionItem=>({finding:"",action:"",owner:"",dueDate:"",evidence:"",validationDate:"",verifiedBy:"",status:"Open",notes:"",updatedAt:""});
export const dateKey=(d=new Date())=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
export function dateLabel(d:string){return new Intl.DateTimeFormat("en-US",{timeZone:"UTC",month:"short",day:"numeric",year:"numeric"}).format(new Date(d+"T12:00:00Z"));}
export const stamp=regionalStamp;
export const photoUrl=(a:Pick<Audit,"id"|"account">,key:string)=>IPOE_API+"/photo?account="+encodeURIComponent(a.account)+"&id="+encodeURIComponent(a.id)+"&key="+encodeURIComponent(key);
export function answered(a:Answer|undefined,mode:Mode){return !!a&&(mode==="binary"?a.completion!==null:mode==="rating"?a.rating!==null:a.completion!==null&&a.rating!==null);}
export function isFinding(audit:Audit,key:string,template:IpoeTemplate){
 const a=audit.answers[key];if(!a)return false;
 if(template.gates.some(g=>g.id===key))return a.completion==="Yes";
 return (audit.mode!=="rating"&&a.completion==="No")||(audit.mode!=="binary"&&a.rating!==null&&a.rating<=3);
}
export function stats(audit:Audit,template:IpoeTemplate){
 const pillars=template.pillars.map(p=>{
  const checks=template.checks.filter(c=>c.pillar===p.id),total=checks.length;
  const yes=checks.filter(c=>audit.answers[c.id]?.completion==="Yes").length;
  const no=checks.filter(c=>audit.answers[c.id]?.completion==="No").length;
  const done=checks.filter(c=>answered(audit.answers[c.id],audit.mode)).length;
  const ratings=checks.map(c=>audit.answers[c.id]?.rating).filter((r):r is 1|2|3|4|5=>r!==null&&r!==undefined);
  return {...p,total,yes,no,done,score:audit.mode==="rating"||yes+no===0?null:100*yes/total,rating:audit.mode==="binary"||!ratings.length?null:ratings.reduce<number>((s,r)=>s+r,0)/ratings.length,ratingCount:ratings.length};
 });
 const total=template.checks.length,done=pillars.reduce((sum,p)=>sum+p.done,0),yes=pillars.reduce((sum,p)=>sum+p.yes,0),no=pillars.reduce((sum,p)=>sum+p.no,0);
 const gateDone=template.gates.filter(g=>audit.answers[g.id]?.completion!=null).length;
 const gateFailures=template.gates.filter(g=>audit.answers[g.id]?.completion==="Yes").length;
 const gate=gateFailures?"RED":gateDone===template.gates.length?"PASS":"PENDING";
 const score=audit.mode==="rating"||!pillars.some(p=>p.score!==null)?null:pillars.reduce((s,p)=>s+(p.score||0)*p.weight,0);
 // A partial rating uses the weights of rated pillars only; the final score equals
 // the workbook guide's weighted pillar means once every measure has a rating.
 const ratedWeight=pillars.filter(p=>p.rating!==null).reduce((s,p)=>s+p.weight,0);
 const rating=audit.mode==="binary"||ratedWeight===0?null:pillars.reduce((s,p)=>s+(p.rating||0)*p.weight,0)/ratedWeight;
 const complete=done===total&&gateDone===template.gates.length;
 const findingKeys=[...template.checks.map(c=>c.id),...template.gates.map(g=>g.id)].filter(k=>isFinding(audit,k,template));
 const open=findingKeys.filter(k=>audit.actions[k]?.status!=="Closed").length;
 // In the binary workbook any No is an incomplete standard; the audit itself can
 // be submitted after all measures/gates are answered. Hard gate RED always wins.
 const status=gate==="RED"?"RED":!complete?"INCOMPLETE":audit.mode==="binary"?(yes===total?"COMPLETE":"INCOMPLETE"):rating===null?"INCOMPLETE":rating<3.5?"RED":rating<4.5||open>0?"YELLOW":"GREEN";
 return {pillars,total,done,yes,no,gateDone,gateFailures,gate,score,rating,complete,status,findingKeys,open,closed:findingKeys.length-open};
}
export function findingTitle(key:string,template:IpoeTemplate){return template.checks.find(c=>c.id===key)?.title||template.gates.find(g=>g.id===key)?.title||key;}
export function findingRef(key:string){return key.startsWith("gate-")?"GATE-"+key.slice(5).toUpperCase():"IPOE-"+key.padStart(2,"0");}
export function auditSummary(audit:Audit,template:IpoeTemplate):AuditSummary{
 const s=stats(audit,template);
 return {id:audit.id,account:audit.account,period:audit.period,reviewer:audit.reviewer,auditDate:audit.auditDate,createdAt:audit.createdAt,updatedAt:audit.updatedAt,submittedAt:audit.submittedAt,mode:audit.mode,score:s.score,rating:s.rating,answered:s.done,total:s.total,gate:s.gate,findings:s.findingKeys.length,open:s.open};
}
