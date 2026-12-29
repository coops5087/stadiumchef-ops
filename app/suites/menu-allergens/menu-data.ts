// Source: 2026 MBS Suites Advanced Day Menu - MLS, printed pages 4–16.
// This is a menu-description reference, not a verified recipe/allergen matrix.
// Only explicitly named ingredients or dietary markers support "menu indicates".
// Never treat unlisted allergens, vegan, vegetarian or avoiding-gluten tags as absence.
import { matrixRows, type MatrixRow } from "./mls-matrix";
import { nflCategories } from "./nfl-menu";

export const majorAllergens = ["Milk","Egg","Fish","Crustacean Shellfish","Tree Nuts","Peanuts","Wheat","Soy","Sesame"] as const;
export type MajorAllergen = typeof majorAllergens[number];
type Marker = "Vegan" | "Vegetarian" | "Avoiding Gluten" | "Contains Nuts";
export type Item = {
  name: string;
  description: string;
  indicated: readonly MajorAllergen[];
  check: readonly MajorAllergen[];
  review: string;
  markers: readonly Marker[];
  note?: string;
  aliases?: string;
};
export type MenuEntry = Item & { id: string; category: string; page: number; menu: "MLS" | "NFL"; matrix: MatrixRow[]; sheetOnly?: boolean };
export type MenuCategory = { id: string; name: string; menu: "MLS" | "NFL"; section: "Food" | "Beverages"; entries: MenuEntry[] };
const item = (name: string, description: string, indicated: readonly MajorAllergen[] = [], check: readonly MajorAllergen[] = [], review = "", markers: readonly Marker[] = [], note?: string, aliases?: string): Item =>
  ({name,description,indicated,check,review,markers,note,aliases});
