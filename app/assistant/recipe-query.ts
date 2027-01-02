import {trailingAmount} from "./warehouse-command";

// Interpret natural requests locally, without inventing recipes or using a paid model.
const unitAliases:Record<string,string>={
 gallon:"gallon",gallons:"gallon",gal:"gallon",gals:"gallon",
 quart:"quart",quarts:"quart",qt:"quart",qts:"quart",
 cup:"cup",cups:"cup",serving:"serving",servings:"serving",portion:"serving",portions:"serving",
 each:"each",pound:"pound",pounds:"pound",lb:"pound",lbs:"pound",ounce:"ounce",ounces:"ounce",oz:"ounce",
 dozen:"dozen",dozens:"dozen",
};
export const recipeUnit=(s:string)=>unitAliases[s.trim().toLowerCase()]??s.trim().toLowerCase();
const unitPattern=Object.keys(unitAliases).sort((a,b)=>b.length-a.length).join("|");
const numberWord="zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|and|point";
const wordAmount="(?:negative[ -]+|minus[ -]+)?(?:"+numberWord+")(?:(?:[ -]+)(?:"+numberWord+"))*";
const numericAmount="[-+]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|[-+]?\\.\\d+";
const amountPattern="(?:"+numericAmount+"|"+wordAmount+"|an?|half)";
const pattern=()=>new RegExp("(?<![a-z0-9.,])("+amountPattern+")[\\s-]*("+unitPattern+")\\b","gi");

export function readRecipeQuery(question:string){
 const text=question.toLowerCase().replace(/[−–—]/g,"-");
 const targets=[...text.matchAll(pattern())].map(m=>{
  const raw=m[1].replace(/,/g,"");
  const amount=/^[-+]?\d*\.?\d+$/.test(raw)?Number(raw):/^(?:negative|minus)\b/.test(raw)?NaN:Number(trailingAmount(raw.replace(/-/g," "),10000));
  return {amount,unit:recipeUnit(m[2])};
 });
 return {targets,nameText:text.replace(pattern()," ")};
}
export function hasRecipeYield(question:string){return pattern().test(question);}

const filler=new Set("scale scaled scaling recipe recipes commanders commander test testing stadiumops please can could would will you i me my we our us want need like show give get pull up find look make prepare prepare a an the to of for in into at as with how much many do does should enough yield yields batch batches sized size is it be what whats what's".split(" "));
function tokens(value:string,query=false){
 const normalized=value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
  .replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ")
  // This is a name alias, not a change to any ingredients.
  .replace(/\b(?:caesar|cesar|ceasar|caeser|seasar)\b/g,"caesar")
  .replace(/\bcaesar\s+salad\s+dressing\b/g,"caesar dressing");
 return normalized.trim().split(/\s+/).filter(w=>w&&(!query||!filler.has(w)));
}
function closeWord(a:string,b:string){
 if(a===b)return true;
 // One ordinary transcription/spelling error in a substantial word.
 if(Math.min(a.length,b.length)<5||Math.abs(a.length-b.length)>1)return false;
 if(a.length===b.length){
  const diff=[...a].map((c,i)=>c===b[i]?-1:i).filter(i=>i>=0);
  return diff.length===1||(diff.length===2&&diff[1]===diff[0]+1&&a[diff[0]]===b[diff[1]]&&a[diff[1]]===b[diff[0]]);
 }
 const [short,long]=a.length<b.length?[a,b]:[b,a];
 for(let i=0;i<long.length;i++)if(long.slice(0,i)+long.slice(i+1)===short)return true;
 return false;
}
function scoreName(query:string[],name:string[]){
 if(!query.length||query.length>name.length)return -1;
 if(query.join(" ")===name.join(" "))return 100;
 const remaining=[...name];let errors=0;
 for(const word of query){
  let i=remaining.indexOf(word);
  if(i<0){i=remaining.findIndex(candidate=>closeWord(word,candidate));if(i<0||++errors>1)return -1;}
  remaining.splice(i,1);
 }
 // Never choose a recipe merely because it shares one token in a longer request.
 // Short matches are offered only when unambiguous.
 return remaining.length?errors?-1:60:errors?80:90;
}
export function matchRecipe<T extends {name:string}>(nameText:string,recipes:readonly T[]){
 const query=tokens(nameText,true);
 const ranked=recipes.map(recipe=>({recipe,score:scoreName(query,tokens(recipe.name))})).filter(x=>x.score>=0);
 const best=Math.max(-1,...ranked.map(x=>x.score));
 return ranked.filter(x=>x.score===best).map(x=>x.recipe);
}
