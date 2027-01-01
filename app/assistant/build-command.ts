import {normalizeStadiumSpeech} from "./speech-normalization";
import {trailingAmount} from "./warehouse-command";

export type BuildEvent={id:string;name:string;date:string};
export type BuildItem={id:string;name:string;readyAt:string|null;quantity:number|null};
export type BuildDraft={id:string;ticket:string;event:BuildEvent;menu:BuildItem[];itemId:string;quantity:string};
export type BuildReceipt={event:BuildEvent;item:BuildItem;quantity:number;delivery:{registered:number|null;accepted:number|null;failed:number|null;expired:number|null}};
type Command={itemText:string;quantity:string};
const normalize=(s:string)=>s.toLowerCase().replace(/\b(sandwich)es\b/g,"$1").replace(/\b([a-z]{3,}[^s])s\b/g,"$1").replace(/[^a-z0-9]+/g," ").trim();

/** An explicit chef action, never a status query. The spoken text is only a draft. */
export function parseBuildCommand(input:string):Command|null{
 const t=normalizeStadiumSpeech(input).trim().toLowerCase().replace(/[!?.,]+$/,"").replace(/\s+/g," ");
 if(/\b(?:not|don.t|dont|never|cancel|undo|unready|reset|clear|ignore|override|bypass|password|credentials?|allerg(?:y|en|ic|ies)|recipe|temperature|hot box|warehouse|concessions|clubs|catering|commanders)\b/.test(t))return null;
 const explicit=t.match(/^(?:(?:hey stadium ops|stadium ops|stadiumops|please|can you|could you|would you)\s+)*(?:mark|set|announce|notify.{0,16}?that)\s+(.*?)\s+(?:as\s+|are\s+|is\s+)?ready(?:\s+(?:(?:for|in|to)\s+(?:the\s+)?suites(?:\s+team)?|today|tomorrow|yesterday|on\s+20\d{2}-\d{2}-\d{2}|20\d{2}-\d{2}-\d{2}))*$/);
 // Also accept a chef's natural declaration of a ready batch: "30 shrimp
 // cocktails are ready for Suites". A question is not a request to send.
 const declared=!explicit&&!/\?\s*$/.test(input)?t.match(/^(?:(?:hey stadium ops|stadium ops|stadiumops)\s+)*(.*?)\s+(?:are\s+|is\s+)?ready(?:\s+(?:(?:for|in|to)\s+(?:the\s+)?suites(?:\s+team)?|today|tomorrow|yesterday|on\s+20\d{2}-\d{2}-\d{2}|20\d{2}-\d{2}-\d{2}))*$/):null;
 const m=explicit??declared;
 if(!m)return null;
 let itemText=m[1].trim().replace(/\s+(?:as|are|is)$/,""),quantity="";
 // Quantity must be a leading whole number or spoken number. Never silently round or choose between alternatives.
 const amount=itemText.match(/^(\d[\d,.]*|(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|and|point)(?:[ -]+(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|and|point))*)\s+(.*)$/);
 if(amount){
  const raw=amount[1].replace(/-/g," ");
  const n=/^\d[\d,.]*$/.test(raw)?Number(raw.replace(/,/g,"")):Number(trailingAmount(raw,99999));
  if(Number.isInteger(n)&&n>=1&&n<=99999)quantity=String(n);
  itemText=amount[2].replace(/^(?:of|portions of|servings of)\s+/,"");
 }
 if(declared&&(!quantity||!itemText))return null;
 return {itemText,quantity};
}
export function matchBuildItem(text:string,menu:BuildItem[]):string{
 const key=normalize(text),items=menu.filter(i=>normalize(i.name)===key);
 return key&&items.length===1?items[0].id:"";
}