const milk = ["Milk"] as const;
const bread = ["Wheat","Egg","Milk","Soy","Sesame"] as const;
const bakery = ["Wheat","Egg","Milk","Soy","Tree Nuts","Peanuts","Sesame"] as const;
const sauce = ["Egg","Milk","Soy","Wheat","Fish","Sesame"] as const;
const popcorn = item("Bottomless Popcorn Bucket","Freshly popped buttered popcorn.",milk,["Soy"],"Confirm the butter or popcorn seasoning, oil and popping equipment.",["Vegetarian","Avoiding Gluten"]);
const chips = item("Potato Chips + Gourmet Dips","Kettle-style potato chips, roasted garlic Parmesan, dill pickle dip.",milk,["Egg","Soy","Wheat"],"Check chips, seasoning, both dip recipes and any shared fryer.",["Vegetarian","Avoiding Gluten"]);
const caesar = item("Classic Caesar Salad","Romaine lettuce, shaved Parmesan cheese, garlic croutons, Caesar dressing.",milk,["Wheat","Egg","Fish","Soy"],"Verify croutons and Caesar dressing (including possible anchovies and egg).");
const authentic = item("The Authentic","Turkey, ham, cheddar cheese, Swiss cheese, lettuce, tomatoes, red onions, Louie dressing, twisted wheat baguette.",["Milk","Wheat"],["Egg","Soy","Fish","Sesame"],"Check the dressing, bread, and deli meat supplier labels.",[],undefined,"turkey ham sandwich");
const franks = item("Beef Franks","Grilled beef franks, ketchup, mustard, relish, potato rolls.",[],bread,"Check the frank, potato roll and condiments, including mustard.",[],undefined,"hot dog hotdog");
const tenders = item("Chicken Tenders","Breaded tenderloins, barbecue sauce, honey mustard.",[],["Wheat","Egg","Milk","Soy","Sesame"],"Verify breading, both sauces, mustard and shared fryer.",[],undefined,"chicken fingers strips");
const cookies = item("Baker’s Cookie + Brownie Platter","Assortment of brownies, blondies, triple chocolate chip cookies and red velvet cookies.",[],bakery,"Confirm each baked good and chocolate supplier label, including the exact nuts.",["Vegetarian","Contains Nuts"],"Menu marks this platter as containing nuts; peanut/tree nut type is not specified.","cookies brownies dessert");
const dip = item("Buffalo Chicken Dip","Creamy Buffalo-style dip, smoked chicken, tortilla chips.",[],["Milk","Egg","Soy","Wheat"],"Verify the dairy/cheese base, Buffalo sauce and tortilla chips.");
const panzanella = item("Panzanella Salad","Red onions, heirloom tomatoes, bocconcini cheese, Thai basil, rustic bread, aged Champagne reduction.",milk,bread,"Check rustic bread and dressing/reduction.",["Vegetarian"]);
const chickenSalad = item("Chicken Salad Sandwich","Roasted chicken salad, herbs, peach marmalade, shredded carrots, green onion, celery, Boston Bib lettuce, croissant.",[],bread,"Verify chicken salad dressing, croissant, and celery.");
const shoulder = item("Pork Shoulder","12-hour smoked pork shoulder, house barbecue rub, pickled okra, cornbread, roasted corn on the cob, red onions, pickle spears.",[],["Wheat","Egg","Milk","Soy"],"Check cornbread, rub, pickling ingredients and any butter on corn.");
const burgers = item("Hand-Crafted Burger Sliders","Double stacked grilled Angus beef sliders, Louie dressing, diced onions, American cheese.",milk,bread,"Verify slider buns, Louie dressing and beef seasoning.",[],undefined,"mini double stacked burger hamburger");
const mac = item("Southern Three Cheese Mac","Cavatappi pasta, three cheese sauce.",milk,["Wheat","Egg","Soy"],"Verify pasta, thickener and cheese sauce.",[],undefined,"mac and cheese macaroni");
const cupcakes = item("Cupcakes","Vanilla and chocolate cupcakes.",[],bakery,"Review cake, frosting and chocolate labels and confirm peanut/tree nut cross-contact.",["Vegetarian"],"Menu states these are not prepared in a nut-free facility. This is a facility advisory, not an ingredient declaration.");
const wings = item("ATL Wings","Fried and tossed in choice of Buffalo, lemon pepper or Golden Spike seasoning, celery, blue cheese and ranch dressing.",milk,["Egg","Wheat","Soy","Sesame"],"Check each flavor, coating, both dressings and shared fryer.",[],undefined,"chicken wings buffalo wings");
const pretzels = item("Artisan Pretzels","Salted Bavarian pretzels, buttered pretzel rods, spicy mustard, cold beer cheese dip.",milk,bread,"Verify pretzels, beer cheese (including barley/gluten), and mustard.",["Vegetarian"]);
const snacks: Item[] = [
 item("Chilled Shrimp Cocktail","Poached Gulf shrimp, Tabasco, fresh lemon, zesty horseradish cocktail sauce.",["Crustacean Shellfish"],["Fish","Soy","Wheat"],"Verify the cocktail sauce, horseradish and seafood preparation surfaces.",["Avoiding Gluten"],undefined,"shellfish seafood prawns"),
 dip,
 item("Birria Mexican Pizza","Braised birria beef, Oaxaca cheese, cilantro, onions, fried jalapeños, flour tortilla, birria consommé.",milk,["Wheat","Soy","Egg"],"Check tortilla, consommé, and fried jalapeños."),
 item("Beef Empanadas","Spiced ground beef, potatoes, peas, carrots, cheddar cheese, chipotle crème fraîche, fried jalapeño.",milk,["Wheat","Egg","Soy"],"Check empanada dough, crème fraîche, seasonings and fryer."),
 item("Southern Fried Mushroom Sliders","Fried breaded oyster mushrooms, Southwest chipotle slaw, brioche bun.",[],bread,"Verify coating, brioche, slaw dressing and shared fryer. Oyster mushrooms are mushrooms, not shellfish.",["Vegetarian"]),
 popcorn,chips,pretzels,
 item("Georgia Grazing Board","Cured meats, cheeses, fresh and dried fruits, vegetables, pickled okra, peach marmalade, hummus, olives, sliced baguette, Parmesan cheese sticks.",milk,["Wheat","Egg","Soy","Sesame","Tree Nuts","Peanuts"],"Check hummus for tahini, breads, cheese sticks, prepared meats and shared board assembly."),
 item("Salsa & Guacamole Sampler","Guacamole, salsa verde, salsa roja, tortilla chips.",[],["Wheat","Soy"],"Review salsa and guacamole recipes, tortilla chips and shared fryer.",["Vegan","Avoiding Gluten"],undefined,"salsa guac"),
 item("White Bean Dip","Cannellini beans, lemon, garlic, fresh herbs, pita chips.",[],["Wheat","Sesame","Soy"],"Check pita chip ingredients and dip recipe.",["Vegan"]),
 item("Exotic Fruit Platter","Seasonal tropical coconut and exotic fruit, peach yogurt dip, honey.",milk,["Tree Nuts","Peanuts","Soy"],"Verify yogurt dip, fruit handling and coconut for guests with a coconut allergy.",["Vegetarian","Avoiding Gluten"]),
 item("Farmer’s Market Dips + Veggies","Farmstand vegetables, traditional hummus, sun-dried tomato pesto, buttermilk ranch dressing.",milk,["Sesame","Tree Nuts","Peanuts","Egg","Soy"],"Check hummus for tahini, pesto for nuts, and ranch recipe.",["Vegetarian","Avoiding Gluten"],undefined,"vegetables farmers market")
];
const salads: Item[] = [
 caesar,
 item("Classic Grilled Chicken Caesar Salad","Grilled chicken breast, crisp romaine lettuce, shaved Parmesan cheese, garlic croutons, Caesar dressing.",milk,["Wheat","Egg","Fish","Soy"],"Verify Caesar dressing (including possible anchovies and egg), croutons and chicken marinade."),
 item("Chinese Chicken Salad","Marinated chicken, carrots, scallions, mandarin oranges, cilantro, shredded cabbage, wonton chips, sesame ginger dressing.",["Sesame"],["Wheat","Egg","Soy","Peanuts","Fish"],"Review chicken marinade, wonton chips, and sesame ginger dressing."),
 item("BLT Salad","Romaine, bacon, cheddar cheese, tomatoes, buttermilk ranch dressing, croutons.",milk,["Egg","Wheat","Soy"],"Confirm ranch, croutons and bacon labels."),
 panzanella,chickenSalad,authentic,
];
const entrees: Item[] = [
 franks,tenders,mac,wings,burgers,
 item("Impossible Mini Burgers","Black bean Impossible mini burgers, Southwest chipotle slaw.",[],["Soy","Wheat","Egg","Milk","Sesame"],"Verify the specific plant-based patty, buns if served, and slaw dressing.",["Vegan"],undefined,"plant based burger vegan slider"),
 item("Moe’s Burritos, Chips + Salsa","Assortment of chicken, ground beef and veggie burritos, seasoned rice, black beans, shredded cheese, chips and salsa. Regular or junior.",milk,["Wheat","Soy","Egg","Sesame"],"Check each burrito filling, tortilla, chips and current supplier specifications."),
 shoulder,
 item("BBQ Sampler","12-hour smoked pork shoulder, smoked chicken, ribs, rope sausage, brisket, pickled okra, cornbread, roasted corn on the cob, red onions, pickle spears.",[],["Wheat","Egg","Milk","Soy"],"Check each meat and rub/sauce separately, sausage, cornbread and corn preparation."),
 item("Barbecue Brisket Sliders","14-hour Memphis-style smoked brisket, mini onion slider buns, Southwest chipotle slaw.",[],bread,"Verify buns, slaw dressing and barbecue preparation.",[],undefined,"bbq brisket sandwich"),
 item("Whiskey Glazed Short Ribs","Whiskey-glazed char-grilled short ribs, garlic mashed potatoes, horseradish cream, crispy onions.",milk,["Wheat","Soy","Egg","Fish"],"Review glaze, horseradish cream, potatoes and crispy onion coating."),
 item("Grilled Trio Board","Grilled chicken, lobster tails, 40oz ribeye, fingerling potatoes, grilled vegetables, red chimichurri, steak sauce.",["Crustacean Shellfish"],["Milk","Fish","Soy","Wheat"],"Check steak sauce, chimichurri, butter and marinades; confirm shared grill procedures.",["Avoiding Gluten"],undefined,"lobster seafood steak"),
 item("Chick-fil-A Sandwiches","Original recipe chicken, toasted buttery bun, dill pickle chips.",[],[...bread,"Peanuts"],"Confirm current restaurant allergen data, including oil, chicken breading and bun. Do not assume butter flavor identifies milk.",[],undefined,"chickfila chick fil a chicken sandwich")
];
const sweets: Item[] = [
 cookies,cupcakes,
 item("Deep Fried Beignets","Cognac peach sauce glaze, seasonal berries.",[],bakery,"Verify beignet dough, glaze and shared fryer.",["Vegetarian"]),
 item("Dark Chocolate Brownie Dessert Cups","Brownie pieces, dairy-free coconut whipped cream, seasonal berries.",[],bakery,"Confirm the brownie and chocolate specs and coconut topping; vegan and dairy-free wording does not establish allergen safety.",["Vegan"]),
 item("Chicago-Style Cheesecake","Traditional Chicago-style cheesecake, butter cookie crust, mixed berry compote.",milk,["Egg","Wheat","Soy","Tree Nuts","Peanuts"],"Verify cheesecake filling, butter cookie crust and compote.",["Avoiding Gluten"]),
 item("Crème Brûlée & Berries","Creamy custard, raspberry sauce, mixed berries, caramel.",[],["Milk","Egg","Soy"],"Confirm custard and caramel recipes, including dairy and egg.",["Vegetarian"],undefined,"creme brulee custard"),
 item("Center Pitch Confection Collection","Full-size chocolate soccer ball, chocolate-covered strawberries, assorted chocolate-covered pretzels and candies.",[],bakery,"Check each chocolate, pretzel and candy supplier label, including exact nuts.",["Vegetarian","Contains Nuts"],"Menu marks this collection as containing nuts; peanut/tree nut type is not specified.","candy chocolate soccer ball")
];
const kickoff = [popcorn,chips,caesar,authentic,{...franks,description:"Grilled beef franks, grilled onions, ketchup, mustard, relish, potato rolls."},tenders,cookies];
const favorites = [chips,dip,panzanella,chickenSalad,{...shoulder,description:"12-hour smoked pork shoulder, house barbecue rub, pickled okra, cornbread, roasted corn on the cob, pickle spears."},{...burgers,name:"Mini Double Stacked Hand-Crafted Burgers"},mac,cupcakes];
const eventDay: Item[] = [
 popcorn,chips,pretzels,caesar,
 {...dip,description:"Creamy Buffalo-style dip, smoked chicken, bleu cheese crumbles, tortilla chips.",indicated:milk,review:"Verify dip base, Buffalo sauce, bleu cheese and tortilla chips."},
 tenders,{...wings,description:"Fried and tossed in choice of Buffalo, lemon pepper or Golden Spike, blue cheese and ranch dressing."},
 kickoff[4],
 item("Plant-Based Chicken Tenders","Celery, vegan ranch (served with plant-based tenders).",[],["Wheat","Soy","Egg","Milk","Sesame"],"Verify the specific plant-based tender supplier label, ranch, celery and fryer.",["Vegan"]),
 item("Root Vegetable Kabobs","Beets, butternut squash, parsnips, chimichurri sauce.",[],["Soy","Sesame"],"Check the chimichurri recipe, preparation oil and shared equipment.",["Vegan"]),
 {...mac,markers:["Vegetarian"]},
 item("Potato Wedge Fries","Potato wedge fries; menu provides no further ingredients.",[],["Wheat","Milk","Soy"],"Check coating, seasoning, oil and shared fryer.",[],undefined,"french fries potatoes"),
 item("Sweet Potato Fries","Sweet potato fries; menu provides no further ingredients.",[],["Wheat","Milk","Soy"],"Check coating, seasoning, oil and shared fryer."),
 {...cookies,description:"Assortment of brownies, blondies, triple chocolate chip and red velvet cookies.",markers:["Vegetarian"],note:"Event-day page lists vegetarian only; the advanced-day version is marked contains nuts. Confirm the exact event-day products and nut types before use."},
];
const beverage = (name:string, description:string, review:string, check:readonly MajorAllergen[]=[], aliases?:string) => item(name,description,[],check,review,[],undefined,aliases);
const label = "Menu lists the product name only. Check current supplier ingredients, allergen statement and service garnishes.";
const beerReview = "Verify current manufacturer ingredients, including barley/gluten, wheat and any other ingredients, and shared beverage equipment.";
const wineReview = "Confirm current producer information, including sulfites and any processing aids, with the beverage team.";
const spiritsReview = "Verify current producer information, flavorings, mixers and garnishes. The menu does not provide allergen declarations.";
const packageReview = "Check every included beverage and mixer separately using current manufacturer labels; a package is not an allergen declaration.";
const beveragePackages = [
 beverage("Suite Bar Package","Dasani, Coca-Cola, Diet Coke, Sprite, house white/red wine, Miller Lite, Michelob ULTRA, Corona Extra, Creature Comforts Tropicália IPA, Tito’s, Lunazul Silver, Jack Daniel’s, club soda, tonic, Owen’s Ginger Beer and Margarita Mix, cranberry juice, lemons and limes.",packageReview,["Wheat"]),
 beverage("Super Suite Bar Package","Dasani, Coca-Cola, Diet Coke, Sprite, ginger ale, house white/red wine, Miller Lite, Michelob ULTRA, Corona Extra, Peroni, Creature Comforts Tropicália IPA, High Noon Lime/Pineapple, Tito’s, Bombay Sapphire, Bacardí Superior, Lunazul Silver, Jack Daniel’s, club soda, tonic, Owen’s Ginger Beer, Margarita Mix and Espresso Martini Mix, cranberry juice, lemons and limes.",packageReview,["Wheat"]),
 beverage("Mimosa Package","La Marca Prosecco and orange juice.",packageReview),
 beverage("Classic Beverage Package","Dasani, Coca-Cola, Diet Coke, Sprite, Miller Lite, Michelob ULTRA, Corona Extra and Sweetwater 420.",packageReview,["Wheat"]),
 beverage("Zero Proof Zone","Dasani, Coca-Cola, Coca-Cola Zero Sugar, Sprite, Gold Peak Sweet Tea and Topo Chico Sabores Tangerine with Ginger Extract.",packageReview),
];
const namedBeverages = (names:string[], type:string, review=label, check:readonly MajorAllergen[]=[]):Item[] => names.map(name=>beverage(name,type,review,check));
const nonAlcoholic = [
 ...namedBeverages(["Coca-Cola","Coca-Cola Zero Sugar","Diet Coke","Sprite","Seagram’s Ginger Ale","Gold Peak Sweet Tea"],"Soft drink"),
 ...namedBeverages(["Red Bull","Red Bull Sugar-Free"],"Energy drink"),
 ...namedBeverages(["Cranberry Juice","Orange Juice","Pineapple Juice"],"Juice"),
 ...namedBeverages(["Dasani Bottled Water","Glacéau Smartwater","San Pellegrino Sparkling Water","Topo Chico Sabores Tangerine Ginger Sparkling"],"Bottled water"),
 ...namedBeverages(["Regular Coffee","Decaffeinated Coffee","Hot Tea"],"Hot beverage","Verify pods, any creamers or sweeteners, and shared preparation equipment."),
 beverage("Hot Chocolate","Hot beverage service.","Check the specific cocoa pod, preparation milk or creamer, and shared equipment.",["Milk","Soy"]),
];
const beers = [
 ...namedBeverages(["Bud Light","Coors Light","Michelob ULTRA","Miller Lite","Yuengling","Corona Extra","Modelo Lager","Peroni","Stella Artois","Blue Moon Belgium White Ale","Kona Big Wave Golden Ale","Creature Comforts Tropicália IPA","Sweetwater 420 Extra Pale Ale","Athletic Run Wild IPA Non-Alcoholic"],"Beer",beerReview,["Wheat"]),
 ...namedBeverages(["Topo Chico Ranch Water"],"Hard seltzer",label),
 ...namedBeverages(["Cutwater Lemon Drop Martini","High Noon Vodka Seltzer Lime","High Noon Vodka Seltzer Pineapple"],"Canned cocktail",label),
];
const wines = [
 ...namedBeverages(["La Marca Prosecco","Veuve Clicquot Yellow Label Brut","Belleruche Rosé"],"Sparkling / Rosé",wineReview),
 ...namedBeverages(["Benvolio Friuli","Terra d’Oro","Santa Margherita"],"Pinot Grigio",wineReview),
 ...namedBeverages(["Liquid Light","Kim Crawford","Quattro Theory"],"Sauvignon Blanc",wineReview),
 ...namedBeverages(["Columbia Crest Grand Estates Chardonnay","Kendall-Jackson Vintner’s Reserve","Stags’ Leap Wine Cellars Karia"],"Chardonnay",wineReview),
 ...namedBeverages(["Meiomi","Joel Gott","Belle Glos Clark & Telephone Vineyard"],"Pinot Noir",wineReview),
 ...namedBeverages(["14 Hands","Napa Cellars"],"Merlot",wineReview),
 ...namedBeverages(["Columbia Crest Grand Estates Cabernet Sauvignon","Josh North Coast","Iron & Sand","Justin"],"Cabernet Sauvignon",wineReview),
 ...namedBeverages(["The Show"],"Malbec",wineReview),
 ...namedBeverages(["Complicated","Chaos Theory"],"Red blend",wineReview),
];
const spirits = [
 ...namedBeverages(["Svedka","Tito’s Handmade","Cîroc","Grey Goose"],"Vodka",spiritsReview),
 ...namedBeverages(["Bombay Sapphire","Hendrick’s"],"Gin",spiritsReview),
 ...namedBeverages(["Bacardí Superior","Captain Morgan Spiced"],"Rum",spiritsReview),
 ...namedBeverages(["Lunazul Silver","Herradura Reposado","Patrón Silver","Casamigos Reposado"],"Tequila",spiritsReview),
 ...namedBeverages(["WhistlePig Piggy Back","Jack Daniel’s","Crown Royal","Woodford Reserve"],"Whiskey",spiritsReview),
 ...namedBeverages(["Dewar’s 12 Year","The Glenlivet 12 Year","The Macallan 12 Year"],"Scotch",spiritsReview),
 ...namedBeverages(["Hennessy VS"],"Cognac",spiritsReview),
 ...namedBeverages(["Aperol"],"Liqueur",spiritsReview),
 beverage("Bloody Mary Mix","Bar supply.","Verify specific mix label, including possible Worcestershire/anchovies, and garnishes.",["Fish","Soy","Wheat"]),
 ...namedBeverages(["Owen’s Margarita Mix","Owen’s Espresso Martini Mix","Owen’s Ginger Beer","Cranberry Juice","Orange Juice","Pineapple Juice","Seagram’s Tonic Water","Seagram’s Club Soda","Lemons + Limes"],"Bar supply"),
];
function category(id:string,name:string,section:"Food"|"Beverages",page:number,items:Item[],secondPageAt?:number):MenuCategory {
 return {id,name,section,menu:"MLS",entries:items.map((entry,index)=>({...entry,check:entry.check.filter(a=>!entry.indicated.includes(a)),id:id+"-"+(index+1),category:name,menu:"MLS",matrix:[],page:page+(secondPageAt!==undefined&&index>=secondPageAt?1:0)}))};
}
const originalCategories: MenuCategory[] = [
 category("snacks","Snacks + Appetizers","Food",6,snacks,5),
 category("salads","Salads + Sandwiches","Food",8,salads),
 category("entrees","Entrées","Food",9,entrees),
 category("sweets","Sweet Treats","Food",10,sweets),
 category("event-day","Event Day Menu","Food",16,eventDay),
 category("kickoff","Kickoff Classic Package","Food",4,kickoff),
 category("game-day","Game Day Favorites Package","Food",5,favorites),
 category("beverage-packages","Beverage Packages","Beverages",11,beveragePackages),
 category("non-alcoholic","Non-Alcoholic","Beverages",12,nonAlcoholic),
 category("beer","Beer, Seltzers + Canned Cocktails","Beverages",13,beers),
 category("wine","Wine","Beverages",14,wines),
 category("spirits","Spirits + Mixers","Beverages",15,spirits),
];
// Preserve all original menu entries and IDs. Add sheet-listed wing flavors and
// sheet-only items, without inventing recipe descriptions or menu availability.
const mlsFlavors = (["Buffalo","Lemon Pepper","Golden Spike"] as const).map(flavor=>({...wings,name:"ATL Wings - "+flavor,description:"Fried wings tossed in "+flavor+" seasoning, served with celery, blue cheese and ranch dressing.",review:"Verify the exact "+flavor+" seasoning, coating, dressings and fryer."}));
const flavorCategory=category("mls-wing-flavors","ATL Wings — Individual Flavors","Food",9,mlsFlavors);
const additions=category("mls-matrix-additions","Allergen Spreadsheet Additions","Food",0,[
 item("Mediterranean Crudité Platter","Listed in the MLS allergen spreadsheet; not described in the supplied MLS menu PDF.",[],[],"Verify current availability and complete recipe/labels.",[],undefined,"crudite vegetables"),
 item("Nothing Bundt Cakes Bundlets","Listed in the MLS allergen spreadsheet; not described in the supplied MLS menu PDF.",[],[],"Verify current availability, specific flavor and supplier labels."),
]);
additions.entries=additions.entries.map(e=>({...e,sheetOnly:true}));
export const menuCategories: MenuCategory[] = [...originalCategories,flavorCategory,additions,...nflCategories].map(c=>({...c,entries:c.entries.map(e=>({...e,matrix:matrixRows(e.name,e.menu)}))}));
export const menuEntries=menuCategories.flatMap(c=>c.entries);
export function normalizeSearch(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();}
export function matchesMenu(entry:MenuEntry,query:string){
 const normalized=normalizeSearch(query);
 const text=normalizeSearch([entry.name,entry.category,entry.menu,entry.description,entry.aliases||""].join(" "));
 return normalized.split(/\s+/).every(word=>text.includes(word));
}
