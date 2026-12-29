// Source: 2026 NFL MENU Suites EXCEL.pdf, PDF pages 1–8.
// MLS matrix matches are cross-references only, not NFL allergen verification.
import type { Item, MenuCategory, MajorAllergen } from "./menu-data";

const n=(name:string,description:string,indicated:readonly MajorAllergen[]=[],check:readonly MajorAllergen[]=[],review="Confirm the complete recipe, preparation and supplier labels.",markers:Item["markers"]=[],aliases?:string):Item=>({name,description,indicated,check,review,markers,aliases});
const milk=["Milk"] as const;
const bread=["Wheat","Egg","Milk","Soy","Sesame"] as const;
const bakery=["Wheat","Egg","Milk","Soy","Tree Nuts","Peanuts","Sesame"] as const;
const sauce=["Egg","Milk","Soy","Wheat","Fish","Sesame"] as const;
const fries=["Wheat","Milk","Soy"] as const;
const gf=["Vegetarian","Avoiding Gluten"] as const;
const veggie=["Vegetarian"] as const;
const vegan=["Vegan"] as const;
const popcorn=n("Bottomless Popcorn Bucket","Freshly popped buttered popcorn.",milk,["Soy"],"Check butter or flavoring, oil and popcorn equipment.",gf);
const bananaPop=n("Banana Pudding Popcorn","Buttery popcorn coated in sweet banana pudding flavor with creamy vanilla wafer.",[],bakery,"Check popcorn coating and wafer ingredients, including actual dairy and wheat.");
const wingPop=n("Triple Wing Threat Popcorn","Popcorn tossed with ranch, lemon pepper and Buffalo seasoning.",[],sauce,"Check all three seasoning labels and oil.");
const chips=n("Potato Chips & Gourmet Dips","Kettle-style potato chips, roasted garlic Parmesan, dill pickle dip.",milk,["Egg","Soy","Wheat"],"Check chips, seasoning, both dips and shared fryer.",gf);
const salsa=n("Salsa & Guacamole Sampler","Guacamole, salsa verde, salsa roja, tortilla chips.",[],["Wheat","Soy"],"Check salsa, guacamole and chip labels.",["Vegan","Avoiding Gluten"]);
const pretzels=n("Artisan Pretzels","Salted Bavarian pretzels, pretzel bites, buttered pretzel rods, spicy mustard, cold beer cheese dip.",milk,bread,"Check all pretzels, beer cheese, mustard and gluten from beer.",veggie);
const grazing=n("Georgia Grazing Board","Cured meats, cheeses, fresh and dried fruits, vegetables, pickled okra, peach marmalade, hummus, olives, sliced baguette, Parmesan cheese sticks and chocolate-covered pretzels.",milk,bakery,"Check hummus for tahini, breads, meats and chocolate-covered pretzels; this differs from the MLS board.");
const wedge=n("Potato Wedge Fries","Potato wedge fries; listed as event-day only.",[],fries,"Check coating, seasoning, oil and shared fryer.",[],"french fries potatoes");
const sweet=n("Sweet Potato Fries","Sweet potato fries; listed as event-day only.",[],fries,"Check coating, seasoning, oil and shared fryer.");
const roots=n("Root Vegetable Kabobs","Beets, butternut squash, parsnips and chimichurri; listed as event-day only.",[],["Soy","Sesame"],"Check chimichurri, preparation oil and equipment.");
const fruit=n("Exotic Fruit Platter","Seasonal tropical coconut and exotic fruit, peach yogurt dip.",milk,["Tree Nuts","Peanuts","Soy"],"Verify yogurt dip and coconut; check shared preparation.");
const bean=n("White Bean Dip","Cannellini beans, lemon, garlic, herbs and naan bread.",[],bread,"Confirm naan ingredients and dip preparation.",vegan);
const shrimp=n("Chilled Shrimp Cocktail","Poached Gulf shrimp, Tabasco, lemon, horseradish cocktail sauce.",["Crustacean Shellfish"],["Fish","Soy","Wheat"],"Check cocktail sauce and seafood handling.",[],"prawns shellfish seafood");
const crudite=n("Mediterranean Crudité Platter","Chipotle hummus, green goddess hummus, housemade baba ghanoush, mixed olives, fried naan, feta and vegetables.",milk,["Sesame","Wheat","Egg","Soy"],"Check each hummus, baba ghanoush, fried naan and fryer.",[],"crudite vegetables");
const dip=n("Buffalo Chicken Dip","Creamy Buffalo-style dip, smoked chicken, celery, blue cheese crumbles, green onions.",milk,["Egg","Soy","Wheat"],"Verify Buffalo sauce and dip base.");
const pizza=n("Birria Mexican Pizza","Braised birria beef, Oaxaca cheese, cilantro, onions, fried jalapeños, flour tortilla, birria consommé.",milk,["Wheat","Soy","Egg"],"Check tortilla, consommé and fried jalapeños.");
const emp=n("Beef Empanadas","Spiced beef, diced potatoes, peas, carrots, cheddar, fried jalapeño and chipotle crème fraîche.",milk,["Wheat","Egg","Soy"],"Check pastry, seasonings and fryer.");
const mushroom=n("Southern Fried Mushroom Slider","Fried breaded oyster mushrooms, Southwest chipotle slaw, brioche bun.",[],bread,"Verify coating, bun, dressing and fryer. Oyster mushrooms are mushrooms, not shellfish.",veggie);
const caesar=n("Classic Caesar Salad","Romaine, shaved Parmesan, garlic croutons, housemade Caesar dressing.",milk,["Wheat","Egg","Fish","Soy"],"Verify croutons and dressing, including anchovies and egg.");
const grilledCaesar=n("Grilled Chicken Caesar Salad","Grilled chicken breast, romaine, shaved Parmesan, garlic croutons, Caesar dressing.",milk,["Wheat","Egg","Fish","Soy"],"Check chicken marinade, croutons and dressing.");
const blt=n("BLT Salad","Romaine, bacon, cheddar, tomatoes, buttermilk ranch dressing and housemade croutons.",milk,["Egg","Wheat","Soy"],"Check ranch, croutons and bacon.");
const chinese=n("Chinese Chicken Salad","Marinated chicken, carrots, scallions, mandarin oranges, cilantro, shredded cabbage, wonton chips and sesame ginger dressing.",["Sesame"],["Wheat","Egg","Soy","Peanuts","Fish"],"Verify marinade, wonton chips and sesame ginger dressing.");
const panz=n("Panzanella Salad","Red onions, heirloom tomatoes, bocconcini, Thai basil, rustic bread and aged Champagne reduction.",milk,bread,"Verify rustic bread and dressing.");
const pesto=n("Pesto Pasta Salad","Pesto, cavatappi pasta, spinach, cherry tomatoes, bocconcini cheese and basil.",milk,["Wheat","Egg","Tree Nuts","Peanuts","Soy"],"Check pesto for exact nuts, pasta and cheese labels.");
const authentic=n("The Authentic","Turkey, ham, cheddar, Swiss, lettuce, tomatoes, red onions, Louie dressing and twisted wheat baguette.",["Milk","Wheat"],["Egg","Soy","Fish","Sesame"],"Verify dressing, bread and deli meat labels.",[],"turkey ham sandwich");
const chickenSalad=n("Chicken Salad Sandwich","Roasted chicken salad, herbs, peach marmalade, carrots, green onion, celery and Boston Bib lettuce on croissant.",[],bread,"Verify croissant, dressing and celery.");
const steak=n("Cowboy Ribeye","Prepared medium; lemon Parmesan smashed fingerling potatoes, sautéed broccolini, vine tomatoes, horseradish crème and chimichurri.",milk,["Egg","Soy","Wheat","Fish"],"Check sauces, potato recipe, steak seasoning and shared grill.");
const cart={...steak,name:"Chef Cart - Cowboy Ribeye",description:"Carved and torched in-suite; "+steak.description};
const seafood=n("Cold Seafood Platter","Jumbo shrimp, crab claws, cold water lobster tails and classic cocktail sauce.",["Crustacean Shellfish"],["Fish","Soy","Wheat"],"Verify cocktail sauce and all seafood preparation surfaces.");
const franks=n("Beef Franks","Grilled beef franks, ketchup, mustard, relish, potato rolls.",[],bread,"Check franks, buns and condiments.",[],"hotdog hot dog");
const tenders=n("Chicken Tenders","Breaded tenderloins, BBQ sauce and honey mustard.",[],bread,"Verify breading, sauces and shared fryer.",[],"chicken fingers strips");
const plant=n("Plant-Based Chicken Tenders","Plant-based tenders, celery and vegan ranch.",[],bread,"Check actual plant-based tender and ranch labels and fryer.",[],"plant base vegan tenders");
const mac=n("Southern Three Cheese Mac","Cavatappi pasta and three cheese sauce.",milk,["Wheat","Egg","Soy"],"Confirm pasta, sauce and thickener.",[],"mac and cheese macaroni");
const lobsterMac=n("Lobster Mac and Cheese","Poached garlic butter lobster, cavatappi pasta and three cheese sauce.",["Milk","Crustacean Shellfish"],["Wheat","Egg","Soy"],"Confirm lobster, pasta, sauce and shared equipment.",[],"lobster macaroni");
const wings=n("ATL Wings","Fried and tossed in Buffalo, lemon pepper or Dirty Bird seasoning, celery, blue cheese and ranch.",milk,["Egg","Wheat","Soy","Sesame"],"Verify each seasoning, coating, dressings and fryer.",[],"chicken wings");
const flavor=(name:string):Item=>({...wings,name:"ATL Wings - "+name,description:"Fried wings tossed in "+name+" seasoning, with celery, blue cheese and ranch.",review:"Verify the exact "+name+" seasoning, coating, dressings and fryer."});
const wingFlavors=["Buffalo","Lemon Pepper","Dirty Bird"].map(flavor);
const burgers=n("Mini Hand-Crafted Burgers","Double grilled Angus beef sliders, Louie dressing, diced onions and American cheese.",milk,bread,"Verify buns, dressing and beef seasoning.",[],"burger sliders hamburger");
const impossible=n("Impossible Mini Burgers","Black bean Impossible mini burgers with Southwest chipotle slaw.",[],bread,"Confirm specific patty, bun and slaw.",[],"plant based burger");
const burritos=n("Moe’s Burritos, Chips and Salsa","Chicken, ground beef and veggie burritos, seasoned rice, black beans, shredded cheese, chips and salsa.",milk,["Wheat","Egg","Soy","Sesame"],"Check each filling, tortilla and chip spec.");
const pork=n("Pork Shoulder","12-hour smoked with house BBQ rub, pickled okra, cornbread, roasted corn, red onions and pickle spears.",[],["Wheat","Egg","Milk","Soy"],"Check rub, cornbread, pickling liquid and any butter.");
const tenderloin=n("Steakhouse Beef Tenderloin","Black pepper-seared chilled tenderloin, pickled red onions, seasonal vegetables, blue cheese, horseradish and chimichurri sauce.",milk,sauce,"Check sauces, beef seasoning and pickling ingredients.");
const bbq=n("BBQ Sampler","Smoked pork shoulder, chicken, ribs, rope sausage, brisket, pickled okra, cornbread, roasted corn, red onions and pickle spears.",[],["Wheat","Egg","Milk","Soy"],"Verify each meat, sausage, rub, sauce, cornbread and corn.");
const brisket=n("BBQ Brisket Sliders","14-hour Memphis-style smoked brisket, mini onion slider buns and traditional slaw.",[],bread,"Check onion buns, slaw dressing and barbecue preparation.");
const ribs=n("Whiskey-Glazed Char-Grilled Short Ribs","Whiskey-glazed short ribs, garlic mashed potatoes and crispy onions.",[],["Milk","Wheat","Soy","Egg","Fish"],"Confirm glaze, potato recipe and crispy onions; NFL description differs from MLS.");
const cfa=n("Chick-fil-A Sandwiches","Housemade original-recipe chicken, toasted buttery bun, dill pickle chips.",[],[...bread,"Peanuts"],"Verify the housemade recipe, coating, oil and bun; do not substitute a restaurant allergen sheet.",[],"chickfila chick fil a");
const board=n("The Prime and Coastal Board","Grilled chicken, lobster tails, 40 oz ribeye, fingerling potatoes, grilled vegetables, red chimichurri and homemade steak sauce.",["Crustacean Shellfish"],["Milk","Fish","Soy","Wheat"],"Check homemade steak sauce, chimichurri, marinades and grill.");
const sushi=n("Sushi","California roll, spicy tuna roll, crunch roll, shrimp tempura roll, rainbow roll, assorted nigiri, pickled ginger, wasabi and soy sauce.",["Fish","Crustacean Shellfish","Soy"],["Wheat","Egg","Sesame"],"Verify each roll, imitation crab if used, tempura, sauces and shared sushi preparation.");
const cupcakes=n("Cupcakes","Vanilla and chocolate cupcakes.",[],bakery,"Check cake, frosting, chocolate and exact nut cross-contact.");
const cookies=n("Bakers Cookies and Brownies Platter","Brownies, blondies, triple chocolate chip and red velvet cookies.",[],bakery,"Check each baked good and chocolate supplier, including exact nuts.",[],"cookie brownie dessert");
const brownie=n("Dark Chocolate Brownie Dessert Cups","Housemade brownie pieces, dairy-free coconut whipped cream and seasonal berries.",[],bakery,"Verify brownie and topping specs, including coconut. Dairy-free topping does not establish safety of the complete dish.");
const banana=n("Banana Pudding Trifle","Bananas, vanilla wafers, whipped cream and banana pudding.",milk,["Wheat","Egg","Soy"],"Verify pudding mix, wafers and whipped cream.");
const cheesecake=n("Chicago-Style Cheesecake","Traditional cheesecake, butter cookie crust and berry compote.",milk,["Egg","Wheat","Soy","Tree Nuts","Peanuts"],"Verify filling, crust and compote.",veggie);
const beignets=n("Deep Fried Beignets","Glazed with a Hennessy peach sauce.",[],bakery,"Verify dough, sauce and fryer.");
const creme=n("Crème Brûlée & Berries","Creamy custard, raspberry sauce, mixed berries and caramel.",[],["Milk","Egg","Soy"],"Verify custard and caramel.",["Avoiding Gluten"],"creme brulee custard");
const candy=n("Football Candy Platter","Full-size chocolate football, chocolate-covered strawberries and assorted chocolate-covered pretzels.",[],bakery,"Verify every chocolate, pretzel and candy spec, including nuts.");
const cookieBox=n("Cookie Box","Specialty cookies.",[],bakery,"Verify the exact cookies supplied and cross-contact.");
const dipPackage={...dip,description:"Creamy Buffalo-style dip, smoked chicken, blue cheese crumbles, green onions and tortilla chips.",review:"Verify dip base, Buffalo sauce, and tortilla chips."};
const macPackage={...mac,name:"Three Cheese Mac",description:"Cavatappi pasta tossed with rich, creamy three cheese sauce."};
const wingsEvent={...wings,description:"Fried and tossed in Buffalo, lemon pepper or Dirty Bird, blue cheese and ranch dressing."};
const eventFlavors=wingFlavors.map(f=>({...f,description:f.description.replace("with celery, blue cheese","with blue cheese")}));
const category=(id:string,name:string,page:number,items:Item[]):MenuCategory=>({id:"nfl-"+id,menu:"NFL",name,section:"Food",entries:items.map((e,i)=>({...e,check:e.check.filter(a=>!e.indicated.includes(a)),menu:"NFL",id:"nfl-"+id+"-"+(i+1),category:name,page,matrix:[]}))});
export const nflCategories:MenuCategory[]=[
 category("snacks","Snacks + Appetizers",1,[popcorn,n("Popcorn Remix","Banana Pudding Popcorn and Triple Wing Threat Popcorn.",[],bakery,"Verify both flavors independently; see their separate entries.",["Avoiding Gluten"]),bananaPop,wingPop,chips,salsa,pretzels,grazing,wedge,sweet,roots,fruit,bean,shrimp,crudite,dip,pizza,emp,mushroom]),
 category("salads","Salads + Sandwiches",2,[caesar,grilledCaesar,blt,chinese,panz,pesto,authentic,chickenSalad]),
 category("entrees","Entrées",3,[steak,cart,seafood,franks,tenders,plant,mac,lobsterMac,wings,...wingFlavors,burgers,impossible,burritos,pork,tenderloin,bbq,brisket,ribs,cfa,board,sushi]),
 category("sweets","Sweet Treats",4,[cupcakes,cookies,brownie,banana,cheesecake,beignets,creme,candy,cookieBox]),
 category("kickoff","Kickoff Classic Package",5,[popcorn,chips,caesar,authentic,franks,tenders,cookies]),
 category("game-day","Game Day Favorites Package",6,[chips,dipPackage,panz,chickenSalad,pork,burgers,macPackage,cupcakes]),
 category("mvp","The MVP Package",7,[pretzels,grazing,seafood,pesto,chinese,board,{...bean,description:"Cannellini beans, lemon, garlic, herbs and tri-color tortilla chips.",check:["Wheat","Soy"],review:"Verify the tortilla chips and dip; this differs from the à la carte naan version."},ribs,impossible,creme]),
 category("event-day","Event Day Menu",8,[popcorn,chips,pretzels,caesar,dipPackage,roots,tenders,wingsEvent,...eventFlavors,franks,plant,macPackage,wedge,sweet,cookies]),
];
