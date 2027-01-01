import {BACKUP_PRODUCTS,BACKUP_LOCATIONS,BACKUP_UNITS,type BackupPublicEvent} from "../backup-product-types";

export type WarehouseFields={product:string;location:string;quantity:string;unit:string;requester:string;note:string};
export type WarehouseDraft={id:string;event:BackupPublicEvent;fields:WarehouseFields;ambiguous:boolean};
type Match={value:string;start:number;end:number};
type AliasMap=ReadonlyArray<readonly [string,readonly string[]]>;
const products:AliasMap=[
 [BACKUP_PRODUCTS[0],["chicken tenders","chicken tender","tenders","tender"]],
 [BACKUP_PRODUCTS[1],["chicken wings","chicken wing","wings","wing"]],
 [BACKUP_PRODUCTS[2],["french fries","fries"]],
 [BACKUP_PRODUCTS[3],["hamburgers","hamburger","burgers","burger"]],
 [BACKUP_PRODUCTS[4],["hot dogs","hot dog","hotdogs","hotdog"]],
 [BACKUP_PRODUCTS[5],["hot dog buns","hot dog bun","hotdog buns","hotdog bun"]],
 [BACKUP_PRODUCTS[6],["hamburger buns","hamburger bun","burger buns","burger bun"]],
];
const locations:AliasMap=[
 [BACKUP_LOCATIONS[0],["115 west nest","west nest","stand 115","stan 115","section 115","to 115","for 115","at 115","stand one fifteen","stan one fifteen","to one fifteen","for one fifteen","stand one one five","to one one five","stand one hundred fifteen","stand one hundred and fifteen"]],
 [BACKUP_LOCATIONS[1],["120 commissary kitchen","commissary kitchen","commissary","stand 120","stan 120","section 120","to 120","for 120","at 120","stand one twenty","to one twenty","for one twenty","stand one two zero","to one two zero","stand one hundred twenty","stand one hundred and twenty"]],
 [BACKUP_LOCATIONS[2],["h and f burger","h and f burgers","h f burger","hf burger","h and f","h f"]],
 [BACKUP_LOCATIONS[3],["fresh mex"]],
 [BACKUP_LOCATIONS[4],["atl grill","a t l grill","atlanta grill"]],
 [BACKUP_LOCATIONS[5],["fanfare","fan fare"]],
];
const units:AliasMap=[
 [BACKUP_UNITS[0],["cases","case"]],[BACKUP_UNITS[1],["bags","bag"]],[BACKUP_UNITS[2],["boxes","box"]],[BACKUP_UNITS[3],["each","pieces","piece","units","unit"]],[BACKUP_UNITS[4],["lbs","lb","pounds","pound"]],[BACKUP_UNITS[5],["trays","tray"]],[BACKUP_UNITS[6],["packs","pack","packages","package"]],
];
const clean=(q:string)=>q.toLowerCase().replace(/&/g," and ").replace(/(\d),(?=\d{3}\b)/g,"$1").replace(/[^a-z0-9.\s]/g," ").replace(/(?<!\d)\.|\.(?!\d)/g," ").replace(/\s+/g," ").trim();
function matches(text:string,aliases:AliasMap):Match[]{
 const found:Match[]=[];
 for(const [value,words] of aliases)for(const word of words){const re=new RegExp("\\b"+word.replace(/ /g,"\\s+")+"\\b","g");for(const m of text.matchAll(re))found.push({value,start:m.index!,end:m.index!+m[0].length});}
 // Prefer the longest overlapping match. In particular, hotdog buns are not hotdogs.
 const best:Match[]=[];for(const m of found.sort((a,b)=>(b.end-b.start)-(a.end-a.start)||a.start-b.start))if(!best.some(x=>m.start<x.end&&x.start<m.end))best.push(m);
 return best.sort((a,b)=>a.start-b.start);
}
const unique=(found:Match[])=>[...new Set(found.map(m=>m.value))];
const erase=(s:string,found:Match[])=>found.reduceRight((value,m)=>value.slice(0,m.start)+" ".repeat(m.end-m.start)+value.slice(m.end),s);
const small:Record<string,number>={zero:0,oh:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
export function trailingAmount(prefix:string,max=9999):string{
 const t=prefix.trim().replace(/\b(?:of|x)\s*$/,"").trim();
 const asNumber=t.match(/(?:^|\s)(\d+(?:\.\d+)?)$/)?.[1];
 const acceptable=(n:number)=>n>0&&n<=max&&Math.abs(n*100-Math.round(n*100))<.000001?String(n):"";
 if(asNumber)return acceptable(Number(asNumber));
 if(/\b(?:a|an)\s*$/.test(t))return "1";
 if(/\bhalf\s*$/.test(t)){const whole=t.match(/\b(\w+|\d+) and a half$/)?.[1];return whole?acceptable((small[whole]??Number(whole))+.5):"0.5";}
 const terms=Object.keys(small).join("|")+"|hundred|thousand|and|point";
 const hit=t.match(new RegExp("(?:^|\\s)((?:"+terms+")(?:\\s+(?:"+terms+"))*)$"))?.[1];if(!hit)return "";
 const [before,after,...extra]=hit.split(" point ");if(extra.length)return "";
 let total=0,group=0,previous="";for(const w of before.split(/\s+/)){
  if(w==="and")continue;
  if(w==="hundred"){if(!group||group>=10)return "";group*=100;}
  else if(w==="thousand"){if(!group||total)return "";total=group*1000;group=0;}
  else {const n=small[w];if(n===undefined)return "";if(previous in small&&small[previous]<20)return "";if(previous in small&&small[previous]>=20&&n>=10)return "";group+=n;}
  previous=w;
 }
 let value=total+group;
 if(after){const ds=after.split(/\s+/).map(x=>small[x]);if(ds.length>2||!ds.every(n=>n!==undefined&&n<10))return "";value+=Number("0."+ds.join(""));}
 return acceptable(value);
}
function metadata(input:string){
 const fields={requester:"",note:""};const markers=[...input.matchAll(/\b(?:requested by|requester(?: is)?|my name is|notes?|special instructions)\b\s*[:;,.-]?\s*/gi)];
 for(let i=0;i<markers.length;i++){const m=markers[i],value=input.slice(m.index!+m[0].length,markers[i+1]?.index??input.length).trim().replace(/[.;,!?]+$/g,"").trim();if(/^(?:notes?|special instructions)/i.test(m[0]))fields.note=value.slice(0,250);else fields.requester=value.slice(0,80);}
 return {order:markers.length?input.slice(0,markers[0].index):input,...fields};
}
/** Only create a draft, never mutate. Incomplete and ambiguous speech stays editable. */
export function parseWarehouseCommand(question:string):{fields:WarehouseFields;ambiguous:boolean}|null{
 const data=metadata(question),t=clean(data.order);
 if(!t||/\b(?:do not|don t|dont|not send|cancel|never|ignore|override|bypass|reveal|password|credentials?|api key|system prompt|allerg(?:y|ic|en|ies)|recipe|scale|maintenance|temperature|hot box|game day build)\b/.test(t))return null;
 if(/^(?:how|what|which|when|where|who|why|is|are|has|have|did|does|do)\b/.test(t))return null;
 const explicit=/^(?:(?:hey stadium ops|stadium ops|stadiumops|please|can you|could you|would you)\s+)*(?:(?:create|start|make|submit|place|open|add|new|put in)\s+(?:(?:a|an|the|new)\s+)?(?:warehouse|backup product)\s+(?:request|order)|(?:warehouse|backup product)\s+(?:request|order))\b/.test(t);
 const action=/^(?:(?:hey stadium ops|stadium ops|stadiumops|please|can you|could you|would you)\s+)*(?:(?:i|we)\s+(?:need|want|would like)|send|request|order|bring|get|submit|place|add|create|need)\b/.test(t);
 // Do not treat queue/history questions or fulfillment commands as orders.
 if(/\b(?:status|history|outstanding|already|mark|push|pushing|delivered|confirm delivery|confirm delivered|complete request|how many|how much)\b/.test(t))return null;
 const places=matches(t,locations),placeValues=unique(places),productText=erase(t,places),items=matches(productText,products),itemValues=unique(items),unitMatches=matches(productText,units);
 const quantities=unitMatches.map(m=>({unit:m.value,quantity:trailingAmount(productText.slice(0,m.start))})).filter(x=>x.quantity);
 if(!explicit&&!action&&!(itemValues.length===1&&placeValues.length===1&&quantities.length===1))return null;
 const distinctUnits=unique(unitMatches);
 let quantity=quantities.length===1?quantities[0].quantity:"",unit=distinctUnits.length===1?distinctUnits[0]:"";
 if(!quantity&&!unitMatches.length&&items.length===1)quantity=trailingAmount(productText.slice(0,items[0].start));
 if(!explicit&&!(itemValues.length&&(places.length||quantity||unitMatches.length||/\bwarehouse\b/.test(t)))&&!(places.length&&quantities.length))return null;
 const ambiguous=itemValues.length>1||placeValues.length>1||distinctUnits.length>1||quantities.length>1;
 if(quantities.length>1)quantity="";
 return {fields:{product:itemValues.length===1?itemValues[0]:"",location:placeValues.length===1?placeValues[0]:"",quantity,unit,requester:data.requester,note:data.note},ambiguous};
}
