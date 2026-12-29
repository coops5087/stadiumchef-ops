// Exact nonblank allergen markings from Allergen_MLS2026.xlsx, Sheet1. Blank cells are unknown. No legend supplied for (YES).
export type MatrixRow = { row: number; name: string; yes: readonly string[]; conditional: readonly string[] };
export const matrixAllergens = ["Milk", "Egg", "Fish", "Shellfish", "Tree Nuts", "Peanuts", "Wheat", "Soy", "Sesame"] as const;
export const mlsMatrix: readonly MatrixRow[] = [
  {"row": 2, "name": "Bottomless Popcorn Bucket", "yes": [], "conditional": []},
  {"row": 3, "name": "Potato Chips & Gourmet Dips", "yes": ["Milk", "Egg"], "conditional": ["Wheat"]},
  {"row": 4, "name": "Salsa & Guacamole Sampler", "yes": [], "conditional": []},
  {"row": 5, "name": "Artisan Pretzels", "yes": ["Milk", "Wheat"], "conditional": []},
  {"row": 6, "name": "Georgia Grazing Board", "yes": ["Milk", "Wheat"], "conditional": ["Sesame"]},
  {"row": 7, "name": "Exotic Fruit Platter", "yes": ["Milk"], "conditional": []},
  {"row": 8, "name": "White Bean Dip", "yes": ["Wheat"], "conditional": []},
  {"row": 9, "name": "Chilled Shrimp Cocktail", "yes": ["Shellfish"], "conditional": []},
  {"row": 10, "name": "Mediterranean Crudite Platter", "yes": ["Milk", "Egg", "Wheat", "Sesame"], "conditional": []},
  {"row": 11, "name": "Buffalo Chicken Dip", "yes": ["Milk", "Wheat"], "conditional": []},
  {"row": 12, "name": "Birria Mexican Pizza", "yes": ["Milk", "Wheat"], "conditional": []},
  {"row": 13, "name": "Beef Empanadas", "yes": ["Milk", "Wheat"], "conditional": []},
  {"row": 14, "name": "Potato Wedge Fries", "yes": ["Wheat"], "conditional": []},
  {"row": 15, "name": "Sweet Potato Fries", "yes": ["Wheat"], "conditional": []},
  {"row": 16, "name": "Classic Caesar Salad", "yes": ["Milk", "Egg", "Fish", "Wheat"], "conditional": []},
  {"row": 17, "name": "Classic Grilled Chicken Caesar Salad", "yes": ["Milk", "Egg", "Fish", "Wheat"], "conditional": []},
  {"row": 18, "name": "BLT Salad", "yes": ["Milk", "Egg", "Wheat"], "conditional": []},
  {"row": 19, "name": "Chinese Chicken Salad", "yes": ["Wheat"], "conditional": []},
  {"row": 20, "name": "Panzanella Salad", "yes": ["Milk", "Wheat"], "conditional": []},
  {"row": 22, "name": "Chicken Salad Sandwich", "yes": ["Milk", "Egg", "Wheat"], "conditional": []},
  {"row": 23, "name": "The Authentic", "yes": ["Milk", "Egg", "Wheat"], "conditional": []},
  {"row": 24, "name": "Beef Franks", "yes": ["Wheat"], "conditional": []},
  {"row": 25, "name": "Chicken Tenders", "yes": ["Milk", "Egg", "Wheat"], "conditional": []},
  {"row": 26, "name": "Plant Based Chicken Tenders", "yes": ["Wheat", "Soy"], "conditional": []},
  {"row": 27, "name": "Southern Three Cheese Mac", "yes": ["Milk", "Egg", "Wheat"], "conditional": []},
  {"row": 28, "name": "ATL Wings - Buffalo", "yes": ["Milk"], "conditional": ["Wheat"]},
  {"row": 29, "name": "ATL Wings - Lemon Pepper", "yes": ["Milk"], "conditional": ["Wheat"]},
  {"row": 30, "name": "ATL Wings - Golden Spike", "yes": ["Milk"], "conditional": ["Wheat"]},
  {"row": 31, "name": "Mini Hand-Crafted Burgers", "yes": ["Milk", "Egg", "Wheat"], "conditional": []},
  {"row": 32, "name": "Impossible Mini Burgers", "yes": ["Wheat", "Soy", "Sesame"], "conditional": []},
  {"row": 33, "name": "Moes Burritos, Chips and Salsa", "yes": ["Milk", "Wheat", "Soy"], "conditional": []},
  {"row": 34, "name": "Pork Shoulder", "yes": ["Milk", "Egg", "Wheat"], "conditional": []},
  {"row": 35, "name": "BBQ Sampler", "yes": ["Milk", "Egg", "Wheat"], "conditional": []},
  {"row": 36, "name": "BBQ Brisket Sliders", "yes": ["Milk", "Egg", "Wheat", "Soy"], "conditional": []},
  {"row": 37, "name": "Whiskey Glazed Short Ribs", "yes": ["Milk", "Wheat"], "conditional": []},
  {"row": 38, "name": "Chick-Fil-A Sandwiches", "yes": [], "conditional": []},
  {"row": 39, "name": "Bakers Cookies and Brownies Platter", "yes": ["Milk", "Egg", "Tree Nuts", "Wheat"], "conditional": ["Peanuts"]},
  {"row": 40, "name": "Cupcakes", "yes": ["Milk", "Egg", "Wheat"], "conditional": ["Tree Nuts", "Peanuts"]},
  {"row": 41, "name": "Deep Fried Beignets", "yes": ["Milk", "Egg", "Wheat", "Soy"], "conditional": []},
  {"row": 42, "name": "Nothing Bundt Cakes Bundlets", "yes": ["Milk", "Egg", "Wheat"], "conditional": []},
  {"row": 43, "name": "Dark Chocolate Dessert Cups", "yes": ["Wheat"], "conditional": []},
  {"row": 44, "name": "Chicago-Style Cheesecake", "yes": ["Milk", "Egg", "Wheat"], "conditional": []}
];

