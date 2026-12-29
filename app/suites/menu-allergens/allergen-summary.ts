// Display only evidence in the supplied menus and allergen sheet.
// Illustrative recipe/label checks remain in source data, not in the staff-facing list.
import type { MenuEntry } from "./menu-data";

const order=["Milk","Egg","Fish","Crustacean Shellfish","Shellfish","Tree Nuts","Peanuts","Nuts (Type Unspecified)","Wheat","Soy","Sesame","Mustard","Celery","Coconut"];
function ordered(values:Iterable<string>):string[] {
  return [...new Set(values)].sort((a,b)=>order.indexOf(a)-order.indexOf(b)||a.localeCompare(b));
}
export function allergenSummary(entry:MenuEntry) {
  const listed=new Set<string>(entry.indicated);
  if(entry.markers.includes("Contains Nuts")) listed.add("Nuts (Type Unspecified)");
  // On a parent dish with multiple flavor rows, only shared MLS YES marks
  // are listed. Flavor-dependent markings stay in the verification group.
  if(entry.menu==="MLS" && entry.matrix.length){
    for(const allergen of entry.matrix[0].yes){
      if(entry.matrix.every(row=>row.yes.includes(allergen))) listed.add(allergen);
    }
  }
  // These are explicitly named ingredients, not guessed recipe components.
  for(const ingredient of ["Mustard","Celery","Coconut"]){
    if(new RegExp("\\b"+ingredient+"\\b","i").test(entry.description)) listed.add(ingredient);
  }
  const verify=new Set(entry.matrix.flatMap(row=>[...row.yes,...row.conditional]).filter(a=>!listed.has(a)));
  // A generic sheet Shellfish marking is broader than crustacean shellfish.
  // Combine overlapping listed marks without narrowing the broader marking.
  if(listed.has("Shellfish")){listed.delete("Crustacean Shellfish");verify.delete("Crustacean Shellfish");}
  const note=entry.name==="ATL Wings" 
    ? "See Individual Wing Flavors"+(entry.menu==="NFL"?" · Dirty Bird Unverified":"")
    : entry.note?.includes("nut-free facility")?"Not Prepared In A Nut-Free Facility"
    : entry.name==="Chinese Chicken Salad"?"Sesame Dressing Listed"
    : entry.name==="Bottomless Popcorn Bucket"?"Buttered Popcorn Listed"
    : entry.name==="Chicago-Style Cheesecake"&&entry.menu==="MLS"?"Wheat Listed Despite Avoiding-Gluten Marker"
    : undefined;
  return {listed:ordered(listed),verify:ordered(verify),note};
}