// Explicit name aliases reviewed against menu descriptions. Never use fuzzy matching
// for allergen evidence. NFL matches are reference-only, not NFL declarations.
const rowNames: Record<string, number[]> = {
  "Bottomless Popcorn Bucket":[2], "Potato Chips + Gourmet Dips":[3], "Potato Chips & Gourmet Dips":[3],
  "Salsa & Guacamole Sampler":[4], "Artisan Pretzels":[5], "Georgia Grazing Board":[6],
  "Exotic Fruit Platter":[7], "White Bean Dip":[8], "Chilled Shrimp Cocktail":[9],
  "Mediterranean Crudité Platter":[10], "Buffalo Chicken Dip":[11], "Birria Mexican Pizza":[12],
  "Beef Empanadas":[13], "Potato Wedge Fries":[14], "Sweet Potato Fries":[15],
  "Classic Caesar Salad":[16], "Classic Grilled Chicken Caesar Salad":[17], "Grilled Chicken Caesar Salad":[17],
  "BLT Salad":[18], "Chinese Chicken Salad":[19], "Panzanella Salad":[20],
  "Chicken Salad Sandwich":[22], "The Authentic":[23], "Beef Franks":[24], "Chicken Tenders":[25],
  "Plant-Based Chicken Tenders":[26], "Southern Three Cheese Mac":[27], "Three Cheese Mac":[27],
  "ATL Wings - Buffalo":[28], "ATL Wings - Lemon Pepper":[29], "ATL Wings - Golden Spike":[30],
  "Hand-Crafted Burger Sliders":[31], "Mini Double Stacked Hand-Crafted Burgers":[31], "Mini Hand-Crafted Burgers":[31],
  "Impossible Mini Burgers":[32], "Moe’s Burritos, Chips + Salsa":[33], "Moe’s Burritos, Chips and Salsa":[33],
  "Pork Shoulder":[34], "BBQ Sampler":[35], "Barbecue Brisket Sliders":[36], "BBQ Brisket Sliders":[36],
  "Whiskey Glazed Short Ribs":[37], "Whiskey-Glazed Char-Grilled Short Ribs":[37],
  "Chick-fil-A Sandwiches":[38], "Baker’s Cookie + Brownie Platter":[39], "Bakers Cookies and Brownies Platter":[39],
  "Cupcakes":[40], "Deep Fried Beignets":[41], "Nothing Bundt Cakes Bundlets":[42],
  "Dark Chocolate Brownie Dessert Cups":[43], "Chicago-Style Cheesecake":[44],
};
export function matrixRows(name:string,menu:"MLS"|"NFL"): MatrixRow[] {
  const rows = name==="ATL Wings" ? (menu==="MLS"?[28,29,30]:[28,29]) : rowNames[name] || [];
  return rows.flatMap(row=>mlsMatrix.filter(r=>r.row===row));
}
export function matrixCaution(name:string,menu:"MLS"|"NFL"):string|undefined {
  if (name==="Chinese Chicken Salad") return "Menu names sesame ginger dressing; the MLS sheet leaves Sesame blank. Treat the menu’s sesame indication seriously and verify the recipe.";
  if (name==="Bottomless Popcorn Bucket") return "Menu describes buttered popcorn but the MLS sheet marks no allergens. Verify actual butter or flavoring.";
  if (name==="Chicago-Style Cheesecake" && menu==="MLS") return "MLS menu says Avoiding Gluten, but the MLS sheet marks Wheat YES. Do not use the menu marker as an allergy assurance.";
  if (name==="Potato Chips + Gourmet Dips" || name==="Potato Chips & Gourmet Dips") return "Menu indicates avoiding gluten; the MLS sheet marks Wheat (YES). Confirm the meaning and both dip recipes.";
  if (name==="ATL Wings" && menu==="NFL") return "The NFL menu includes Dirty Bird, not Golden Spike. The MLS sheet lists Buffalo and Lemon Pepper only as applicable named cross-references; Dirty Bird must be verified separately.";
  if (name==="White Bean Dip" && menu==="NFL") return "MLS menu uses pita chips; NFL à la carte uses naan and MVP uses tortilla chips. Confirm the actual accompaniment and dip.";
  if (name==="Chick-fil-A Sandwiches" && menu==="NFL") return "NFL menu specifies housemade chicken. MLS sheet has no marked allergens; verify the NFL preparation.";
  return undefined;
}
